// CoinGecko onchain data. This is the core of Aegis: every
// wallet, every trade and every price in the app comes from here.
// The Demo key lives only on the server (the /api/* routes read it
// from the environment). The browser never sees it. On a static host
// there is no server route, so the browser calls GeckoTerminal
// (api.geckoterminal.com, CoinGecko's own DEX terminal) directly
// with no key: it serves the same onchain data in the same shape
// (pools, trades, OHLCV), free, no key needed. This matters because
// CoinGecko's own onchain endpoints stopped answering without a key
// on 2026-12-06 (HTTP 401, verified live the same day), so the
// no-key CoinGecko path is dead and GeckoTerminal is the live path
// on the static host.

export type CgClient = {
  /** Demo key, server side only. Null in the browser. */
  key: string | null;
};

const BASE = "https://api.coingecko.com/api/v3";
const GT_BASE = "https://api.geckoterminal.com/api/v2";

function headers(client: CgClient): Record<string, string> {
  const h: Record<string, string> = { accept: "application/json" };
  if (client.key) h["x-cg-demo-api-key"] = client.key;
  return h;
}

async function getJson(
  client: CgClient,
  path: string,
  signal?: AbortSignal
): Promise<unknown> {
  // No key: GeckoTerminal, same paths minus the /onchain prefix.
  const useGt = !client.key;
  const url = useGt
    ? `${GT_BASE}${path.replace(/^\/onchain/, "")}`
    : `${BASE}${path}`;
  const res = await fetch(url, {
    headers: headers(client),
    signal,
  });
  if (!res.ok) {
    const err = new Error(`CoinGecko ${res.status}`) as Error & {
      status?: number;
    };
    err.status = res.status;
    throw err;
  }
  return res.json();
}

export type TokenPool = {
  address: string;
  name: string;
  baseSymbol: string;
  baseAddress: string;
  priceUsd: number;
  createdAt: string | null;
};

/** All Solana pools for a mint, best pool first. Server: CoinGecko with the Demo key. Browser: GeckoTerminal, no key. */
export async function tokenPools(
  client: CgClient,
  mint: string,
  signal?: AbortSignal
): Promise<TokenPool[]> {
  const body = (await getJson(
    client,
    `/onchain/networks/solana/tokens/${mint}/pools`,
    signal
  )) as { data?: Array<Record<string, unknown>> };
  const rows = Array.isArray(body.data) ? body.data : [];
  const out: TokenPool[] = [];
  for (const row of rows) {
    const attr = row.attributes as Record<string, unknown> | undefined;
    if (!attr || typeof attr.address !== "string") continue;
    const price = Number(attr.base_token_price_usd);
    if (!Number.isFinite(price) || price <= 0) continue;
    const rel = row.relationships as
      | { base_token?: { data?: { id?: string } } }
      | undefined;
    out.push({
      address: attr.address,
      name: typeof attr.name === "string" ? attr.name : "",
      baseSymbol:
        typeof attr.base_token_symbol === "string" && attr.base_token_symbol
          ? attr.base_token_symbol
          : typeof attr.name === "string"
            ? attr.name.split(" / ")[0]
            : "",
      baseAddress: rel?.base_token?.data?.id ?? "",
      priceUsd: price,
      createdAt:
        typeof attr.pool_created_at === "string" ? attr.pool_created_at : null,
    });
  }
  return out;
}

export type PoolTrade = {
  txHash: string;
  wallet: string;
  kind: "buy" | "sell";
  /** Amount of the base token bought or sold. */
  tokenAmount: number;
  priceUsd: number;
  volumeUsd: number;
  /** Trade time, milliseconds. */
  ts: number;
  blockNumber: number;
};

/** Up to 300 recent trades for one pool, newest first. Server: CoinGecko with the Demo key. Browser: GeckoTerminal, no key. */
export async function poolTrades(
  client: CgClient,
  poolAddress: string,
  signal?: AbortSignal
): Promise<PoolTrade[]> {
  const body = (await getJson(
    client,
    `/onchain/networks/solana/pools/${poolAddress}/trades`,
    signal
  )) as { data?: Array<Record<string, unknown>> };
  const rows = Array.isArray(body.data) ? body.data : [];
  const out: PoolTrade[] = [];
  for (const row of rows) {
    const attr = row.attributes as Record<string, unknown> | undefined;
    if (!attr) continue;
    const wallet =
      typeof attr.tx_from_address === "string" ? attr.tx_from_address : "";
    const txHash = typeof attr.tx_hash === "string" ? attr.tx_hash : "";
    const kind = attr.kind === "sell" ? "sell" : "buy";
    const ts =
      typeof attr.block_timestamp === "string"
        ? Date.parse(attr.block_timestamp)
        : 0;
    if (!wallet || !txHash || !ts) continue;
    // Which side is the base token depends on the direction of the
    // trade. A buy receives the base token, so its amount is
    // to_token_amount and its price is price_to_in_usd. A sell spends
    // the base token, so its amount is from_token_amount and its price
    // is price_from_in_usd. Using the from side for both was wrong:
    // a buy showed the SOL amount as tokens and the SOL price (about
    // $61.72 for BUTT) as the token price. Verified live 2026-12-06
    // against real BUTT trades from GeckoTerminal.
    const rawAmount =
      kind === "buy" ? attr.to_token_amount : attr.from_token_amount;
    const rawPrice =
      kind === "buy" ? attr.price_to_in_usd : attr.price_from_in_usd;
    let tokenAmount = Number(rawAmount);
    let priceUsd = Number(rawPrice);
    const volume = Number(attr.volume_in_usd);
    // Fallback: derive the price from the trade's USD volume when
    // the price field is missing or zero.
    if (
      (!Number.isFinite(priceUsd) || priceUsd <= 0) &&
      Number.isFinite(tokenAmount) &&
      tokenAmount > 0 &&
      Number.isFinite(volume) &&
      volume > 0
    ) {
      priceUsd = volume / tokenAmount;
    }
    if (!Number.isFinite(tokenAmount) || tokenAmount < 0) tokenAmount = 0;
    if (!Number.isFinite(priceUsd) || priceUsd < 0) priceUsd = 0;
    out.push({
      txHash,
      wallet,
      kind,
      tokenAmount,
      priceUsd,
      volumeUsd: Number.isFinite(volume) ? volume : 0,
      ts,
      blockNumber:
        typeof attr.block_number === "number" ? attr.block_number : 0,
    });
  }
  return out;
}

export type OhlcvCandle = {
  /** Candle open time, milliseconds. */
  ts: number;
  open: number;
  high: number;
  low: number;
  close: number;
};

/** Hourly candles for a pool, oldest first. Used for the price move after a sell. */
export async function poolOhlcvHour(
  client: CgClient,
  poolAddress: string,
  limit: number,
  signal?: AbortSignal
): Promise<OhlcvCandle[] | null> {
  try {
    const body = (await getJson(
      client,
      `/onchain/networks/solana/pools/${poolAddress}/ohlcv/hour?aggregate=1&limit=${Math.min(limit, 1000)}`,
      signal
    )) as {
      data?: {
        attributes?: {
          ohlcv_list?: Array<[number, number, number, number, number, number]>;
        };
      };
    };
    const list = body.data?.attributes?.ohlcv_list;
    if (!Array.isArray(list)) return null;
    const candles = list
      .filter((c) => Array.isArray(c) && c.length >= 5 && c[4] > 0)
      .map((c) => ({
        ts: c[0] * 1000,
        open: c[1],
        high: c[2],
        low: c[3],
        close: c[4],
      }));
    return candles.length > 0 ? candles : null;
  } catch {
    return null;
  }
}
