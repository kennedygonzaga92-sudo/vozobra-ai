import { NextResponse } from "next/server";
import { calculateEscrowAndPayout } from "@/lib/escrowEngine";
import { persistEscrowSnapshot } from "@/lib/supabasePhase3Store";

function getSupabaseReadConfig() {
  const url = (process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || "").trim();
  const key = (
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.SUPABASE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    ""
  ).trim();
  if (!url || !key) return null;
  return { url: url.replace(/\/+$/, ""), key };
}

export async function GET(req) {
  try {
    const { searchParams } = new URL(req.url);
    const orderId = (searchParams.get("orderId") || "").trim();
    if (!orderId) {
      return NextResponse.json({ ok: false, error: "orderId é obrigatório" }, { status: 400 });
    }

    const cfg = getSupabaseReadConfig();
    if (!cfg) {
      return NextResponse.json({ ok: true, found: false, reason: "missing_supabase_env" });
    }

    const res = await fetch(
      `${cfg.url}/rest/v1/escrow_milestones?order_id=eq.${encodeURIComponent(orderId)}&select=*&limit=1`,
      {
        headers: {
          apikey: cfg.key,
          Authorization: `Bearer ${cfg.key}`,
        },
      }
    );

    if (!res.ok) {
      return NextResponse.json({ ok: true, found: false, reason: `supabase_http_${res.status}` });
    }

    const rows = await res.json();
    const row = Array.isArray(rows) && rows.length > 0 ? rows[0] : null;
    return NextResponse.json({ ok: true, found: Boolean(row), record: row });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err?.message || "Erro ao consultar custódia" },
      { status: 500 }
    );
  }
}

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
