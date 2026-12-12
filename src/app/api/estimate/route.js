import { NextResponse } from "next/server";
import { estimateScopeAndBudget } from "@/lib/estimateEngine";

export async function POST(req) {
  try {
    const body = await req.json().catch(() => ({}));
    const estimate = estimateScopeAndBudget(body);
    return NextResponse.json({ ok: true, estimate });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err?.message || "Erro ao calcular estimativa" },
      { status: 500 }
    );
  }
}
