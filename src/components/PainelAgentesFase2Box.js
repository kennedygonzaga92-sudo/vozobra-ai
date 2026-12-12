"use client";

import { useEffect, useState } from "react";

function formatBRL(v) {
  return Number(v || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

export default function PainelAgentesFase2Box({ pedido = {}, selectedProvider = null }) {
  const [negotiation, setNegotiation] = useState(null);
  const [trust, setTrust] = useState(null);
  const [opportunities, setOpportunities] = useState([]);

  useEffect(() => {
    let active = true;
    const payload = {
      city: pedido?.city || "Pouso Alegre",
      uf: pedido?.uf || "MG",
      serviceSummary: pedido?.serviceSummary || pedido?.description || "reforma cozinha e hidraulica",
      clientOffer: Number(pedido?.clientAmount || 450),
      clientAmount: Number(pedido?.clientAmount || 450),
      providerRate: Number(selectedProvider?.dailyRate || 500),
      dailyRate: Number(selectedProvider?.dailyRate || 500),
    };

    async function loadAll() {
      try {
        const [negRes, trustRes, oppRes] = await Promise.all([
          fetch("/api/negotiate", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) }),
          fetch("/api/trust", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) }),
          fetch("/api/opportunities", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) }),
        ]);
        const [negData, trustData, oppData] = await Promise.all([negRes.json(), trustRes.json(), oppRes.json()]);
        if (!active) return;
        if (negData?.ok) setNegotiation(negData.negotiation);
        if (trustData?.ok) setTrust(trustData.trust);
        if (oppData?.ok) setOpportunities(oppData.opportunities || []);
      } catch {
        // mantém estado anterior em caso de falha transitória
      }
    }

    loadAll();
    return () => {
      active = false;
    };
  }, [pedido?.city, pedido?.uf, pedido?.serviceSummary, pedido?.clientAmount, selectedProvider?.id, selectedProvider?.dailyRate]);

  if (!negotiation && !trust && opportunities.length === 0) return null;

  return (
    <section className="rounded-2xl border border-slate-800 bg-[#0d1424] p-5 space-y-4">
      <div className="border-b border-slate-800/80 pb-3">
        <h3 className="text-base font-bold text-white">
          Negociação, Confiança e Radar de Oportunidades • {pedido?.city || "Pouso Alegre"}/{pedido?.uf || "MG"}
        </h3>
        <p className="text-xs text-slate-400">
          Simulação em tempo real com taxa de 10% da plataforma e repasse líquido de 90% ao prestador.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
        {negotiation && (
          <div className="rounded-xl border border-slate-800 bg-[#11192d] p-4 space-y-2">
            <div className="font-bold text-amber-300">Agente de Negociação Comercial</div>
            <div className="text-slate-200">
              Contraproposta sugerida: <strong>{formatBRL(negotiation.counterOffer)}</strong> (status: {negotiation.status})
            </div>
            <div className="text-slate-300">
              Taxa (10%): <strong>{formatBRL(negotiation.platformFee)}</strong> • Líquido (90%):{" "}
              <strong className="text-emerald-300">{formatBRL(negotiation.providerPayout)}</strong>
            </div>
            <p className="text-slate-400">{negotiation.summary}</p>
          </div>
        )}

        {trust && (
          <div className="rounded-xl border border-slate-800 bg-[#11192d] p-4 space-y-2">
            <div className="font-bold text-emerald-300">
              Agente Antifraude e Reputação • {trust.trustScore}/100
            </div>
            <div className="text-slate-200">
              Selo: <strong>{trust.badge}</strong> ({trust.level})
            </div>
            <ul className="space-y-1 text-slate-300 list-disc pl-4">
              {(trust.checks || []).slice(0, 3).map((chk, idx) => (
                <li key={idx}>{chk}</li>
              ))}
            </ul>
          </div>
        )}
      </div>

      {opportunities.length > 0 && (
        <div className="rounded-xl border border-slate-800 bg-[#11192d] p-4 space-y-2">
          <div className="text-xs font-bold text-white">Radar Preditivo de Demanda na Praça</div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
            {opportunities.slice(0, 3).map((opp, idx) => (
              <div key={idx} className="rounded-lg border border-slate-800 bg-[#0d1424] p-3">
                <div className="font-semibold text-amber-300">{opp.specialty}</div>
                <div className="text-slate-300 mt-1">
                  Score {opp.demandScore} • Ticket {formatBRL(opp.avgTicket)}
                </div>
                <div className="text-emerald-300 mt-0.5">
                  Líquido (90%): {formatBRL(opp.providerPayout)} ({opp.window})
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
