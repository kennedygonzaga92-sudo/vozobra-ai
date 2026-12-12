import { NextResponse } from "next/server";
import { calculateEscrowAndPayout } from "@/lib/escrowEngine";

export async function POST(req) {
  try {
    const body = await req.json().catch(() => ({}));
    const escrow = calculateEscrowAndPayout(body);
    return NextResponse.json({ ok: true, escrow });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err?.message || "Erro ao calcular custódia e repasse" },
      { status: 500 }
    );
  }
}
