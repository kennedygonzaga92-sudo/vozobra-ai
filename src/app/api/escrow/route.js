import { NextResponse } from "next/server";
import { calculateEscrowMilestones } from "@/lib/escrowEngine";
import { persistEscrowSnapshot } from "@/lib/supabasePhase3Store";

export async function POST(req) {
  try {
    const body = await req.json();
    const escrow = calculateEscrowMilestones(body || {});
    const storage = await persistEscrowSnapshot(escrow);
    return NextResponse.json({ ok: true, escrow, storage });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: String(err?.message || "Erro ao calcular custódia") },
      { status: 400 }
    );
  }
}
