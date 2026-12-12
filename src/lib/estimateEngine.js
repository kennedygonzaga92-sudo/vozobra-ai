const SERVICE_PROFILES = [
  { key: "reforma", label: "Reforma geral", baseRate: 280, days: 3, steps: ["Vistoria e proteção de áreas", "Execução estrutural/acabamento", "Limpeza final e entrega"] },
  { key: "alvenaria", label: "Alvenaria e estrutura", baseRate: 250, days: 2, steps: ["Marcação e preparo da base", "Assentamento e nivelamento", "Arremate e conferência"] },
  { key: "hidraulica", label: "Serviço hidráulico", baseRate: 210, days: 1, steps: ["Fechamento de registro e diagnóstico", "Substituição/vedação de pontos", "Teste de estanqueidade"] },
  { key: "eletrica", label: "Serviço elétrico", baseRate: 230, days: 1, steps: ["Desenergização e teste de circuito", "Instalação/correção de fiação/quadro", "Teste de carga e segurança"] },
  { key: "pintura", label: "Pintura e acabamento", baseRate: 190, days: 2, steps: ["Preparação, lixamento e massa", "Aplicação de selador e demãos", "Retoque fino e limpeza"] },
  { key: "piso", label: "Piso e revestimento", baseRate: 240, days: 2, steps: ["Regularização e esquadro", "Assentamento de peças e espaçadores", "Rejuntamento e limpeza"] },
];

export function estimateScopeAndBudget(input = {}) {
  const summary = String(input.serviceSummary || input.description || "").toLowerCase();
  const matched = SERVICE_PROFILES.find((p) => summary.includes(p.key)) || {
    key: "geral",
    label: "Reparo e manutenção predial",
    baseRate: 200,
    days: 1,
    steps: ["Avaliação do problema no local", "Execução do reparo técnico", "Validação funcional com o cliente"],
  };

  const urgency = String(input.availability || "").toLowerCase();
  const urgencyMultiplier = urgency.includes("imediata")
    ? 1.2
    : urgency.includes("hoje") || urgency.includes("semana")
      ? 1.08
      : 1.0;

  const rawSuggested =
    Number(input.clientAmount) > 0
      ? Number(input.clientAmount)
      : Math.round(matched.baseRate * matched.days * urgencyMultiplier);

  const minAmount = Math.max(120, Math.round(rawSuggested * 0.85));
  const maxAmount = Math.max(minAmount + 50, Math.round(rawSuggested * 1.25));
  const platformFee = Math.round(rawSuggested * 0.1);
  const providerPayout = rawSuggested - platformFee;

  return {
    category: matched.label,
    estimatedDays: matched.days,
    estimatedHours: matched.days * 6,
    city: input.city || "Pouso Alegre",
    uf: input.uf || "MG",
    minAmount,
    suggestedAmount: rawSuggested,
    maxAmount,
    platformFeeRate: 0.1,
    providerPayoutRate: 0.9,
    platformFee,
    providerPayout,
    scopeSteps: matched.steps,
  };
}
