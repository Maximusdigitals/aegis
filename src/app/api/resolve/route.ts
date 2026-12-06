// Server resolve: find a coin's pools from its mint with the Demo
// key. The key comes from the environment and is never printed or
// sent to the client.
import { NextResponse } from "next/server";
import { tokenPools } from "../../../lib/coingecko";

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as { mint?: string };
    if (!body.mint || typeof body.mint !== "string") {
      return NextResponse.json({ error: "mint is required" }, { status: 400 });
    }
    const key = process.env.COINGECKO_API_KEY ?? null;
    const pools = await tokenPools({ key }, body.mint);
    if (pools.length === 0) {
      return NextResponse.json(
        { error: "No pool found for that mint." },
        { status: 404 }
      );
    }
    return NextResponse.json({ mint: body.mint, pool: pools[0], pools });
  } catch (e) {
    const message =
      e instanceof Error ? e.message : "Could not find the coin.";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
