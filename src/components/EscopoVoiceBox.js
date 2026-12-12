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
      if (!res.ok) setErrorMsg(data?.error || "Não foi possível gerar agora. Tente novamente.");
      else setResult(data.result || "");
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
    if (!replyText.trim() || loading || recording) return;
    const combinedText = [
      text.trim(),
      result ? `Resposta anterior da IA:\n${result}` : "",
      `Respostas às perguntas:\n${replyText.trim()}`
    ].filter(Boolean).join("\n\n");

    setText(combinedText);
    const currentReply = replyText.trim();
    setReplyText("");
    await sendPayload({
      role,
      uf,
      city,
      stage: "refinar",
      text: `${text.trim()}\nRespostas às perguntas: ${currentReply}`.trim()
    }, "refinar");
  }

  async function handleTextSubmit(e) {
    e.preventDefault();
    if (!text.trim() && !imageData) {
      setErrorMsg("Escreva o que precisa, clique num exemplo rápido, anexe foto ou grave áudio.");
      return;
    }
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
    <div style={{ maxWidth: 820, margin: "1.5rem auto", padding: "1.5rem", fontFamily: "system-ui, sans-serif", backgroundColor: "#fff", border: "1px solid #e2e8f0", borderRadius: 14, boxShadow: "0 4px 20px rgba(0,0,0,0.06)" }}>
      <h1 style={{ fontSize: "1.65rem", fontWeight: 800, marginBottom: 4, color: "#0f172a" }}>VozObra AI</h1>
      <p style={{ color: "#475569", marginBottom: 12 }}>Simples de usar: escolha seu perfil, fale ou escreva como na conversa e receba tudo pronto.</p>

      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", fontSize: "0.82rem", color: "#334155", backgroundColor: "#f8fafc", padding: "8px 12px", borderRadius: 8, marginBottom: 14, border: "1px solid #e2e8f0" }}>
        <span><strong>1.</strong> Escolha Cliente ou Prestador</span>
        <span>•</span>
        <span><strong>2.</strong> Informe Estado e Cidade</span>
        <span>•</span>
        <span><strong>3.</strong> Escreva, grave áudio ou mande foto</span>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginBottom: 14 }}>
        <button type="button" onClick={() => { setRole("client"); setResult(""); setReplyText(""); }} disabled={loading || recording} style={{ padding: "12px", borderRadius: 10, border: isClient ? "2px solid #2563eb" : "1px solid #cbd5e1", backgroundColor: isClient ? "#eff6ff" : "#f8fafc", color: isClient ? "#1d4ed8" : "#334155", fontWeight: 700, cursor: "pointer" }}>
          Preciso de um Profissional
        </button>
        <button type="button" onClick={() => { setRole("provider"); setResult(""); setReplyText(""); }} disabled={loading || recording} style={{ padding: "12px", borderRadius: 10, border: !isClient ? "2px solid #0f766e" : "1px solid #cbd5e1", backgroundColor: !isClient ? "#f0fdfa" : "#f8fafc", color: !isClient ? "#0f766e" : "#334155", fontWeight: 700, cursor: "pointer" }}>
          Prestador de serviço
        </button>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "105px 1fr 185px", gap: 10, marginBottom: 14 }}>
        <div>
          <label style={{ display: "block", fontSize: "0.8rem", fontWeight: 700, color: "#475569", marginBottom: 4 }}>Estado</label>
          <select value={uf} onChange={(e) => setUf(e.target.value)} disabled={loading || recording} style={{ width: "100%", padding: "10px", borderRadius: 8, border: "1px solid #cbd5e1", fontSize: "0.95rem", backgroundColor: "#fff" }}>
            {UFS.map((u) => <option key={u} value={u}>{u}</option>)}
          </select>
        </div>
        <div>
          <label style={{ display: "block", fontSize: "0.8rem", fontWeight: 700, color: "#475569", marginBottom: 4 }}>Cidade (ajusta o valor local)</label>
          <input type="text" value={city} onChange={(e) => setCity(e.target.value)} placeholder="Ex.: Santos, Pouso Alegre..." disabled={loading || recording} style={{ width: "100%", padding: "10px", borderRadius: 8, border: "1px solid #cbd5e1", fontSize: "0.95rem", boxSizing: "border-box" }} />
        </div>
      </div>

      {!isClient && (
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 10, marginBottom: 14, padding: 12, backgroundColor: "#f0fdfa", border: "1px solid #99f6e4", borderRadius: 10 }}>
          <div>
            <label style={{ display: "block", fontSize: "0.78rem", fontWeight: 700, color: "#0f766e", marginBottom: 4 }}>Ida e volta / gasolina (R$)</label>
            <input type="number" min="0" step="1" value={deslocamento} onChange={(e) => setDeslocamento(e.target.value)} placeholder="0" disabled={loading || recording} style={{ width: "100%", padding: "8px", borderRadius: 6, border: "1px solid #cbd5e1", boxSizing: "border-box" }} />
          </div>
          <div>
            <label style={{ display: "block", fontSize: "0.78rem", fontWeight: 700, color: "#0f766e", marginBottom: 4 }}>Ajudante (R$)</label>
            <input type="number" min="0" step="1" value={ajudanteCusto} onChange={(e) => setAjudanteCusto(e.target.value)} placeholder="0" disabled={loading || recording} style={{ width: "100%", padding: "8px", borderRadius: 6, border: "1px solid #cbd5e1", boxSizing: "border-box" }} />
          </div>
          <div>
            <label style={{ display: "block", fontSize: "0.78rem", fontWeight: 700, color: "#0f766e", marginBottom: 4 }}>Outros gastos (R$)</label>
            <input type="number" min="0" step="1" value={outrosCustos} onChange={(e) => setOutrosCustos(e.target.value)} placeholder="0" disabled={loading || recording} style={{ width: "100%", padding: "8px", borderRadius: 6, border: "1px solid #cbd5e1", boxSizing: "border-box" }} />
          </div>
        </div>
      )}


      <form onSubmit={handleTextSubmit}>
        <textarea rows={3} style={{ width: "100%", padding: 12, marginBottom: 12, border: "1px solid #cbd5e1", borderRadius: 10, fontSize: "1rem", boxSizing: "border-box" }} placeholder={isClient ? "Fale ou escreva do seu jeito o que está acontecendo no imóvel..." : "Fale ou escreva o serviço, medidas, o que viu na foto ou o que vai entregar..."} value={text} onChange={(e) => setText(e.target.value)} disabled={loading || recording} />

        <div style={{ marginBottom: 14, display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
          <label style={{ padding: "8px 14px", backgroundColor: "#f1f5f9", border: "1px solid #cbd5e1", borderRadius: 8, cursor: "pointer", fontSize: "0.9rem", fontWeight: 600, color: "#334155" }}>
            Anexar Foto (opcional)
            <input type="file" accept="image/*" onChange={handlePhotoChange} disabled={loading || recording} style={{ display: "none" }} />
          </label>
          {imageData && <span style={{ fontSize: "0.85rem", color: "#0f766e", fontWeight: 600 }}>Foto: {imageData.name} <button type="button" onClick={() => setImageData(null)} style={{ marginLeft: 6, color: "#dc2626", background: "none", border: "none", cursor: "pointer" }}>Remover</button></span>}
        </div>

        <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
          <button type="submit" disabled={loading || recording} style={{ padding: "11px 20px", backgroundColor: isClient ? "#2563eb" : "#0f766e", color: "#fff", border: "none", borderRadius: 10, fontWeight: 700, cursor: loading || recording ? "not-allowed" : "pointer" }}>
            {loading ? "Montando resposta..." : isClient ? "Ver Estimativa e Dicas" : "Gerar Orçamento e Proposta"}
          </button>

          {result && text.trim() && (
            <button type="button" onClick={() => { setStage("refinar"); sendPayload({ text: text.trim() }, "refinar"); }} disabled={loading || recording} style={{ padding: "11px 16px", backgroundColor: "#334155", color: "#fff", border: "none", borderRadius: 10, fontWeight: 700, cursor: loading || recording ? "not-allowed" : "pointer" }}>
              Atualizar com Essa Resposta
            </button>
          )}

          {!recording ? (
            <button type="button" onClick={startRecording} disabled={loading} style={{ padding: "11px 20px", backgroundColor: "#16a34a", color: "#fff", border: "none", borderRadius: 10, fontWeight: 700, cursor: loading ? "not-allowed" : "pointer" }}>
              Gravar Áudio
            </button>
          ) : (
            <button type="button" onClick={stopRecording} style={{ padding: "11px 20px", backgroundColor: "#dc2626", color: "#fff", border: "none", borderRadius: 10, fontWeight: 700, cursor: "pointer" }}>
              Parar e Enviar ({seconds}s)
            </button>
          )}
        </div>
      </form>

      {recording && <div style={{ marginTop: 14, padding: 12, backgroundColor: "#fef2f2", border: "1px solid #fecaca", borderRadius: 8, color: "#991b1b", fontWeight: 600 }}>Gravando ({seconds}s)... fale naturalmente e clique no botão vermelho para enviar.</div>}
      {errorMsg && <p style={{ marginTop: 14, color: "#b91c1c", fontWeight: 600 }}>{errorMsg}</p>}

      {result && (
        <div style={{ marginTop: 22, padding: 18, backgroundColor: "#f8fafc", border: "1px solid #cbd5e1", borderRadius: 12 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12, gap: 8, flexWrap: "wrap" }}>
            <strong style={{ color: "#0f172a" }}>{isClient ? `Resposta para Você (${city} - ${uf})` : `Orçamento e Plano (${city} - ${uf})`}</strong>
            <button type="button" onClick={copyResult} style={{ padding: "6px 12px", backgroundColor: copied ? "#16a34a" : "#0f172a", color: "#fff", border: "none", borderRadius: 6, fontSize: "0.85rem", fontWeight: 600, cursor: "pointer" }}>
              {copied ? "Copiado!" : "Copiar para WhatsApp"}
            </button>
          </div>
          <div style={{ whiteSpace: "pre-wrap", lineHeight: 1.65, color: "#1e293b" }}>{result}</div>

          <form onSubmit={handleReplySubmit} style={{ marginTop: 16, paddingTop: 14, borderTop: "1px solid #cbd5e1" }}>
            <label style={{ display: "block", fontSize: "0.85rem", fontWeight: 700, color: "#1e293b", marginBottom: 6 }}>
              Responder às perguntas para deixar mais exato
            </label>
            <textarea
              rows={3}
              value={replyText}
              onChange={(e) => setReplyText(e.target.value)}
              placeholder="Responda aqui as perguntas da IA do seu jeito..."
              disabled={loading || recording}
              style={{ width: "100%", padding: "10px", borderRadius: 8, border: "1px solid #94a3b8", fontSize: "0.95rem", boxSizing: "border-box", marginBottom: 8 }}
            />
            <button
              type="submit"
              disabled={loading || recording || !replyText.trim()}
              style={{ padding: "10px 16px", borderRadius: 8, border: "none", backgroundColor: "#0f766e", color: "#fff", fontWeight: 700, cursor: "pointer" }}
            >
              {loading ? "Atualizando..." : "Enviar Respostas e Refinar"}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
