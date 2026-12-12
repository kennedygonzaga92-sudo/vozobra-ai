import fs from "fs";
import path from "path";

const BASE_DIR = process.env.VERCEL ? "/tmp" : process.cwd();
const DATA_DIR = path.join(BASE_DIR, "vozobra-data");
const DB_FILE = path.join(DATA_DIR, "pedidos.json");

function ensureStore() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(DB_FILE)) {
    fs.writeFileSync(DB_FILE, JSON.stringify({ orders: [] }, null, 2), "utf8");
  }
}

export function readAllOrders() {
  try {
    ensureStore();
    const raw = fs.readFileSync(DB_FILE, "utf8");
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed?.orders) ? parsed.orders : [];
  } catch {
    return [];
  }
}

export function writeAllOrders(orders) {
  ensureStore();
  fs.writeFileSync(DB_FILE, JSON.stringify({ orders }, null, 2), "utf8");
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
