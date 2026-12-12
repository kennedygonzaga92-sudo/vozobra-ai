import { NextResponse } from "next/server";

const UF_BASE = {
  SP: { nome: "São Paulo", pedreiroDia: 260, ajudanteDia: 150, fatorSINAPI: 1.14 },
  MG: { nome: "Minas Gerais", pedreiroDia: 210, ajudanteDia: 120, fatorSINAPI: 1.00 },
  RJ: { nome: "Rio de Janeiro", pedreiroDia: 250, ajudanteDia: 145, fatorSINAPI: 1.12 },
  PR: { nome: "Paraná", pedreiroDia: 230, ajudanteDia: 135, fatorSINAPI: 1.06 },
  SC: { nome: "Santa Catarina", pedreiroDia: 245, ajudanteDia: 140, fatorSINAPI: 1.10 },
  RS: { nome: "Rio Grande do Sul", pedreiroDia: 235, ajudanteDia: 135, fatorSINAPI: 1.08 },
  BA: { nome: "Bahia", pedreiroDia: 195, ajudanteDia: 110, fatorSINAPI: 0.94 },
  GO: { nome: "Goiás", pedreiroDia: 215, ajudanteDia: 125, fatorSINAPI: 1.02 },
  DF: { nome: "Distrito Federal", pedreiroDia: 265, ajudanteDia: 150, fatorSINAPI: 1.16 },
};

function getRegionalContext(uf, city) {
  const cleanUf = (uf || "").toUpperCase().trim();
  const cleanCity = (city || "").trim();
  const base = UF_BASE[cleanUf] || { nome: cleanUf || "Brasil", pedreiroDia: 220, ajudanteDia: 125, fatorSINAPI: 1.0 };
  const lowerCity = cleanCity.toLowerCase();

  let fatorCidade = 1.0;
  let notaLocal = "Mercado regional padrão.";

  if (["santos", "guarujá", "praia grande", "são vicente", "balneário camboriú", "florianópolis"].includes(lowerCity)) {
    fatorCidade = 1.18;
    notaLocal = "Região litorânea/portuária: custo de vida elevado, regras rígidas de condomínio/horário e insumos resistentes à maresia.";
  } else if (["são paulo", "rio de janeiro", "brasília", "belo horizonte", "curitiba", "campinas"].includes(lowerCity)) {
    fatorCidade = 1.15;
    notaLocal = "Grande centro urbano: maior custo de deslocamento, estacionamento e mão de obra especializada.";
  } else if (["pouso alegre", "varginha", "poços de caldas", "são josé dos campos", "uberlândia", "ribeirão preto"].includes(lowerCity)) {
    fatorCidade = 1.04;
    notaLocal = "Polo regional com boa oferta de materiais e mão de obra competitiva.";
  }

  const pedreiroAjustado = Math.round(base.pedreiroDia * fatorCidade);
  const ajudanteAjustado = Math.round(base.ajudanteDia * fatorCidade);

  return `LOCALIZAÇÃO DO SERVIÇO: ${cleanCity || "Cidade não informada"} - ${base.nome} (${cleanUf || "UF"}).
REFERÊNCIA REGIONAL CALIBRADA (Base SINAPI + Fator Municipal):
- Diária média profissional qualificado: R$ ${pedreiroAjustado}/dia
- Diária média ajudante/servente: R$ ${ajudanteAjustado}/dia
- Observação local: ${notaLocal}
Use obrigatoriamente esses parâmetros regionais como âncora para calcular a mão de obra e os cenários de preço.`;
}

const CLIENT_PROMPT = `Você é o consultor especialista do VozObra AI para CLIENTES no Brasil.
Seja claro, simples e acolhedor, sem jargões técnicos difíceis e sem expor margens internas de prestadores.
Responda em português com:
1) DIAGNÓSTICO DO PEDIDO: serviço, local, medidas e objetivo.
2) O QUE CONFIRMAR: até 3 perguntas curtas sobre material, acesso, acabamento ou prazo.
3) QUALIDADE E GARANTIA: o que observar no serviço bem feito.
4) ESTIMATIVA MÉDIA: faixa de mão de obra adequada à cidade/estado informado e tempo estimado.`;

const PROVIDER_PROMPT = `Você é o engenheiro de orçamentos do VozObra AI para PRESTADORES DE SERVIÇO no Brasil.
Seja objetivo, prático e focado em lucro, execução e fechamento rápido.
Responda em português com:
1) ESCOPO E VISTORIA: diagnóstico técnico, riscos ocultos e o que conferir no local.
2) ETAPAS E MATERIAIS: sequência da obra e estimativa de materiais.
3) 3 CENÁRIOS DE PREÇO + COMISSÃO 10%: Básico, Padrão e Premium, ancorados na referência regional e mostrando simulação de 10%.
4) PROPOSTA PARA WHATSAPP: mensagem curta e profissional pronta para copiar e enviar.`;

export async function POST(req) {
  try {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return NextResponse.json({ error: "GEMINI_API_KEY não configurada." }, { status: 500 });
    }
    const body = await req.json();
    const role = body?.role === "client" ? "client" : "provider";
    const uf = typeof body?.uf === "string" ? body.uf : "";
    const city = typeof body?.city === "string" ? body.city : "";
    const regionalContext = getRegionalContext(uf, city);
    const systemPrompt = `${role === "client" ? CLIENT_PROMPT : PROVIDER_PROMPT}

${regionalContext}`;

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
        ? `Local: ${city || "-"} / ${uf || "-"}
Descrição: ${textInput}
Gere a resposta completa para o perfil selecionado.`
        : `Local: ${city || "-"} / ${uf || "-"}
Analise o áudio e/ou a imagem e gere a resposta completa para o perfil selecionado.`,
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
