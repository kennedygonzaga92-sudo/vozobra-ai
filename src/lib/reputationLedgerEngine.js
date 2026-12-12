export function consolidateReputationAndLedger(input = {}) {
  const previousRating = Math.max(1, Math.min(5, Number(input.currentRating ?? 4.7)));
  const completedJobs = Math.max(0, Number(input.completedJobs ?? 0));
  const disputes = Math.max(0, Number(input.disputes ?? 0));
  const newRating = input.newRating !== undefined && input.newRating !== null && input.newRating !== ""
    ? Math.max(1, Math.min(5, Number(input.newRating)))
    : null;

  const totalReviews = completedJobs + (newRating !== null ? 1 : 0);
  const updatedRating =
    newRating !== null
      ? totalReviews > 1
        ? Number((((previousRating * completedJobs) + newRating) / totalReviews).toFixed(2))
        : Number(newRating.toFixed(2))
      : Number(previousRating.toFixed(2));

  const grossAmount = Math.max(0, Number(input.amount ?? input.clientAmount ?? 0));
  const platformFee = Math.round(grossAmount * 0.1);
  const providerPayout = grossAmount - platformFee;

  const reputationScore = Math.max(
    0,
    Math.min(100, Math.round((updatedRating / 5) * 80 + Math.min(15, completedJobs * 2) - disputes * 15))
  );

  return {
    providerId: input.providerId || null,
    providerName: input.providerName || null,
    previousRating,
    updatedRating,
    completedJobs: completedJobs + (newRating !== null ? 1 : 0),
    disputes,
    reputationScore,
    platformFeeRate: 0.1,
    providerPayoutRate: 0.9,
    grossAmount,
    platformFee,
    providerPayout,
    notes: String(input.notes || "").trim(),
  };
}
