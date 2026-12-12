import { NextResponse } from "next/server";
import { evaluateTrustAndReputation } from "@/lib/trustEngine";

export async function POST(req) {
  try {
    const body = await req.json().catch(() => ({}));
    const trust = evaluateTrustAndReputation(body);
    return NextResponse.json({ ok: true, trust });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err?.message || "Erro na avaliação de confiança" },
      { status: 500 }
    );
  }
}
