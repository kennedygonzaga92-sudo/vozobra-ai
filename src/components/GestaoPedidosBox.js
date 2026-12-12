"use client";

import { useEffect, useMemo, useState } from "react";

const STATUS_LABELS = {
  aguardando_pagamento_cliente: "Aguardando pagamento do cliente",
  aprovado_para_prestador: "Pago e liberado ao prestador",
  em_execucao: "Em execução pelo prestador",
  servico_finalizado: "Serviço finalizado (aguardando valor/repasse)",
  valor_informado_cliente: "Valor final informado (-10% pronto)",
  repasse_concluido: "Repasse concluído (-10% descontado)",
  reprovado: "Pedido cancelado/reprovado",
};

function formatBRL(value) {
  const num = Number(value || 0);
  return num.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

export default function GestaoPedidosBox() {
  const [activeTab, setActiveTab] = useState("cliente");
  const [statusMessage, setStatusMessage] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [loading, setLoading] = useState(false);

  // Formulário Cliente
  const [uf, setUf] = useState("MG");
  const [city, setCity] = useState("");
  const [neighborhood, setNeighborhood] = useState("");
  const [serviceSummary, setServiceSummary] = useState("");
  const [clientName, setClientName] = useState("");
  const [clientContact, setClientContact] = useState("");
  const [exactAddress, setExactAddress] = useState("");
  const [clientAmount, setClientAmount] = useState("");
  const [lastOrderId, setLastOrderId] = useState("");

  // Fechamento Cliente
  const [closeOrderId, setCloseOrderId] = useState("");
  const [finalAmount, setFinalAmount] = useState("");
  const [clientRating, setClientRating] = useState(5);
  const [clientComment, setClientComment] = useState("");

  // Prestador
  const [providerOrders, setProviderOrders] = useState([]);
  const [providerReputation, setProviderReputation] = useState({});
  const [providerNameInput, setProviderNameInput] = useState("");
  const [providerRatingMap, setProviderRatingMap] = useState({});
  const [providerCommentMap, setProviderCommentMap] = useState({});

  // Gestor
  const [adminPass, setAdminPass] = useState("");
  const [adminOrders, setAdminOrders] = useState([]);
  const [adminSummary, setAdminSummary] = useState(null);
  const [adminUnlocked, setAdminUnlocked] = useState(false);
  const [adminFilter, setAdminFilter] = useState("todos");
  const [adminSearch, setAdminSearch] = useState("");
  const [adminProviderMap, setAdminProviderMap] = useState({});
  const [adminPayoutMap, setAdminPayoutMap] = useState({});

  async function loadProviderOrders() {
    try {
      const res = await fetch("/api/pedidos?view=provider", { cache: "no-store" });
      const data = await res.json();
      if (Array.isArray(data?.orders)) {
        setProviderOrders(data.orders);
      }
      if (data?.providerReputation) {
        setProviderReputation(data.providerReputation);
      }
    } catch {
      // silencioso
    }
  }

  async function loadAdminOrders(passToUse = adminPass) {
    if (!passToUse) return;
    setLoading(true);
    setErrorMessage("");
    try {
      const res = await fetch("/api/pedidos?view=admin", {
        headers: { "x-admin-pass": passToUse },
        cache: "no-store",
      });
      const data = await res.json();
      if (!res.ok) {
        setAdminUnlocked(false);
        setErrorMessage(data?.error || "Senha de gestor inválida.");
        return;
      }
      setAdminUnlocked(true);
      const list = Array.isArray(data?.orders) ? data.orders : [];
      setAdminOrders(list);
      setAdminSummary(data?.summary || null);
      const nextProv = {};
      const nextPay = {};
      for (const item of list) {
        nextProv[item.id] = item.providerName || "";
        nextPay[item.id] = String(item.providerPayoutAmount ?? item.calculatedNetPayout ?? "");
      }
      setAdminProviderMap(nextProv);
      setAdminPayoutMap(nextPay);
    } catch {
      setErrorMessage("Erro ao carregar painel do gestor.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadProviderOrders();
  }, []);

  async function handleCreateOrder(e) {
    e.preventDefault();
    setLoading(true);
    setErrorMessage("");
    setStatusMessage("");
    try {
      const res = await fetch("/api/pedidos", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "create_order",
          uf,
          city,
          neighborhood,
          serviceSummary,
          clientName,
          clientContact,
          exactAddress,
          clientAmount: Number(clientAmount || 0),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMessage(data?.error || "Erro ao criar pedido.");
        return;
      }
      setLastOrderId(data.orderId);
      setCloseOrderId(data.orderId);
      setStatusMessage(
        `Pedido ${data.orderId} enviado! Realize o pagamento ao gestor para liberação imediata do prestador.`
      );
      setServiceSummary("");
      setClientAmount("");
    } catch {
      setErrorMessage("Falha de comunicação ao enviar pedido.");
    } finally {
      setLoading(false);
    }
  }

  async function handleClientConfirmValue(e) {
    e.preventDefault();
    if (!closeOrderId.trim()) return;
    setLoading(true);
    setErrorMessage("");
    setStatusMessage("");
    try {
      const res = await fetch("/api/pedidos", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "client_confirm_value",
          orderId: closeOrderId.trim(),
          clientFinalAmount: Number(finalAmount || 0),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMessage(data?.error || "Erro ao informar valor final.");
        return;
      }
      setStatusMessage("Valor final registrado! O gestor já pode efetuar o repasse com 10% de desconto.");
      loadProviderOrders();
    } catch {
      setErrorMessage("Falha ao enviar valor final.");
    } finally {
      setLoading(false);
    }
  }

  async function handleClientFeedback(e) {
    e.preventDefault();
    if (!closeOrderId.trim()) return;
    setLoading(true);
    setErrorMessage("");
    setStatusMessage("");
    try {
      const res = await fetch("/api/pedidos", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "submit_feedback",
          orderId: closeOrderId.trim(),
          target: "provider",
          rating: Number(clientRating),
          comment: clientComment,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMessage(data?.error || "Erro ao registrar avaliação.");
        return;
      }
      setClientComment("");
      setStatusMessage("Avaliação do prestador registrada com sucesso!");
      loadProviderOrders();
    } catch {
      setErrorMessage("Falha ao enviar avaliação.");
    } finally {
      setLoading(false);
    }
  }

  async function handleProviderAction(orderId, action) {
    setLoading(true);
    setErrorMessage("");
    setStatusMessage("");
    try {
      const payload = { action, orderId };
      if (action === "provider_accept") {
        payload.providerName = providerNameInput;
      }
      if (action === "submit_feedback") {
        payload.target = "client";
        payload.rating = Number(providerRatingMap[orderId] || 5);
        payload.comment = providerCommentMap[orderId] || "";
      }
      const res = await fetch("/api/pedidos", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMessage(data?.error || "Erro na ação do prestador.");
        return;
      }
      setStatusMessage("Atualização do prestador registrada!");
      await loadProviderOrders();
    } catch {
      setErrorMessage("Erro ao processar solicitação do prestador.");
    } finally {
      setLoading(false);
    }
  }

  async function handleAdminAction(order, patch) {
    setLoading(true);
    setErrorMessage("");
    setStatusMessage("");
    try {
      const res = await fetch("/api/pedidos", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-admin-pass": adminPass,
        },
        body: JSON.stringify({
          action: "admin_update",
          orderId: order.id,
          providerName: adminProviderMap[order.id] ?? order.providerName,
          providerPayoutAmount: adminPayoutMap[order.id],
          ...patch,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMessage(data?.error || "Erro ao atualizar pedido no painel.");
        return;
      }
      setStatusMessage(`Pedido ${order.id} atualizado com sucesso.`);
      await loadAdminOrders(adminPass);
      await loadProviderOrders();
    } catch {
      setErrorMessage("Erro de rede ao salvar no painel do gestor.");
    } finally {
      setLoading(false);
    }
  }

  const filteredAdminOrders = useMemo(() => {
    return adminOrders.filter((o) => {
      if (adminFilter === "aguardando_pagamento" && o.clientPaid) return false;
      if (
        adminFilter === "em_execucao" &&
        (!o.clientPaid || o.payoutCompleted || o.status === "reprovado")
      ) {
        return false;
      }
      if (
        adminFilter === "aguardando_repasse" &&
        (!o.clientPaid || !o.serviceCompleted || o.payoutCompleted)
      ) {
        return false;
      }
      if (adminFilter === "concluidos" && !o.payoutCompleted) return false;

      if (adminSearch.trim()) {
        const q = adminSearch.trim().toLowerCase();
        const hay = `${o.id} ${o.city} ${o.neighborhood} ${o.serviceSummary} ${o.clientName} ${o.providerName}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [adminOrders, adminFilter, adminSearch]);

  return (
    <section className="mt-8 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
      <div className="mb-5">
        <h2 className="text-xl font-bold text-slate-900">
          Central de pedidos, aprovação, repasse (-10%) e feedback
        </h2>
        <p className="mt-1 text-sm text-slate-600">
          Cliente paga a você primeiro, você seleciona o prestador e repassa após a conclusão com 10% de desconto.
        </p>
      </div>

      <div className="mb-6 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setActiveTab("cliente")}
          className={`rounded-lg px-4 py-2 text-sm font-medium ${
            activeTab === "cliente"
              ? "bg-slate-900 text-white"
              : "bg-slate-100 text-slate-700 hover:bg-slate-200"
          }`}
        >
          Cliente (Pedir e avaliar)
        </button>
        <button
          type="button"
          onClick={() => {
            setActiveTab("prestador");
            loadProviderOrders();
          }}
          className={`rounded-lg px-4 py-2 text-sm font-medium ${
            activeTab === "prestador"
              ? "bg-slate-900 text-white"
              : "bg-slate-100 text-slate-700 hover:bg-slate-200"
          }`}
        >
          Prestador (Vagas e feedback)
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("gestor")}
          className={`rounded-lg px-4 py-2 text-sm font-medium ${
            activeTab === "gestor"
              ? "bg-slate-900 text-white"
              : "bg-slate-100 text-slate-700 hover:bg-slate-200"
          }`}
        >
          Painel do Gestor
        </button>
      </div>

      {statusMessage && (
        <div className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          {statusMessage}
        </div>
      )}
      {errorMessage && (
        <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          {errorMessage}
        </div>
      )}

      {activeTab === "cliente" && (
        <div className="space-y-6">
          <form onSubmit={handleCreateOrder} className="space-y-4 rounded-xl border border-slate-200 bg-slate-50 p-4">
            <h3 className="text-base font-semibold text-slate-900">1. Enviar pedido de serviço e valor proposto</h3>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <input
                type="text"
                maxLength={2}
                placeholder="UF (ex: MG)"
                value={uf}
                onChange={(e) => setUf(e.target.value.toUpperCase())}
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
              />
              <input
                type="text"
                placeholder="Cidade"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
              />
              <input
                type="text"
                placeholder="Bairro (visível ao prestador)"
                value={neighborhood}
                onChange={(e) => setNeighborhood(e.target.value)}
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
              />
            </div>

            <textarea
              rows={2}
              required
              placeholder="O que precisa ser feito?"
              value={serviceSummary}
              onChange={(e) => setServiceSummary(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
            />

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <input
                type="text"
                placeholder="Seu nome (privado: só o gestor vê)"
                value={clientName}
                onChange={(e) => setClientName(e.target.value)}
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
              />
              <input
                type="text"
                placeholder="Seu WhatsApp/telefone (privado)"
                value={clientContact}
                onChange={(e) => setClientContact(e.target.value)}
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <input
                type="text"
                placeholder="Endereço exato com número (privado)"
                value={exactAddress}
                onChange={(e) => setExactAddress(e.target.value)}
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
              />
              <input
                type="number"
                min="0"
                step="0.01"
                placeholder="Valor proposto do serviço (R$)"
                value={clientAmount}
                onChange={(e) => setClientAmount(e.target.value)}
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="rounded-lg bg-slate-900 px-5 py-2.5 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50"
            >
              {loading ? "Enviando..." : "Enviar pedido e aguardar pagamento"}
            </button>

            {lastOrderId && (
              <p className="text-xs font-medium text-slate-700">
                Código do seu pedido: <span className="font-bold text-slate-900">{lastOrderId}</span>
              </p>
            )}
          </form>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <form onSubmit={handleClientConfirmValue} className="space-y-3 rounded-xl border border-slate-200 p-4">
              <h3 className="text-sm font-semibold text-slate-900">2. Confirmar valor final após conclusão</h3>
              <input
                type="text"
                placeholder="Código do pedido (ex: PED-...)"
                value={closeOrderId}
                onChange={(e) => setCloseOrderId(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
              />
              <input
                type="number"
                min="1"
                step="0.01"
                placeholder="Valor final pago (R$)"
                value={finalAmount}
                onChange={(e) => setFinalAmount(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
              />
              <button
                type="submit"
                disabled={loading}
                className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700"
              >
                Informar valor final
              </button>
            </form>

            <form onSubmit={handleClientFeedback} className="space-y-3 rounded-xl border border-slate-200 p-4">
              <h3 className="text-sm font-semibold text-slate-900">3. Avaliar o prestador</h3>
              <input
                type="text"
                placeholder="Código do pedido (ex: PED-...)"
                value={closeOrderId}
                onChange={(e) => setCloseOrderId(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
              />
              <select
                value={clientRating}
                onChange={(e) => setClientRating(Number(e.target.value))}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
              >
                <option value={5}>5 estrelas - Excelente</option>
                <option value={4}>4 estrelas - Muito bom</option>
                <option value={3}>3 estrelas - Regular</option>
                <option value={2}>2 estrelas - Abaixo do esperado</option>
                <option value={1}>1 estrela - Ruim</option>
              </select>
              <input
                type="text"
                placeholder="Comentário sobre o serviço"
                value={clientComment}
                onChange={(e) => setClientComment(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
              />
              <button
                type="submit"
                disabled={loading}
                className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800"
              >
                Enviar avaliação ao prestador
              </button>
            </form>
          </div>
        </div>
      )}

      {activeTab === "prestador" && (
        <div className="space-y-4">
          <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 sm:flex-row sm:items-center">
            <input
              type="text"
              placeholder="Seu nome ou apelido profissional"
              value={providerNameInput}
              onChange={(e) => setProviderNameInput(e.target.value)}
              className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
            />
            <button
              type="button"
              onClick={loadProviderOrders}
              className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800"
            >
              Atualizar vagas
            </button>
          </div>

          <p className="text-xs text-slate-500">
            Sigilo ativo: telefone e endereço exato do cliente ficam protegidos com o gestor até a liberação.
          </p>

          {providerOrders.length === 0 ? (
            <p className="rounded-xl border border-dashed border-slate-300 p-6 text-center text-sm text-slate-500">
              Nenhuma vaga liberada no momento.
            </p>
          ) : (
            <div className="space-y-4">
              {providerOrders.map((order) => {
                const rep = order.providerName
                  ? providerReputation[order.providerName.trim().toLowerCase()]
                  : null;
                return (
                  <div key={order.id} className="rounded-xl border border-slate-200 p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-sm font-bold text-slate-900">
                        {order.id} • {order.city} - {order.uf} ({order.neighborhood})
                      </span>
                      <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-medium text-amber-900">
                        {STATUS_LABELS[order.status] || order.status}
                      </span>
                    </div>

                    <p className="mt-2 text-sm text-slate-800">{order.serviceSummary}</p>
                    <p className="mt-2 text-sm font-semibold text-emerald-700">
                      Repasse líquido garantido (-10% já descontado): {formatBRL(order.providerPayoutAmount)}
                    </p>
                    {order.providerName && (
                      <p className="mt-1 text-xs text-slate-600">
                        Prestador atribuído: <strong>{order.providerName}</strong>
                        {rep ? ` • Reputação: ★ ${rep.avg} (${rep.count})` : ""}
                      </p>
                    )}

                    {(order.clientFeedback || order.providerFeedback) && (
                      <div className="mt-3 space-y-1.5 text-xs">
                        {order.clientFeedback && (
                          <div className="rounded-lg border border-slate-200 bg-slate-50 p-2">
                            <strong>Avaliação do cliente:</strong> {"★".repeat(order.clientFeedback.rating)} —{" "}
                            {order.clientFeedback.comment}
                          </div>
                        )}
                        {order.providerFeedback && (
                          <div className="rounded-lg border border-slate-200 bg-slate-50 p-2">
                            <strong>Sua avaliação ao cliente:</strong> {"★".repeat(order.providerFeedback.rating)} —{" "}
                            {order.providerFeedback.comment}
                          </div>
                        )}
                      </div>
                    )}

                    <div className="mt-4 flex flex-wrap gap-2">
                      {!order.providerAccepted && (
                        <button
                          type="button"
                          onClick={() => handleProviderAction(order.id, "provider_accept")}
                          className="rounded-lg bg-emerald-600 px-4 py-2 text-xs font-medium text-white hover:bg-emerald-700"
                        >
                          Aceitar serviço
                        </button>
                      )}
                      {order.providerAccepted && !order.serviceCompleted && (
                        <button
                          type="button"
                          onClick={() => handleProviderAction(order.id, "provider_finish_service")}
                          className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-medium text-white hover:bg-blue-700"
                        >
                          Marcar serviço finalizado
                        </button>
                      )}
                    </div>

                    {order.serviceCompleted && !order.providerFeedback && (
                      <div className="mt-4 grid grid-cols-1 gap-2 border-t border-slate-100 pt-3 sm:grid-cols-3">
                        <select
                          value={providerRatingMap[order.id] || 5}
                          onChange={(e) =>
                            setProviderRatingMap((prev) => ({ ...prev, [order.id]: Number(e.target.value) }))
                          }
                          className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs text-slate-900"
                        >
                          <option value={5}>5 ★ Cliente excelente</option>
                          <option value={4}>4 ★ Bom cliente</option>
                          <option value={3}>3 ★ Regular</option>
                          <option value={2}>2 ★ Difícil</option>
                          <option value={1}>1 ★ Problemático</option>
                        </select>
                        <input
                          type="text"
                          placeholder="Avalie o cliente (clareza, local...)"
                          value={providerCommentMap[order.id] || ""}
                          onChange={(e) =>
                            setProviderCommentMap((prev) => ({ ...prev, [order.id]: e.target.value }))
                          }
                          className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs text-slate-900"
                        />
                        <button
                          type="button"
                          onClick={() => handleProviderAction(order.id, "submit_feedback")}
                          className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800"
                        >
                          Avaliar cliente
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {activeTab === "gestor" && (
        <div className="space-y-5">
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
            <label className="block text-xs font-medium text-slate-600">Chave de acesso do gestor</label>
            <div className="mt-2 flex flex-wrap gap-2">
              <input
                type="password"
                placeholder="Digite sua chave de gestor"
                value={adminPass}
                onChange={(e) => setAdminPass(e.target.value)}
                className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
              />
              <button
                type="button"
                onClick={() => loadAdminOrders(adminPass)}
                className="rounded-lg bg-slate-900 px-5 py-2 text-sm font-medium text-white hover:bg-slate-800"
              >
                Entrar no painel
              </button>
            </div>
          </div>

          {adminUnlocked && adminSummary && (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-xs text-slate-700">
                <span>
                  Persistência ativa:{" "}
                  <strong>
                    {adminSummary.storageMode === "supabase"
                      ? "Supabase (banco em nuvem)"
                      : "Fallback local (/tmp)"}
                  </strong>
                </span>
                <span>Comissão padrão do gestor: 10% • Repasse ao prestador: 90%</span>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                  <p className="text-xs font-medium text-slate-500">Recebido dos clientes</p>
                  <p className="mt-1 text-lg font-bold text-slate-900">
                    {formatBRL(adminSummary.totalGrossPaid)}
                  </p>
                </div>
                <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4">
                  <p className="text-xs font-medium text-emerald-700">Seu lucro líquido (10%)</p>
                  <p className="mt-1 text-lg font-bold text-emerald-900">
                    {formatBRL(adminSummary.totalPlatformProfit)}
                  </p>
                </div>
                <div className="rounded-xl border border-amber-200 bg-amber-50 p-4">
                  <p className="text-xs font-medium text-amber-700">A repassar aos prestadores</p>
                  <p className="mt-1 text-lg font-bold text-amber-900">
                    {formatBRL(adminSummary.pendingProviderPayout)}
                  </p>
                </div>
                <div className="rounded-xl border border-blue-200 bg-blue-50 p-4">
                  <p className="text-xs font-medium text-blue-700">Já repassado (90%)</p>
                  <p className="mt-1 text-lg font-bold text-blue-900">
                    {formatBRL(adminSummary.totalPaidToProviders)}
                  </p>
                </div>
              </div>

              {Array.isArray(adminSummary.providerBreakdown) &&
                adminSummary.providerBreakdown.length > 0 && (
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                    <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-600">
                      Resumo por prestador
                    </h3>
                    <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                      {adminSummary.providerBreakdown.map((prov) => {
                        const rep = adminSummary.providerReputation?.[prov.name.toLowerCase()];
                        return (
                          <div
                            key={prov.name}
                            className="rounded-lg border border-slate-200 bg-white p-3 text-xs text-slate-700"
                          >
                            <div className="font-bold text-slate-900">
                              {prov.name} {rep ? <span className="text-amber-700">• ★ {rep.avg}</span> : null}
                            </div>
                            <div className="mt-1">
                              Serviços: <strong>{prov.ordersCount}</strong> ({prov.completedCount} concluídos)
                            </div>
                            <div className="mt-0.5 text-emerald-700">
                              Recebido líquido: <strong>{formatBRL(prov.paidNetTotal)}</strong>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex flex-wrap gap-1.5">
                  {[
                    { id: "todos", label: `Todos (${adminOrders.length})` },
                    { id: "aguardando_pagamento", label: `Aguardando pgto (${adminSummary.awaitingClientPaymentCount})` },
                    { id: "em_execucao", label: `Em andamento (${adminSummary.activeCount})` },
                    { id: "aguardando_repasse", label: "Prontos p/ repasse" },
                    { id: "concluidos", label: `Concluídos (${adminSummary.completedCount})` },
                  ].map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setAdminFilter(f.id)}
                      className={`rounded-lg px-3 py-1.5 text-xs font-medium ${
                        adminFilter === f.id
                          ? "bg-slate-900 text-white"
                          : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>

                <input
                  type="text"
                  placeholder="Buscar por pedido, cidade, cliente ou prestador..."
                  value={adminSearch}
                  onChange={(e) => setAdminSearch(e.target.value)}
                  className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs text-slate-900 sm:w-72"
                />
              </div>

              {filteredAdminOrders.length === 0 ? (
                <p className="rounded-xl border border-dashed border-slate-300 p-6 text-center text-sm text-slate-500">
                  Nenhum pedido encontrado neste filtro.
                </p>
              ) : (
                <div className="space-y-4">
                  {filteredAdminOrders.map((order) => {
                    const grossBase = Number(order.clientFinalAmount ?? order.clientAmount ?? 0);
                    const autoNet90 = Number((grossBase * 0.9).toFixed(2));
                    const cRep = order.clientName
                      ? adminSummary.clientReputation?.[order.clientName.trim().toLowerCase()]
                      : null;
                    const pRep = order.providerName
                      ? adminSummary.providerReputation?.[order.providerName.trim().toLowerCase()]
                      : null;

                    return (
                      <div key={order.id} className="rounded-xl border border-slate-200 p-4">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-sm font-bold text-slate-900">
                            {order.id} • {order.city} - {order.uf}
                          </span>
                          <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-medium text-amber-900">
                            {STATUS_LABELS[order.status] || order.status}
                          </span>
                        </div>

                        <p className="mt-2 text-sm text-slate-800">{order.serviceSummary}</p>

                        <div className="mt-3 grid grid-cols-1 gap-2 rounded-lg bg-slate-50 p-3 text-xs text-slate-700 sm:grid-cols-2">
                          <div>
                            <strong>Cliente (privado):</strong> {order.clientName || "-"}{" "}
                            {cRep ? <span className="text-amber-700">(★ {cRep.avg})</span> : null}
                          </div>
                          <div>
                            <strong>Contacto (privado):</strong> {order.clientContact || "-"}
                          </div>
                          <div>
                            <strong>Morada exata (privada):</strong> {order.exactAddress || "-"}
                          </div>
                          <div>
                            <strong>Pagamento do cliente:</strong>{" "}
                            {order.clientPaid ? "Confirmado (recebido)" : "Pendente"}
                          </div>
                          <div>
                            <strong>Valor base do cliente:</strong> {formatBRL(grossBase)}
                          </div>
                          <div>
                            <strong>Teu desconto (10%):</strong> {formatBRL(order.feeAmount)}
                          </div>
                          <div>
                            <strong>Repasse ao prestador (90%):</strong> {formatBRL(order.calculatedNetPayout)}
                          </div>
                          <div>
                            <strong>Depósito ao prestador:</strong>{" "}
                            {order.payoutCompleted ? "Depositado" : "Pendente"}
                          </div>
                        </div>

                        {(order.clientFeedback || order.providerFeedback) && (
                          <div className="mt-3 grid grid-cols-1 gap-2 text-xs sm:grid-cols-2">
                            {order.clientFeedback && (
                              <div className="rounded-lg border border-slate-200 bg-white p-2.5">
                                <strong>Avaliação do cliente ao prestador:</strong>{" "}
                                {"★".repeat(order.clientFeedback.rating)} — {order.clientFeedback.comment}
                              </div>
                            )}
                            {order.providerFeedback && (
                              <div className="rounded-lg border border-slate-200 bg-white p-2.5">
                                <strong>Avaliação do prestador ao cliente:</strong>{" "}
                                {"★".repeat(order.providerFeedback.rating)} — {order.providerFeedback.comment}
                              </div>
                            )}
                          </div>
                        )}

                        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                          <div>
                            <label className="block text-xs text-slate-600">
                              Selecionar / atribuir prestador{" "}
                              {pRep ? <span className="text-amber-700">(Reputação ★ {pRep.avg})</span> : null}
                            </label>
                            <input
                              type="text"
                              placeholder="Nome do prestador escolhido"
                              value={adminProviderMap[order.id] ?? ""}
                              onChange={(e) =>
                                setAdminProviderMap((prev) => ({ ...prev, [order.id]: e.target.value }))
                              }
                              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
                            />
                          </div>

                          <div>
                            <label className="block text-xs text-slate-600">Valor de repasse (-10%)</label>
                            <div className="mt-1 flex gap-2">
                              <input
                                type="number"
                                step="0.01"
                                value={adminPayoutMap[order.id] ?? ""}
                                onChange={(e) =>
                                  setAdminPayoutMap((prev) => ({ ...prev, [order.id]: e.target.value }))
                                }
                                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
                              />
                              <button
                                type="button"
                                onClick={() =>
                                  setAdminPayoutMap((prev) => ({ ...prev, [order.id]: String(autoNet90) }))
                                }
                                className="whitespace-nowrap rounded-lg border border-slate-300 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100"
                              >
                                Aplicar -10% ({formatBRL(autoNet90)})
                              </button>
                            </div>
                          </div>
                        </div>

                        <div className="mt-4 flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              handleAdminAction(order, {
                                clientPaid: true,
                                status: "aprovado_para_prestador",
                              })
                            }
                            className="rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-emerald-700"
                          >
                            1. Confirmar pagamento do cliente e liberar prestador
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              handleAdminAction(order, {
                                serviceCompleted: true,
                                status: "servico_finalizado",
                              })
                            }
                            className="rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-blue-700"
                          >
                            2. Marcar serviço finalizado
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              handleAdminAction(order, {
                                clientPaid: true,
                                serviceCompleted: true,
                                payoutCompleted: true,
                                status: "repasse_concluido",
                              })
                            }
                            className="rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-medium text-white hover:bg-slate-800"
                          >
                            3. Depositar ao prestador (-10%)
                          </button>
                          <button
                            type="button"
                            onClick={() => handleAdminAction(order, { status: "reprovado" })}
                            className="rounded-lg bg-rose-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-rose-700"
                          >
                            Reprovar
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          )}
        </div>
      )}
    </section>
  );
}
