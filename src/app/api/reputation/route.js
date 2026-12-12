import { NextResponse } from "next/server";
import { consolidateReputationAndLedger } from "@/lib/reputationLedgerEngine";
import { persistReputationReview } from "@/lib/supabasePhase3Store";

export async function POST(req) {
  try {
    const body = await req.json().catch(() => ({}));
    const reputation = consolidateReputationAndLedger(body);
    const storage = await persistReputationReview(reputation, body);
    return NextResponse.json({ ok: true, reputation, storage });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err?.message || "Erro ao consolidar reputação e histórico" },
      { status: 500 }
    );
  }
}
