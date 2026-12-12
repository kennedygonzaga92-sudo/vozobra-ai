"use client";

import { useEffect, useState } from "react";
import { formatBRL } from "@/lib/marketplaceConstants";

const STAGES = [
  { key: "reserva_custodia", label: "Reserva em custódia" },
  { key: "inicio_obra", label: "Início da obra" },
  { key: "entrega_parcial", label: "Entrega parcial" },
  { key: "conclusao_aprovada", label: "Conclusão aprovada" },
];

export default function FluxoCustodiaBox({
  pedido = null,
  activeOrder = null,
  selectedOrder = null,
  selectedProvider = null,
}) {
  const currentPedido = selectedOrder || activeOrder || pedido || {};
  const [stage, setStage] = useState("reserva_custodia");
  const [newRating, setNewRating] = useState("5");
  const [escrow, setEscrow] = useState(null);
  const [reputation, setReputation] = useState(null);

  const orderId = currentPedido?.orderId || currentPedido?.id || null;
  const grossAmount = Number(
    currentPedido?.clientAmount ??
      currentPedido?.amount ??
      currentPedido?.valorBruto ??
      selectedProvider?.dailyRate ??
      450
  );

  useEffect(() => {
    if (currentPedido?.escrowStage) {
      setStage(currentPedido.escrowStage);
    } else {
      setStage("reserva_custodia");
    }
  }, [orderId, currentPedido?.escrowStage]);

  useEffect(() => {
    let active = true;
    async function sync() {
      try {
        const [escRes, repRes] = await Promise.all([
          fetch("/api/escrow", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              orderId,
              amount: grossAmount,
              stage,
            }),
          }),
          fetch("/api/reputation", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              providerId: selectedProvider?.id || currentPedido?.providerId || null,
              providerName: selectedProvider?.name || currentPedido?.providerName || null,
              currentRating: selectedProvider?.rating || 4.7,
              completedJobs: Number(selectedProvider?.completedJobs || 5),
              disputes: 0,
              amount: grossAmount,
              newRating: stage === "conclusao_aprovada" ? Number(newRating || 5) : null,
            }),
          }),
        ]);
        const [escData, repData] = await Promise.all([escRes.json(), repRes.json()]);
        if (!active) return;
        if (escData?.ok) setEscrow(escData.escrow);
        if (repData?.ok) setReputation(repData.reputation);
      } catch {
        // mantém último estado válido
      }
    }
    sync();
    return () => {
      active = false;
    };
  }, [
    orderId,
    grossAmount,
    stage,
    newRating,
    currentPedido?.providerId,
    currentPedido?.providerName,
    selectedProvider?.id,
    selectedProvider?.name,
    selectedProvider?.rating,
    selectedProvider?.completedJobs,
  ]);

  if (!escrow) return null;

  return (
    <section className="rounded-2xl border border-slate-800 bg-[#0d1424] p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/80 pb-3">
        <div>
          <h3 className="text-base font-bold text-white">
            Custódia por Marcos e Reputação Pós-Serviço
            {orderId ? ` • Pedido #${orderId}` : ""}
          </h3>
          <p className="text-xs text-slate-400">
            Bruto: <strong>{formatBRL(escrow.grossAmount)}</strong> • Taxa (10%): <strong>{formatBRL(escrow.platformFee)}</strong> • Líquido total (90%): <strong className="text-emerald-300">{formatBRL(escrow.netProviderTotal)}</strong>
          </p>
        </div>
        <div className="flex items-center gap-2 text-xs">
          <label className="text-slate-400">Nota final:</label>
          <select
            value={newRating}
            onChange={(e) => setNewRating(e.target.value)}
            className="rounded-lg border border-slate-700 bg-[#11192d] px-2 py-1 text-white"
          >
            <option value="5">5.0 ★</option>
            <option value="4.8">4.8 ★</option>
            <option value="4.5">4.5 ★</option>
            <option value="4">4.0 ★</option>
          </select>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        {STAGES.map((st) => (
          <button
            key={st.key}
            type="button"
            onClick={() => setStage(st.key)}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold border ${
              stage === st.key
                ? "border-amber-400 bg-amber-500 text-slate-950"
                : "border-slate-700 bg-[#11192d] text-slate-200 hover:border-slate-500"
            }`}
          >
            {st.label}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
        <div className="rounded-xl border border-slate-800 bg-[#11192d] p-3">
          <div className="text-slate-400">Liberado ao prestador ({Math.round((escrow.releasedShare || 0) * 100)}%)</div>
          <div className="mt-1 font-bold text-emerald-300">{formatBRL(escrow.releasedToProvider)}</div>
        </div>
        <div className="rounded-xl border border-slate-800 bg-[#11192d] p-3">
          <div className="text-slate-400">Retido em custódia</div>
          <div className="mt-1 font-bold text-amber-300">{formatBRL(escrow.heldInEscrow)}</div>
        </div>
        <div className="rounded-xl border border-slate-800 bg-[#11192d] p-3">
          <div className="text-slate-400">Reputação consolidada</div>
          <div className="mt-1 font-bold text-white">
            {reputation ? `${reputation.updatedRating} ★ (Score ${reputation.reputationScore}/100)` : "Calculando..."}
          </div>
        </div>
      </div>
    </section>
  );
}
