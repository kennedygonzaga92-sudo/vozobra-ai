import { NextResponse } from "next/server";
import { evaluateProviderReputation } from "@/lib/reputationLedgerEngine";
import { persistReputationReview } from "@/lib/supabasePhase3Store";

export async function POST(req) {
  try {
    const body = await req.json();
    const reputation = evaluateProviderReputation(body || {});
    const storage = await persistReputationReview(reputation, body || {});
    return NextResponse.json({ ok: true, reputation, storage });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: String(err?.message || "Erro ao avaliar reputação") },
      { status: 400 }
    );
  }
}
