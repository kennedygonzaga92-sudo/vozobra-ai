"use client";

import { useState } from "react";
import EscopoVoiceBox from "../components/EscopoVoiceBox";
import GestaoPedidosBox from "../components/GestaoPedidosBox";

export default function HomePage() {
  const [draftOrder, setDraftOrder] = useState(null);

  function handleSendToOrder(draft) {
    setDraftOrder({ ...draft, _ts: Date.now() });
    const el = document.getElementById("central-pedidos");
    if (el) el.scrollIntoView({ behavior: "smooth" });
  }

  return (
    <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6 lg:px-8 space-y-6">
      <div className="rounded-xl border border-slate-800 bg-[#0d1424]/90 px-4 py-3 text-xs sm:text-sm text-slate-300 flex flex-wrap items-center justify-between gap-2">
        <span>
          <strong className="text-amber-400">Etapa 1:</strong> Fale, mande foto ou escreva o problema →{" "}
          <strong className="text-amber-400">Etapa 2:</strong> Transforme em pedido com custódia →{" "}
          <strong className="text-amber-400">Etapa 3:</strong> Repasse (-10%) e avaliação
        </span>
      </div>

      <EscopoVoiceBox onSendToOrder={handleSendToOrder} />

      <div id="central-pedidos">
        <GestaoPedidosBox incomingDraft={draftOrder} />
      </div>
    </main>
  );
}
