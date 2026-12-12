export function evaluateTrustAndReputation(input = {}) {
  let score = 70;
  const flags = [];
  const checks = [];

  const summary = String(input.serviceSummary || input.description || "").trim();
  const amount = Number(input.clientAmount || 0);
  const completedJobs = Number(input.completedJobs ?? 0);
  const disputes = Number(input.disputes ?? 0);
  const rating = Number(input.rating ?? 4.7);

  if (summary.length >= 12) {
    score += 8;
    checks.push("Descrição de escopo detalhada");
  } else {
    score -= 10;
    flags.push("Descrição do serviço muito curta");
  }

  if (input.city && input.uf) {
    score += 6;
    checks.push("Localização informada (cidade/UF)");
  } else {
    score -= 8;
    flags.push("Cidade ou UF ausente");
  }

  if (amount > 0 && amount <= 15000) {
    score += 6;
    checks.push("Valor compatível com operação padrão em custódia");
  } else if (amount > 15000) {
    score -= 12;
    flags.push("Valor elevado: recomenda-se conferência reforçada");
  }

  if (completedJobs > 0) {
    score += Math.min(10, completedJobs * 2);
    checks.push(`${completedJobs} serviço(s) concluído(s) no histórico`);
  }

  if (rating >= 4.5) {
    score += 4;
    checks.push(`Avaliação média positiva (${rating.toFixed(1)})`);
  }

  if (disputes > 0) {
    score -= disputes * 15;
    flags.push(`${disputes} ocorrência(s) em disputa/cancelamento`);
  }

  const finalScore = Math.max(0, Math.min(100, Math.round(score)));
  const level = finalScore >= 80 ? "alta_confianca" : finalScore >= 55 ? "atencao_moderada" : "risco_elevado";
  const badge =
    level === "alta_confianca"
      ? "Selo Verificado VozObra"
      : level === "atencao_moderada"
        ? "Análise Padrão em Custódia"
        : "Revisão Manual Recomendada";

  return {
    trustScore: finalScore,
    level,
    badge,
    platformFeeRate: 0.1,
    providerPayoutRate: 0.9,
    checks,
    flags,
  };
}
