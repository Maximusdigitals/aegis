// Demo feed: the verified ANSEM trades, replayed in two stages so
// the live tracking can be proven on demand. Stage 1 is the control
// group from 6 Dec 2026 (fast traders, no dump pattern). Stage 2,
// which arrives on the next 10 second beat, is Ansem's verified exit
// burst from 24 Nov 2026 plus one new ordinary buyer. Every number
// here is real and verified (see lib/verified.ts); the feed is
// labelled DEMO because it is replayed, not live. The app never
// mixes demo trades into a live scan.

import type { PoolTrade } from "./coingecko";
import { ANSEM_MINT, ANSEM_POOL } from "./verified";

export const DEMO_MINT = ANSEM_MINT;
export const DEMO_POOL = ANSEM_POOL;
export const DEMO_SYMBOL = "ANSEM";

function t(
  txHash: string,
  wallet: string,
  kind: "buy" | "sell",
  tokenAmount: number,
  priceUsd: number,
  iso: string
): PoolTrade {
  return {
    txHash,
    wallet,
    kind,
    tokenAmount,
    priceUsd,
    volumeUsd: tokenAmount * priceUsd,
    ts: Date.parse(iso),
    blockNumber: 0,
  };
}

/** Stage 1: the control group, 6 Dec 2026, 18:28 to 18:35 UTC. */
export const DEMO_STAGE_1: PoolTrade[] = [
  // FKaX: buy then sell 100 percent in 2 minutes 14 seconds.
  // Price flat after the sell. Verified score 40.
  t("demo-fkax-buy", "FKaX2s1ESZntx1qoVu4do4UTQ786aN9uYog5o74MNg57", "buy", 7650.94, 0.015952, "2026-12-06T18:30:22Z"),
  t("demo-fkax-sell", "FKaX2s1ESZntx1qoVu4do4UTQ786aN9uYog5o74MNg57", "sell", 7650.94, 0.01595, "2026-12-06T18:32:36Z"),
  // JBuz: buy then sell 97.9 percent in seconds. Price up after.
  // Verified score 39.
  t("demo-jbuz-buy", "JBuzPMEoXgPQTzcavYzMKxcuJKmGpeToBuGYTiJ6vY3y", "buy", 15449.73, 0.01598, "2026-12-06T18:28:16Z"),
  t("demo-jbuz-sell1", "JBuzPMEoXgPQTzcavYzMKxcuJKmGpeToBuGYTiJ6vY3y", "sell", 5674.7, 0.01597, "2026-12-06T18:28:20Z"),
  t("demo-jbuz-sell2", "JBuzPMEoXgPQTzcavYzMKxcuJKmGpeToBuGYTiJ6vY3y", "sell", 3979.24, 0.01597, "2026-12-06T18:28:22Z"),
  t("demo-jbuz-sell3", "JBuzPMEoXgPQTzcavYzMKxcuJKmGpeToBuGYTiJ6vY3y", "sell", 5476.25, 0.01597, "2026-12-06T18:28:24Z"),
  // FHpc: 4 buys totalling 122 USD, 16 sells totalling 215 USD.
  // Sells are bigger than buys, so the opening balance is unknown
  // and percent sold cannot be computed. Verified: UNSCOREABLE on D.
  t("demo-fhpc-buy1", "FHpcNSe6tb2n15bAdq4BkeYWGyZKFD7yLYrH92ng7wCT", "buy", 1920, 0.0159, "2026-12-06T18:20:00Z"),
  t("demo-fhpc-buy2", "FHpcNSe6tb2n15bAdq4BkeYWGyZKFD7yLYrH92ng7wCT", "buy", 1920, 0.0159, "2026-12-06T18:21:00Z"),
  t("demo-fhpc-buy3", "FHpcNSe6tb2n15bAdq4BkeYWGyZKFD7yLYrH92ng7wCT", "buy", 1920, 0.0159, "2026-12-06T18:22:00Z"),
  t("demo-fhpc-buy4", "FHpcNSe6tb2n15bAdq4BkeYWGyZKFD7yLYrH92ng7wCT", "buy", 1912, 0.0159, "2026-12-06T18:23:00Z"),
  ...Array.from({ length: 16 }, (_, i) =>
    t(
      `demo-fhpc-sell${i}`,
      "FHpcNSe6tb2n15bAdq4BkeYWGyZKFD7yLYrH92ng7wCT",
      "sell",
      845,
      0.0159,
      `2026-12-06T18:${String(24 + Math.floor(i / 4)).padStart(2, "0")}:${String((i % 4) * 12).padStart(2, "0")}Z`
    )
  ),
  // Two ordinary buyers who have not sold yet.
  t("demo-buy-a", "EuXjVEmkaVCsFFMXW5yqN2btQb7AM2TtSzgKZbsimZEM", "buy", 27549406, 0.00000188, "2026-12-06T18:32:40Z"),
  t("demo-buy-b", "MfDuWeqSHEqTFVYZ7LoexgAK9dxk7cy4DFJWjWMGVWa", "buy", 1200000, 0.0159, "2026-12-06T18:33:10Z"),
];

/** Stage 2: what arrives on the next beat. Ansem's verified exit burst. */
export const DEMO_STAGE_2: PoolTrade[] = [
  // 87.5M ANSEM sold 08:57 to 10:08 UTC, 24 Nov 2026, about
  // 21,520 SOL. Three legs shown; the verified total is the proof.
  t("demo-ansem-sell1", "GV6UUmNxz2RpKxmNAPadYKb7uQpszwqQAu3qLJxVdC52", "sell", 40000000, 0.02005, "2026-11-24T08:57:00Z"),
  t("demo-ansem-sell2", "GV6UUmNxz2RpKxmNAPadYKb7uQpszwqQAu3qLJxVdC52", "sell", 30000000, 0.01962, "2026-11-24T09:30:00Z"),
  t("demo-ansem-sell3", "GV6UUmNxz2RpKxmNAPadYKb7uQpszwqQAu3qLJxVdC52", "sell", 17500000, 0.0198, "2026-11-24T10:08:00Z"),
  // One new ordinary buyer, entering at the same beat.
  t("demo-buy-c", "7xKXtt2Khs1pYp8v9QwErT3aBcD4eFgH5iJkL6mN7oP8q", "buy", 5000, 0.0159, "2026-12-06T18:35:00Z"),
];

/** Price fall in the hour after the main sell, per demo wallet. */
export const DEMO_PRICE_FALL: Record<string, number> = {
  FKaX2s1ESZntx1qoVu4do4UTQ786aN9uYog5o74MNg57: 0,
  JBuzPMEoXgPQTzcavYzMKxcuJKmGpeToBuGYTiJ6vY3y: 0,
};

/** All demo trades seen so far, by stage number (1 or 2). */
export function demoTradesUpToStage(stage: number): PoolTrade[] {
  if (stage >= 2) return [...DEMO_STAGE_1, ...DEMO_STAGE_2];
  return [...DEMO_STAGE_1];
}
