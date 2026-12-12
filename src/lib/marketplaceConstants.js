export const PLATFORM_FEE_RATE = 0.1;
export const PROVIDER_PAYOUT_RATE = 0.9;

export function formatBRL(value) {
  return Number(value || 0).toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
  });
}

export function calculateSplit1090(grossAmount) {
  const gross = Math.max(0, Number(grossAmount || 0));
  const platformFee = Math.round(gross * PLATFORM_FEE_RATE);
  const providerPayout = gross - platformFee;
  return {
    grossAmount: gross,
    platformFeeRate: PLATFORM_FEE_RATE,
    providerPayoutRate: PROVIDER_PAYOUT_RATE,
    platformFee,
    providerPayout,
  };
}
