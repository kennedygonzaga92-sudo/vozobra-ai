"use client";

import { useState, useEffect } from "react";
import { matchProviders } from "@/lib/matchingEngine";

export default function PropostasMatchBox({ pedido = {}, onSelectProvider }) {
  const [matches, setMatches] = useState(() => matchProviders(pedido));
  const [selectedId, setSelectedId] = useState(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    fetch("/api/match", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(pedido || {}),
    })
      .then((res) => (res.ok ? res.json() : Promise.reject()))
      .then((data) => {
        if (active && Array.isArray(data.matches)) setMatches(data.matches);
      })
      .catch(() => {
        if (active) setMatches(matchProviders(pedido));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [pedido]);

  function handleChoose(prov) {
    setSelectedId(prov.id);
    if (typeof onSelectProvider === "function") onSelectProvider(prov);
  }

  return (
    <section className="mt-4 rounded-xl border border-slate-700 bg-slate-900/70 p-4 text-slate-100">
      <div className="flex items-center justify-between gap-2 mb-3">
        <h3 className="text-sm font-semibold text-amber-300">Match Inteligente de Profissionais</h3>
        <span className="text-xs text-slate-400">{loading ? "Atualizando..." : `${matches.length} opções`}</span>
      </div>
      <div className="grid gap-3 md:grid-cols-3">
        {matches.map((prov) => {
          const isSelected = selectedId === prov.id;
          const netEstimate = Math.round(prov.dailyRate * 0.9);
          return (
            <div key={prov.id} className="rounded-lg border border-slate-800 bg-slate-950/60 p-3">
              <div className="flex items-start justify-between gap-2">
                <strong className="text-sm text-white">{prov.name}</strong>
                <span className="rounded bg-amber-500/20 px-2 py-0.5 text-xs font-semibold text-amber-300">{prov.score} pts</span>
              </div>
              <p className="mt-1 text-xs text-slate-400">{prov.city} - {prov.uf} • {prov.availability}</p>
              <p className="mt-2 text-xs text-emerald-300">Diária: R$ {prov.dailyRate} (líq. ~R$ {netEstimate})</p>
              <button type="button" onClick={() => handleChoose(prov)} className="mt-3 w-full rounded-md bg-amber-500 px-3 py-1.5 text-xs font-semibold text-slate-950 hover:bg-amber-400">
                {isSelected ? "Selecionado" : "Selecionar proposta"}
              </button>
            </div>
          );
        })}
      </div>
    </section>
  );
}
