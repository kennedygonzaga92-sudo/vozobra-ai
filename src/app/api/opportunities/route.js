import { NextResponse } from "next/server";
import { forecastOpportunities } from "@/lib/opportunityEngine";

export async function POST(req) {
  try {
    const body = await req.json().catch(() => ({}));
    const result = forecastOpportunities(body);
    return NextResponse.json({ ok: true, ...result });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err?.message || "Erro ao gerar radar de oportunidades" },
      { status: 500 }
    );
  }
}
