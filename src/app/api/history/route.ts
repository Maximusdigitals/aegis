// Server history: one public Solana RPC call,
// getSignaturesForAddress, capped at 20 signatures, for a wallet's
// recent onchain activity. Best effort only: it counts recent
// activity for the top wallets, it does not decide the score. The
// public RPC rate limits getTransaction to about 9 per batch and
// blocks getTokenLargestAccounts outright, so this route never calls
// either of those.
import { NextResponse } from "next/server";

const RPC = "https://api.mainnet-beta.solana.com";

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as { address?: string };
    if (!body.address || typeof body.address !== "string") {
      return NextResponse.json(
        { error: "address is required" },
        { status: 400 }
      );
    }
    const res = await fetch(RPC, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: 1,
        method: "getSignaturesForAddress",
        params: [body.address, { limit: 20 }],
      }),
      signal: AbortSignal.timeout(12000),
    });
    if (!res.ok) return NextResponse.json({ signatures: 0 });
    const data = (await res.json()) as {
      result?: Array<unknown>;
      error?: { message?: string };
    };
    if (data.error || !Array.isArray(data.result)) {
      return NextResponse.json({ signatures: 0 });
    }
    return NextResponse.json({ signatures: data.result.length });
  } catch {
    return NextResponse.json({ signatures: 0 });
  }
}
