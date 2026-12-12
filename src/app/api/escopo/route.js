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
  const baseSimulada = totalCustosDiretos > 0 ? Math.max(totalCustosDiretos + 180, 220) : 220;
  const taxa10 = Number((baseSimulada * 0.1).toFixed(2));
  const liquido90 = Number((baseSimulada - taxa10).toFixed(2));

  if (totalCustosDiretos <= 0) {
    return `CUSTOS EXTRAS INFORMADOS PELO PRESTADOR: Nenhum valor extra informado.
Referência de repasse na plataforma: taxa fixa de 10% sobre o valor acordado e 90% líquido para o prestador (ex.: em serviço de R$ ${baseSimulada.toFixed(2)}, taxa de R$ ${taxa10.toFixed(2)} e repasse líquido de R$ ${liquido90.toFixed(2)}).`;
  }
  return `CUSTOS EXTRAS INFORMADOS PELO PRESTADOR:
- Deslocamento/combustível: R$ ${deslocamento.toFixed(2)}
- Ajudante/apoio: R$ ${ajudanteExtra.toFixed(2)}
- Outros custos/insumos diretos: R$ ${outrosCustos.toFixed(2)}
- Total de custos diretos informados: R$ ${totalCustosDiretos.toFixed(2)}
Calcule o valor sugerido do serviço cobrindo os custos diretos acima, mostre o desconto de 10% da plataforma, o repasse líquido (90%) e o lucro líquido real após descontar os custos diretos.`;
}

const CLIENT_PROMPT = `Você é o assistente operacional do VozObra AI no Brasil, especializado em triagem, diagnóstico técnico, estimativa de serviço e preparação de pedidos para clientes.

Como responder:
- Se a mensagem for apenas saudação ou papo curto ("oi", "tudo bem", "bom dia", "obrigado"), responda de forma natural, amigável e breve, e lembre que você está pronto para avaliar problemas, fotos, áudios ou montar um pedido.
- Quando houver necessidade de serviço, reparo, reforma, instalação ou dúvida técnica, entregue de forma clara e direta:
  1. **Diagnóstico provável:** o que pode estar ocorrendo e cuidados imediatos de segurança (se houver risco elétrico, hidráulico ou estrutural).
  2. **O que preparar / materiais:** o que separar ou verificar antes do atendimento.
  3. **Estimativa e próximo passo na plataforma:** faixa de valor sugerida na região e orientação clara para clicar em **"Transformar em Pedido"** e enviar o pedido na Central logo abaixo (com pagamento em custódia ao gestor e liberação após execução).
- Nunca diga que não pode ajudar com pedidos ou atendimento da plataforma; o fluxo de pedido e custódia existe na Central logo abaixo.
- Não faça listas longas de perguntas; encerre dizendo que está à disposição para refinar detalhes.`;

const PROVIDER_PROMPT = `Você é o assistente operacional do VozObra AI no Brasil, especializado em apoiar prestadores de serviço e profissionais de obra na precificação, triagem técnica, margem e fechamento.

Como responder:
- Se a mensagem for apenas saudação ou papo curto ("oi", "tudo bem", "valeu"), responda de forma natural, direta e curta, lembrando que você ajuda com orçamento, cálculo de margem (-10% da plataforma) e roteiro do serviço.
- Quando o assunto for serviço, orçamento, execução, materiais, custos ou preço, entregue de forma objetiva e prática:
  1. **Leitura técnica e execução:** o que conferir na visita/foto/áudio, etapas principais e pontos de atenção para evitar retrabalho.
  2. **Composição de valor e repasse (-10%):** estime o valor do serviço na região, some os custos extras informados, destaque a taxa de 10% da plataforma e o repasse líquido (90%) / lucro estimado.
  3. **Mensagem rápida para WhatsApp:** um texto curto e direto para o prestador enviar ou alinhar com o cliente/gestor.
- Não faça interrogatório com várias perguntas; encerre informando que está à disposição para ajustar valores ou detalhes.`;

function looksLikeServiceTopic(text) {
  const clean = (text || "").toLowerCase();
  return /(obra|reforma|muro|parede|telhado|piso|reboco|pintura|hidráulic|hidraulic|elétric|eletric|vazamento|infiltra|preço|preco|valor|orçamento|orcamento|diária|diaria|material|cimento|areia|tijolo|prazo|vistoria|serviço|servico|cliente|profissional|pedreiro|ajudante|lucro|comissão|comissao|torneira|chuveiro|tomada|disjuntor|rápido|rapido)/.test(clean);
}

function extractSuggestedAmount(rawText) {
  if (!rawText) return "";
  const matches = [...rawText.matchAll(/R\$\s*([0-9]+(?:[.,][0-9]{1,2})?)/gi)];
  if (!matches.length) return "";
  const last = matches[matches.length - 1][1].replace(/\./g, "").replace(",", ".");
  const num = Number(last);
  return Number.isFinite(num) && num > 0 ? num.toFixed(2) : "";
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

    const textInput = typeof body?.text === "string" ? body.text.trim() : "";
    const audioBase64 = typeof body?.audioBase64 === "string" ? body.audioBase64 : "";
    const mimeType = typeof body?.mimeType === "string" ? body.mimeType.trim() : "audio/webm";
    const imageBase64 = typeof body?.imageBase64 === "string" ? body.imageBase64 : "";
    const imageMimeType = typeof body?.imageMimeType === "string" ? body.imageMimeType.trim() : "image/jpeg";

    const hasServiceContext = Boolean(audioBase64 || imageBase64 || looksLikeServiceTopic(textInput) || stage === "vistoria");
    const regionalContext = hasServiceContext ? `\n\n${getRegionalContext(uf, city)}` : "";
    const profitContext = role === "provider" && hasServiceContext ? `\n\n${buildProfitContext(body)}` : "";
    const stageInstruction = hasServiceContext
      ? `\n\nETAPA DO ATENDIMENTO: ${stage} (diagnostico = análise inicial; refinar = respostas complementares/ajustes de escopo; vistoria = conferência final/entrega da obra).`
      : "";
    const basePrompt = role === "client" ? CLIENT_PROMPT : PROVIDER_PROMPT;
    const systemPrompt = `${basePrompt}${stageInstruction}${regionalContext}${profitContext}`;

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

Responda diretamente ao que foi dito ou perguntado, mantendo a orientação prática para o usuário.`
          : `Local: ${city || "-"} / ${uf || "-"} | Etapa: ${stage}
Mensagem: ${textInput}
Responda de forma clara, estruturada e direta conforme o perfil.`
        : `Mensagem do usuário:
${textInput}

Responda de forma natural, direta e humana ao que foi dito, sem forçar assunto de obra se a mensagem for apenas conversa ou saudação.`
      : `Local: ${city || "-"} / ${uf || "-"} | Etapa: ${stage}
Analise o áudio e/ou a imagem e responda de forma clara, estruturada e prática conforme o perfil.`;

    parts.push({ text: promptText });

    const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`;
    const geminiRes = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: systemPrompt }] },
        contents: [{ role: "user", parts }],
        generationConfig: {
          temperature: 0.45,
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

    const suggestedAmount = extractSuggestedAmount(result);
    const neighborhoodMatch = textInput.match(/bairro\s+([a-zà-ú0-9\s-]{2,30})/i);
    const suggestedNeighborhood = neighborhoodMatch ? neighborhoodMatch[1].trim() : "";

    return NextResponse.json({
      result,
      draft: {
        uf,
        city: city.trim(),
        neighborhood: suggestedNeighborhood,
        clientAmount: suggestedAmount,
      },
    });
  } catch (err) {
    const detail = err instanceof Error ? err.message : "Falha inesperada";
    return NextResponse.json({ error: `Falha no servidor: ${detail}` }, { status: 500 });
  }
}
