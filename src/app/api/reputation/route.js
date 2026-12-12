import { NextResponse } from "next/server";
import { consolidateReputationAndLedger } from "@/lib/reputationLedgerEngine";
import { persistReputationReview } from "@/lib/supabasePhase3Store";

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
    const providerId = (searchParams.get("providerId") || "").trim();
    if (!providerId) {
      return NextResponse.json({ ok: false, error: "providerId é obrigatório" }, { status: 400 });
    }

    const cfg = getSupabaseReadConfig();
    if (!cfg) {
      return NextResponse.json({ ok: true, count: 0, averageRating: null, reason: "missing_supabase_env" });
    }

    const res = await fetch(
      `${cfg.url}/rest/v1/reputation_reviews?provider_id=eq.${encodeURIComponent(providerId)}&select=new_rating,updated_rating,reputation_score,created_at&order=created_at.desc`,
      {
        headers: {
          apikey: cfg.key,
          Authorization: `Bearer ${cfg.key}`,
        },
      }
    );

    if (!res.ok) {
      return NextResponse.json({ ok: true, count: 0, averageRating: null, reason: `supabase_http_${res.status}` });
    }

    const rows = await res.json();
    const list = Array.isArray(rows) ? rows : [];
    const rated = list.map((r) => Number(r.new_rating ?? r.updated_rating)).filter((n) => Number.isFinite(n));
    const averageRating =
      rated.length > 0 ? Number((rated.reduce((acc, v) => acc + v, 0) / rated.length).toFixed(2)) : null;

    return NextResponse.json({
      ok: true,
      providerId,
      count: list.length,
      averageRating,
      latestScore: list[0]?.reputation_score ?? null,
    });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err?.message || "Erro ao consultar reputação do prestador" },
      { status: 500 }
    );
  }
}

export async function POST(req) {
  try {
    const body = await req.json().catch(() => ({}));
    if (body?.amount != null && (!Number.isFinite(Number(body.amount)) || Number(body.amount) < 0)) {
      return NextResponse.json({ ok: false, error: "amount inválido" }, { status: 400 });
    }
    if (body?.newRating != null && body?.newRating !== "") {
      const nr = Number(body.newRating);
      if (!Number.isFinite(nr) || nr < 1 || nr > 5) {
        return NextResponse.json({ ok: false, error: "newRating deve estar entre 1 e 5" }, { status: 400 });
      }
    }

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
