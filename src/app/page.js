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
  const [showAdvancedTools, setShowAdvancedTools] = useState(false);

  function handleSendToOrder(draft) {
    setDraftOrder({ ...draft, _ts: Date.now() });
    const el = document.getElementById("passo-3-acompanhamento");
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
    <main className="min-h-screen bg-[#f3f5f8] text-slate-900 vozobra-clean-light">
      <style jsx global>{`
        .vozobra-clean-light [class*="bg-[#0d1424]"],
        .vozobra-clean-light [class*="bg-[#070b14]"],
        .vozobra-clean-light [class*="bg-[#080d18]"],
        .vozobra-clean-light [class*="bg-slate-900"],
        .vozobra-clean-light [class*="bg-slate-950"] {
          background-color: #ffffff !important;
          color: #0f172a !important;
          border-color: #e2e8f0 !important;
        }
        .vozobra-clean-light [class*="text-slate-100"],
        .vozobra-clean-light [class*="text-slate-200"],
        .vozobra-clean-light [class*="text-slate-300"],
        .vozobra-clean-light [class*="text-white"] {
          color: #0f172a !important;
        }
        .vozobra-clean-light [class*="text-slate-400"],
        .vozobra-clean-light [class*="text-slate-500"] {
          color: #475569 !important;
        }
        .vozobra-clean-light input,
        .vozobra-clean-light textarea,
        .vozobra-clean-light select {
          background-color: #f8fafc !important;
          color: #0f172a !important;
          border-color: #cbd5e1 !important;
        }
        .vozobra-clean-light button[class*="bg-amber-500"],
        .vozobra-clean-light button[class*="bg-emerald-600"] {
          color: #ffffff !important;
        }
      `}</style>

      <div className="mx-auto max-w-7xl px-4 py-5 sm:px-6 lg:px-8 space-y-5">
        <header className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white px-5 py-3.5 shadow-sm">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-500 text-sm font-black text-white">
              VO
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-base font-extrabold tracking-tight text-slate-900">
                  VozObra AI
                </h1>
                <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 border border-emerald-200">
                  Custódia Ativa
                </span>
              </div>
              <p className="text-xs text-slate-500">
                Soluções em Reforma &amp; Construção • {matchPedido.city || "Pouso Alegre"} - {matchPedido.uf || "MG"}
              </p>
            </div>
          </div>

          <div className="inline-flex rounded-xl border border-slate-200 bg-slate-100 p-1 text-xs font-bold">
            <button
              type="button"
              onClick={() => setRole("cliente")}
              className={`rounded-lg px-4 py-2 transition ${
                role === "cliente"
                  ? "bg-amber-500 text-white shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Sou Cliente
            </button>
            <button
              type="button"
              onClick={() => setRole("prestador")}
              className={`rounded-lg px-4 py-2 transition ${
                role === "prestador"
                  ? "bg-emerald-600 text-white shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Sou Prestador
            </button>
          </div>

          <div className="hidden sm:flex items-center gap-2 text-xs text-slate-600">
            <span className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5">
              {matchPedido.city || "Pouso Alegre"} - {matchPedido.uf || "MG"}
            </span>
            <span className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 font-semibold text-slate-800">
              {role === "cliente" ? "Cliente" : "Prestador"}
            </span>
          </div>
        </header>

        <section className="grid grid-cols-1 gap-5 lg:grid-cols-3 items-start">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
            <div className="flex items-center gap-3 border-b border-slate-100 pb-3">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-amber-500 text-xs font-black text-white">
                1
              </span>
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wide text-amber-600">
                  Passo 1 • {role === "cliente" ? "Peça seu Serviço" : "Registrar Serviço"}
                </p>
                <h2 className="text-sm font-bold text-slate-900">
                  Fale ou escreva o que precisa
                </h2>
              </div>
            </div>

            <EscopoVoiceBox onSendToOrder={handleSendToOrder} />
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
            <div className="flex items-center gap-3 border-b border-slate-100 pb-3">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-amber-500 text-xs font-black text-white">
                2
              </span>
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wide text-amber-600">
                  Passo 2 • Orçamento &amp; Profissionais
                </p>
                <h2 className="text-sm font-bold text-slate-900">
                  Veja preços e profissionais
                </h2>
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-500 font-medium">Valor estimado</span>
                <span className="rounded-md bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 border border-emerald-200">
                  Custódia 10/90
                </span>
              </div>
              <div className="text-2xl font-black text-slate-900">{formatBRL(grossValue)}</div>
              <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-slate-200 text-[11px] text-slate-600">
                <span>
                  Prestador (90%): <strong className="text-emerald-700">{formatBRL(netProviderValue)}</strong>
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
              <div className="rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-950 space-y-1">
                <div className="font-bold">
                  Selecionado: {selectedProvider.name}
                </div>
                <div>
                  Diária: <strong>{formatBRL(selectedProvider.dailyRate)}</strong> • Líquido (90%):{" "}
                  <strong className="text-emerald-800">
                    {formatBRL(Math.round(selectedProvider.dailyRate * 0.9 * 100) / 100)}
                  </strong>
                </div>
              </div>
            )}
          </div>

          <div
            id="passo-3-acompanhamento"
            className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-4"
          >
            <div className="flex items-center gap-3 border-b border-slate-100 pb-3">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-600 text-xs font-black text-white">
                3
              </span>
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wide text-emerald-700">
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

            <div id="central-pedidos" className="pt-1">
              <GestaoPedidosBox incomingDraft={draftOrder} selectedProvider={selectedProvider} />
            </div>
          </div>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white px-5 py-4 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                Ferramentas de Negociação, Confiança e Radar
              </h2>
              <p className="text-xs text-slate-500">
                Simulação de contraproposta, selo de confiança e demanda na praça (regra 10% / 90%).
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowAdvancedTools((prev) => !prev)}
              className="rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-100 transition"
            >
              {showAdvancedTools ? "Ocultar ferramentas" : "Mostrar ferramentas"}
            </button>
          </div>

          {showAdvancedTools && (
            <div className="mt-4 border-t border-slate-100 pt-4">
              <PainelAgentesFase2Box pedido={matchPedido} selectedProvider={selectedProvider} />
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
