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
    Prefer: "return=representation",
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
  const code = err?.code || err?.cause?.code || "";
  const msg = err?.message || "erro de rede";
  return `Falha de rede no Supabase (host=${host}): ${msg}${code ? ` [${code}]` : ""}`;
}

export async function listOrders() {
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

export async function upsertOrder(order) {
  if (!order || !order.id) {
    throw new Error("Pedido invalido sem ID.");
  }

  if (!hasSupabaseConfig()) {
    const current = readLocalOrders();
    const idx = current.findIndex((item) => item.id === order.id);
    if (idx >= 0) {
      current[idx] = order;
    } else {
      current.unshift(order);
    }
    writeLocalOrders(current);
    return order;
  }

  const baseUrl = getCleanSupabaseUrl();
  const endpoint = `${baseUrl}/rest/v1/vozobra_orders?on_conflict=id`;

  let res;
  try {
    res = await httpsJsonRequest(endpoint, {
      method: "POST",
      headers: getSupabaseHeaders(),
      body: JSON.stringify([
        {
          id: order.id,
          data: order,
          updated_at: new Date().toISOString(),
        },
      ]),
    });
  } catch (err) {
    throw new Error(formatNetworkError(err, baseUrl));
  }

  if (!res.ok) {
    throw new Error(`Erro ao salvar pedido no Supabase (${res.status}): ${res.text}`);
  }

  return order;
}

export async function listOrdersSafe() {
  try {
    return await listOrders();
  } catch {
    return readLocalOrders();
  }
}
