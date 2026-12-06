// Verified cases, measured live 2026-12-06 (see
// ~/workspace/hackathon-starter/kol-dump-detector-verification.md).
// These numbers are real, published and cross checked, not demo
// guesses. They are used in two places: the demo feed (so the score
// separation is provable on demand) and the known-wallet check (so
// Ansem's confirmed wallet is recognised when it appears in a scan).
//
// NAME RULES, from the verification:
// - Ansem: GV6UUmNxz2RpKxmNAPadYKb7uQpszwqQAu3qLJxVdC52 is his
//   confirmed Pump.fun wallet. Use the name Ansem only for this wallet.
// - NEVER use AVAZvHLR2PcWpDf8BXY4rVxNHYRBytycHkcB5z5QNXYm as
//   Ansem's. He denied it. It belongs to another trader.
// - Crypto Beast: Ledzo5cdS1RYfX4h391fYC8TF6xkwAC8U77F2pCaH4L was
//   published by the KOL himself. Use the name only for this wallet.
// - Every other wallet shows its address, never a guessed name.

export const ANSEM_MINT = "9cRCn9rGT8V2imeM2BaKs13yhMEais3ruM3rPvTGpump";
export const ANSEM_POOL =
  "FnzKY6x7entQ1eR3D225dQyT7ybfka4PskBMQhb8L3CC";

export type KnownWallet = {
  address: string;
  name: string;
  note: string;
};

export const KNOWN_WALLETS: KnownWallet[] = [
  {
    address: "GV6UUmNxz2RpKxmNAPadYKb7uQpszwqQAu3qLJxVdC52",
    name: "Ansem",
    note: "Confirmed Pump.fun wallet, profile ansemconzimp, confirmed June 2026.",
  },
  {
    address: "Ledzo5cdS1RYfX4h391fYC8TF6xkwAC8U77F2pCaH4L",
    name: "Crypto Beast",
    note: "Published by the KOL himself on X and Telegram, later deleted.",
  },
];

export function knownName(address: string): KnownWallet | null {
  return KNOWN_WALLETS.find((w) => w.address === address) ?? null;
}

/**
 * Ansem's verified ANSEM exit, 24 Nov 2026. Measured from Solana
 * RPC signatures and GeckoTerminal hourly OHLCV, cross checked
 * against published reporting (CoinDesk, Solscan):
 * - 87.5 million ANSEM sold 08:57 to 10:08 UTC, about 21,520 SOL,
 *   about 1.5 million USD. That is 100 percent of the ANSEM this
 *   Pump wallet held before the sale.
 * - 08:00 hour open 0.03671 USD, close 0.01962 USD: price fell
 *   46.6 percent in the hour of the main sell.
 * - 877 sales across 124 tokens starting 08:34 UTC, about 2 million
 *   USD total. Burst: 124 coins exited in one session.
 * - Hold time about 161 days (mint 16 June 2026 to exit 24 Nov
 *   2026). Not a fast flip. The dump pattern here is exit
 *   completeness plus burst plus price collapse, not short hold time.
 * - Intent caveat: Ansem says his Pump wallet was hacked through
 *   his Bullpen profile, and Bullpen says 19 early beta accounts
 *   were compromised. Others dispute it. The score measures the
 *   wallet's selling behaviour only. It does not prove intent.
 * Score: D 1.0, F 46.6, B 1, H 0.
 * 30 + 40 x 46.6 / 60 + 20 + 0 = 81.1, rounded to 81. HIGH.
 */
export const ANSEM_VERIFIED = {
  wallet: "GV6UUmNxz2RpKxmNAPadYKb7uQpszwqQAu3qLJxVdC52",
  name: "Ansem",
  mint: ANSEM_MINT,
  tokenSymbol: "ANSEM",
  soldAmount: 87_500_000,
  soldStart: "2026-11-24T08:57:00Z",
  soldEnd: "2026-11-24T10:08:00Z",
  soldSol: 21_520,
  soldUsd: 1_500_000,
  pctOfHoldingSold: 100,
  priceOpen0800: 0.03671,
  priceClose0800: 0.01962,
  priceFallPct1h: 46.6,
  coinsExited: 124,
  burstStart: "2026-11-24T08:34:00Z",
  holdDays: 161,
  d: 1,
  f: 46.6,
  b: 1,
  h: 0,
  score: 81,
} as const;
