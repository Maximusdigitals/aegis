// The engine the UI talks to. It hides one split: on the local
// server the work runs through /api/resolve, /api/trades and
// /api/ohlcv with the Demo key. On a static host there is no server,
// so the same code runs in the browser against GeckoTerminal
// (CoinGecko's DEX terminal, same data, no key). Either way the UI
// sees the same shapes, and the same honest errors. The 10 second
// live beat lives in the page; this file only does one fetch at a time.

import {
  poolOhlcvHour,
  poolTrades,
  tokenPools,
  type CgClient,
  type OhlcvCandle,
  type PoolTrade,
  type TokenPool,
} from "./coingecko";

export const STATIC_HOST =
  typeof process !== "undefined" &&
  process.env.NEXT_PUBLIC_STATIC_HOST === "1";

const BROWSER_CLIENT: CgClient = { key: null };
const MINT_RE = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;

/** Pull a mint address out of a pasted CA or a pump.fun link. Null when it is neither. */
export function extractMint(input: string): string | null {
  const text = input.trim();
  if (!text) return null;
  // pump.fun/coin/<mint> or pump.fun/<mint>
  const link = text.match(/pump\.fun\/(?:coin\/)?([1-9A-HJ-NP-Za-km-z]{32,44})/);
  if (link) return link[1];
  if (MINT_RE.test(text)) return text;
  // A bare mint buried in pasted text.
  const bare = text.match(/([1-9A-HJ-NP-Za-km-z]{32,44})/);
  if (bare && MINT_RE.test(bare[1])) return bare[1];
  return null;
}

export type ResolvedCoin = {
  mint: string;
  pool: TokenPool;
  /** All pools found for the mint, best first. */
  pools: TokenPool[];
};

async function tryServer<T>(path: string, body: unknown): Promise<T | null> {
  if (STATIC_HOST) return null;
  try {
    const res = await fetch(path, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

/** Find the coin's pool from its mint. Server route first (Demo key), browser fallback second. */
export async function resolveCoin(mint: string): Promise<ResolvedCoin> {
  const viaServer = await tryServer<ResolvedCoin>("/api/resolve", { mint });
  if (viaServer) return viaServer;
  const pools = await tokenPools(BROWSER_CLIENT, mint);
  if (pools.length === 0) {
    throw new Error(
      "I could not find a pool for that coin. Check the address, and check the coin has traded on Solana."
    );
  }
  return { mint, pool: pools[0], pools };
}

/** One poll of the pool trades feed: up to 300 recent trades. */
export async function fetchTrades(poolAddress: string): Promise<PoolTrade[]> {
  const viaServer = await tryServer<PoolTrade[]>("/api/trades", {
    pool: poolAddress,
  });
  if (viaServer) return viaServer;
  return poolTrades(BROWSER_CLIENT, poolAddress);
}

/** Hourly candles for a pool, for the price move after a sell. */
export async function fetchOhlcvHour(
  poolAddress: string,
  limit = 48
): Promise<OhlcvCandle[] | null> {
  const viaServer = await tryServer<OhlcvCandle[]>("/api/ohlcv", {
    pool: poolAddress,
    limit,
  });
  if (viaServer) return viaServer;
  return poolOhlcvHour(BROWSER_CLIENT, poolAddress, limit);
}

/**
 * Percent the price fell in the hour after a sell, from hourly
 * candles. Compares the close of the sell hour with the close of
 * the next hour. Null when the candles are not there yet. A rise
 * returns 0, never a negative fall.
 */
export function priceFallAfterSell(
  candles: OhlcvCandle[] | null,
  sellTs: number
): number | null {
  if (!candles || candles.length < 2) return null;
  const hourMs = 60 * 60 * 1000;
  const sellHour = Math.floor(sellTs / hourMs) * hourMs;
  const atSell = candles.find((c) => c.ts === sellHour);
  const next = candles.find((c) => c.ts === sellHour + hourMs);
  if (!atSell || !next || atSell.close <= 0) return null;
  const fall = ((atSell.close - next.close) / atSell.close) * 100;
  return fall > 0 ? fall : 0;
}

/** Deep history for one wallet: recent onchain activity count, best effort. One RPC call. */
export async function fetchWalletActivity(
  address: string
): Promise<{ signatures: number } | null> {
  const viaServer = await tryServer<{ signatures: number }>("/api/history", {
    address,
  });
  return viaServer;
}
