// Real Solana use: every scored wallet can be saved as a public
// record on Solana devnet.
//
// DEVNET ONLY. Never mainnet. The memo sender is a devnet-only test
// keypair generated on the device and kept in localStorage. It holds
// devnet SOL only, never real money. The secret key is never printed,
// never sent anywhere except to sign the memo transaction, and never
// committed (it lives only in the browser's localStorage, never in a
// file).
//
// A memo transaction is a public receipt, not a payment: it records
// that a wallet was scored, with the pattern score, on devnet, with
// a link anyone can check in the Solana Explorer. No real money moves.
//
// Honest limit: the public devnet faucet has been closed since
// 1 Dec 2026, so a fresh device keypair usually cannot fund itself
// with an airdrop. When the sender has no devnet SOL, the app says
// so plainly and shows the address to fund, instead of pretending
// the record was written.

import {
  Connection,
  Keypair,
  PublicKey,
  Transaction,
  TransactionInstruction,
  clusterApiUrl,
  LAMPORTS_PER_SOL,
} from "@solana/web3.js";
import type { Level } from "./score";

export type WalletReport = {
  mint: string;
  symbol: string;
  wallet: string;
  score: number | null;
  level: Level | null;
};

export const DEVNET_RPC = clusterApiUrl("devnet");
export const MEMO_PROGRAM_ID = new PublicKey(
  "MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr"
);

const SENDER_KEY = "aegis-devnet-sender-v1";
const RPC_TIMEOUT_MS = 25000;
/** One memo costs about 0.000005 SOL. Keep a small buffer. */
const MIN_BALANCE = 0.001 * LAMPORTS_PER_SOL;

let connection: Connection | null = null;

export function getConnection(): Connection {
  if (!connection) connection = new Connection(DEVNET_RPC, "confirmed");
  return connection;
}

export function explorerTxUrl(signature: string): string {
  return `https://explorer.solana.com/tx/${signature}?cluster=devnet`;
}

/** Memo text for a scored wallet. Short on purpose: memos are public. */
export function buildMemo(report: WalletReport): string {
  const score = report.score === null ? "na" : String(report.score);
  const level = report.level ?? "UNKNOWN";
  return (
    `aegis:v1:mint=${report.mint}` +
    `:wallet=${report.wallet}:token=${report.symbol}:score=${score}:level=${level}`
  );
}

/** The devnet-only test keypair that signs memo transactions. */
export function getSenderKeypair(): Keypair {
  if (typeof window === "undefined") throw new Error("No browser storage.");
  try {
    const raw = window.localStorage.getItem(SENDER_KEY);
    if (raw) {
      const arr = JSON.parse(raw) as number[];
      if (Array.isArray(arr) && arr.length === 64) {
        return Keypair.fromSecretKey(Uint8Array.from(arr));
      }
    }
  } catch {
    // Corrupt entry. Fall through and generate a fresh one.
  }
  const kp = Keypair.generate();
  try {
    window.localStorage.setItem(
      SENDER_KEY,
      JSON.stringify(Array.from(kp.secretKey))
    );
  } catch {
    // Storage blocked. The keypair still works for this session.
  }
  return kp;
}

export function getSenderAddress(): string | null {
  try {
    return getSenderKeypair().publicKey.toBase58();
  } catch {
    return null;
  }
}

function withTimeout<T>(p: Promise<T>, label: string): Promise<T> {
  return Promise.race([
    p,
    new Promise<T>((_, reject) =>
      setTimeout(() => reject(new Error(`${label} timed out.`)), RPC_TIMEOUT_MS)
    ),
  ]);
}

/** Devnet SOL balance of the memo sender, in SOL. */
export async function senderBalanceSol(): Promise<number> {
  const conn = getConnection();
  const sender = getSenderKeypair();
  const lamports = await withTimeout(
    conn.getBalance(sender.publicKey),
    "Checking devnet balance"
  );
  return lamports / LAMPORTS_PER_SOL;
}

export type MemoResult = { signature: string; memo: string };

export class NeedsFundsError extends Error {
  address: string;
  constructor(address: string) {
    super(
      "No devnet SOL to pay the record fee. Send a little devnet SOL to this address, then try again."
    );
    this.address = address;
  }
}

/**
 * Write one scored wallet to Solana devnet as a memo. Throws on any
 * failure; the caller records the failure honestly and never pretends
 * the record exists.
 */
export async function sendScoreMemo(report: WalletReport): Promise<MemoResult> {
  const memo = buildMemo(report);
  const conn = getConnection();
  const sender = getSenderKeypair();
  const balance = await withTimeout(
    conn.getBalance(sender.publicKey),
    "Checking devnet balance"
  );
  if (balance < MIN_BALANCE) {
    // The public faucet is closed, so a top-up is not automatic.
    // Try once anyway, then give the honest error with the address.
    try {
      const sig = await withTimeout(
        conn.requestAirdrop(sender.publicKey, LAMPORTS_PER_SOL),
        "Devnet airdrop"
      );
      await withTimeout(
        conn.confirmTransaction(sig, "confirmed"),
        "Confirming airdrop"
      );
    } catch {
      throw new NeedsFundsError(sender.publicKey.toBase58());
    }
    const after = await withTimeout(
      conn.getBalance(sender.publicKey),
      "Checking devnet balance"
    );
    if (after < MIN_BALANCE) {
      throw new NeedsFundsError(sender.publicKey.toBase58());
    }
  }
  const tx = new Transaction().add(
    new TransactionInstruction({
      keys: [{ pubkey: sender.publicKey, isSigner: true, isWritable: false }],
      programId: MEMO_PROGRAM_ID,
      data: Buffer.from(memo, "utf-8"),
    })
  );
  tx.feePayer = sender.publicKey;
  const { blockhash } = await withTimeout(
    conn.getLatestBlockhash("confirmed"),
    "Getting devnet blockhash"
  );
  tx.recentBlockhash = blockhash;
  tx.sign(sender);
  const signature = await withTimeout(
    conn.sendRawTransaction(tx.serialize()),
    "Sending memo"
  );
  await withTimeout(
    conn.confirmTransaction(signature, "confirmed"),
    "Confirming memo"
  );
  return { signature, memo };
}

/** Short address for display, e.g. GCa6...mL5g. */
export function shortAddress(address: string): string {
  if (address.length <= 8) return address;
  return `${address.slice(0, 4)}...${address.slice(-4)}`;
}
