"use client";

import { useState } from "react";
import EscopoVoiceBox from "../components/EscopoVoiceBox";
import GestaoPedidosBox from "../components/GestaoPedidosBox";
import PropostasMatchBox from "../components/PropostasMatchBox";
import EstimativaEscopoBox from "../components/EstimativaEscopoBox";
import PainelAgentesFase2Box from "../components/PainelAgentesFase2Box";
import FluxoCustodiaBox from "../components/FluxoCustodiaBox";

export default function HomePage() {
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
    <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6 lg:px-8 space-y-6">
      <div className="rounded-xl border border-slate-800 bg-[#0d1424]/90 px-4 py-3 text-xs sm:text-sm text-slate-300 flex flex-wrap items-center justify-between gap-2">
        <span>
          <strong className="text-amber-400">Etapa 1:</strong> Fale, mande foto ou escreva o problema →{" "}
          <strong className="text-amber-400">Etapa 2:</strong> Compare match e transforme em pedido →{" "}
          <strong className="text-amber-400">Etapa 3:</strong> Custódia, repasse (-10%) e avaliação
        </span>
      </div>

      <EscopoVoiceBox onSendToOrder={handleSendToOrder} />

      <EstimativaEscopoBox
        pedido={matchPedido}
        onApplyAmount={(amt) => setDraftOrder((prev) => ({ ...(prev || matchPedido), clientAmount: amt, _ts: Date.now() }))}
      />

      <PropostasMatchBox
        pedido={matchPedido}
        onSelectProvider={(prov) => setSelectedProvider(prov)}
      />

      {selectedProvider && (
        <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-xs sm:text-sm text-amber-200 flex flex-wrap items-center justify-between gap-2">
          <span>
            Profissional em destaque: <strong>{selectedProvider.name}</strong> ({selectedProvider.score} pts • {selectedProvider.availability})
          </span>
          <span>
            Diária ref.: <strong>R$ {selectedProvider.dailyRate}</strong> • Líquido (90%): <strong>R$ {Math.round(selectedProvider.dailyRate * 0.9)}</strong>
          </span>
        </div>
      )}

      <PainelAgentesFase2Box pedido={matchPedido} selectedProvider={selectedProvider} />

      <FluxoCustodiaBox pedido={matchPedido} activeOrder={matchPedido} selectedProvider={selectedProvider} />

      <div id="central-pedidos">
        <GestaoPedidosBox incomingDraft={draftOrder} selectedProvider={selectedProvider} />
      </div>
    </main>
  );
}
