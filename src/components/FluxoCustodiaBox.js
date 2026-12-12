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
  const [escrowStorage, setEscrowStorage] = useState(null);
  const [repStorage, setRepStorage] = useState(null);
  const [savingReview, setSavingReview] = useState(false);

  const orderId = currentPedido?.orderId || currentPedido?.id || null;
  const grossAmount = Number(
    currentPedido?.clientAmount ??
      currentPedido?.amount ??
      currentPedido?.valorBruto ??
      selectedProvider?.dailyRate ??
      450
  );

  async function submitReputation(ratingValue) {
    setSavingReview(true);
    try {
      const repRes = await fetch("/api/reputation", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderId,
          providerId: selectedProvider?.id || currentPedido?.providerId || null,
          providerName: selectedProvider?.name || currentPedido?.providerName || null,
          currentRating: selectedProvider?.rating || 4.7,
          completedJobs: Number(selectedProvider?.completedJobs || 5),
          disputes: 0,
          amount: grossAmount,
          newRating: Number(ratingValue || 5),
        }),
      });
      const repData = await repRes.json();
      if (repData?.ok) {
        setReputation(repData.reputation);
        setRepStorage(repData.storage || null);
      }
    } catch {
      // mantém último estado válido
    } finally {
      setSavingReview(false);
    }
  }

  useEffect(() => {
    let active = true;
    async function loadSavedStage() {
      if (currentPedido?.escrowStage) {
        setStage(currentPedido.escrowStage);
        return;
      }
      if (!orderId) {
        setStage("reserva_custodia");
        return;
      }
      try {
        const res = await fetch(`/api/escrow?orderId=${encodeURIComponent(orderId)}`);
        const data = await res.json();
        if (!active) return;
        if (data?.ok && data?.found && data?.record?.current_stage) {
          setStage(data.record.current_stage);
        } else {
          setStage("reserva_custodia");
        }
      } catch {
        if (active) setStage("reserva_custodia");
      }
    }
    loadSavedStage();
    return () => {
      active = false;
    };
  }, [orderId, currentPedido?.escrowStage]);

  useEffect(() => {
    let active = true;
    async function syncEscrow() {
      try {
        const escRes = await fetch("/api/escrow", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            orderId,
            amount: grossAmount,
            stage,
          }),
        });
        const escData = await escRes.json();
        if (!active) return;
        if (escData?.ok) {
          setEscrow(escData.escrow);
          setEscrowStorage(escData.storage || null);
        }
        if (stage === "conclusao_aprovada") {
          await submitReputation(newRating);
        }
      } catch {
        // mantém último estado válido
      }
    }
    syncEscrow();
    return () => {
      active = false;
    };
  }, [orderId, grossAmount, stage]);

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
          <p className="mt-1 text-[11px] text-slate-400">
            Custódia DB:{" "}
            <strong className={escrowStorage?.persisted ? "text-emerald-300" : "text-amber-300"}>
              {escrowStorage?.persisted ? `salvo (${escrowStorage.table})` : `local (${escrowStorage?.reason || "sem persistência"})`}
            </strong>
            {repStorage ? (
              <>
                {" • "}Avaliação DB:{" "}
                <strong className={repStorage?.persisted ? "text-emerald-300" : "text-amber-300"}>
                  {repStorage?.persisted ? `salvo (${repStorage.table})` : `local (${repStorage?.reason || "sem persistência"})`}
                </strong>
              </>
            ) : null}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs">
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
          <button
            type="button"
            disabled={savingReview}
            onClick={() => submitReputation(newRating)}
            className="rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-2.5 py-1 font-semibold text-emerald-200 hover:bg-emerald-500/25 disabled:opacity-50"
          >
            {savingReview ? "Salvando..." : "Salvar avaliação"}
          </button>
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
            {reputation ? `${reputation.updatedRating} ★ (Score ${reputation.reputationScore}/100)` : "Aguardando conclusão ou envio"}
          </div>
        </div>
      </div>
    </section>
  );
}
