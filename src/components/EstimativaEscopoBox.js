"use client";

import { useEffect, useState } from "react";

function formatBRL(v) {
  return Number(v || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

export default function EstimativaEscopoBox({ pedido = {}, onApplyAmount }) {
  const [estimate, setEstimate] = useState(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let active = true;
    async function run() {
      setLoading(true);
      try {
        const res = await fetch("/api/estimate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(pedido),
        });
        const data = await res.json();
        if (active && data?.ok && data.estimate) {
          setEstimate(data.estimate);
        }
      } catch {
        if (active) setEstimate(null);
      } finally {
        if (active) setLoading(false);
      }
    }
    run();
    return () => {
      active = false;
    };
  }, [pedido?.city, pedido?.uf, pedido?.serviceSummary, pedido?.clientAmount, pedido?.availability]);

  if (loading && !estimate) {
    return (
      <div className="rounded-2xl border border-slate-800 bg-[#0d1424] p-4 text-xs text-slate-400">
        Calculando estimativa de escopo, prazo e repasse (10% / 90%)...
      </div>
    );
  }

  if (!estimate) return null;

  return (
    <section className="rounded-2xl border border-slate-800 bg-[#0d1424] p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/80 pb-3">
        <div>
          <h3 className="text-base font-bold text-white">
            Estimativa de Escopo e Custódia • {estimate.category}
          </h3>
          <p className="text-xs text-slate-400">
            Prazo estimado: <strong className="text-slate-200">{estimate.estimatedDays} dia(s)</strong> (~{estimate.estimatedHours}h) • {estimate.city}/{estimate.uf}
          </p>
        </div>
        {typeof onApplyAmount === "function" && (
          <button
            type="button"
            onClick={() => onApplyAmount(estimate.suggestedAmount)}
            className="rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-bold text-slate-950 hover:bg-amber-400"
          >
            Usar sugestão ({formatBRL(estimate.suggestedAmount)})
          </button>
        )}
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
        <div className="rounded-xl border border-slate-800 bg-[#11192d] p-3">
          <div className="text-slate-400">Faixa de mercado</div>
          <div className="mt-1 font-bold text-white">
            {formatBRL(estimate.minAmount)} – {formatBRL(estimate.maxAmount)}
          </div>
        </div>
        <div className="rounded-xl border border-slate-800 bg-[#11192d] p-3">
          <div className="text-slate-400">Valor sugerido</div>
          <div className="mt-1 font-bold text-amber-300">{formatBRL(estimate.suggestedAmount)}</div>
        </div>
        <div className="rounded-xl border border-slate-800 bg-[#11192d] p-3">
          <div className="text-slate-400">Taxa plataforma (10%)</div>
          <div className="mt-1 font-bold text-slate-200">{formatBRL(estimate.platformFee)}</div>
        </div>
        <div className="rounded-xl border border-slate-800 bg-[#11192d] p-3">
          <div className="text-slate-400">Líquido prestador (90%)</div>
          <div className="mt-1 font-bold text-emerald-300">{formatBRL(estimate.providerPayout)}</div>
        </div>
      </div>

      <ul className="space-y-1 text-xs text-slate-300 list-disc pl-5">
        {(estimate.scopeSteps || []).map((step, idx) => (
          <li key={idx}>{step}</li>
        ))}
      </ul>
    </section>
  );
}
