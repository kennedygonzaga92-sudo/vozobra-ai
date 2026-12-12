import fs from "fs";
import path from "path";

const BASE_DIR = process.env.VERCEL ? "/tmp" : process.cwd();
const DATA_DIR = path.join(BASE_DIR, "vozobra-data");
const DB_FILE = path.join(DATA_DIR, "pedidos.json");

function hasSupabaseConfig() {
  return Boolean(process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY);
}

function getSupabaseHeaders() {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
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

export async function readAllOrders() {
  if (!hasSupabaseConfig()) {
    return readLocalOrders();
  }

  const url = `${process.env.SUPABASE_URL}/rest/v1/vozobra_orders?select=id,data,updated_at&order=updated_at.desc`;
  const res = await fetch(url, {
    method: "GET",
    headers: getSupabaseHeaders(),
    cache: "no-store",
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Falha ao ler pedidos no Supabase: ${errText}`);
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

  const url = `${process.env.SUPABASE_URL}/rest/v1/vozobra_orders?on_conflict=id`;
  const res = await fetch(url, {
    method: "POST",
    headers: getSupabaseHeaders(),
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Falha ao gravar pedidos no Supabase: ${errText}`);
  }
}

export function calculatePayoutWithDiscount(grossAmount, discountRate = 0.1) {
  const gross = Math.max(0, Number(grossAmount || 0));
  const feeAmount = Number((gross * discountRate).toFixed(2));
  const netPayout = Number((gross - feeAmount).toFixed(2));
  return { grossAmount: gross, feeAmount, netPayout };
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
