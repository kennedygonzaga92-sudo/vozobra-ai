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

  const grossValue = Number(matchPedido?.clientAmount || selectedProvider?.dailyRate || 450);
  const netProviderValue = Math.round(grossValue * 0.9 * 100) / 100;
  const platformFeeValue = Math.round((grossValue - netProviderValue) * 100) / 100;

  return (
    <main className="min-h-screen bg-gradient-to-b from-[#eef3f9] via-[#f6f8fc] to-[#eef2f7] text-slate-900">
      <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8 space-y-6">
        <header className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-slate-200/90 bg-white/95 px-6 py-4 shadow-[0_10px_30px_-12px_rgba(15,23,42,0.12)] backdrop-blur">
          <div className="flex items-center gap-3.5">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-500 to-orange-600 text-base font-black text-white shadow-sm">
              VO
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-lg font-black tracking-tight text-slate-900">
                  VozObra AI
                </h1>
                <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700 ring-1 ring-emerald-200">
                  Custódia Ativa
                </span>
              </div>
              <p className="text-xs text-slate-500">
                Reformas, reparos e gestão por marcos • {matchPedido.city || "Pouso Alegre"} - {matchPedido.uf || "MG"}
              </p>
            </div>
          </div>

          <div className="inline-flex rounded-2xl border border-slate-200 bg-slate-100/90 p-1 text-xs font-bold">
            <button
              type="button"
              onClick={() => setRole("cliente")}
              className={`rounded-xl px-4 py-2 transition-all ${
                role === "cliente"
                  ? "bg-gradient-to-r from-amber-500 to-orange-500 text-white shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Sou Cliente
            </button>
            <button
              type="button"
              onClick={() => setRole("prestador")}
              className={`rounded-xl px-4 py-2 transition-all ${
                role === "prestador"
                  ? "bg-gradient-to-r from-emerald-600 to-teal-600 text-white shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Sou Prestador
            </button>
          </div>
        </header>

        <section className="grid grid-cols-1 gap-5 lg:grid-cols-3 items-start">
          <div className="rounded-3xl border border-slate-200/90 bg-white p-5 shadow-[0_10px_28px_-14px_rgba(15,23,42,0.14)] space-y-4">
            <div className="flex items-center gap-3 border-b border-slate-100 pb-3.5">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-amber-500 text-xs font-black text-white shadow-sm">
                01
              </span>
              <div>
                <p className="text-[11px] font-extrabold uppercase tracking-wider text-amber-600">
                  Passo 1 • {role === "cliente" ? "Peça seu Serviço" : "Registrar Escopo"}
                </p>
                <h2 className="text-sm font-bold text-slate-900">
                  Fale ou escreva o que precisa
                </h2>
              </div>
            </div>

            <EscopoVoiceBox onSendToOrder={handleSendToOrder} />
          </div>

          <div className="rounded-3xl border border-slate-200/90 bg-white p-5 shadow-[0_10px_28px_-14px_rgba(15,23,42,0.14)] space-y-4">
            <div className="flex items-center gap-3 border-b border-slate-100 pb-3.5">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-amber-500 text-xs font-black text-white shadow-sm">
                02
              </span>
              <div>
                <p className="text-[11px] font-extrabold uppercase tracking-wider text-amber-600">
                  Passo 2 • Orçamento &amp; Profissionais
                </p>
                <h2 className="text-sm font-bold text-slate-900">
                  Veja preços e profissionais
                </h2>
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200/80 bg-gradient-to-br from-slate-50 to-amber-50/40 p-4 text-xs space-y-1.5">
              <div className="text-[11px] font-semibold text-slate-500">Valor de referência</div>
              <div className="text-2xl font-black tracking-tight text-slate-900">{formatBRL(grossValue)}</div>
              <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-slate-200/70 text-[11px] text-slate-600">
                <span>
                  Líquido prestador (90%):{" "}
                  <strong className="text-emerald-700">{formatBRL(netProviderValue)}</strong>
                </span>
                <span>
                  Taxa (10%): <strong>{formatBRL(platformFeeValue)}</strong>
                </span>
              </div>
            </div>

            <EstimativaEscopoBox
              pedido={matchPedido}
              onApplyAmount={(amt) =>
                setDraftOrder((prev) => ({ ...(prev || matchPedido), clientAmount: amt, _ts: Date.now() }))
              }
            />

            <PropostasMatchBox
              pedido={matchPedido}
              onSelectProvider={(prov) => setSelectedProvider(prov)}
            />

            {selectedProvider && (
              <div className="rounded-2xl border border-amber-300/90 bg-amber-50/90 px-4 py-3 text-xs text-amber-950 space-y-1 shadow-xs">
                <div className="font-extrabold">
                  Profissional selecionado: {selectedProvider.name}
                </div>
                <div>
                  Diária ref.: <strong>{formatBRL(selectedProvider.dailyRate)}</strong> • Líquido (90%):{" "}
                  <strong className="text-emerald-800">
                    {formatBRL(Math.round(selectedProvider.dailyRate * 0.9 * 100) / 100)}
                  </strong>
                </div>
              </div>
            )}
          </div>

          <div className="rounded-3xl border border-slate-200/90 bg-white p-5 shadow-[0_10px_28px_-14px_rgba(15,23,42,0.14)] space-y-4">
            <div className="flex items-center gap-3 border-b border-slate-100 pb-3.5">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-emerald-600 text-xs font-black text-white shadow-sm">
                03
              </span>
              <div>
                <p className="text-[11px] font-extrabold uppercase tracking-wider text-emerald-700">
                  Passo 3 • Acompanhe a Obra
                </p>
                <h2 className="text-sm font-bold text-slate-900">
                  Acompanhamento &amp; Pagamento
                </h2>
              </div>
            </div>

            <FluxoCustodiaBox
              pedido={matchPedido}
              activeOrder={matchPedido}
              selectedProvider={selectedProvider}
            />

            <div id="central-pedidos">
              <GestaoPedidosBox incomingDraft={draftOrder} selectedProvider={selectedProvider} />
            </div>
          </div>
        </section>

        <section className="rounded-3xl border border-slate-200/90 bg-white p-5 shadow-[0_10px_28px_-14px_rgba(15,23,42,0.12)]">
          <PainelAgentesFase2Box pedido={matchPedido} selectedProvider={selectedProvider} />
        </section>
      </div>
    </main>
  );
}
