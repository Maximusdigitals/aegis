// The dump pattern score. One wallet, one number, with the proof
// next to it. Formula, verified live 2026-12-06:
//   Score = 30 x D + 40 x min(F, 60) / 60 + 20 x B + 10 x H, 0 to 100.
// D = share of coins where the wallet sold 80 percent or more of its
//     peak holding within 24 hours of its first buy. 0 to 1.
// F = median percent the price fell in the hour after the wallet's
//     main sell. Zero when the price rose. Capped at 60.
// B = 1 when the wallet exited 5 or more coins inside one 4 hour
//     window, else 0.
// H = 1 when the median hold time (first buy to 80 percent sold) is
//     under 24 hours, else 0.
//
// Levels: 70 and up HIGH, 40 to 69 MEDIUM, below 40 LOW.
// The score is a PATTERN SCORE, never an accusation. It measures
// selling behaviour only. It does not prove intent.
//
// HARD RULE: never score percent sold without a known opening
// balance or a first buy in the window. When a wallet's sells are
// bigger than its buys and there is no first buy to anchor on, D is
// null and the app shows "not enough data" for that part instead of
// guessing. The rest of the score is still shown, labelled partial.

import type { PoolTrade } from "./coingecko";
import { ANSEM_VERIFIED, knownName } from "./verified";

export type Level = "HIGH" | "MEDIUM" | "LOW";

export function levelFor(score: number | null): Level | null {
  if (score === null) return null;
  if (score >= 70) return "HIGH";
  if (score >= 40) return "MEDIUM";
  return "LOW";
}

export type ScoreParts = {
  /** Null when percent sold cannot be known from this window. */
  d: number | null;
  /** Null when the price after the sell has not been checked yet. */
  f: number | null;
  b: number;
  h: number;
  /** True when B was actually checked (burst history known). */
  bChecked: boolean;
  /** True when F was actually checked (price after sell known). */
  fChecked: boolean;
};

export type WalletEvidence = {
  /** Largest single sell, for the proof view. */
  mainSell: PoolTrade | null;
  /** Total bought and sold in this coin, in tokens. */
  totalBought: number;
  totalSold: number;
  /** Percent of peak holding sold, null when not knowable. */
  pctSold: number | null;
  /** First buy to 80 percent sold, milliseconds, null when not reached. */
  holdMs: number | null;
  firstBuyTs: number | null;
  lastTradeTs: number;
  tradeCount: number;
  buyCount: number;
  sellCount: number;
};

export type WalletScore = {
  address: string;
  name: string | null;
  nameNote: string | null;
  score: number | null;
  level: Level | null;
  parts: ScoreParts;
  evidence: WalletEvidence;
  /** One plain-words reason for the score. */
  reason: string;
  /** True when the score is partial (some part not known). */
  partial: boolean;
  /** True when the score comes from the verified case file, not from live trades. */
  verifiedCase: boolean;
};

const DAY_MS = 24 * 60 * 60 * 1000;

function fmtAmount(n: number): string {
  if (!Number.isFinite(n) || n <= 0) return "0";
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
  if (n >= 1) return n.toFixed(0);
  // Small amounts never round to 0.
  if (n >= 0.01) return n.toFixed(2).replace(/0$/, "");
  return n.toFixed(6).replace(/0+$/, "").replace(/\.$/, "");
}

function fmtUsd(n: number): string {
  if (!Number.isFinite(n) || n <= 0) return "$0";
  if (n >= 1_000_000) return `$${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `$${(n / 1_000).toFixed(1)}K`;
  if (n >= 1) return `$${n.toFixed(0)}`;
  return `$${n.toFixed(2)}`;
}

function fmtHold(ms: number): string {
  const mins = Math.round(ms / 60000);
  // Never "0 minutes": under a minute is the same minute. Singular
  // for one minute, so reasons never read "1 minutes".
  if (mins < 1) return "the same minute";
  if (mins === 1) return "1 minute";
  if (mins < 60) return `${mins} minutes`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours} hours`;
  const days = Math.round(hours / 24);
  return `${days} days`;
}

/**
 * Score one wallet from its trades in ONE coin (the coin being
 * scanned). priceFallAfterSell is the percent the price fell in the
 * hour after the wallet's main sell, or null when not checked yet.
 * burst is 1 when the wallet exited 5 or more coins in one 4 hour
 * window, with burstChecked false when that was not checked.
 */
export function scoreWalletFromTrades(
  address: string,
  trades: PoolTrade[],
  opts: {
    priceFallAfterSell?: number | null;
    burst?: number;
    burstChecked?: boolean;
    /** Verified-case override, used only for Ansem's ANSEM exit. */
    verifiedOverride?: {
      d: number;
      f: number;
      b: number;
      h: number;
      score: number;
      reason: string;
    } | null;
  } = {}
): WalletScore {
  const known = knownName(address);
  const sorted = [...trades].sort((a, b) => a.ts - b.ts);
  const buys = sorted.filter((t) => t.kind === "buy");
  const sells = sorted.filter((t) => t.kind === "sell");
  const buyCount = buys.length;
  const sellCount = sells.length;
  const totalBought = buys.reduce((s, t) => s + t.tokenAmount, 0);
  const totalSold = sells.reduce((s, t) => s + t.tokenAmount, 0);
  const firstBuy = buys[0] ?? null;

  // Walk the trades in time order to find the peak holding and when
  // it dropped to 20 percent of peak (that is, 80 percent sold).
  let net = 0;
  let peak = 0;
  let exitTs: number | null = null;
  let holdMs: number | null = null;
  for (const t of sorted) {
    net += t.kind === "buy" ? t.tokenAmount : -t.tokenAmount;
    if (net > peak) peak = net;
    if (peak > 0 && exitTs === null && net <= 0.2 * peak && firstBuy) {
      exitTs = t.ts;
      holdMs = t.ts - firstBuy.ts;
    }
  }
  const pctSold =
    totalBought > 0 ? Math.min(totalSold / totalBought, 1) : null;
  // Sells bigger than buys in the window means the wallet held coins
  // before the window opened: the opening balance is unknown, so
  // percent sold cannot be computed. Never guess it.
  const dKnown =
    firstBuy !== null && totalBought > 0 && totalSold <= totalBought;
  // D: when the wallet sold 80 percent or more within 24 hours of
  // its first buy, D is the share sold (1.0 for a full exit, 0.98
  // for 97.9 percent). That matches the verified arithmetic: the
  // fast trader who sold 97.9 percent scores 39, the one who sold
  // 100 percent scores 40. Otherwise D is 0.
  const exitedFast =
    exitTs !== null && holdMs !== null && holdMs <= DAY_MS;
  const d: number | null = !dKnown ? null : exitedFast ? (pctSold ?? 1) : 0;
  const h: number = holdMs !== null && holdMs < DAY_MS ? 1 : 0;
  const f: number | null = opts.priceFallAfterSell ?? null;
  const fChecked = f !== null;
  const b = opts.burst ?? 0;
  const bChecked = opts.burstChecked ?? false;

  const mainSell =
    sells.length > 0
      ? sells.reduce((a, t) => (t.tokenAmount > a.tokenAmount ? t : a), sells[0])
      : null;

  const evidence: WalletEvidence = {
    mainSell,
    totalBought,
    totalSold,
    pctSold: dKnown ? pctSold : null,
    holdMs,
    firstBuyTs: firstBuy ? firstBuy.ts : null,
    lastTradeTs: sorted.length > 0 ? sorted[sorted.length - 1].ts : 0,
    tradeCount: sorted.length,
    buyCount: buys.length,
    sellCount: sells.length,
  };

  if (opts.verifiedOverride) {
    const v = opts.verifiedOverride;
    return {
      address,
      name: known?.name ?? null,
      nameNote: known?.note ?? null,
      score: v.score,
      level: levelFor(v.score),
      parts: { d: v.d, f: v.f, b: v.b, h: v.h, bChecked: true, fChecked: true },
      evidence,
      reason: v.reason,
      partial: false,
      verifiedCase: true,
    };
  }

  // Score from the parts that are known. A missing D is not guessed
  // as zero: the score is shown as partial and the missing part is
  // labelled "not enough data" in the proof view.
  const dPart = d === null ? null : 30 * d;
  const fPart = f === null ? 0 : (40 * Math.min(Math.max(f, 0), 60)) / 60;
  const score =
    dPart === null
      ? Math.round(fPart + 20 * b + 10 * h)
      : Math.round(dPart + fPart + 20 * b + 10 * h);
  const partial = d === null || !fChecked || !bChecked;

  let reason: string;
  const boughtUsd = buys.reduce((s, t) => s + t.volumeUsd, 0);
  const soldUsd = sells.reduce((s, t) => s + t.volumeUsd, 0);
  // Every reason is built from this wallet's own trades: its counts,
  // its amounts, its dollars. Two wallets never share the same
  // reason unless their trades are truly the same.
  if (d === null) {
    reason = `Not enough data to tell how much it sold. Its sells here (${fmtUsd(soldUsd)} across ${sellCount} sell${sellCount === 1 ? "" : "s"}) are bigger than its buys (${fmtUsd(boughtUsd)} across ${buyCount} buy${buyCount === 1 ? "" : "s"}), so its starting balance is unknown.${holdMs !== null ? ` It sold fast, in ${fmtHold(holdMs)}.` : " Its full history is not in this window."}`;
  } else if (sellCount === 0) {
    reason = `Only bought here so far: ${buyCount} buy${buyCount === 1 ? "" : "s"} for about ${fmtUsd(boughtUsd)}. It has not sold anything in this coin yet, so there is no selling pattern to score.`;
  } else if (d !== null && d >= 0.8 && f !== null && f > 0) {
    reason = `Sold ${Math.round((pctSold ?? 0) * 100)}% (${fmtAmount(totalSold)} tokens) within ${holdMs !== null ? fmtHold(holdMs) : "a day"} of its first buy across ${sellCount} sell${sellCount === 1 ? "" : "s"} (about ${fmtUsd(soldUsd)}), and the price fell ${f.toFixed(1)}% in the hour after its main sell.`;
  } else if (d !== null && d >= 0.8) {
    reason = `Sold ${Math.round((pctSold ?? 0) * 100)}% (${fmtAmount(totalSold)} tokens) within ${holdMs !== null ? fmtHold(holdMs) : "a day"} of its first buy across ${sellCount} sell${sellCount === 1 ? "" : "s"} (about ${fmtUsd(soldUsd)}), but the price did not fall after the sell. Fast selling, not a dump pattern.`;
  } else {
    const stillHeld = Math.max(0, 100 - Math.round((pctSold ?? 0) * 100));
    reason = `Sold ${Math.round((pctSold ?? 0) * 100)}% of what it bought across ${sellCount} sell${sellCount === 1 ? "" : "s"} (about ${fmtUsd(soldUsd)}), and still holds about ${stillHeld}%. No fast full exit here.`;
  }

  return {
    address,
    name: known?.name ?? null,
    nameNote: known?.note ?? null,
    score,
    level: levelFor(score),
    parts: { d, f, b, h, bChecked, fChecked },
    evidence,
    reason,
    partial,
    verifiedCase: false,
  };
}

/** The score broken into the points each part actually gave, so the
 * parts always add up to the displayed total exactly. D is 30 points
 * max, F is 40, B is 20, H is 10. F takes the rounding remainder, so
 * a total like 81 shows as 30 + 31 + 20 + 0, never as maxed parts
 * that imply 100. dPoints is null when D is unknown. */
export type ScoreBreakdown = {
  dPoints: number | null;
  fPoints: number;
  bPoints: number;
  hPoints: number;
  total: number;
};

export function scoreBreakdown(
  parts: ScoreParts,
  score: number | null
): ScoreBreakdown | null {
  if (score === null) return null;
  const dPoints = parts.d === null ? null : Math.round(30 * parts.d);
  const bPoints = 20 * parts.b;
  const hPoints = 10 * parts.h;
  const fPoints = score - (dPoints ?? 0) - bPoints - hPoints;
  return { dPoints, fPoints, bPoints, hPoints, total: score };
}

/** The verified Ansem score, used when his wallet appears in the ANSEM scan. */
export function ansemVerifiedScore(trades: PoolTrade[]): WalletScore {
  const v = ANSEM_VERIFIED;
  const base = scoreWalletFromTrades(v.wallet, trades, {
    verifiedOverride: {
      d: v.d,
      f: v.f,
      b: v.b,
      h: v.h,
      score: v.score,
      reason: `Sold 100% of its ANSEM, 87.5M tokens for about 21,520 SOL, between 08:57 and 10:08 UTC on 24 Nov 2026, and the price fell 46.6% in the hour after. It also exited 124 coins in the same session.`,
    },
  });
  return base;
}

/** Group pool trades by wallet, biggest total volume first. */
export function groupByWallet(trades: PoolTrade[]): Map<string, PoolTrade[]> {
  const map = new Map<string, PoolTrade[]>();
  for (const t of trades) {
    const list = map.get(t.wallet) ?? [];
    list.push(t);
    map.set(t.wallet, list);
  }
  return map;
}

export function walletVolume(trades: PoolTrade[]): number {
  return trades.reduce((s, t) => s + t.volumeUsd, 0);
}

export { fmtAmount, fmtHold };
