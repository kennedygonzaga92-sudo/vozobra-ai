import { NextResponse } from "next/server";
import {
  readAllOrders,
  writeAllOrders,
  calculatePayoutWithDiscount,
  computeMarketplaceAnalytics,
  toProviderOrderView,
  toAdminOrderView,
} from "@/lib/marketplaceStore";

const ADMIN_PASS = process.env.ADMIN_PASSCODE || "vozobra-admin";

function isAuthorizedAdmin(req, body) {
  const headerPass = req.headers.get("x-admin-pass") || "";
  const bodyPass = typeof body?.adminPass === "string" ? body.adminPass : "";
  return headerPass === ADMIN_PASS || bodyPass === ADMIN_PASS;
}

function formatErrorDetail(err, fallbackMessage) {
  if (!(err instanceof Error)) {
    return fallbackMessage;
  }
  const causeCode = err?.cause?.code || err?.cause?.message || "";
  return causeCode ? `${err.message} [${causeCode}]` : err.message;
}

export async function GET(req) {
  try {
    const { searchParams } = new URL(req.url);
    const view = searchParams.get("view") || "provider";
    const orders = await readAllOrders();
    const analytics = computeMarketplaceAnalytics(orders);

    if (view === "admin") {
      if (!isAuthorizedAdmin(req, null)) {
        return NextResponse.json({ error: "Acesso restrito ao gestor." }, { status: 401 });
      }
      return NextResponse.json({
        orders: orders.map(toAdminOrderView),
        summary: analytics,
      });
    }

    const availableForProvider = orders
      .filter(
        (o) =>
          o.status !== "aguardando_aprovacao" &&
          o.status !== "reprovado" &&
          o.status !== "aguardando_pagamento_cliente"
      )
      .map(toProviderOrderView);

    return NextResponse.json({
      orders: availableForProvider,
      providerReputation: analytics.providerReputation,
    });
  } catch (err) {
    const detail = formatErrorDetail(err, "Erro ao carregar pedidos.");
    return NextResponse.json({ error: detail }, { status: 500 });
  }
}

export async function POST(req) {
  try {
    const body = await req.json();
    const action = typeof body?.action === "string" ? body.action : "create_order";
    const orders = await readAllOrders();

    if (action === "create_order") {
      const uf = String(body?.uf || "").trim().toUpperCase();
      const city = String(body?.city || "").trim();
      const neighborhood = String(body?.neighborhood || "").trim();
      const serviceSummary = String(body?.serviceSummary || "").trim();
      const clientName = String(body?.clientName || "").trim();
      const clientContact = String(body?.clientContact || "").trim();
      const exactAddress = String(body?.exactAddress || "").trim();
      const clientAmount = Number(body?.clientAmount || 0);

      if (!serviceSummary) {
        return NextResponse.json({ error: "Descreva o serviço que precisa ser feito." }, { status: 400 });
      }

      const { netPayout } = calculatePayoutWithDiscount(clientAmount, 0.1);

      const newOrder = {
        id: `PED-${Date.now().toString(36).toUpperCase()}`,
        createdAt: new Date().toISOString(),
        status: "aguardando_pagamento_cliente",
        uf,
        city,
        neighborhood: neighborhood || "Região a combinar com o gestor",
        serviceSummary,
        clientName,
        clientContact,
        exactAddress,
        clientAmount: Number.isFinite(clientAmount) ? clientAmount : 0,
        clientFinalAmount: null,
        clientPaid: false,
        providerPayoutAmount: netPayout,
        payoutCompleted: false,
        serviceCompleted: false,
        providerAccepted: false,
        providerName: "",
        clientFeedback: null,
        providerFeedback: null,
      };

      orders.unshift(newOrder);
      await writeAllOrders(orders);
      return NextResponse.json({ ok: true, orderId: newOrder.id, status: newOrder.status });
    }

    const orderId = String(body?.orderId || "").trim();
    const idx = orders.findIndex((o) => o.id === orderId);
    if (idx === -1) {
      return NextResponse.json({ error: "Pedido não encontrado." }, { status: 404 });
    }

    if (action === "admin_update") {
      if (!isAuthorizedAdmin(req, body)) {
        return NextResponse.json({ error: "Senha de gestor inválida." }, { status: 401 });
      }

      const current = orders[idx];
      const clientPaid =
        typeof body?.clientPaid === "boolean" ? body.clientPaid : Boolean(current.clientPaid);
      const serviceCompleted =
        typeof body?.serviceCompleted === "boolean"
          ? body.serviceCompleted
          : Boolean(current.serviceCompleted);
      const payoutCompleted =
        typeof body?.payoutCompleted === "boolean" ? body.payoutCompleted : Boolean(current.payoutCompleted);

      const assignedProvider =
        typeof body?.providerName === "string" && body.providerName.trim()
          ? body.providerName.trim()
          : current.providerName;

      const grossRef = Number(current.clientFinalAmount ?? current.clientAmount ?? 0);
      const { netPayout: autoNet } = calculatePayoutWithDiscount(grossRef, 0.1);
      const payout =
        body?.providerPayoutAmount !== undefined && body.providerPayoutAmount !== ""
          ? Number(body.providerPayoutAmount)
          : autoNet;

      let nextStatus = typeof body?.status === "string" ? body.status : current.status;

      if (!clientPaid && (nextStatus === "aprovado_para_prestador" || payoutCompleted)) {
        return NextResponse.json(
          { error: "Confirme primeiro o pagamento do cliente antes de liberar ou repassar ao prestador." },
          { status: 400 }
        );
      }

      if (current.payoutCompleted && payoutCompleted && nextStatus === "repasse_concluido") {
        return NextResponse.json(
          { error: "O repasse deste pedido já foi concluído anteriormente." },
          { status: 400 }
        );
      }

      if (payoutCompleted) {
        nextStatus = "repasse_concluido";
      } else if (serviceCompleted && nextStatus === "em_execucao") {
        nextStatus = "servico_finalizado";
      } else if (clientPaid && assignedProvider && nextStatus === "aguardando_pagamento_cliente") {
        nextStatus = "aprovado_para_prestador";
      }

      orders[idx] = {
        ...current,
        clientPaid,
        providerName: assignedProvider,
        providerAccepted: Boolean(assignedProvider) || Boolean(current.providerAccepted),
        serviceCompleted,
        payoutCompleted,
        providerPayoutAmount: Number.isFinite(payout) ? payout : autoNet,
        status: nextStatus,
      };

      await writeAllOrders(orders);
      return NextResponse.json({ ok: true, order: toAdminOrderView(orders[idx]) });
    }

    if (action === "provider_accept") {
      if (!orders[idx].clientPaid) {
        return NextResponse.json(
          { error: "Serviço só é liberado após confirmação de pagamento do cliente ao gestor." },
          { status: 400 }
        );
      }
      const providerName =
        String(body?.providerName || "").trim() || orders[idx].providerName || "Prestador cadastrado";
      orders[idx] = {
        ...orders[idx],
        providerAccepted: true,
        providerName,
        status: "em_execucao",
      };
      await writeAllOrders(orders);
      return NextResponse.json({ ok: true, order: toProviderOrderView(orders[idx]) });
    }

    if (action === "provider_finish_service") {
      orders[idx] = {
        ...orders[idx],
        serviceCompleted: true,
        status: orders[idx].payoutCompleted ? "repasse_concluido" : "servico_finalizado",
      };
      await writeAllOrders(orders);
      return NextResponse.json({ ok: true });
    }

    if (action === "client_confirm_value") {
      const finalVal = Number(body?.clientFinalAmount);
      if (!Number.isFinite(finalVal) || finalVal <= 0) {
        return NextResponse.json({ error: "Informe um valor final válido." }, { status: 400 });
      }
      const { netPayout } = calculatePayoutWithDiscount(finalVal, 0.1);
      orders[idx] = {
        ...orders[idx],
        clientFinalAmount: finalVal,
        providerPayoutAmount: netPayout,
        status: orders[idx].payoutCompleted ? "repasse_concluido" : "valor_informado_cliente",
      };
      await writeAllOrders(orders);
      return NextResponse.json({ ok: true });
    }

    if (action === "submit_feedback") {
      const target = body?.target === "provider" ? "provider" : "client";
      const rating = Math.min(5, Math.max(1, Number(body?.rating || 5)));
      const comment = String(body?.comment || "").trim();
      if (!comment) {
        return NextResponse.json({ error: "Escreva um comentário curto para o feedback." }, { status: 400 });
      }
      const payload = { rating, comment, createdAt: new Date().toISOString() };
      if (target === "provider") {
        orders[idx].clientFeedback = payload;
      } else {
        orders[idx].providerFeedback = payload;
      }
      await writeAllOrders(orders);
      return NextResponse.json({ ok: true });
    }

    return NextResponse.json({ error: "Ação desconhecida." }, { status: 400 });
  } catch (err) {
    const detail = formatErrorDetail(err, "Erro ao processar solicitação.");
    return NextResponse.json({ error: detail }, { status: 500 });
  }
}
