import { NextResponse } from "next/server";
import { evaluateNegotiation } from "@/lib/negotiationEngine";

export async function POST(req) {
  try {
    const body = await req.json().catch(() => ({}));
    const negotiation = evaluateNegotiation(body);
    return NextResponse.json({ ok: true, negotiation });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err?.message || "Erro na negociação comercial" },
      { status: 500 }
    );
  }
}
