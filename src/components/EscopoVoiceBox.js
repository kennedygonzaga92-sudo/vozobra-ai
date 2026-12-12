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

export default function EscopoVoiceBox({ onSendToOrder }) {
  const [role, setRole] = useState("client");
  const [stage, setStage] = useState("diagnostico");
  const [uf, setUf] = useState("MG");
  const [city, setCity] = useState("Pouso Alegre");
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
  const [aiDraft, setAiDraft] = useState(null);
  const responseBoxRef = useRef(null);

  const mediaRecorderRef = useRef(null);
  const chunksRef = useRef([]);


  useEffect(() => {
    if (!result) return;
    const el = responseBoxRef.current;
    if (el) { el.scrollIntoView({ behavior: "smooth", block: "start" }); el.scrollTop = 0; }
  }, [result]);

  useEffect(() => {
    if (!result) return;
    const el = responseBoxRef.current;
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
      if (typeof el.scrollTop === "number") {
        el.scrollTop = 0;
      }
    }
  }, [result]);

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
          if (data?.draft) setAiDraft(data.draft);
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
      setErrorMsg("Escreva o que precisa, anexe foto ou grave áudio.");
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


  function extractSuggestedAmount(rawText) {
    if (!rawText) return "";
    const matches = [...rawText.matchAll(/R\$\s*([0-9]+(?:[.,][0-9]{1,2})?)/gi)];
    if (matches.length === 0) return "";
    const last = matches[matches.length - 1][1].replace(".", "").replace(",", ".");
    const num = Number(last);
    return Number.isFinite(num) && num > 0 ? String(num) : "";
  }

  function handleUseInOrder() {
    if (!onSendToOrder) return;
    const summary = (text.trim() || result.trim()).slice(0, 600);
    const suggested = extractSuggestedAmount(result);
    onSendToOrder({
      uf,
      city: city.trim(),
      serviceSummary: summary,
      clientAmount: suggested,
    });
  }

  const isClient = role === "client";

  return (
    <section className="rounded-2xl border border-slate-800 bg-[#0d1424] p-5 sm:p-6 shadow-2xl">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800/80 pb-4">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-amber-400/30 bg-amber-500/10 text-lg font-bold text-amber-400">
            VO
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight text-white">VozObra AI</h1>
            <p className="text-xs sm:text-sm text-slate-400">
              Fale, escreva ou envie foto — diagnóstico rápido e orçamento para obras e reparos.
            </p>
          </div>
        </div>
        <span className="rounded-full border border-amber-400/30 bg-amber-500/10 px-3.5 py-1 text-xs font-semibold text-amber-300">
          {isClient ? "Modo Cliente" : "Modo Prestador"}
        </span>
      </div>

      <div className="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="space-y-4 rounded-xl border border-slate-800 bg-[#11192d] p-4 lg:col-span-5">
          <div className="grid grid-cols-2 gap-2 rounded-xl bg-[#0b111e] p-1 border border-slate-800">
            <button
              type="button"
              onClick={() => { setRole("client"); setResult(""); setReplyText(""); }}
              disabled={loading || recording}
              className={`rounded-lg px-3 py-2 text-xs sm:text-sm font-semibold transition ${
                isClient
                  ? "bg-amber-500 text-slate-950 shadow"
                  : "text-slate-300 hover:text-white"
              }`}
            >
              Preciso de um Profissional
            </button>
            <button
              type="button"
              onClick={() => { setRole("provider"); setResult(""); setReplyText(""); }}
              disabled={loading || recording}
              className={`rounded-lg px-3 py-2 text-xs sm:text-sm font-semibold transition ${
                !isClient
                  ? "bg-amber-500 text-slate-950 shadow"
                  : "text-slate-300 hover:text-white"
              }`}
            >
              Prestador de serviço
            </button>
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            <div className="col-span-1">
              <label className="mb-1 block text-xs font-semibold text-slate-400">Estado</label>
              <select
                value={uf}
                onChange={(e) => setUf(e.target.value)}
                disabled={loading || recording}
                className="w-full rounded-lg border border-slate-700 bg-[#0b111e] px-2.5 py-2 text-sm text-white focus:border-amber-400 focus:outline-none"
              >
                {UFS.map((u) => <option key={u} value={u}>{u}</option>)}
              </select>
            </div>
            <div className="col-span-2">
              <label className="mb-1 block text-xs font-semibold text-slate-400">Cidade</label>
              <input
                type="text"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="Ex.: Pouso Alegre, Santos..."
                disabled={loading || recording}
                className="w-full rounded-lg border border-slate-700 bg-[#0b111e] px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-amber-400 focus:outline-none"
              />
            </div>
          </div>

          {!isClient && (
            <div className="grid grid-cols-3 gap-2 rounded-xl border border-amber-500/20 bg-amber-500/5 p-3">
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-amber-300">Deslocamento</label>
                <input
                  type="number"
                  min="0"
                  step="1"
                  value={deslocamento}
                  onChange={(e) => setDeslocamento(e.target.value)}
                  placeholder="R$ 0"
                  disabled={loading || recording}
                  className="w-full rounded-lg border border-slate-700 bg-[#0b111e] px-2 py-1.5 text-xs text-white"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-amber-300">Ajudante</label>
                <input
                  type="number"
                  min="0"
                  step="1"
                  value={ajudanteCusto}
                  onChange={(e) => setAjudanteCusto(e.target.value)}
                  placeholder="R$ 0"
                  disabled={loading || recording}
                  className="w-full rounded-lg border border-slate-700 bg-[#0b111e] px-2 py-1.5 text-xs text-white"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-amber-300">Outros</label>
                <input
                  type="number"
                  min="0"
                  step="1"
                  value={outrosCustos}
                  onChange={(e) => setOutrosCustos(e.target.value)}
                  placeholder="R$ 0"
                  disabled={loading || recording}
                  className="w-full rounded-lg border border-slate-700 bg-[#0b111e] px-2 py-1.5 text-xs text-white"
                />
              </div>
            </div>
          )}

          <form onSubmit={result ? handleReplySubmit : handleTextSubmit} className="space-y-3">
            <textarea
              rows={3}
              className="w-full rounded-xl border border-slate-700 bg-[#0b111e] p-3 text-sm text-white placeholder-slate-500 focus:border-amber-400 focus:outline-none"
              placeholder={
                result
                  ? "Tire dúvidas ou envie mais detalhes para a IA..."
                  : isClient
                  ? "Fale ou escreva o que está acontecendo e o que você precisa..."
                  : "Descreva o serviço, materiais, dúvidas ou valores..."
              }
              value={result ? replyText : text}
              onChange={(e) => (result ? setReplyText(e.target.value) : setText(e.target.value))}
              disabled={loading || recording}
            />

            {imageData && (
              <div className="flex items-center justify-between rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-1.5 text-xs font-medium text-amber-200">
                <span className="truncate">Foto: {imageData.name}</span>
                <button
                  type="button"
                  onClick={() => setImageData(null)}
                  className="ml-2 text-rose-400 hover:text-rose-300 font-semibold"
                >
                  Remover
                </button>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-700 bg-[#0b111e] px-3 py-2 text-xs font-semibold text-slate-200 hover:border-amber-400/50">
                  <span>+ Foto</span>
                  <input type="file" accept="image/*" onChange={handlePhotoChange} disabled={loading || recording} className="hidden" />
                </label>

                {!recording ? (
                  <button
                    type="button"
                    onClick={startRecording}
                    disabled={loading}
                    className="rounded-lg border border-amber-400/40 bg-amber-500/10 px-3 py-2 text-xs font-semibold text-amber-300 hover:bg-amber-500/20 disabled:opacity-50"
                  >
                    Gravar Áudio
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={stopRecording}
                    className="rounded-lg bg-rose-600 px-3 py-2 text-xs font-semibold text-white hover:bg-rose-500"
                  >
                    Parar ({seconds}s)
                  </button>
                )}

                {result && (
                  <button
                    type="button"
                    onClick={() => { setResult(""); setReplyText(""); setMessages([]); }}
                    disabled={loading || recording}
                    className="rounded-lg px-2.5 py-2 text-xs font-medium text-slate-400 hover:text-white"
                  >
                    Nova consulta
                  </button>
                )}
              </div>

              <button
                type="submit"
                disabled={loading || recording || (result ? !replyText.trim() : (!text.trim() && !imageData))}
                className="rounded-lg bg-amber-500 px-4 py-2 text-xs sm:text-sm font-bold text-slate-950 hover:bg-amber-400 disabled:opacity-40"
              >
                {loading ? "Analisando..." : result ? "Perguntar" : isClient ? "Enviar" : "Calcular"}
              </button>
            </div>
          </form>

          {recording && (
            <div className="rounded-xl border border-rose-500/40 bg-rose-950/50 px-3.5 py-2.5 text-xs font-semibold text-rose-200">
              Gravando ({seconds}s)... fale naturalmente e clique em Parar para enviar.
            </div>
          )}
          {errorMsg && (
            <p className="rounded-xl border border-rose-500/40 bg-rose-950/50 px-3.5 py-2 text-xs font-semibold text-rose-300">
              {errorMsg}
            </p>
          )}
        </div>

        <div className="flex flex-col justify-between rounded-xl border border-slate-800 bg-[#11192d] p-4 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3" ref={responseBoxRef}>
            <span className="text-sm font-semibold text-slate-200">
              {isClient
                ? `Diagnóstico e Orientação (${city || "Cidade"} - ${uf})`
                : `Orçamento e Composição de Custos (${city || "Cidade"} - ${uf})`}
            </span>
            {(result || text.trim()) && onSendToOrder && (
              <button
                type="button"
                onClick={handleUseInOrder}
                className="rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-bold text-slate-950 hover:bg-amber-400 transition"
              >
                Transformar em Pedido
              </button>
            )}
            {result && (
              <button
                type="button"
                onClick={copyResult}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  copied
                    ? "bg-emerald-500 text-slate-950"
                    : "border border-slate-700 bg-[#0b111e] text-slate-200 hover:border-amber-400/50"
                }`}
              >
                {copied ? "Copiado!" : "Copiar para WhatsApp"}
              </button>
            )}
          </div>

          <div className="mt-3 flex-1 space-y-3 overflow-y-auto max-h-[380px]">
            {messages.length > 0 ? (
              messages.map((m, idx) => (
                <div
                  key={idx}
                  className={`rounded-xl p-3.5 text-sm leading-relaxed whitespace-pre-wrap ${
                    m.role === "user"
                      ? "border border-amber-500/30 bg-amber-500/10 text-amber-50"
                      : "border border-slate-800 bg-[#0b111e] text-slate-200"
                  }`}
                >
                  <div className={`mb-1 text-[11px] font-bold uppercase tracking-wider ${
                    m.role === "user" ? "text-amber-300" : "text-slate-400"
                  }`}>
                    {m.role === "user" ? "Você" : "VozObra AI"}
                  </div>
                  {m.text}
                </div>
              ))
            ) : result ? (
              <div className="rounded-xl border border-slate-800 bg-[#0b111e] p-4 text-sm leading-relaxed text-slate-200 whitespace-pre-wrap">
                {result}
              </div>
            ) : (
              <div className="flex h-full min-h-[220px] flex-col items-center justify-center rounded-xl border border-dashed border-slate-800 bg-[#0b111e]/60 p-6 text-center">
                <span className="mb-2 rounded-full border border-amber-400/30 bg-amber-500/10 px-3 py-1 text-xs font-semibold text-amber-300">
                  Assistente pronto
                </span>
                <p className="max-w-md text-sm text-slate-400">
                  Descreva o problema, envie uma foto ou grave um áudio ao lado para gerar diagnóstico técnico e estimativa de serviço.
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
