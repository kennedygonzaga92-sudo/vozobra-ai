import { NextResponse } from "next/server";
import { consolidateReputationAndLedger } from "@/lib/reputationLedgerEngine";

export async function POST(req) {
  try {
    const body = await req.json().catch(() => ({}));
    const reputation = consolidateReputationAndLedger(body);
    return NextResponse.json({ ok: true, reputation });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err?.message || "Erro ao consolidar reputação e histórico" },
      { status: 500 }
    );
  }
}
