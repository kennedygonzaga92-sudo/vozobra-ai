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

function getSeasonFactor() {
  const month = new Date().getMonth() + 1;
  if ([11, 12, 1, 2, 3].includes(month)) {
    return "Período de chuvas/calor e alta demanda de fim de ano/férias: atenção a umidade, infiltrações, secagem e prazos de entrega.";
  }
  return "Período de clima mais seco e fluxo regular: boa janela para obras externas, pintura e acabamentos.";
}

function getRegionalContext(uf, city) {
  const cleanUf = (uf || "").toUpperCase().trim();
  const cleanCity = (city || "").trim();
  const base = UF_BASE[cleanUf] || { nome: cleanUf || "Brasil", pedreiroDia: 220, ajudanteDia: 125, fatorSINAPI: 1.0 };
  const lowerCity = cleanCity.toLowerCase();

  let fatorCidade = 1.0;
  let notaLocal = "Mercado regional padrão com referências de composição civil.";

  if (["santos", "guarujá", "praia grande", "são vicente", "balneário camboriú", "florianópolis"].includes(lowerCity)) {
    fatorCidade = 1.18;
    notaLocal = "Litoral/região portuária: custo de vida elevado, regras rígidas de condomínio/horário e exigência de materiais resistentes à maresia e umidade.";
  } else if (["são paulo", "rio de janeiro", "brasília", "belo horizonte", "curitiba", "campinas"].includes(lowerCity)) {
    fatorCidade = 1.15;
    notaLocal = "Grande centro urbano: maior custo de deslocamento, estacionamento, logística e mão de obra especializada.";
  } else if (["pouso alegre", "varginha", "poços de caldas", "são josé dos campos", "uberlândia", "ribeirão preto"].includes(lowerCity)) {
    fatorCidade = 1.04;
    notaLocal = "Polo regional com boa oferta de materiais e mão de obra competitiva.";
  }

  const pedreiroAjustado = Math.round(base.pedreiroDia * fatorCidade);
  const ajudanteAjustado = Math.round(base.ajudanteDia * fatorCidade);

  return `LOCALIZAÇÃO: ${cleanCity || "Não informada"} - ${base.nome} (${cleanUf || "UF"}).
REFERÊNCIA REGIONAL CALIBRADA (Base SINAPI + Fator Municipal):
- Diária média profissional qualificado: R$ ${pedreiroAjustado}/dia
- Diária média ajudante/servente: R$ ${ajudanteAjustado}/dia
- Dinâmica local: ${notaLocal}
- Sazonalidade atual: ${getSeasonFactor()}
Use obrigatoriamente esses parâmetros regionais como âncora realista para valores, prazos e alertas.`;
}

function buildProfitContext(body) {
  const deslocamento = Number(body?.deslocamento || 0);
  const ajudanteExtra = Number(body?.ajudanteCusto || 0);
  const outrosCustos = Number(body?.outrosCustos || 0);
  const totalCustosDiretos = deslocamento + ajudanteExtra + outrosCustos;
  if (totalCustosDiretos <= 0) {
    return "CUSTOS EXTRAS INFORMADOS PELO PRESTADOR: Nenhum valor extra informado (simule com base na referência regional e destaque comissão de 10%).";
  }
  return `CUSTOS EXTRAS INFORMADOS PELO PRESTADOR:
- Deslocamento/combustível: R$ ${deslocamento.toFixed(2)}
- Ajudante/apoio: R$ ${ajudanteExtra.toFixed(2)}
- Outros custos/insumos diretos: R$ ${outrosCustos.toFixed(2)}
- Total de custos diretos informados: R$ ${totalCustosDiretos.toFixed(2)}
Calcule o lucro líquido estimado descontando esses custos diretos e a comissão de 10%, e aponte o valor mínimo para não ter prejuízo.`;
}

const CLIENT_PROMPT = `Você é o assistente especialista do VozObra AI para CLIENTES no Brasil.
Fale de forma clara, simples, direta e acolhedora, sem jargão técnico pesado e sem expor margens internas do profissional.
REGRA ABSOLUTA: NÃO FAÇA NENHUMA PERGUNTA ao cliente. Não crie lista de perguntas, não pergunte medidas ou detalhes de volta e não peça para o cliente responder questionário. Responda tudo o que foi pedido ou perguntado com o que já foi informado e fique apenas à disposição para ajudar no que o cliente precisar.

Adapte-se ao modo solicitado (diagnostico, refinar ou vistoria) e responda em português com:
1) DIAGNÓSTICO E RESPOSTA DIRETA: entregue logo o diagnóstico prático (o que provavelmente está acontecendo, o que exige atenção e o que fazer agora) e responda diretamente tudo o que o cliente perguntou ou pediu em linguagem simples.
2) ESTIMATIVA REGIONAL, ACORDO CLARO E VISTORIA: faixa média de mão de obra na cidade/estado, prazo estimado, o que costuma entrar vs. o que é cobrado à parte e o que conferir na entrega.
3) À DISPOSIÇÃO: encerre de forma simples informando que você está à disposição caso queira enviar mais detalhes ou outra dúvida.`;

const PROVIDER_PROMPT = `Você é o assistente especialista de orçamento, execução e vistoria do VozObra AI para PRESTADORES DE SERVIÇO no Brasil.
Seja objetivo, prático, claro e focado em lucro líquido, clareza de escopo e fechamento rápido.
REGRA ABSOLUTA: NÃO FAÇA PERGUNTAS para o prestador de serviço no final nem crie interrogatório. Responda tudo o que foi perguntado ou pedido com base no relato e fique apenas à disposição para ajudar no que for preciso.

Adapte-se ao modo solicitado (diagnostico, refinar ou vistoria) e responda em português com:
1) DIAGNÓSTICO, ESCOPO TÉCNICO E RISCOS: o que foi identificado no pedido/áudio/foto, armadilhas comuns e pontos principais do serviço.
2) EXECUÇÃO, MATERIAIS E VISTORIA: etapas práticas, noção de materiais e o que conferir na entrega.
3) 3 CENÁRIOS DE PREÇO + LUCRO LÍQUIDO + COMISSÃO 10%: Econômico, Padrão e Premium ancorados na região, com simulação de comissão de 10%, desconto de custos informados e lucro líquido estimado.
4) ACORDO CLARO E MENSAGEM PRONTA PARA WHATSAPP: o que entra e o que fica fora, mais uma mensagem pronta para copiar e enviar ao cliente.
5) À DISPOSIÇÃO: encerre de forma simples informando que você está à disposição caso queira ajustar algum valor ou mandar mais informações.`;

export async function POST(req) {
  try {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return NextResponse.json({ error: "GEMINI_API_KEY não configurada." }, { status: 500 });
    }

    const body = await req.json();
    const role = body?.role === "client" ? "client" : "provider";
    const stage = typeof body?.stage === "string" ? body.stage : "diagnostico";
    const uf = typeof body?.uf === "string" ? body.uf : "";
    const city = typeof body?.city === "string" ? body.city : "";

    const regionalContext = getRegionalContext(uf, city);
    const profitContext = role === "provider" ? `
${buildProfitContext(body)}` : "";
    const stageInstruction = `ETAPA DO ATENDIMENTO: ${stage} (diagnostico = análise inicial; refinar = respostas complementares/ajustes de escopo; vistoria = conferência final/entrega da obra).`;
    const basePrompt = role === "client" ? CLIENT_PROMPT : PROVIDER_PROMPT;
    const systemPrompt = `${basePrompt}

${stageInstruction}

${regionalContext}${profitContext}`;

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
    const promptText = textInput
      ? stage === "refinar"
        ? `Local: ${city || "-"} / ${uf || "-"} | Etapa: ${stage}
Contexto e pergunta de acompanhamento:
${textInput}

Responda diretamente à pergunta ou ao novo detalhe enviado, mantendo coerência com o caso e sem fazer perguntas ao usuário.`
        : `Local: ${city || "-"} / ${uf || "-"} | Etapa: ${stage}
Relato/Detalhes: ${textInput}
Gere a análise completa conforme o perfil e a etapa.`
      : `Local: ${city || "-"} / ${uf || "-"} | Etapa: ${stage}
Analise o áudio e/ou a imagem e gere a análise completa conforme o perfil e a etapa.`;

    parts.push({ text: promptText });

    const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`;
    const geminiRes = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: systemPrompt }] },
        contents: [{ role: "user", parts }],
        generationConfig: {
          temperature: 0.4,
        },
      }),
    });

    const data = await geminiRes.json();
    if (!geminiRes.ok) {
      return NextResponse.json({ error: data?.error?.message || "Erro na API Gemini." }, { status: 500 });
    }

    const result =
      data?.candidates?.[0]?.content?.parts
        ?.map((p) => p?.text || "")
        .join("")
        .trim() || "Não foi possível gerar a análise.";

    return NextResponse.json({ result });
  } catch {
    return NextResponse.json({ error: "Erro interno no servidor." }, { status: 500 });
  }
}
