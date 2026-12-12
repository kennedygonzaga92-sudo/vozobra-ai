import fs from "fs";
import path from "path";
import https from "https";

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
    Prefer: "return=representation,resolution=merge-duplicates",
  };
}

function httpsJsonRequest(urlString, { method = "GET", headers = {}, body = null } = {}) {
  return new Promise((resolve, reject) => {
    const parsed = new URL(urlString);
    const payload = body ? Buffer.from(body, "utf8") : null;
    const req = https.request(
      {
        protocol: parsed.protocol,
        hostname: parsed.hostname,
        port: parsed.port || 443,
        path: `${parsed.pathname}${parsed.search}`,
        method,
        headers: {
          ...headers,
          ...(payload ? { "Content-Length": payload.length } : {}),
        },
        timeout: 10000,
      },
      (res) => {
        let chunks = "";
        res.setEncoding("utf8");
        res.on("data", (d) => (chunks += d));
        res.on("end", () => {
          resolve({
            ok: res.statusCode >= 200 && res.statusCode < 300,
            status: res.statusCode,
            text: chunks,
          });
        });
      }
    );
    req.on("timeout", () => {
      req.destroy(new Error("Request timeout after 10000ms"));
    });
    req.on("error", (err) => {
      reject(err);
    });
    if (payload) req.write(payload);
    req.end();
  });
}

function ensureLocalDataDir() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

export function readLocalOrders() {
  try {
    ensureLocalDataDir();
    if (!fs.existsSync(DB_FILE)) {
      return [];
    }
    const raw = fs.readFileSync(DB_FILE, "utf8");
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function writeLocalOrders(orders) {
  ensureLocalDataDir();
  fs.writeFileSync(DB_FILE, JSON.stringify(orders, null, 2), "utf8");
}

function formatNetworkError(err, baseUrl) {
  let host = "desconhecido";
  try {
    host = new URL(baseUrl).hostname;
  } catch {}
  const code = err?.code || err?.cause?.code || err?.errno || "";
  const msg = err?.message || "erro de rede";
  return `Falha de rede no Supabase (host=${host}): ${msg}${code ? ` [${code}]` : ""}`;
}

export function calculatePayoutWithDiscount(amount, discountRate = 0.1) {
  const gross = Number(amount);
  const safeGross = Number.isFinite(gross) && gross > 0 ? gross : 0;
  const rate = Number.isFinite(discountRate) && discountRate >= 0 ? discountRate : 0.1;
  const discountAmount = Number((safeGross * rate).toFixed(2));
  const netPayout = Number(Math.max(0, safeGross - discountAmount).toFixed(2));
  return {
    grossAmount: safeGross,
    discountRate: rate,
    discountAmount,
    netPayout,
  };
}

export function computeMarketplaceAnalytics(orders = []) {
  const list = Array.isArray(orders) ? orders : [];
  let totalClientVolume = 0;
  let totalPlatformFee = 0;
  let totalProviderPayouts = 0;
  let completedPayoutsCount = 0;

  const byStatus = {};
  const byProvider = {};
  const clientRatings = [];
  const providerRatings = [];

  for (const o of list) {
    const status = o?.status || "desconhecido";
    byStatus[status] = (byStatus[status] || 0) + 1;

    const gross = Number(o?.clientFinalAmount ?? o?.clientAmount ?? 0);
    const safeGross = Number.isFinite(gross) && gross > 0 ? gross : 0;
    const { discountAmount, netPayout } = calculatePayoutWithDiscount(safeGross, 0.1);

    if (o?.clientPaid || o?.payoutCompleted || status === "repasse_concluido") {
      totalClientVolume = Number((totalClientVolume + safeGross).toFixed(2));
      totalPlatformFee = Number((totalPlatformFee + discountAmount).toFixed(2));
    }

    const payoutVal =
      Number.isFinite(Number(o?.providerPayoutAmount)) && Number(o?.providerPayoutAmount) > 0
        ? Number(o.providerPayoutAmount)
        : netPayout;

    if (o?.payoutCompleted || status === "repasse_concluido") {
      totalProviderPayouts = Number((totalProviderPayouts + payoutVal).toFixed(2));
      completedPayoutsCount += 1;
    }

    if (o?.providerName) {
      const pName = String(o.providerName).trim();
      if (!byProvider[pName]) {
        byProvider[pName] = {
          providerName: pName,
          ordersCount: 0,
          payoutTotal: 0,
          completedServices: 0,
        };
      }
      byProvider[pName].ordersCount += 1;
      if (o?.serviceCompleted || status === "servico_finalizado" || status === "repasse_concluido") {
        byProvider[pName].completedServices += 1;
      }
      if (o?.payoutCompleted || status === "repasse_concluido") {
        byProvider[pName].payoutTotal = Number(
          (byProvider[pName].payoutTotal + payoutVal).toFixed(2)
        );
      }
    }

    if (o?.clientFeedback && typeof o.clientFeedback.rating === "number") {
      providerRatings.push(o.clientFeedback.rating);
    }
    if (o?.providerFeedback && typeof o.providerFeedback.rating === "number") {
      clientRatings.push(o.providerFeedback.rating);
    }
  }

  const avg = (arr) =>
    arr.length ? Number((arr.reduce((a, b) => a + b, 0) / arr.length).toFixed(2)) : null;

  return {
    totalOrders: list.length,
    byStatus,
    totalClientVolume,
    totalPlatformFee,
    totalProviderPayouts,
    completedPayoutsCount,
    providersSummary: Object.values(byProvider),
    providerReputation: {
      averageRating: avg(providerRatings),
      reviewsCount: providerRatings.length,
    },
    clientReputation: {
      averageRating: avg(clientRatings),
      reviewsCount: clientRatings.length,
    },
  };
}

export function toProviderOrderView(order) {
  return {
    id: order.id,
    createdAt: order.createdAt,
    status: order.status,
    uf: order.uf,
    city: order.city,
    neighborhood: order.neighborhood,
    serviceSummary: order.serviceSummary,
    clientAmount: order.clientAmount,
    clientFinalAmount: order.clientFinalAmount,
    clientPaid: Boolean(order.clientPaid),
    providerPayoutAmount: order.providerPayoutAmount,
    payoutCompleted: Boolean(order.payoutCompleted),
    serviceCompleted: Boolean(order.serviceCompleted),
    providerAccepted: Boolean(order.providerAccepted),
    providerName: order.providerName || "",
    clientFeedback: order.clientFeedback || null,
    providerFeedback: order.providerFeedback || null,
  };
}

export function toAdminOrderView(order) {
  return {
    ...order,
    clientPaid: Boolean(order.clientPaid),
    payoutCompleted: Boolean(order.payoutCompleted),
    serviceCompleted: Boolean(order.serviceCompleted),
    providerAccepted: Boolean(order.providerAccepted),
  };
}

export async function readAllOrders() {
  if (!hasSupabaseConfig()) {
    return readLocalOrders();
  }

  const baseUrl = getCleanSupabaseUrl();
  const endpoint = `${baseUrl}/rest/v1/vozobra_orders?select=id,data,updated_at&order=updated_at.desc`;

  let res;
  try {
    res = await httpsJsonRequest(endpoint, {
      method: "GET",
      headers: getSupabaseHeaders(),
    });
  } catch (err) {
    throw new Error(formatNetworkError(err, baseUrl));
  }

  if (!res.ok) {
    throw new Error(`Erro ao ler pedidos no Supabase (${res.status}): ${res.text}`);
  }

  const rows = JSON.parse(res.text || "[]");
  if (!Array.isArray(rows)) return [];
  return rows.map((row) => ({
    ...(row.data && typeof row.data === "object" ? row.data : {}),
    id: row.id || row.data?.id,
  }));
}

export async function writeAllOrders(orders) {
  const list = Array.isArray(orders) ? orders : [];

  if (!hasSupabaseConfig()) {
    writeLocalOrders(list);
    return list;
  }

  const baseUrl = getCleanSupabaseUrl();
  const endpoint = `${baseUrl}/rest/v1/vozobra_orders?on_conflict=id`;
  const nowIso = new Date().toISOString();

  const payload = list.map((order, index) => {
    const adjustedDate = new Date(Date.now() - index * 1000).toISOString();
    return {
      id: order.id,
      data: order,
      updated_at: order.updatedAt || adjustedDate || nowIso,
    };
  });

  if (payload.length === 0) {
    return [];
  }

  let res;
  try {
    res = await httpsJsonRequest(endpoint, {
      method: "POST",
      headers: getSupabaseHeaders(),
      body: JSON.stringify(payload),
    });
  } catch (err) {
    throw new Error(formatNetworkError(err, baseUrl));
  }

  if (!res.ok) {
    throw new Error(`Erro ao gravar pedidos no Supabase (${res.status}): ${res.text}`);
  }

  return list;
}
