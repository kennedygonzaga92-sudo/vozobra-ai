import { NextResponse } from "next/server";

export async function POST(request) {
  try {
    const { promptTexto } = await request.json();
    const apiKey = process.env.GEMINI_API_KEY;

    if (!apiKey || apiKey === "COLE_AQUI_SUA_NOVA_CHAVE_DO_GEMINI") {
      return NextResponse.json(
        { error: "Configure GEMINI_API_KEY no arquivo .env.local antes de testar." },
        { status: 400 }
      );
    }

    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [
            {
              parts: [
                {
                  text: `Você é um assistente técnico para serviços no Brasil. Analise o pedido do cliente e gere: 1) Resumo do serviço, 2) Estimativa de materiais/etapas, 3) Faixa de referência para orçamento e cálculo de comissão de 10% da plataforma. Pedido: ${promptTexto}`
                }
              ]
            }
          ]
        })
      }
    );

    const data = await response.json();
    const textoGerado =
      data?.candidates?.[0]?.content?.parts?.[0]?.text ||
      "Não foi possível gerar o escopo agora.";

    return NextResponse.json({ resultado: textoGerado });
  } catch (erro) {
    return NextResponse.json(
      { error: "Falha ao processar a solicitação com a IA." },
      { status: 500 }
    );
  }
}
