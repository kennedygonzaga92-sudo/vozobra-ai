import fs from "fs";
import path from "path";

const BASE_DIR = process.env.VERCEL ? "/tmp" : process.cwd();
const DATA_DIR = path.join(BASE_DIR, "vozobra-data");
const DB_FILE = path.join(DATA_DIR, "pedidos.json");

function getCleanSupabaseUrl() {
  const raw = String(process.env.SUPABASE_URL || "").trim();
  return raw.replace(/\/+$/, "");
}

function getCleanServiceKey() {
  return String(process.env.SUPABASE_SERVICE_ROLE_KEY || "").trim();
}

function hasSupabaseConfig() {
  return Boolean(getCleanSupabaseUrl() && getCleanServiceKey());
}

function getSupabaseHeaders() {
  const key = getCleanServiceKey();
  return {
    apikey: key,
    Authorization: `Bearer ${key}`,
    "Content-Type": "application/json",
    Prefer: "resolution=merge-duplicates,return=representation",
  };
}

function ensureLocalStore() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(DB_FILE)) {
    fs.writeFileSync(DB_FILE, JSON.stringify({ orders: [] }, null, 2), "utf8");
  }
}

function readLocalOrders() {
  try {
    ensureLocalStore();
    const raw = fs.readFileSync(DB_FILE, "utf8");
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed?.orders) ? parsed.orders : [];
  } catch {
    return [];
  }
}

function writeLocalOrders(orders) {
  ensureLocalStore();
  fs.writeFileSync(DB_FILE, JSON.stringify({ orders }, null, 2), "utf8");
}

function buildSupabaseFetchError(prefix, url, err) {
  let host = "url-invalida";
  try {
    host = new URL(url).hostname;
  } catch {
    host = String(url).slice(0, 60);
  }
  const causeCode = err?.cause?.code || err?.cause?.message || "";
  const msg = err instanceof Error ? err.message : "Erro desconhecido";
  const detail = causeCode ? `${msg} [${causeCode}]` : msg;
  return new Error(`${prefix} (host=${host}): ${detail}`);
}

export async function readAllOrders() {
  if (!hasSupabaseConfig()) {
    return readLocalOrders();
  }

  const baseUrl = getCleanSupabaseUrl();
  const url = `${baseUrl}/rest/v1/vozobra_orders?select=id,data,updated_at&order=updated_at.desc`;

  let res;
  try {
    res = await fetch(url, {
      method: "GET",
      headers: getSupabaseHeaders(),
      cache: "no-store",
    });
  } catch (err) {
    throw buildSupabaseFetchError("Falha de rede ao ler no Supabase", url, err);
  }

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Falha ao ler pedidos no Supabase (${res.status}): ${errText}`);
  }

  const rows = await res.json();
  if (!Array.isArray(rows)) return [];
  return rows.map((row) => ({ ...row.data, id: row.data?.id || row.id }));
}

export async function writeAllOrders(orders) {
  if (!hasSupabaseConfig()) {
    writeLocalOrders(orders);
    return;
  }

  const nowIso = new Date().toISOString();
  const payload = orders.map((order) => ({
    id: order.id,
    data: order,
    updated_at: order.createdAt || nowIso,
  }));

  const baseUrl = getCleanSupabaseUrl();
  const url = `${baseUrl}/rest/v1/vozobra_orders?on_conflict=id`;

  let res;
  try {
    res = await fetch(url, {
      method: "POST",
      headers: getSupabaseHeaders(),
      body: JSON.stringify(payload),
    });
  } catch (err) {
    throw buildSupabaseFetchError("Falha de rede ao gravar no Supabase", url, err);
  }

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Falha ao gravar pedidos no Supabase (${res.status}): ${errText}`);
  }
}

export function calculatePayoutWithDiscount(grossAmount, discountRate = 0.1) {
  const gross = Math.max(0, Number(grossAmount || 0));
  const feeAmount = Number((gross * discountRate).toFixed(2));
  const netPayout = Number((gross - feeAmount).toFixed(2));
  return { grossAmount: gross, feeAmount, netPayout };
}

export function computeMarketplaceAnalytics(orders) {
  let totalGrossPaid = 0;
  let totalPlatformProfit = 0;
  let totalPaidToProviders = 0;
  let pendingProviderPayout = 0;
  let awaitingClientPaymentCount = 0;
  let activeCount = 0;
  let completedCount = 0;

  const providerRatings = {};
  const clientRatings = {};
  const providerStats = {};

  for (const o of orders) {
    const baseAmount = Number(o.clientFinalAmount ?? o.clientAmount ?? 0);
    const { feeAmount, netPayout } = calculatePayoutWithDiscount(baseAmount, 0.1);
    const actualNet = Number(o.providerPayoutAmount ?? netPayout);

    if (o.clientPaid) {
      totalGrossPaid += baseAmount;
      totalPlatformProfit += Number((baseAmount - actualNet).toFixed(2)) || feeAmount;
      if (o.payoutCompleted) {
        totalPaidToProviders += actualNet;
      } else if (o.status !== "reprovado") {
        pendingProviderPayout += actualNet;
      }
    } else if (o.status === "aguardando_pagamento_cliente") {
      awaitingClientPaymentCount += 1;
    }

    if (o.payoutCompleted) {
      completedCount += 1;
    } else if (o.status !== "reprovado" && o.status !== "aguardando_pagamento_cliente") {
      activeCount += 1;
    }

    if (o.providerName && o.providerName.trim()) {
      const pKey = o.providerName.trim().toLowerCase();
      if (!providerStats[pKey]) {
        providerStats[pKey] = {
          name: o.providerName.trim(),
          ordersCount: 0,
          completedCount: 0,
          paidNetTotal: 0,
        };
      }
      providerStats[pKey].ordersCount += 1;
      if (o.serviceCompleted || o.payoutCompleted) {
        providerStats[pKey].completedCount += 1;
      }
      if (o.payoutCompleted) {
        providerStats[pKey].paidNetTotal = Number(
          (providerStats[pKey].paidNetTotal + actualNet).toFixed(2)
        );
      }
    }

    if (o.providerName && o.clientFeedback?.rating) {
      const key = o.providerName.trim().toLowerCase();
      if (!providerRatings[key]) {
        providerRatings[key] = { name: o.providerName.trim(), sum: 0, count: 0 };
      }
      providerRatings[key].sum += Number(o.clientFeedback.rating);
      providerRatings[key].count += 1;
    }

    if (o.clientName && o.providerFeedback?.rating) {
      const key = o.clientName.trim().toLowerCase();
      if (!clientRatings[key]) {
        clientRatings[key] = { name: o.clientName.trim(), sum: 0, count: 0 };
      }
      clientRatings[key].sum += Number(o.providerFeedback.rating);
      clientRatings[key].count += 1;
    }
  }

  const formatAvg = (map) => {
    const out = {};
    for (const [k, v] of Object.entries(map)) {
      out[k] = {
        name: v.name,
        avg: Number((v.sum / v.count).toFixed(1)),
        count: v.count,
      };
    }
    return out;
  };

  return {
    storageMode: hasSupabaseConfig() ? "supabase" : "local_tmp",
    totalGrossPaid: Number(totalGrossPaid.toFixed(2)),
    totalPlatformProfit: Number(totalPlatformProfit.toFixed(2)),
    totalPaidToProviders: Number(totalPaidToProviders.toFixed(2)),
    pendingProviderPayout: Number(pendingProviderPayout.toFixed(2)),
    awaitingClientPaymentCount,
    activeCount,
    completedCount,
    providerReputation: formatAvg(providerRatings),
    clientReputation: formatAvg(clientRatings),
    providerBreakdown: Object.values(providerStats),
  };
}

export function toProviderOrderView(order) {
  const baseAmount = Number(order.clientFinalAmount ?? order.clientAmount ?? 0);
  const { netPayout } = calculatePayoutWithDiscount(baseAmount, 0.1);
  return {
    id: order.id,
    createdAt: order.createdAt,
    status: order.status,
    uf: order.uf,
    city: order.city,
    neighborhood: order.neighborhood,
    serviceSummary: order.serviceSummary,
    clientPaid: Boolean(order.clientPaid),
    providerPayoutAmount: order.providerPayoutAmount ?? netPayout,
    providerAccepted: Boolean(order.providerAccepted),
    providerName: order.providerName || "",
    serviceCompleted: Boolean(order.serviceCompleted),
    payoutCompleted: Boolean(order.payoutCompleted),
    clientFeedback: order.clientFeedback || null,
    providerFeedback: order.providerFeedback || null,
  };
}

export function toAdminOrderView(order) {
  const baseAmount = Number(order.clientFinalAmount ?? order.clientAmount ?? 0);
  const calc = calculatePayoutWithDiscount(baseAmount, 0.1);
  return {
    ...order,
    feeAmount: calc.feeAmount,
    calculatedNetPayout: calc.netPayout,
  };
}
