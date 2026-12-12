import { NextResponse } from "next/server";

export async function GET() {
  const rawUrl = String(process.env.SUPABASE_URL || "");
  const trimmedUrl = rawUrl.trim();
  const key = String(process.env.SUPABASE_SERVICE_ROLE_KEY || "").trim();

  let parsedHost = null;
  let urlError = null;
  try {
    parsedHost = new URL(trimmedUrl).hostname;
  } catch (err) {
    urlError = err instanceof Error ? err.message : "invalid URL";
  }

  return NextResponse.json({
    hasRawUrl: Boolean(rawUrl),
    rawLength: rawUrl.length,
    trimmedLength: trimmedUrl.length,
    charCodes: Array.from(rawUrl).map((c) => c.charCodeAt(0)),
    parsedHost,
    urlError,
    hasServiceKey: Boolean(key),
    keyLength: key.length,
  });
}
