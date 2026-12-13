"use client";

import { useState } from "react";
import EscopoVoiceBox from "../components/EscopoVoiceBox";
import GestaoPedidosBox from "../components/GestaoPedidosBox";
import PropostasMatchBox from "../components/PropostasMatchBox";
import EstimativaEscopoBox from "../components/EstimativaEscopoBox";
import PainelAgentesFase2Box from "../components/PainelAgentesFase2Box";
import FluxoCustodiaBox from "../components/FluxoCustodiaBox";
import { formatBRL } from "../lib/marketplaceConstants";

export default function HomePage() {
  const [role, setRole] = useState("cliente");
  const [draftOrder, setDraftOrder] = useState(null);
  const [selectedProvider, setSelectedProvider] = useState(null);

  function handleSendToOrder(draft) {
    setDraftOrder({ ...draft, _ts: Date.now() });
    const el = document.getElementById("central-pedidos");
    if (el) el.scrollIntoView({ behavior: "smooth" });
  }

  const matchPedido = draftOrder || {
    city: "Pouso Alegre",
    uf: "MG",
    serviceSummary: "reforma cozinha e hidraulica",
    clientAmount: 450,
    availability: "esta semana",
  };

  return (
    <main className="min-h-screen bg-[#070b14] text-slate-100">
      <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8 space-y-6">
        <header className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-800/90 bg-[#0d1424] px-5 py-3.5 shadow-lg">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-amber-500/40 bg-amber-500/10 text-sm font-black text-amber-400">
              VO
            </div>
            <div>
              <h1 className="text-base font-extrabold tracking-tight text-white">
                VozObra AI
              </h1>
              <p className="text-[11px] text-slate-400">
                Soluções em Reforma &amp; Construção
              </p>
            </div>
          </div>

          <div className="inline-flex rounded-xl border border-slate-700/80 bg-[#080d18] p-1 text-xs font-bold">
            <button
              type="button"
              onClick={() => setRole("cliente")}
              className={`rounded-lg px-4 py-1.5 transition ${
                role === "cliente"
                  ? "border border-amber-400/70 bg-amber-500/15 text-amber-300"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              Sou Cliente
            </button>
            <button
              type="button"
              onClick={() => setRole("prestador")}
              className={`rounded-lg px-4 py-1.5 transition ${
                role === "prestador"
                  ? "border border-emerald-400/70 bg-emerald-500/15 text-emerald-300"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              Sou Prestador
            </button>
          </div>

          <div className="flex items-center gap-3 text-xs text-slate-300">
            <span className="rounded-lg border border-slate-800 bg-[#080d18] px-3 py-1.5 text-slate-300">
              {matchPedido.city || "Pouso Alegre"} - {matchPedido.uf || "MG"}
            </span>
            <span className="rounded-lg border border-slate-800 bg-[#080d18] px-3 py-1.5 font-semibold text-slate-200">
              {role === "cliente" ? "Cliente" : "Prestador"}
            </span>
          </div>
        </header>

        <section className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
          <div className="lg:col-span-6 space-y-5">
            <div className="flex flex-wrap items-baseline justify-between gap-2 px-1">
              <h2 className="text-lg font-extrabold tracking-tight text-white">
                {role === "cliente"
                  ? "O que você precisa fazer hoje?"
                  : "Painel do Prestador • Pedidos & Escopo"}
              </h2>
              <span className="text-xs text-slate-400">
                {matchPedido.city || "Pouso Alegre"} - {matchPedido.uf || "MG"}
              </span>
            </div>

            <div className="rounded-2xl border border-slate-800/90 bg-[#0d1424] p-4 shadow-md">
              <EscopoVoiceBox onSendToOrder={handleSendToOrder} />
            </div>

            <div className="rounded-2xl border border-slate-800/90 bg-[#0d1424] p-4 shadow-md">
              <EstimativaEscopoBox
                pedido={matchPedido}
                onApplyAmount={(amt) =>
                  setDraftOrder((prev) => ({ ...(prev || matchPedido), clientAmount: amt, _ts: Date.now() }))
                }
              />
            </div>

            <div className="rounded-2xl border border-slate-800/90 bg-[#0d1424] p-4 shadow-md space-y-3">
              <PropostasMatchBox
                pedido={matchPedido}
                onSelectProvider={(prov) => setSelectedProvider(prov)}
              />

              {selectedProvider && (
                <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 px-3.5 py-2.5 text-xs text-amber-200 flex flex-wrap items-center justify-between gap-2">
                  <span>
                    Selecionado: <strong>{selectedProvider.name}</strong>
                  </span>
                  <span>
                    Diária: <strong>{formatBRL(selectedProvider.dailyRate)}</strong> • Líquido (90%):{" "}
                    <strong className="text-emerald-300">
                      {formatBRL(Math.round(selectedProvider.dailyRate * 0.9 * 100) / 100)}
                    </strong>
                  </span>
                </div>
              )}
            </div>
          </div>

          <div className="lg:col-span-6 space-y-5">
            <div className="flex flex-wrap items-baseline justify-between gap-2 px-1">
              <h2 className="text-lg font-extrabold tracking-tight text-white">
                Custódia, Marcos &amp; Acompanhamento
              </h2>
              <span className="text-xs font-semibold text-emerald-400">
                Regra 10% / 90% Ativa
              </span>
            </div>

            <div className="rounded-2xl border border-slate-800/90 bg-[#0d1424] p-4 shadow-md">
              <FluxoCustodiaBox
                pedido={matchPedido}
                activeOrder={matchPedido}
                selectedProvider={selectedProvider}
              />
            </div>

            <div id="central-pedidos" className="rounded-2xl border border-slate-800/90 bg-[#0d1424] p-4 shadow-md">
              <GestaoPedidosBox incomingDraft={draftOrder} selectedProvider={selectedProvider} />
            </div>

            <div className="rounded-2xl border border-slate-800/90 bg-[#0d1424] p-4 shadow-md">
              <PainelAgentesFase2Box pedido={matchPedido} selectedProvider={selectedProvider} />
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}
