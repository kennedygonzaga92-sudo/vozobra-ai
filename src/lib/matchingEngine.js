const PROVIDERS_BASE = [
  { id: "prov-1", name: "Pousopro Construcao", specialties: ["alvenaria", "reforma", "cozinha", "hidraulica"], city: "Pouso Alegre", uf: "MG", neighborhoods: ["Jardim Sao Joao", "Centro", "Sao Carlos"], availability: "esta semana", dailyRate: 220, rating: 4.9, completed: 34 },
  { id: "prov-2", name: "Estrutura e Eletrica Manul", specialties: ["eletrica", "disjuntor", "reforma", "predial"], city: "Pouso Alegre", uf: "MG", neighborhoods: ["Centro", "Fatima", "Jardim Sao Joao"], availability: "imediata", dailyRate: 340, rating: 4.8, completed: 27 },
  { id: "prov-3", name: "Acabamento e Pintura Nova Vale", specialties: ["pintura", "reboco", "piso", "reforma"], city: "Pouso Alegre", uf: "MG", neighborhoods: ["Sao Carlos", "Centro", "Boa Vista"], availability: "daqui a pouco", dailyRate: 210, rating: 4.7, completed: 19 }
];

function norm(v) {
  return String(v || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
}

export function matchProviders(pedido = {}) {
  const city = norm(pedido.city);
  const uf = String(pedido.uf || "").trim().toUpperCase();
  const summary = norm(pedido.serviceSummary || pedido.description || "");
  const budget = Number(pedido.clientAmount || 0);
  const windowAvail = norm(pedido.availability || "esta semana");

  return PROVIDERS_BASE.map((prov) => {
    let score = 20;
    const reasons = [];
    if (uf && prov.uf === uf) { score += 15; reasons.push("mesma UF"); }
    if (city && norm(prov.city).includes(city)) { score += 25; reasons.push("atende a cidade"); }
    if (summary && prov.specialties.some((sp) => summary.includes(norm(sp)))) {
      score += 20;
      reasons.push("especialidade aderente");
    }
    if (windowAvail && norm(prov.availability).includes(windowAvail)) {
      score += 10;
      reasons.push("disponibilidade compativel");
    }
    if (budget >= prov.dailyRate * 0.8) { score += 10; reasons.push("faixa de valor compativel"); }
    score += Math.round((prov.rating / 5) * 15);
    reasons.push(`avaliacao ${prov.rating} (${prov.completed} entregas)`);
    return { ...prov, score, reasons };
  }).sort((a, b) => b.score - a.score);
}
