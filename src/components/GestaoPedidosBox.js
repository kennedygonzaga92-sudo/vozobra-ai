"use client";

import { useEffect, useState } from "react";

const STATUS_LABEL = {
  aguardando_pagamento_cliente: "Aguardando pagamento do cliente para o gestor",
  aguardando_aprovacao: "Aguardando aprovação do gestor",
  aprovado_para_prestador: "Pago pelo cliente • Liberado para prestador",
  em_execucao: "Em execução pelo prestador",
  valor_informado_cliente: "Valor final informado pelo cliente",
  servico_finalizado: "Serviço finalizado • Aguardando depósito (-10%)",
  repasse_concluido: "Repasse concluído (-10% descontado)",
  reprovado: "Reprovado",
};

function formatBRL(val) {
  const n = Number(val || 0);
  return n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

function calcDiscount10(gross) {
  const n = Math.max(0, Number(gross || 0));
  const fee = Number((n * 0.1).toFixed(2));
  const net = Number((n - fee).toFixed(2));
  return { gross: n, fee, net };
}

export default function GestaoPedidosBox({ defaultUf = "SP", defaultCity = "" }) {
  const [activeTab, setActiveTab] = useState("cliente");

  const [uf, setUf] = useState(defaultUf || "SP");
  const [city, setCity] = useState(defaultCity || "");
  const [neighborhood, setNeighborhood] = useState("");
  const [serviceSummary, setServiceSummary] = useState("");
  const [clientAmount, setClientAmount] = useState("");
  const [clientName, setClientName] = useState("");
  const [clientContact, setClientContact] = useState("");
  const [exactAddress, setExactAddress] = useState("");
  const [creatingOrder, setCreatingOrder] = useState(false);

  const [providerName, setProviderName] = useState("");
  const [providerOrders, setProviderOrders] = useState([]);
  const [adminPass, setAdminPass] = useState("");
  const [adminUnlocked, setAdminUnlocked] = useState(false);
  const [adminOrders, setAdminOrders] = useState([]);
  const [payoutEdits, setPayoutEdits] = useState({});
  const [providerAssignEdits, setProviderAssignEdits] = useState({});

  const [finalAmountByOrder, setFinalAmountByOrder] = useState({});
  const [feedbackDrafts, setFeedbackDrafts] = useState({});
  const [statusMsg, setStatusMsg] = useState("");
  const [errorMsg, setErrorMsg] = useState("");

  useEffect(() => {
    if (defaultUf) setUf(defaultUf);
  }, [defaultUf]);

  useEffect(() => {
    if (defaultCity && !city) setCity(defaultCity);
  }, [defaultCity, city]);

  async function loadProviderOrders() {
    try {
      const res = await fetch("/api/pedidos?view=provider", { cache: "no-store" });
      const data = await res.json();
      if (res.ok && Array.isArray(data.orders)) {
        setProviderOrders(data.orders);
      }
    } catch {
      // ignora erro transitório
    }
  }

  async function loadAdminOrders(passValue = adminPass) {
    setErrorMsg("");
    try {
      const res = await fetch("/api/pedidos?view=admin", {
        cache: "no-store",
        headers: { "x-admin-pass": passValue },
      });
      const data = await res.json();
      if (!res.ok) {
        setAdminUnlocked(false);
        setErrorMsg(data?.error || "Não foi possível abrir o painel de gestor.");
        return;
      }
      setAdminUnlocked(true);
      const list = Array.isArray(data.orders) ? data.orders : [];
      setAdminOrders(list);

      const nextPayouts = {};
      const nextProviders = {};
      for (const o of list) {
        const refVal = Number(o.clientFinalAmount ?? o.clientAmount ?? 0);
        const { net } = calcDiscount10(refVal);
        nextPayouts[o.id] = String(o.providerPayoutAmount ?? net);
        nextProviders[o.id] = o.providerName || "";
      }
      setPayoutEdits(nextPayouts);
      setProviderAssignEdits(nextProviders);
    } catch {
      setErrorMsg("Erro ao consultar pedidos do gestor.");
    }
  }

  useEffect(() => {
    loadProviderOrders();
  }, []);

  async function handleCreateOrder(e) {
    e.preventDefault();
    setErrorMsg("");
    setStatusMsg("");
    setCreatingOrder(true);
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
          clientAmount,
          clientName,
          clientContact,
          exactAddress,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data?.error || "Erro ao enviar o pedido.");
      } else {
        setStatusMsg(`Pedido ${data.orderId} criado. Aguarda o teu pagamento para liberação e seleção do prestador.`);
        setServiceSummary("");
        setClientAmount("");
        setClientName("");
        setClientContact("");
        setExactAddress("");
        await loadProviderOrders();
        if (adminUnlocked) await loadAdminOrders();
      }
    } catch {
      setErrorMsg("Falha de ligação ao enviar o pedido.");
    } finally {
      setCreatingOrder(false);
    }
  }

  async function handleAdminUpdate(order, overrides = {}) {
    setErrorMsg("");
    setStatusMsg("");
    const assignedName =
      overrides.providerName !== undefined
        ? overrides.providerName
        : providerAssignEdits[order.id] ?? order.providerName ?? "";

    const refGross = Number(order.clientFinalAmount ?? order.clientAmount ?? 0);
    const { net } = calcDiscount10(refGross);
    const payoutVal =
      overrides.providerPayoutAmount !== undefined
        ? Number(overrides.providerPayoutAmount)
        : Number(payoutEdits[order.id] ?? net);

    try {
      const res = await fetch("/api/pedidos", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-admin-pass": adminPass,
        },
        body: JSON.stringify({
          action: "admin_update",
          adminPass,
          orderId: order.id,
          clientPaid: overrides.clientPaid !== undefined ? overrides.clientPaid : Boolean(order.clientPaid),
          providerName: assignedName,
          serviceCompleted:
            overrides.serviceCompleted !== undefined
              ? overrides.serviceCompleted
              : Boolean(order.serviceCompleted),
          payoutCompleted:
            overrides.payoutCompleted !== undefined
              ? overrides.payoutCompleted
              : Boolean(order.payoutCompleted),
          providerPayoutAmount: payoutVal,
          status: overrides.status !== undefined ? overrides.status : order.status,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data?.error || "Erro ao atualizar o pedido.");
      } else {
        setStatusMsg(`Pedido ${order.id} atualizado com sucesso.`);
        await loadAdminOrders();
        await loadProviderOrders();
      }
    } catch {
      setErrorMsg("Falha ao atualizar o pedido.");
    }
  }

  async function handleProviderAccept(orderId) {
    setErrorMsg("");
    setStatusMsg("");
    try {
      const res = await fetch("/api/pedidos", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "provider_accept",
          orderId,
          providerName,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data?.error || "Não foi possível aceitar o serviço.");
      } else {
        setStatusMsg("Serviço assumido. Contato e morada exata continuam sob controle do gestor.");
        await loadProviderOrders();
        if (adminUnlocked) await loadAdminOrders();
      }
    } catch {
      setErrorMsg("Falha ao aceitar o serviço.");
    }
  }

  async function handleProviderFinish(orderId) {
    setErrorMsg("");
    setStatusMsg("");
    try {
      const res = await fetch("/api/pedidos", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "provider_finish_service",
          orderId,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data?.error || "Erro ao marcar serviço como finalizado.");
      } else {
        setStatusMsg("Serviço marcado como finalizado para depósito do gestor com 10% de desconto.");
        await loadProviderOrders();
        if (adminUnlocked) await loadAdminOrders();
      }
    } catch {
      setErrorMsg("Falha ao finalizar o serviço.");
    }
  }

  async function handleClientConfirmValue(orderId) {
    setErrorMsg("");
    setStatusMsg("");
    const val = finalAmountByOrder[orderId];
    try {
      const res = await fetch("/api/pedidos", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "client_confirm_value",
          orderId,
          clientFinalAmount: val,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data?.error || "Erro ao registar o valor final.");
      } else {
        setStatusMsg("Valor final registado para conferência do gestor.");
        await loadProviderOrders();
        if (adminUnlocked) await loadAdminOrders();
      }
    } catch {
      setErrorMsg("Falha ao registar o valor final.");
    }
  }

  async function handleSendFeedback(orderId, target) {
    setErrorMsg("");
    setStatusMsg("");
    const key = `${orderId}_${target}`;
    const draft = feedbackDrafts[key] || { rating: 5, comment: "" };
    try {
      const res = await fetch("/api/pedidos", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "submit_feedback",
          orderId,
          target,
          rating: draft.rating,
          comment: draft.comment,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data?.error || "Erro ao enviar feedback.");
      } else {
        setStatusMsg("Feedback registado com sucesso.");
        setFeedbackDrafts((prev) => ({ ...prev, [key]: { rating: 5, comment: "" } }));
        await loadProviderOrders();
        if (adminUnlocked) await loadAdminOrders();
      }
    } catch {
      setErrorMsg("Falha ao enviar feedback.");
    }
  }

  function updateFeedbackDraft(orderId, target, field, value) {
    const key = `${orderId}_${target}`;
    setFeedbackDrafts((prev) => ({
      ...prev,
      [key]: {
        rating: prev[key]?.rating ?? 5,
        comment: prev[key]?.comment ?? "",
        [field]: value,
      },
    }));
  }

  return (
    <section className="mt-8 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">
            Central de pedidos, aprovação, repasse (-10%) e feedback
          </h2>
          <p className="text-sm text-slate-600">
            Cliente paga a você primeiro, você seleciona o prestador e repassa após a conclusão com 10% de desconto.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => {
              setActiveTab("cliente");
              loadProviderOrders();
            }}
            className={`rounded-lg px-3.5 py-2 text-sm font-medium ${
              activeTab === "cliente"
                ? "bg-blue-600 text-white"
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
            className={`rounded-lg px-3.5 py-2 text-sm font-medium ${
              activeTab === "prestador"
                ? "bg-blue-600 text-white"
                : "bg-slate-100 text-slate-700 hover:bg-slate-200"
            }`}
          >
            Prestador (Vagas e feedback)
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("gestor")}
            className={`rounded-lg px-3.5 py-2 text-sm font-medium ${
              activeTab === "gestor"
                ? "bg-slate-900 text-white"
                : "bg-slate-100 text-slate-700 hover:bg-slate-200"
            }`}
          >
            Painel do Gestor
          </button>
        </div>
      </div>

      {statusMsg && (
        <div className="mt-4 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-sm text-emerald-800">
          {statusMsg}
        </div>
      )}
      {errorMsg && (
        <div className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700">
          {errorMsg}
        </div>
      )}

      {activeTab === "cliente" && (
        <div className="mt-5 space-y-6">
          <form onSubmit={handleCreateOrder} className="space-y-3 rounded-xl bg-slate-50 p-4">
            <h3 className="text-sm font-semibold text-slate-800">
              Enviar pedido de serviço e valor proposto
            </h3>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label className="block text-xs font-medium text-slate-600">Estado (UF)</label>
                <input
                  type="text"
                  value={uf}
                  onChange={(e) => setUf(e.target.value)}
                  maxLength={2}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600">Cidade</label>
                <input
                  type="text"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="Ex.: Pouso Alegre"
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600">
                  Bairro / Região (visível sem morada exata)
                </label>
                <input
                  type="text"
                  value={neighborhood}
                  onChange={(e) => setNeighborhood(e.target.value)}
                  placeholder="Ex.: Centro"
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600">
                O que precisa ser feito?
              </label>
              <textarea
                rows={3}
                value={serviceSummary}
                onChange={(e) => setServiceSummary(e.target.value)}
                placeholder="Descreva o serviço com clareza..."
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-medium text-slate-600">
                  Valor que vais pagar pelo serviço (R$)
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={clientAmount}
                  onChange={(e) => setClientAmount(e.target.value)}
                  placeholder="Ex.: 430.00"
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600">
                  Teu nome (privado — só o gestor vê)
                </label>
                <input
                  type="text"
                  value={clientName}
                  onChange={(e) => setClientName(e.target.value)}
                  placeholder="Opcional"
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-medium text-slate-600">
                  Contacto / WhatsApp (privado — não vai para o prestador)
                </label>
                <input
                  type="text"
                  value={clientContact}
                  onChange={(e) => setClientContact(e.target.value)}
                  placeholder="Só visível no painel do gestor"
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600">
                  Morada exata (privada — não vai para o prestador)
                </label>
                <input
                  type="text"
                  value={exactAddress}
                  onChange={(e) => setExactAddress(e.target.value)}
                  placeholder="Rua, número, complemento (só para o gestor)"
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={creatingOrder}
              className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
            >
              {creatingOrder ? "A enviar..." : "Enviar pedido"}
            </button>
          </form>

          <div className="space-y-3">
            <h3 className="text-sm font-semibold text-slate-800">
              Pedidos liberados após pagamento (informar valor final e avaliar prestador)
            </h3>
            {providerOrders.length === 0 ? (
              <p className="text-sm text-slate-500">
                Ainda não há pedidos liberados nesta lista. Eles aparecem após confirmares o pagamento do cliente e selecionares o prestador no Painel do Gestor.
              </p>
            ) : (
              providerOrders.map((order) => {
                const draft = feedbackDrafts[`${order.id}_provider`] || { rating: 5, comment: "" };
                return (
                  <div key={order.id} className="space-y-3 rounded-xl border border-slate-200 p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-slate-700">
                        {order.id} • {order.city || "Cidade"} - {order.uf || "UF"} ({order.neighborhood})
                      </span>
                      <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700">
                        {STATUS_LABEL[order.status] || order.status}
                      </span>
                    </div>
                    <p className="text-sm text-slate-800">{order.serviceSummary}</p>
                    <p className="text-xs text-slate-600">
                      Prestador atribuído: <strong>{order.providerName || "Em seleção pelo gestor"}</strong> •
                      Repasse líquido (-10%): <strong>{formatBRL(order.providerPayoutAmount)}</strong>
                    </p>

                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        placeholder="Valor final que ficou o serviço (R$)"
                        value={finalAmountByOrder[order.id] ?? ""}
                        onChange={(e) =>
                          setFinalAmountByOrder((prev) => ({ ...prev, [order.id]: e.target.value }))
                        }
                        className="w-64 rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                      />
                      <button
                        type="button"
                        onClick={() => handleClientConfirmValue(order.id)}
                        className="rounded-lg bg-slate-800 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-900"
                      >
                        Informar valor final ao gestor
                      </button>
                    </div>

                    <div className="border-t border-slate-100 pt-3">
                      <p className="text-xs font-semibold text-slate-700">
                        Feedback do cliente para o prestador
                      </p>
                      {order.clientFeedback ? (
                        <p className="mt-1 text-xs text-emerald-700">
                          Nota {order.clientFeedback.rating}/5 — &ldquo;{order.clientFeedback.comment}&rdquo;
                        </p>
                      ) : (
                        <div className="mt-2 flex flex-wrap items-center gap-2">
                          <select
                            value={draft.rating}
                            onChange={(e) =>
                              updateFeedbackDraft(order.id, "provider", "rating", Number(e.target.value))
                            }
                            className="rounded-lg border border-slate-300 px-2 py-1.5 text-xs"
                          >
                            <option value={5}>5 estrelas</option>
                            <option value={4}>4 estrelas</option>
                            <option value={3}>3 estrelas</option>
                            <option value={2}>2 estrelas</option>
                            <option value={1}>1 estrela</option>
                          </select>
                          <input
                            type="text"
                            placeholder="Como foi o serviço e a entrega?"
                            value={draft.comment}
                            onChange={(e) =>
                              updateFeedbackDraft(order.id, "provider", "comment", e.target.value)
                            }
                            className="min-w-[220px] flex-1 rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
                          />
                          <button
                            type="button"
                            onClick={() => handleSendFeedback(order.id, "provider")}
                            className="rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-700"
                          >
                            Enviar avaliação
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {activeTab === "prestador" && (
        <div className="mt-5 space-y-4">
          <div className="rounded-xl bg-slate-50 p-4">
            <label className="block text-xs font-medium text-slate-600">
              Teu nome / identificação de prestador
            </label>
            <input
              type="text"
              value={providerName}
              onChange={(e) => setProviderName(e.target.value)}
              placeholder="Ex.: Carlos - Pedreiro"
              className="mt-1 w-full max-w-sm rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            />
            <p className="mt-2 text-xs text-slate-500">
              Contato e morada exata do cliente não são exibidos aqui. O repasse é depositado após finalização com 10% de desconto.
            </p>
          </div>

          {providerOrders.length === 0 ? (
            <p className="text-sm text-slate-500">Nenhum serviço pago e liberado disponível no momento.</p>
          ) : (
            providerOrders.map((order) => {
              const draft = feedbackDrafts[`${order.id}_client`] || { rating: 5, comment: "" };
              return (
                <div key={order.id} className="space-y-3 rounded-xl border border-slate-200 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-slate-700">
                      {order.id} • {order.city || "Cidade"} - {order.uf || "UF"} ({order.neighborhood})
                    </span>
                    <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700">
                      {STATUS_LABEL[order.status] || order.status}
                    </span>
                  </div>
                  <p className="text-sm text-slate-800">{order.serviceSummary}</p>
                  <p className="text-xs text-slate-700">
                    Prestador selecionado: <strong>{order.providerName || "A definir"}</strong> • Valor a receber após finalização (-10%):{" "}
                    <strong>{formatBRL(order.providerPayoutAmount)}</strong>
                  </p>

                  <div className="flex flex-wrap gap-2">
                    {!order.providerAccepted && (
                      <button
                        type="button"
                        onClick={() => handleProviderAccept(order.id)}
                        className="rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-emerald-700"
                      >
                        Aceitar serviço
                      </button>
                    )}

                    {!order.serviceCompleted && (
                      <button
                        type="button"
                        onClick={() => handleProviderFinish(order.id)}
                        className="rounded-lg bg-slate-800 px-3.5 py-2 text-xs font-medium text-white hover:bg-slate-900"
                      >
                        Marcar serviço como finalizado
                      </button>
                    )}
                  </div>

                  <div className="border-t border-slate-100 pt-3">
                    <p className="text-xs font-semibold text-slate-700">
                      Feedback do prestador para o cliente
                    </p>
                    {order.providerFeedback ? (
                      <p className="mt-1 text-xs text-emerald-700">
                        Nota {order.providerFeedback.rating}/5 — &ldquo;{order.providerFeedback.comment}&rdquo;
                      </p>
                    ) : (
                      <div className="mt-2 flex flex-wrap items-center gap-2">
                        <select
                          value={draft.rating}
                          onChange={(e) =>
                            updateFeedbackDraft(order.id, "client", "rating", Number(e.target.value))
                          }
                          className="rounded-lg border border-slate-300 px-2 py-1.5 text-xs"
                        >
                          <option value={5}>5 estrelas</option>
                          <option value={4}>4 estrelas</option>
                          <option value={3}>3 estrelas</option>
                          <option value={2}>2 estrelas</option>
                          <option value={1}>1 estrela</option>
                        </select>
                        <input
                          type="text"
                          placeholder="Avalie clareza do pedido e combinados com o cliente..."
                          value={draft.comment}
                          onChange={(e) =>
                            updateFeedbackDraft(order.id, "client", "comment", e.target.value)
                          }
                          className="min-w-[220px] flex-1 rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
                        />
                        <button
                          type="button"
                          onClick={() => handleSendFeedback(order.id, "client")}
                          className="rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-700"
                        >
                          Enviar avaliação
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {activeTab === "gestor" && (
        <div className="mt-5 space-y-4">
          <div className="flex flex-wrap items-end gap-2 rounded-xl bg-slate-50 p-4">
            <div>
              <label className="block text-xs font-medium text-slate-600">
                Chave de acesso do gestor
              </label>
              <input
                type="password"
                value={adminPass}
                onChange={(e) => setAdminPass(e.target.value)}
                placeholder="Padrão: vozobra-admin"
                className="mt-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              />
            </div>
            <button
              type="button"
              onClick={() => loadAdminOrders(adminPass)}
              className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800"
            >
              Entrar no painel
            </button>
          </div>

          {adminUnlocked && (
            <div className="space-y-4">
              {adminOrders.length === 0 ? (
                <p className="text-sm text-slate-500">Nenhum pedido registado até ao momento.</p>
              ) : (
                adminOrders.map((order) => {
                  const grossReference = Number(order.clientFinalAmount ?? order.clientAmount ?? 0);
                  const { gross, fee, net } = calcDiscount10(grossReference);

                  return (
                    <div key={order.id} className="space-y-3 rounded-xl border border-slate-200 p-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-bold text-slate-800">
                          {order.id} • {order.city || "-"} - {order.uf || "-"}
                        </span>
                        <span className="rounded-full bg-amber-100 px-2.5 py-1 text-xs font-medium text-amber-900">
                          {STATUS_LABEL[order.status] || order.status}
                        </span>
                      </div>

                      <p className="text-sm text-slate-900">{order.serviceSummary}</p>

                      <div className="grid grid-cols-1 gap-2 rounded-lg bg-slate-50 p-3 text-xs text-slate-700 sm:grid-cols-2">
                        <div>
                          <strong>Cliente (privado):</strong> {order.clientName || "Não informado"}
                        </div>
                        <div>
                          <strong>Contacto (privado):</strong> {order.clientContact || "Não informado"}
                        </div>
                        <div className="sm:col-span-2">
                          <strong>Morada exata (privada):</strong> {order.exactAddress || "Não informada"}
                        </div>
                        <div>
                          <strong>Pagamento do cliente para você:</strong>{" "}
                          {order.clientPaid ? "Confirmado (recebido)" : "Aguardando pagamento"}
                        </div>
                        <div>
                          <strong>Valor base do cliente:</strong> {formatBRL(gross)}
                        </div>
                        <div>
                          <strong>Teu desconto (10%):</strong> {formatBRL(fee)}
                        </div>
                        <div>
                          <strong>Repasse calculado ao prestador (90%):</strong> {formatBRL(net)}
                        </div>
                        <div>
                          <strong>Finalização do serviço:</strong>{" "}
                          {order.serviceCompleted ? "Finalizado" : "Em andamento / pendente"}
                        </div>
                        <div>
                          <strong>Depósito / repasse ao prestador:</strong>{" "}
                          {order.payoutCompleted ? "Depositado" : "Pendente"}
                        </div>
                      </div>

                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                        <div>
                          <label className="block text-xs font-medium text-slate-700">
                            Selecionar / atribuir prestador de serviço:
                          </label>
                          <input
                            type="text"
                            value={providerAssignEdits[order.id] ?? ""}
                            onChange={(e) =>
                              setProviderAssignEdits((prev) => ({ ...prev, [order.id]: e.target.value }))
                            }
                            placeholder="Nome do prestador selecionado após pagamento"
                            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                          />
                        </div>

                        <div>
                          <label className="block text-xs font-medium text-slate-700">
                            Valor de repasse ao prestador (-10%):
                          </label>
                          <div className="mt-1 flex items-center gap-2">
                            <input
                              type="number"
                              step="0.01"
                              min="0"
                              value={payoutEdits[order.id] ?? String(net)}
                              onChange={(e) =>
                                setPayoutEdits((prev) => ({ ...prev, [order.id]: e.target.value }))
                              }
                              className="w-36 rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm"
                            />
                            <button
                              type="button"
                              onClick={() =>
                                setPayoutEdits((prev) => ({ ...prev, [order.id]: String(net) }))
                              }
                              className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs text-slate-700 hover:bg-slate-100"
                            >
                              Aplicar -10% ({formatBRL(net)})
                            </button>
                          </div>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            handleAdminUpdate(order, {
                              clientPaid: true,
                              status: "aprovado_para_prestador",
                              providerPayoutAmount: net,
                            })
                          }
                          className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-700"
                        >
                          1. Confirmar pagamento do cliente e liberar prestador
                        </button>

                        <button
                          type="button"
                          onClick={() =>
                            handleAdminUpdate(order, {
                              serviceCompleted: true,
                              status: "servico_finalizado",
                            })
                          }
                          className="rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-700"
                        >
                          2. Marcar serviço finalizado
                        </button>

                        <button
                          type="button"
                          onClick={() =>
                            handleAdminUpdate(order, {
                              serviceCompleted: true,
                              payoutCompleted: true,
                              providerPayoutAmount: payoutEdits[order.id] ?? net,
                              status: "repasse_concluido",
                            })
                          }
                          className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800"
                        >
                          3. Depositar ao prestador (-10%)
                        </button>

                        <button
                          type="button"
                          onClick={() => handleAdminUpdate(order, { status: "reprovado" })}
                          className="rounded-lg bg-red-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-red-700"
                        >
                          Reprovar
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
