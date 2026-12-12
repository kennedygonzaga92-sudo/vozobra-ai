"use client";

import React, { useEffect, useRef, useState } from "react";

const UFS = [
  "AC","AL","AP","AM","BA","CE","DF","ES","GO","MA","MT","MS","MG",
  "PA","PB","PR","PE","PI","RJ","RN","RS","RO","RR","SC","SP","SE","TO"
];



function fileToBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const dataUrl = String(reader.result || "");
      resolve(dataUrl.split(",")[1] || "");
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

export default function EscopoVoiceBox() {
  const [role, setRole] = useState("client");
  const [stage, setStage] = useState("diagnostico");
  const [uf, setUf] = useState("SP");
  const [city, setCity] = useState("Santos");
  const [text, setText] = useState("");
  const [deslocamento, setDeslocamento] = useState("");
  const [ajudanteCusto, setAjudanteCusto] = useState("");
  const [outrosCustos, setOutrosCustos] = useState("");
  const [result, setResult] = useState("");
  const [replyText, setReplyText] = useState("");
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(false);
  const [recording, setRecording] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [copied, setCopied] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [imageData, setImageData] = useState(null);

  const mediaRecorderRef = useRef(null);
  const chunksRef = useRef([]);

  useEffect(() => {
    if (!recording) { setSeconds(0); return; }
    const timer = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(timer);
  }, [recording]);

  async function sendPayload(payload, overrideStage) {
    if (!city.trim()) {
      setErrorMsg("Digite a cidade do serviço para calcular o valor da região.");
      return;
    }
    const activeStage = overrideStage || stage;
    setLoading(true);
    setErrorMsg("");
    setCopied(false);
    try {
      const res = await fetch("/api/escopo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...payload,
          role,
          stage: activeStage,
          uf,
          city: city.trim(),
          deslocamento: Number(deslocamento || 0),
          ajudanteCusto: Number(ajudanteCusto || 0),
          outrosCustos: Number(outrosCustos || 0),
          imageBase64: imageData?.base64,
          imageMimeType: imageData?.mimeType,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data?.error || `Erro (${res.status}) ao consultar a IA.`);
      } else {
        const reply = (data.result || "").trim();
        if (!reply) {
          setErrorMsg("A IA retornou uma resposta vazia. Tente reformular a pergunta.");
        } else {
          setResult(reply);
          setMessages((prev) => [...prev, { role: "assistant", text: reply }]);
          setImageData(null);
        }
      }
    } catch {
      setErrorMsg("Sem conexão no momento. Confira a internet e tente de novo.");
    } finally {
      setLoading(false);
    }
  }

  async function handlePhotoChange(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    const base64 = await fileToBase64(file);
    setImageData({ base64, mimeType: file.type || "image/jpeg", name: file.name });
  }


  async function handleReplySubmit(e) {
    e.preventDefault();
    const currentReply = replyText.trim();
    if (!currentReply || loading || recording) return;

    setMessages((prev) => [...prev, { role: "user", text: currentReply }]);
    setReplyText("");

    const recentHistory = messages
      .slice(-6)
      .map((m) => `${m.role === "user" ? "Usuário" : "IA"}: ${m.text}`)
      .join("\n\n");

    const baseContext = text.trim() ? `Relato inicial:\n${text.trim()}` : "";
    const followUpPrompt = [
      baseContext,
      recentHistory ? `Histórico recente:\n${recentHistory}` : (result ? `Última resposta da IA:\n${result}` : ""),
      `Nova pergunta do usuário:\n${currentReply}`
    ].filter(Boolean).join("\n\n");

    await sendPayload({
      text: followUpPrompt,
    }, "refinar");
  }

  async function handleTextSubmit(e) {
    e.preventDefault();
    if (!text.trim() && !imageData) {
      setErrorMsg("Escreva o que precisa, clique num exemplo rápido, anexe foto ou grave áudio.");
      return;
    }
    const initialMsg = text.trim() || (imageData ? `[Enviou foto: ${imageData.name}]` : "");
    setMessages([{ role: "user", text: initialMsg }]);
    await sendPayload({ text: text.trim() });
  }

  async function startRecording() {
    if (!city.trim()) {
      setErrorMsg("Digite a cidade do serviço antes de gravar o áudio.");
      return;
    }
    setErrorMsg("");
    setResult(""); setReplyText("");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const types = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4"];
      const mimeType = types.find((t) => MediaRecorder.isTypeSupported(t));
      const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
      chunksRef.current = [];
      recorder.ondataavailable = (ev) => { if (ev.data?.size > 0) chunksRef.current.push(ev.data); };
      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const finalMime = recorder.mimeType || "audio/webm";
        const blob = new Blob(chunksRef.current, { type: finalMime });
        chunksRef.current = [];
        if (blob.size < 200) { setErrorMsg("Áudio muito curto. Fale por alguns segundos e pare."); return; }
        const base64 = await fileToBase64(blob);
        await sendPayload({ text: text.trim() || undefined, audioBase64: base64, mimeType: finalMime });
      };
      mediaRecorderRef.current = recorder;
      recorder.start();
      setRecording(true);
    } catch {
      setErrorMsg("Permita o uso do microfone no navegador para gravar por voz.");
    }
  }

  function stopRecording() {
    if (mediaRecorderRef.current && recording) {
      mediaRecorderRef.current.stop();
      setRecording(false);
    }
  }

  function copyResult() {
    if (!result) return;
    navigator.clipboard.writeText(result);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  }

  const isClient = role === "client";

  return (
    <div style={{ maxWidth: 820, margin: "1.5rem auto", padding: "1.25rem 1.5rem 2rem", fontFamily: "system-ui, -apple-system, sans-serif", backgroundColor: "#ffffff", color: "#1f1f1f", borderRadius: 24, border: "1px solid #e3e3e3" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8, marginBottom: 14 }}>
        <div>
          <h1 style={{ fontSize: "1.5rem", fontWeight: 600, margin: 0, color: "#1f1f1f", letterSpacing: "-0.01em" }}>VozObra AI</h1>
          <p style={{ color: "#5f6368", margin: "4px 0 0", fontSize: "0.92rem" }}>
            Fale, escreva ou mande foto. Resposta direta e à disposição para o que precisar.
          </p>
        </div>
        <span style={{ fontSize: "0.78rem", fontWeight: 600, color: "#0b57d0", backgroundColor: "#e8f0fe", padding: "5px 12px", borderRadius: 999 }}>
          {isClient ? "Modo Cliente" : "Modo Prestador"}
        </span>
      </div>

      <div style={{ display: "inline-flex", gap: 8, flexWrap: "wrap", marginBottom: 16 }}>
        <button
          type="button"
          onClick={() => { setRole("client"); setResult(""); setReplyText(""); }}
          disabled={loading || recording}
          style={{
            padding: "8px 16px",
            borderRadius: 999,
            border: isClient ? "1px solid #0b57d0" : "1px solid #dadce0",
            backgroundColor: isClient ? "#e8f0fe" : "#f8f9fa",
            color: isClient ? "#0b57d0" : "#3c4043",
            fontWeight: 600,
            fontSize: "0.88rem",
            cursor: "pointer"
          }}
        >
          Preciso de um Profissional
        </button>
        <button
          type="button"
          onClick={() => { setRole("provider"); setResult(""); setReplyText(""); }}
          disabled={loading || recording}
          style={{
            padding: "8px 16px",
            borderRadius: 999,
            border: !isClient ? "1px solid #00695c" : "1px solid #dadce0",
            backgroundColor: !isClient ? "#e0f2f1" : "#f8f9fa",
            color: !isClient ? "#00695c" : "#3c4043",
            fontWeight: 600,
            fontSize: "0.88rem",
            cursor: "pointer"
          }}
        >
          Prestador de serviço
        </button>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "110px 1fr", gap: 10, marginBottom: 14 }}>
        <div>
          <label style={{ display: "block", fontSize: "0.78rem", fontWeight: 600, color: "#5f6368", marginBottom: 4 }}>Estado</label>
          <select
            value={uf}
            onChange={(e) => setUf(e.target.value)}
            disabled={loading || recording}
            style={{ width: "100%", padding: "9px 12px", borderRadius: 12, border: "1px solid #dadce0", fontSize: "0.92rem", backgroundColor: "#f8f9fa", color: "#1f1f1f" }}
          >
            {UFS.map((u) => <option key={u} value={u}>{u}</option>)}
          </select>
        </div>
        <div>
          <label style={{ display: "block", fontSize: "0.78rem", fontWeight: 600, color: "#5f6368", marginBottom: 4 }}>Cidade</label>
          <input
            type="text"
            value={city}
            onChange={(e) => setCity(e.target.value)}
            placeholder="Ex.: Santos, Pouso Alegre..."
            disabled={loading || recording}
            style={{ width: "100%", padding: "9px 14px", borderRadius: 12, border: "1px solid #dadce0", fontSize: "0.92rem", backgroundColor: "#f8f9fa", color: "#1f1f1f", boxSizing: "border-box" }}
          />
        </div>
      </div>

      {!isClient && (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))", gap: 10, marginBottom: 16, padding: 12, backgroundColor: "#f0f4f9", borderRadius: 16 }}>
          <div>
            <label style={{ display: "block", fontSize: "0.76rem", fontWeight: 600, color: "#444746", marginBottom: 4 }}>Ida e volta / gasolina (R$)</label>
            <input type="number" min="0" step="1" value={deslocamento} onChange={(e) => setDeslocamento(e.target.value)} placeholder="0" disabled={loading || recording} style={{ width: "100%", padding: "8px 10px", borderRadius: 10, border: "1px solid #dadce0", backgroundColor: "#fff", boxSizing: "border-box" }} />
          </div>
          <div>
            <label style={{ display: "block", fontSize: "0.76rem", fontWeight: 600, color: "#444746", marginBottom: 4 }}>Ajudante (R$)</label>
            <input type="number" min="0" step="1" value={ajudanteCusto} onChange={(e) => setAjudanteCusto(e.target.value)} placeholder="0" disabled={loading || recording} style={{ width: "100%", padding: "8px 10px", borderRadius: 10, border: "1px solid #dadce0", backgroundColor: "#fff", boxSizing: "border-box" }} />
          </div>
          <div>
            <label style={{ display: "block", fontSize: "0.76rem", fontWeight: 600, color: "#444746", marginBottom: 4 }}>Outros gastos (R$)</label>
            <input type="number" min="0" step="1" value={outrosCustos} onChange={(e) => setOutrosCustos(e.target.value)} placeholder="0" disabled={loading || recording} style={{ width: "100%", padding: "8px 10px", borderRadius: 10, border: "1px solid #dadce0", backgroundColor: "#fff", boxSizing: "border-box" }} />
          </div>
        </div>
      )}

      {(result || messages.length > 0) && (
        <div style={{ marginTop: 12, marginBottom: 18, padding: "18px 20px", backgroundColor: "#f8fafc", borderRadius: 20, border: "1px solid #e3e3e3" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12, gap: 8, flexWrap: "wrap" }}>
            <span style={{ fontSize: "0.86rem", fontWeight: 700, color: "#1f1f1f" }}>
              {isClient ? `Conversa com o VozObra AI (${city} - ${uf})` : `Orçamento e Conversa (${city} - ${uf})`}
            </span>
            {result && (
              <button
                type="button"
                onClick={copyResult}
                style={{ padding: "6px 14px", backgroundColor: copied ? "#137333" : "#e8eaed", color: copied ? "#fff" : "#1f1f1f", border: "none", borderRadius: 999, fontSize: "0.82rem", fontWeight: 600, cursor: "pointer" }}
              >
                {copied ? "Copiado!" : "Copiar para WhatsApp"}
              </button>
            )}
          </div>
          {messages.length > 0 ? (
            <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              {messages.map((m, idx) => (
                <div
                  key={idx}
                  style={{
                    padding: "12px 14px",
                    borderRadius: 14,
                    backgroundColor: m.role === "user" ? "#e8f0fe" : "#ffffff",
                    border: m.role === "user" ? "1px solid #c2d7fb" : "1px solid #e3e3e3",
                    whiteSpace: "pre-wrap",
                    lineHeight: 1.65,
                    color: "#1f1f1f",
                    fontSize: "0.95rem"
                  }}
                >
                  <div style={{ fontSize: "0.75rem", fontWeight: 700, color: "#5f6368", marginBottom: 4 }}>
                    {m.role === "user" ? "Você" : "VozObra AI"}
                  </div>
                  {m.text}
                </div>
              ))}
            </div>
          ) : (
            <div style={{ whiteSpace: "pre-wrap", lineHeight: 1.7, color: "#1f1f1f", fontSize: "0.97rem" }}>{result}</div>
          )}
        </div>
      )}

      <form onSubmit={result ? handleReplySubmit : handleTextSubmit} style={{ backgroundColor: "#f0f4f9", borderRadius: 24, padding: "14px 16px 12px", border: "1px solid #e0e6ed" }}>
        <textarea
          rows={3}
          style={{ width: "100%", padding: "4px 2px", marginBottom: 10, border: "none", backgroundColor: "transparent", outline: "none", fontSize: "0.98rem", color: "#1f1f1f", resize: "vertical", boxSizing: "border-box" }}
          placeholder={
            result
              ? "Pergunte para a IA o que quiser ou envie mais detalhes..."
              : isClient
              ? "Fale ou escreva o que está acontecendo e o que você precisa..."
              : "Fale ou escreva o serviço, dúvidas, valores ou o que você precisa..."
          }
          value={result ? replyText : text}
          onChange={(e) => (result ? setReplyText(e.target.value) : setText(e.target.value))}
          disabled={loading || recording}
        />

        {imageData && (
          <div style={{ marginBottom: 10, fontSize: "0.84rem", color: "#0b57d0", fontWeight: 600 }}>
            Foto anexada: {imageData.name}{" "}
            <button type="button" onClick={() => setImageData(null)} style={{ marginLeft: 6, color: "#b3261e", background: "none", border: "none", cursor: "pointer", fontWeight: 600 }}>
              Remover
            </button>
          </div>
        )}

        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
            <label style={{ display: "inline-flex", alignItems: "center", gap: 6, padding: "7px 14px", backgroundColor: "#ffffff", border: "1px solid #dadce0", borderRadius: 999, cursor: "pointer", fontSize: "0.85rem", fontWeight: 600, color: "#3c4043" }}>
              <span>+ Foto</span>
              <input type="file" accept="image/*" onChange={handlePhotoChange} disabled={loading || recording} style={{ display: "none" }} />
            </label>

            {!recording ? (
              <button
                type="button"
                onClick={startRecording}
                disabled={loading}
                style={{ padding: "7px 14px", backgroundColor: "#ffffff", color: "#1f1f1f", border: "1px solid #dadce0", borderRadius: 999, fontSize: "0.85rem", fontWeight: 600, cursor: loading ? "not-allowed" : "pointer" }}
              >
                Áudio
              </button>
            ) : (
              <button
                type="button"
                onClick={stopRecording}
                style={{ padding: "7px 14px", backgroundColor: "#d93025", color: "#fff", border: "none", borderRadius: 999, fontSize: "0.85rem", fontWeight: 600, cursor: "pointer" }}
              >
                Parar ({seconds}s)
              </button>
            )}

            {result && (
              <button
                type="button"
                onClick={() => { setResult(""); setReplyText(""); setMessages([]); }}
                disabled={loading || recording}
                style={{ padding: "7px 12px", backgroundColor: "transparent", color: "#5f6368", border: "none", borderRadius: 999, fontSize: "0.83rem", fontWeight: 600, cursor: "pointer" }}
              >
                Nova consulta
              </button>
            )}
          </div>

          <button
            type="submit"
            disabled={loading || recording || (result ? !replyText.trim() : (!text.trim() && !imageData))}
            style={{
              padding: "9px 18px",
              backgroundColor: "#0b57d0",
              color: "#fff",
              border: "none",
              borderRadius: 999,
              fontWeight: 600,
              fontSize: "0.88rem",
              cursor: loading || recording ? "not-allowed" : "pointer"
            }}
          >
            {loading ? "Respondendo..." : result ? "Perguntar para a IA" : isClient ? "Enviar" : "Gerar resposta"}
          </button>
        </div>
      </form>

      {recording && (
        <div style={{ marginTop: 12, padding: "10px 14px", backgroundColor: "#fce8e6", borderRadius: 14, color: "#a50e0e", fontSize: "0.88rem", fontWeight: 600 }}>
          Gravando ({seconds}s)... fale naturalmente e clique em Parar para enviar.
        </div>
      )}
      {errorMsg && <p style={{ marginTop: 12, color: "#b3261e", fontSize: "0.9rem", fontWeight: 600 }}>{errorMsg}</p>}
    </div>
  );
}
