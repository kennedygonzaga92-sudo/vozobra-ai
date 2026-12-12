import { NextResponse } from "next/server";
import {
  readAllOrders,
  writeAllOrders,
  toProviderOrderView,
  toAdminOrderView,
} from "@/lib/marketplaceStore";

const ADMIN_PASS = process.env.ADMIN_PASSCODE || "vozobra-admin";

function isAuthorizedAdmin(req, body) {
  const headerPass = req.headers.get("x-admin-pass") || "";
  const bodyPass = typeof body?.adminPass === "string" ? body.adminPass : "";
  return headerPass === ADMIN_PASS || bodyPass === ADMIN_PASS;
}

export async function GET(req) {
  try {
    const { searchParams } = new URL(req.url);
    const view = searchParams.get("view") || "provider";
    const orders = readAllOrders();

    if (view === "admin") {
      if (!isAuthorizedAdmin(req, null)) {
        return NextResponse.json({ error: "Acesso restrito ao gestor." }, { status: 401 });
      }
      return NextResponse.json({ orders: orders.map(toAdminOrderView) });
    }

    const availableForProvider = orders
      .filter((o) => o.status !== "aguardando_aprovacao" && o.status !== "reprovado")
      .map(toProviderOrderView);

    return NextResponse.json({ orders: availableForProvider });
  } catch (err) {
    const detail = err instanceof Error ? err.message : "Erro ao carregar pedidos.";
    return NextResponse.json({ error: detail }, { status: 500 });
  }
}

export async function POST(req) {
  try {
    const body = await req.json();
    const action = typeof body?.action === "string" ? body.action : "create_order";
    const orders = readAllOrders();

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

      const newOrder = {
        id: `PED-${Date.now().toString(36).toUpperCase()}`,
        createdAt: new Date().toISOString(),
        status: "aguardando_aprovacao",
        uf,
        city,
        neighborhood: neighborhood || "Região a combinar com o gestor",
        serviceSummary,
        clientName,
        clientContact,
        exactAddress,
        clientAmount: Number.isFinite(clientAmount) ? clientAmount : 0,
        clientFinalAmount: null,
        providerPayoutAmount: Number.isFinite(clientAmount) ? clientAmount : 0,
        payoutCompleted: false,
        providerAccepted: false,
        providerName: "",
        clientFeedback: null,
        providerFeedback: null,
      };

      orders.unshift(newOrder);
      writeAllOrders(orders);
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
      const nextStatus = typeof body?.status === "string" ? body.status : orders[idx].status;
      const payout =
        body?.providerPayoutAmount !== undefined
          ? Number(body.providerPayoutAmount)
          : orders[idx].providerPayoutAmount;
      const payoutCompleted =
        typeof body?.payoutCompleted === "boolean" ? body.payoutCompleted : orders[idx].payoutCompleted;

      orders[idx] = {
        ...orders[idx],
        status: nextStatus,
        providerPayoutAmount: Number.isFinite(payout) ? payout : orders[idx].providerPayoutAmount,
        payoutCompleted,
      };
      writeAllOrders(orders);
      return NextResponse.json({ ok: true, order: toAdminOrderView(orders[idx]) });
    }

    if (action === "provider_accept") {
      if (orders[idx].status !== "aprovado_para_prestador") {
        return NextResponse.json({ error: "Serviço não está liberado para aceite." }, { status: 400 });
      }
      const providerName = String(body?.providerName || "").trim() || "Prestador cadastrado";
      orders[idx] = {
        ...orders[idx],
        providerAccepted: true,
        providerName,
        status: "em_execucao",
      };
      writeAllOrders(orders);
      return NextResponse.json({ ok: true, order: toProviderOrderView(orders[idx]) });
    }

    if (action === "client_confirm_value") {
      const finalVal = Number(body?.clientFinalAmount);
      if (!Number.isFinite(finalVal) || finalVal <= 0) {
        return NextResponse.json({ error: "Informe um valor final válido." }, { status: 400 });
      }
      orders[idx] = {
        ...orders[idx],
        clientFinalAmount: finalVal,
        status: "valor_informado_cliente",
      };
      writeAllOrders(orders);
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
      writeAllOrders(orders);
      return NextResponse.json({ ok: true });
    }

    return NextResponse.json({ error: "Ação desconhecida." }, { status: 400 });
  } catch (err) {
    const detail = err instanceof Error ? err.message : "Erro ao processar solicitação.";
    return NextResponse.json({ error: detail }, { status: 500 });
  }
}
