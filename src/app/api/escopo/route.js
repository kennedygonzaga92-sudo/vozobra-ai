import { NextResponse } from "next/server";

const CLIENT_PROMPT = `Você é o consultor especialista do VozObra AI para CLIENTES no Brasil.
Seja claro, simples e acolhedor, sem jargões técnicos difíceis e sem expor margens internas de prestadores.
Responda em português com:
1) DIAGNÓSTICO DO PEDIDO: serviço, local, medidas e objetivo.
2) O QUE CONFIRMAR: até 3 perguntas curtas sobre material, acesso, acabamento ou prazo.
3) QUALIDADE E GARANTIA: o que observar no serviço bem feito.
4) ESTIMATIVA MÉDIA: faixa de mão de obra no Brasil e tempo estimado.`;

const PROVIDER_PROMPT = `Você é o engenheiro de orçamentos do VozObra AI para PRESTADORES DE SERVIÇO no Brasil.
Seja objetivo, prático e focado em lucro, execução e fechamento rápido.
Responda em português com:
1) ESCOPO E VISTORIA: diagnóstico técnico, riscos ocultos e o que conferir no local.
2) ETAPAS E MATERIAIS: sequência da obra e estimativa de materiais.
3) 3 CENÁRIOS DE PREÇO + COMISSÃO 10%: Básico, Padrão e Premium, mostrando simulação de 10%.
4) PROPOSTA PARA WHATSAPP: mensagem curta e profissional pronta para copiar e enviar.`;

export async function POST(req) {
  try {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return NextResponse.json({ error: "GEMINI_API_KEY não configurada." }, { status: 500 });
    }
    const body = await req.json();
    const role = body?.role === "client" ? "client" : "provider";
    const systemPrompt = role === "client" ? CLIENT_PROMPT : PROVIDER_PROMPT;
    const textInput = typeof body?.text === "string" ? body.text.trim() : "";
    const audioBase64 = typeof body?.audioBase64 === "string" ? body.audioBase64 : "";
    const mimeType = typeof body?.mimeType === "string" ? body.mimeType.trim() : "audio/webm";
    const imageBase64 = typeof body?.imageBase64 === "string" ? body.imageBase64 : "";
    const imageMimeType = typeof body?.imageMimeType === "string" ? body.imageMimeType.trim() : "image/jpeg";

    if (!textInput && !audioBase64 && !imageBase64) {
      return NextResponse.json({ error: "Envie texto, áudio ou foto." }, { status: 400 });
    }
    const parts = [];
    if (audioBase64) {
      parts.push({ inlineData: { data: audioBase64, mimeType: mimeType.split(";")[0] || "audio/webm" } });
    }
    if (imageBase64) {
      parts.push({ inlineData: { data: imageBase64, mimeType: imageMimeType.split(";")[0] || "image/jpeg" } });
    }
    parts.push({
      text: textInput
        ? `Contexto: ${textInput}\nGere a resposta completa para o perfil selecionado.`
        : "Analise o áudio e/ou a imagem e gere a resposta completa para o perfil selecionado.",
    });

    const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`;
    const geminiRes = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: systemPrompt }] },
        contents: [{ role: "user", parts }],
      }),
    });

    const data = await geminiRes.json();
    if (!geminiRes.ok) {
      return NextResponse.json({ error: data?.error?.message || "Erro na API Gemini." }, { status: 500 });
    }
    const result = data?.candidates?.[0]?.content?.parts?.map((p) => p?.text || "").join("").trim() || "Sem resposta.";
    return NextResponse.json({ result });
  } catch {
    return NextResponse.json({ error: "Erro interno no servidor." }, { status: 500 });
  }
}
