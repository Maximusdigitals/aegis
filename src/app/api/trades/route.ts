// Server trades: one poll of the pool trades feed (up to 300
// trades) with the Demo key. The key comes from the environment and
// is never printed or sent to the client.
import { NextResponse } from "next/server";
import { poolTrades } from "../../../lib/coingecko";

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as { pool?: string };
    if (!body.pool || typeof body.pool !== "string") {
      return NextResponse.json({ error: "pool is required" }, { status: 400 });
    }
    const key = process.env.COINGECKO_API_KEY ?? null;
    const trades = await poolTrades({ key }, body.pool);
    return NextResponse.json(trades);
  } catch (e) {
    const message =
      e instanceof Error ? e.message : "Could not get the trades.";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
