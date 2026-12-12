const DEMAND_CLUSTERS = [
  { specialty: "Hidráulica e infiltração", demandIndex: 92, avgTicket: 280, window: "Imediato / 48h" },
  { specialty: "Elétrica e disjuntores", demandIndex: 87, avgTicket: 320, window: "Esta semana" },
  { specialty: "Reforma e acabamento", demandIndex: 84, avgTicket: 850, window: "Próximos 7 dias" },
  { specialty: "Pintura e fachada", demandIndex: 78, avgTicket: 540, window: "Próximos 10 dias" },
  { specialty: "Alvenaria e reparos gerais", demandIndex: 75, avgTicket: 420, window: "Esta semana" },
];

export function forecastOpportunities(input = {}) {
  const city = String(input.city || "Pouso Alegre").trim() || "Pouso Alegre";
  const uf = String(input.uf || "MG").trim() || "MG";
  const focus = String(input.serviceSummary || input.specialty || "").toLowerCase();

  const ranked = DEMAND_CLUSTERS.map((item) => {
    const boost = focus && item.specialty.toLowerCase().includes(focus.split(" ")[0]) ? 6 : 0;
    const score = Math.min(99, item.demandIndex + boost);
    const platformFee = Math.round(item.avgTicket * 0.1);
    const providerPayout = item.avgTicket - platformFee;
    return {
      ...item,
      demandScore: score,
      platformFeeRate: 0.1,
      providerPayoutRate: 0.9,
      platformFee,
      providerPayout,
    };
  }).sort((a, b) => b.demandScore - a.demandScore);

  return {
    city,
    uf,
    generatedAt: new Date().toISOString(),
    opportunities: ranked,
  };
}
