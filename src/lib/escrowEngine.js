const MILESTONES = [
  { key: "reserva_custodia", label: "Reserva em custódia", share: 0.0, status: "aguardando_inicio" },
  { key: "inicio_obra", label: "Início do serviço no local", share: 0.3, status: "em_andamento" },
  { key: "entrega_parcial", label: "Marco intermediário validado", share: 0.4, status: "em_execucao" },
  { key: "conclusao_aprovada", label: "Entrega final aprovada pelo cliente", share: 0.3, status: "concluido_liberado" },
];

export function calculateEscrowAndPayout(input = {}) {
  const grossAmount = Math.max(0, Number(input.amount ?? input.clientAmount ?? input.counterOffer ?? 0));
  const platformFeeRate = 0.1;
  const providerPayoutRate = 0.9;
  const platformFee = Math.round(grossAmount * platformFeeRate);
  const netProviderTotal = grossAmount - platformFee;

  const currentStage = String(input.stage || "reserva_custodia");
  const idx = MILESTONES.findIndex((m) => m.key === currentStage);
  const activeIndex = idx >= 0 ? idx : 0;

  let releasedShare = 0;
  for (let i = 1; i <= activeIndex; i += 1) {
    releasedShare += MILESTONES[i].share;
  }
  releasedShare = Math.min(1, Number(releasedShare.toFixed(2)));

  const releasedToProvider = Math.round(netProviderTotal * releasedShare);
  const heldInEscrow = Math.max(0, grossAmount - releasedToProvider - (activeIndex === MILESTONES.length - 1 ? platformFee : 0));

  return {
    orderId: input.orderId || null,
    grossAmount,
    platformFeeRate,
    providerPayoutRate,
    platformFee,
    netProviderTotal,
    currentStage: MILESTONES[activeIndex].key,
    currentStatus: MILESTONES[activeIndex].status,
    releasedShare,
    releasedToProvider,
    heldInEscrow,
    milestones: MILESTONES.map((m, i) => ({
      ...m,
      completed: i <= activeIndex,
      providerMilestoneNet: Math.round(netProviderTotal * m.share),
    })),
  };
}
