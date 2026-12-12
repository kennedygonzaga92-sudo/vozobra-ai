import { NextResponse } from "next/server";

const SYSTEM_PROMPT = `Você é um assistente técnico de construção civil no Brasil para o VozObra AI.
Com base na descrição do cliente (por texto ou áudio), gere um escopo técnico estruturado em português contendo:
1) Resumo do Serviço (serviço, local, área/medições mencionadas, objetivo)
2) Estimativa de Materiais e Etapas (etapas práticas da obra e materiais aproximados)
3) Faixa de Referência para Orçamento e Comissão (faixa de mão de obra no Brasil e simulação de comissão de 10%, com observação de que são estimativas)
Se o áudio estiver inaudível ou sem detalhes claros, peça educadamente para repetir ou completar as medidas.`;

export async function POST(req: Request) {
  try {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return NextResponse.json(
        { error: "GEMINI_API_KEY não configurada no servidor." },
        { status: 500 }
      );
    }

    const body = await req.json();
    const textInput = typeof body?.text === "string" ? body.text.trim() : "";
    const audioBase64 =
      typeof body?.audioBase64 === "string" ? body.audioBase64 : "";
    const mimeType =
      typeof body?.mimeType === "string" && body.mimeType.trim()
        ? body.mimeType.trim()
        : "audio/webm";

    if (!textInput && !audioBase64) {
      return NextResponse.json(
        { error: "Envie uma descrição em texto ou grave um áudio." },
        { status: 400 }
      );
    }

    const parts: Array<
      | { text: string }
      | { inlineData: { data: string; mimeType: string } }
    > = [];

    if (audioBase64) {
      const cleanMime = mimeType.split(";")[0] || "audio/webm";
      parts.push({
        inlineData: {
          data: audioBase64,
          mimeType: cleanMime,
        },
      });
      parts.push({
        text: textInput
          ? `Contexto adicional do usuário: ${textInput}\nGere o escopo técnico com base no áudio.`
          : "Ouça este áudio do cliente e gere o escopo técnico completo.",
      });
    } else {
      parts.push({ text: textInput });
    }

    const geminiRes = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          systemInstruction: {
            parts: [{ text: SYSTEM_PROMPT }],
          },
          contents: [
            {
              role: "user",
              parts,
            },
          ],
        }),
      }
    );

    const data = await geminiRes.json();

    if (!geminiRes.ok) {
      console.error("Erro da API Gemini:", data);
      return NextResponse.json(
        { error: data?.error?.message || "Falha ao chamar a API do Gemini." },
        { status: 500 }
      );
    }

    const textOutput =
      data?.candidates?.[0]?.content?.parts
        ?.map((p: { text?: string }) => p?.text || "")
        .join("")
        .trim() || "Não foi possível gerar o escopo.";

    return NextResponse.json({ result: textOutput });
  } catch (err) {
    console.error("Erro em /api/escopo:", err);
    return NextResponse.json(
      { error: "Falha ao processar o pedido no servidor." },
      { status: 500 }
    );
  }
}
