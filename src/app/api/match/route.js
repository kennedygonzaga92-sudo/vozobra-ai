import { NextResponse } from "next/server";
import { matchProviders } from "@/lib/matchingEngine";

export async function POST(req) {
  try {
    const body = await req.json();
    const matches = matchProviders(body || {});
    return NextResponse.json({ matches });
  } catch (err) {
    const detail = err instanceof Error ? err.message : "Falha ao calcular match";
    return NextResponse.json({ error: detail }, { status: 500 });
  }
}
