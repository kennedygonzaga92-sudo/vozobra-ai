import { NextResponse } from "next/server";
import { calculateEscrowAndPayout } from "@/lib/escrowEngine";
import { persistEscrowSnapshot } from "@/lib/supabasePhase3Store";

export async function POST(req) {
  try {
    const body = await req.json().catch(() => ({}));
    const escrow = calculateEscrowAndPayout(body);
    const storage = await persistEscrowSnapshot(escrow);
    return NextResponse.json({ ok: true, escrow, storage });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err?.message || "Erro ao calcular custódia e repasse" },
      { status: 500 }
    );
  }
}
