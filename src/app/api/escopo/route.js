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

const CLIENT_PROMPT = `Você é um assistente claro, direto e natural no Brasil, ajudando clientes com conversas do dia a dia, dúvidas gerais e assuntos de obras, reformas e serviços.

Como responder:
- Se a mensagem for apenas um cumprimento, saudação ou papo simples (como "oi", "tudo bem", "bom dia", "obrigado"), responda de forma natural, educada e curta — como uma pessoa real responderia, sem puxar assunto de obra, diagnóstico, cidade ou clima se não foi pedido.
- Se o assunto envolver serviço, reforma, reparo, valor, prazo ou execução, responda de forma prática, clara e humana, no tamanho certo do pedido, sem roteiro fixo e sem parecer robô.
- Nunca faça perguntas ao cliente nem peça para responder questionário.
- Encerre de forma simples informando que está à disposição caso queira enviar mais detalhes ou outra dúvida.`;

const PROVIDER_PROMPT = `Você é um assistente prático, claro e natural no Brasil, apoiando prestadores de serviço e profissionais de obra no dia a dia.

Como responder:
- Se a mensagem for apenas um cumprimento, saudação ou papo simples (como "oi", "tudo bem", "valeu"), responda de forma natural, direta e curta — sem enfiar orçamento, comissão, região ou clima quando não há pedido de serviço.
- Quando o assunto for serviço, orçamento, execução, materiais ou preço, responda de forma objetiva e humana, sem repetir blocos engessados e sem parecer sistema automático, usando os dados da região, custos informados, comissão de 10%, lucro líquido e mensagem curta de WhatsApp quando fizer sentido.
- Nunca faça perguntas ao prestador nem crie interrogatório.
- Encerre de forma simples informando que está à disposição caso queira ajustar algum valor ou mandar mais informações.`;

function looksLikeServiceTopic(text) {
  const clean = (text || "").toLowerCase();
  return /(obra|reforma|muro|parede|telhado|piso|reboco|pintura|hidráulic|hidraulic|elétric|eletric|vazamento|infiltra|preço|preco|valor|orçamento|orcamento|diária|diaria|material|cimento|areia|tijolo|prazo|vistoria|serviço|servico|cliente|profissional|pedreiro|ajudante|lucro|comissão|comissao)/.test(clean);
}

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

    const textProbe = typeof body?.text === "string" ? body.text : "";
    const hasServiceContext = Boolean(audioBase64 || imageBase64 || looksLikeServiceTopic(textProbe) || stage === "vistoria");
    const regionalContext = hasServiceContext ? `\n\n${getRegionalContext(uf, city)}` : "";
    const profitContext = role === "provider" && hasServiceContext ? `\n\n${buildProfitContext(body)}` : "";
    const stageInstruction = hasServiceContext
      ? `\n\nETAPA DO ATENDIMENTO: ${stage} (diagnostico = análise inicial; refinar = respostas complementares/ajustes de escopo; vistoria = conferência final/entrega da obra).`
      : "";
    const basePrompt = role === "client" ? CLIENT_PROMPT : PROVIDER_PROMPT;
    const systemPrompt = `${basePrompt}${stageInstruction}${regionalContext}${profitContext}`;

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
      ? hasServiceContext
        ? stage === "refinar"
          ? `Local: ${city || "-"} / ${uf || "-"} | Etapa: ${stage}
Contexto e mensagem de acompanhamento:
${textInput}

Responda diretamente ao que foi dito ou perguntado, de forma natural e sem fazer perguntas ao usuário.`
          : `Local: ${city || "-"} / ${uf || "-"} | Etapa: ${stage}
Mensagem: ${textInput}
Responda de forma clara, natural e direta conforme o perfil.`
        : `Mensagem do usuário:
${textInput}

Responda de forma natural, direta e humana ao que foi dito, sem forçar assunto de obra se a mensagem for apenas conversa ou saudação.`
      : `Local: ${city || "-"} / ${uf || "-"} | Etapa: ${stage}
Analise o áudio e/ou a imagem e responda de forma natural e prática conforme o perfil.`;

    parts.push({ text: promptText });

    const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`;
    const geminiRes = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: systemPrompt }] },
        contents: [{ role: "user", parts }],
        generationConfig: {
          temperature: 0.55,
        },
      }),
    });

    const rawText = await geminiRes.text();
    let data = {};
    try {
      data = JSON.parse(rawText);
    } catch {
      return NextResponse.json(
        { error: `Resposta inválida da API Gemini (HTTP ${geminiRes.status}).` },
        { status: 502 }
      );
    }

    if (!geminiRes.ok) {
      return NextResponse.json(
        { error: data?.error?.message || `Erro na API Gemini (HTTP ${geminiRes.status}).` },
        { status: geminiRes.status || 500 }
      );
    }

    const result =
      data?.candidates?.[0]?.content?.parts
        ?.map((p) => p?.text || "")
        .join("")
        .trim() || "Não foi possível gerar a análise.";

    return NextResponse.json({ result });
  } catch (err) {
    const detail = err instanceof Error ? err.message : "Falha inesperada";
    return NextResponse.json({ error: `Falha no servidor: ${detail}` }, { status: 500 });
  }
}
