"use client";

import React, { useRef, useState } from "react";

function blobToBase64(blob: Blob): Promise<string> {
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
  const [errorMsg, setErrorMsg] = useState("");

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<BlobPart[]>([]);

  async function sendPayload(payload: {
    text?: string;
    audioBase64?: string;
    mimeType?: string;
  }) {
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

  async function handleTextSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!text.trim()) {
      setErrorMsg("Escreva o serviço ou grave um áudio antes de gerar.");
      return;
    }
    await sendPayload({ text: text.trim() });
  }

  async function startRecording() {
    setErrorMsg("");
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
        "Não foi possível acessar o microfone. Verifique a permissão no navegador e use HTTPS."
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
    <div style={{ maxWidth: 720, margin: "2rem auto", padding: "0 1rem" }}>
      <h1>VozObra AI — Escopo Inteligente</h1>
      <p>
        Descreva o serviço que o cliente precisa por texto ou grave um áudio para
        gerar o escopo técnico e base de orçamento.
      </p>

      <form onSubmit={handleTextSubmit}>
        <textarea
          rows={4}
          style={{ width: "100%", padding: 12, marginBottom: 12 }}
          placeholder="Ex.: Preciso levantar uma parede de 1 metro quadrado na área de serviço, com bloco e reboco."
          value={text}
          onChange={(e) => setText(e.target.value)}
          disabled={loading || recording}
        />

        <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
          <button type="submit" disabled={loading || recording}>
            {loading ? "Gerando..." : "Gerar Escopo com IA"}
          </button>

          {!recording ? (
            <button
              type="button"
              onClick={startRecording}
              disabled={loading}
              aria-label="Gravar áudio"
            >
              Gravar Áudio
            </button>
          ) : (
            <button
              type="button"
              onClick={stopRecording}
              aria-label="Parar e enviar áudio"
            >
              Parar e Enviar Áudio
            </button>
          )}
        </div>
      </form>

      {recording && (
        <p style={{ marginTop: 12 }}>
          Gravando áudio... fale claramente o serviço e as medidas, depois clique
          em <strong>Parar e Enviar Áudio</strong>.
        </p>
      )}

      {errorMsg && (
        <p style={{ marginTop: 12, color: "#b91c1c" }}>{errorMsg}</p>
      )}

      {result && (
        <div
          style={{
            marginTop: 20,
            padding: 16,
            border: "1px solid #d1d5db",
            borderRadius: 8,
            whiteSpace: "pre-wrap",
          }}
        >
          {result}
        </div>
      )}
    </div>
  );
}
