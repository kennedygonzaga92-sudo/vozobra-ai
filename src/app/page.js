"use client";
import { useState } from "react";

export default function Home() {
  const [pedido, setPedido] = useState("");
  const [resposta, setResposta] = useState("");
  const [carregando, setCarregando] = useState(false);

  async function gerarEscopo(e) {
    e.preventDefault();
    if (!pedido.trim()) return;
    setCarregando(true);
    setResposta("");

    try {
      const res = await fetch("/api/escope", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ promptTexto: pedido }),
      });
      const dados = await res.json();
      setResposta(dados.resultado || dados.error || "Sem resposta.");
    } catch {
      setResposta("Erro de conexão ao consultar a API.");
    } finally {
      setCarregando(false);
    }
  }

  return (
    <main style={{ maxWidth: 720, margin: "40px auto", padding: 20, fontFamily: "sans-serif" }}>
      <h1>VozObra AI — Escopo Inteligente</h1>
      <p>Descreva o serviço que o cliente precisa para gerar o escopo técnico e base de orçamento.</p>

      <form onSubmit={gerarEscopo} style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        <textarea
          rows={4}
          placeholder="Ex.: Preciso levantar uma parede de 1 metro quadrado na área de serviço, com bloco e reboco."
          value={pedido}
          onChange={(e) => setPedido(e.target.value)}
          style={{ padding: 12, fontSize: 16 }}
        />
        <button type="submit" disabled={carregando} style={{ padding: "12px 18px", fontSize: 16, cursor: "pointer" }}>
          {carregando ? "Gerando escopo..." : "Gerar Escopo com IA"}
        </button>
      </form>

      {resposta && (
        <section style={{ marginTop: 24, padding: 16, border: "1px solid #ccc", borderRadius: 8, whiteSpace: "pre-wrap" }}>
          {resposta}
        </section>
      )}
    </main>
  );
}
