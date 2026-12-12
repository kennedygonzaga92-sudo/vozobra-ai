function getSupabaseConfig() {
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

export async function persistEscrowSnapshot(escrow) {
  const cfg = getSupabaseConfig();
  if (!cfg || !escrow?.orderId) {
    return { persisted: false, reason: !cfg ? "missing_supabase_env" : "missing_order_id" };
  }

  const payload = {
    order_id: String(escrow.orderId),
    gross_amount: Number(escrow.grossAmount || 0),
    platform_fee_rate: Number(escrow.platformFeeRate ?? 0.1),
    provider_payout_rate: Number(escrow.providerPayoutRate ?? 0.9),
    platform_fee: Number(escrow.platformFee || 0),
    net_provider_total: Number(escrow.netProviderTotal || 0),
    current_stage: String(escrow.currentStage || "reserva_custodia"),
    current_status: String(escrow.currentStatus || "aguardando_inicio"),
    released_share: Number(escrow.releasedShare ?? 0),
    released_to_provider: Number(escrow.releasedToProvider || 0),
    held_in_escrow: Number(escrow.heldInEscrow || 0),
    milestones: Array.isArray(escrow.milestones) ? escrow.milestones : [],
    updated_at: new Date().toISOString(),
  };

  try {
    const res = await fetch(`${cfg.url}/rest/v1/escrow_milestones?on_conflict=order_id`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        apikey: cfg.key,
        Authorization: `Bearer ${cfg.key}`,
        Prefer: "resolution=merge-duplicates,return=minimal",
      },
      body: JSON.stringify(payload),
    });

    if (!res.ok) {
      const errText = await res.text();
      return { persisted: false, reason: `supabase_http_${res.status}`, detail: errText.slice(0, 200) };
    }
    return { persisted: true, table: "escrow_milestones" };
  } catch (err) {
    return { persisted: false, reason: "network_error", detail: String(err?.message || err) };
  }
}

export async function persistReputationReview(reputation, meta = {}) {
  const cfg = getSupabaseConfig();
  if (!cfg || !reputation) {
    return { persisted: false, reason: !cfg ? "missing_supabase_env" : "missing_reputation" };
  }

  const payload = {
    provider_id: reputation.providerId ? String(reputation.providerId) : null,
    provider_name: reputation.providerName ? String(reputation.providerName) : null,
    order_id: meta.orderId ? String(meta.orderId) : null,
    previous_rating: Number(reputation.previousRating ?? 4.7),
    new_rating: meta.newRating != null && meta.newRating !== "" ? Number(meta.newRating) : null,
    updated_rating: Number(reputation.updatedRating ?? 4.7),
    completed_jobs: Number(reputation.completedJobs ?? 0),
    disputes: Number(reputation.disputes ?? 0),
    reputation_score: Number(reputation.reputationScore ?? 80),
    gross_amount: Number(reputation.grossAmount || 0),
    platform_fee_rate: Number(reputation.platformFeeRate ?? 0.1),
    provider_payout_rate: Number(reputation.providerPayoutRate ?? 0.9),
    platform_fee: Number(reputation.platformFee || 0),
    provider_payout: Number(reputation.providerPayout || 0),
    notes: String(reputation.notes || ""),
  };

  try {
    const res = await fetch(`${cfg.url}/rest/v1/reputation_reviews`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        apikey: cfg.key,
        Authorization: `Bearer ${cfg.key}`,
        Prefer: "return=minimal",
      },
      body: JSON.stringify(payload),
    });

    if (!res.ok) {
      const errText = await res.text();
      return { persisted: false, reason: `supabase_http_${res.status}`, detail: errText.slice(0, 200) };
    }
    return { persisted: true, table: "reputation_reviews" };
  } catch (err) {
    return { persisted: false, reason: "network_error", detail: String(err?.message || err) };
  }
}
