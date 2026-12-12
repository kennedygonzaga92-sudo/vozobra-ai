"use client";

import React, { useEffect, useRef, useState } from "react";

function blobToBase64(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const dataUrl = String(reader.result || "");
      const base64 = dataUrl.split(",")[1] || "";
      resolve(base64);
    };
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

export default function EscopoVoiceBox() {
  const [text, setText] = useState("");
  const [result, setResult] = useState("");
  const [loading, setLoading] = useState(false);
  const [recording, setRecording] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [errorMsg, setErrorMsg] = useState("");

  const mediaRecorderRef = useRef(null);
  const chunksRef = useRef([]);

  useEffect(() => {
    if (!recording) {
      setSeconds(0);
      return;
    }
    const timer = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(timer);
  }, [recording]);

  async function sendPayload(payload) {
    setLoading(true);
    setErrorMsg("");
    try {
      const res = await fetch("/api/escopo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data?.error || "Erro ao gerar escopo.");
      } else {
        setResult(data.result || "");
      }
    } catch {
      setErrorMsg("Erro de rede ao conectar com o servidor.");
    } finally {
      setLoading(false);
    }
  }

  async function handleTextSubmit(e) {
    e.preventDefault();
    if (!text.trim()) {
      setErrorMsg("Escreva o serviço ou grave um áudio antes de gerar.");
      return;
    }
    await sendPayload({ text: text.trim() });
  }

  async function startRecording() {
    setErrorMsg("");
    setResult("");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const preferredTypes = [
        "audio/webm;codecs=opus",
        "audio/webm",
        "audio/mp4",
      ];
      const supportedType = preferredTypes.find((t) =>
        MediaRecorder.isTypeSupported(t)
      );

      const recorder = supportedType
        ? new MediaRecorder(stream, { mimeType: supportedType })
        : new MediaRecorder(stream);

      chunksRef.current = [];
      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          chunksRef.current.push(event.data);
        }
      };

      recorder.onstop = async () => {
        stream.getTracks().forEach((track) => track.stop());
        const mimeType = recorder.mimeType || "audio/webm";
        const audioBlob = new Blob(chunksRef.current, { type: mimeType });
        chunksRef.current = [];

        if (audioBlob.size < 200) {
          setErrorMsg("Áudio muito curto. Tente falar por alguns segundos.");
          return;
        }

        const base64 = await blobToBase64(audioBlob);
        await sendPayload({
          text: text.trim() || undefined,
          audioBase64: base64,
          mimeType,
        });
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
      setRecording(true);
    } catch {
      setErrorMsg(
        "Não foi possível acessar o microfone. Verifique a permissão no navegador."
      );
    }
  }

  function stopRecording() {
    if (mediaRecorderRef.current && recording) {
      mediaRecorderRef.current.stop();
      setRecording(false);
    }
  }

  return (
    <div
      style={{
        maxWidth: 720,
        margin: "2.5rem auto",
        padding: "1.5rem",
        fontFamily: "system-ui, -apple-system, sans-serif",
        backgroundColor: "#ffffff",
        border: "1px solid #e5e7eb",
        borderRadius: 12,
        boxShadow: "0 2px 10px rgba(0,0,0,0.06)",
      }}
    >
      <h1 style={{ fontSize: "1.5rem", fontWeight: 700, marginBottom: 6 }}>
        VozObra AI — Escopo Inteligente
      </h1>
      <p style={{ color: "#4b5563", marginBottom: 16, lineHeight: 1.5 }}>
        Descreva o serviço por texto ou clique em <strong>Gravar Áudio</strong>{" "}
        para gerar o escopo técnico e a base de orçamento.
      </p>

      <form onSubmit={handleTextSubmit}>
        <textarea
          rows={4}
          style={{
            width: "100%",
            padding: 12,
            marginBottom: 14,
            border: "1px solid #cbd5e1",
            borderRadius: 8,
            fontSize: "1rem",
            boxSizing: "border-box",
          }}
          placeholder="Ex.: Preciso levantar uma parede de 1 metro quadrado na área de serviço, com bloco e reboco."
          value={text}
          onChange={(e) => setText(e.target.value)}
          disabled={loading || recording}
        />

        <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
          <button
            type="submit"
            disabled={loading || recording}
            style={{
              padding: "10px 18px",
              backgroundColor: loading || recording ? "#93c5fd" : "#2563eb",
              color: "#ffffff",
              border: "none",
              borderRadius: 8,
              fontWeight: 600,
              cursor: loading || recording ? "not-allowed" : "pointer",
            }}
          >
            {loading ? "Gerando escopo..." : "Gerar Escopo com IA"}
          </button>

          {!recording ? (
            <button
              type="button"
              onClick={startRecording}
              disabled={loading}
              style={{
                padding: "10px 18px",
                backgroundColor: loading ? "#86efac" : "#16a34a",
                color: "#ffffff",
                border: "none",
                borderRadius: 8,
                fontWeight: 600,
                cursor: loading ? "not-allowed" : "pointer",
              }}
            >
              Gravar Áudio
            </button>
          ) : (
            <button
              type="button"
              onClick={stopRecording}
              style={{
                padding: "10px 18px",
                backgroundColor: "#dc2626",
                color: "#ffffff",
                border: "none",
                borderRadius: 8,
                fontWeight: 700,
                cursor: "pointer",
              }}
            >
              Parar e Enviar Áudio ({seconds}s)
            </button>
          )}
        </div>
      </form>

      {recording && (
        <div
          style={{
            marginTop: 14,
            padding: "10px 14px",
            backgroundColor: "#fef2f2",
            border: "1px solid #fecaca",
            borderRadius: 8,
            color: "#991b1b",
            fontWeight: 500,
          }}
        >
          Gravando ({seconds}s)... fale perto do microfone e clique no botão
          vermelho <strong>Parar e Enviar Áudio</strong> quando terminar.
        </div>
      )}

      {errorMsg && (
        <p style={{ marginTop: 14, color: "#b91c1c", fontWeight: 500 }}>
          {errorMsg}
        </p>
      )}

      {result && (
        <div
          style={{
            marginTop: 20,
            padding: 16,
            backgroundColor: "#f8fafc",
            border: "1px solid #cbd5e1",
            borderRadius: 8,
            whiteSpace: "pre-wrap",
            lineHeight: 1.6,
          }}
        >
          {result}
        </div>
      )}
    </div>
  );
}
