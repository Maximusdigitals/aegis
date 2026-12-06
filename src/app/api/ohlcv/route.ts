// Server OHLCV: hourly candles for a pool with the Demo key, for
// the price move after a sell. The key comes from the environment
// and is never printed or sent to the client.
import { NextResponse } from "next/server";
import { poolOhlcvHour } from "../../../lib/coingecko";

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as { pool?: string; limit?: number };
    if (!body.pool || typeof body.pool !== "string") {
      return NextResponse.json({ error: "pool is required" }, { status: 400 });
    }
    const key = process.env.COINGECKO_API_KEY ?? null;
    const candles = await poolOhlcvHour(
      { key },
      body.pool,
      typeof body.limit === "number" ? body.limit : 48
    );
    return NextResponse.json(candles ?? []);
  } catch (e) {
    const message =
      e instanceof Error ? e.message : "Could not get the prices.";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
