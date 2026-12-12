export function evaluateNegotiation(input = {}) {
  const clientOffer = Math.max(0, Number(input.clientOffer ?? input.clientAmount ?? 0));
  const providerRate = Math.max(120, Number(input.providerRate ?? input.dailyRate ?? 220));
  const minNetPayout = Math.max(100, Number(input.minNetPayout ?? Math.round(providerRate * 0.75)));

  const currentFee = Math.round(clientOffer * 0.1);
  const currentNet = clientOffer - currentFee;

  // Valor mínimo bruto necessário para que 90% cubra o piso líquido do prestador
  const minGrossForProvider = Math.ceil(minNetPayout / 0.9);
  const counterOffer =
    clientOffer <= 0
      ? providerRate
      : currentNet < minNetPayout
        ? Math.max(minGrossForProvider, Math.round((clientOffer + providerRate) / 2))
        : Math.max(clientOffer, Math.min(providerRate, Math.round((clientOffer + providerRate) / 2)));

  const platformFee = Math.round(counterOffer * 0.1);
  const providerPayout = counterOffer - platformFee;

  const status =
    clientOffer >= minGrossForProvider && clientOffer >= providerRate * 0.9
      ? "aprovacao_direta"
      : currentNet >= minNetPayout
        ? "margem_ajustavel"
        : "contraproposta_necessaria";

  return {
    status,
    clientOffer,
    providerRate,
    counterOffer,
    platformFeeRate: 0.1,
    providerPayoutRate: 0.9,
    platformFee,
    providerPayout,
    minNetPayout,
    summary:
      status === "aprovacao_direta"
        ? "Proposta dentro da faixa esperada para o prestador e para o repasse de 90%."
        : status === "margem_ajustavel"
          ? "Valor aceitável com ajuste leve; mantém o repasse líquido saudável ao prestador."
          : "Oferta abaixo do piso líquido do prestador; contraproposta sugerida para manter 90% viável.",
  };
}
