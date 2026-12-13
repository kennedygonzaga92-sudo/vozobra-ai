"use client";

import { useEffect, useState } from "react";
import { formatBRL } from "../lib/marketplaceConstants";

const QUICK_CATEGORIES = [
  { label: "Pedreiro", sample: "Preciso de pedreiro para reboco de parede e assentamento de piso no quarto.", amount: 450 },
  { label: "Pintor", sample: "Preciso de pintor para preparar massa corrida e pintar paredes internas.", amount: 360 },
  { label: "Eletricista", sample: "Preciso de eletricista para revisão de disjuntores, tomadas e iluminação.", amount: 320 },
  { label: "Encanador", sample: "Preciso de encanador para corrigir vazamento hidráulico e trocar registro.", amount: 280 },
  { label: "Pequenos Reparos", sample: "Preciso de ajuda com pequenos reparos gerais na residência.", amount: 220 },
];

const SUGGESTED_PROVIDERS = [
  { id: "prov-carlos", name: "Carlos Silva", role: "Pedreiro", rating: "4.9", jobs: 42, dailyRate: 150 },
  { id: "prov-roberto", name: "Roberto Santos", role: "Acabamentos", rating: "4.8", jobs: 31, dailyRate: 150 },
];

export default function HomePage() {
  const [role, setRole] = useState("cliente");
  const [description, setDescription] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("Pedreiro");
  const [photoName, setPhotoName] = useState("");
  const [isRecording, setIsRecording] = useState(false);
  const [statusMessage, setStatusMessage] = useState("Assistente pronto • Diagnóstico rápido");

  const [city, setCity] = useState("Pouso Alegre");
  const [uf, setUf] = useState("MG");
  const [estimatedAmount, setEstimatedAmount] = useState(450);
  const [selectedProvider, setSelectedProvider] = useState(SUGGESTED_PROVIDERS[0]);

  const [orderCode, setOrderCode] = useState("#ord-0042");
  const [activeStageIndex, setActiveStageIndex] = useState(1);
  const [releasedAmount, setReleasedAmount] = useState(284);
  const [ratingValue, setRatingValue] = useState("5.0");
  const [savingReview, setSavingReview] = useState(false);
  const [reviewFeedback, setReviewFeedback] = useState("");
  const [showFullModules, setShowFullModules] = useState(false);

  const grossAmount = Number(estimatedAmount || 450);
  const providerNet = Math.round(grossAmount * 0.9 * 100) / 100;
  const platformFee = Math.round((grossAmount - providerNet) * 100) / 100;
  const escrowRemaining = Math.max(0, Math.round((grossAmount - releasedAmount) * 100) / 100);

  useEffect(() => {
    let active = true;
    async function loadEscrow() {
      try {
        const res = await fetch(`/api/escrow?orderId=${encodeURIComponent(orderCode)}`);
        if (!res.ok || !active) return;
        const data = await res.json();
        if (data?.releasedAmount !== undefined && data?.releasedAmount !== null && active) {
          setReleasedAmount(Number(data.releasedAmount) || 0);
        }
      } catch {
        // Mantém estado local em caso de rede offline
      }
    }
    loadEscrow();
    return () => {
      active = false;
    };
  }, [orderCode]);

  function handleRoleSwitch(nextRole) {
    setRole(nextRole);
    if (nextRole === "prestador") {
      setStatusMessage("Modo Prestador ativo • Foco em execução e repasse líquido (90%)");
    } else {
      setStatusMessage("Modo Cliente ativo • Assistente pronto para orçamento");
    }
  }

  function handleVoiceClick() {
    const SpeechRecognition =
      typeof window !== "undefined" &&
      (window.SpeechRecognition || window.webkitSpeechRecognition);

    if (!SpeechRecognition) {
      setIsRecording((prev) => !prev);
      if (!description.trim()) {
        setDescription(
          role === "prestador"
            ? "Disponível para reboco, assentamento de piso e acabamento com entrega por etapas."
            : "Preciso de pedreiro para reboco de parede e assentamento de piso no quarto."
        );
      }
      setStatusMessage("Áudio simulado • Pronto para gerar orçamento");
      return;
    }

    try {
      const recognition = new SpeechRecognition();
      recognition.lang = "pt-BR";
      recognition.interimResults = false;
      recognition.maxAlternatives = 1;
      setIsRecording(true);
      setStatusMessage("Ouvindo seu áudio...");

      recognition.onresult = (event) => {
        const transcript = event.results?.[0]?.[0]?.transcript || "";
        if (transcript) {
          setDescription((prev) => (prev ? `${prev} ${transcript}` : transcript));
          setStatusMessage("Áudio transcrito com sucesso");
        }
      };

      recognition.onerror = () => {
        setIsRecording(false);
        setStatusMessage("Assistente pronto • Escreva ou tente falar novamente");
      };

      recognition.onend = () => {
        setIsRecording(false);
      };

      recognition.start();
    } catch {
      setIsRecording(false);
      setStatusMessage("Assistente pronto • Diagnóstico rápido");
    }
  }

  function handleSelectCategory(cat) {
    setSelectedCategory(cat.label);
    setDescription(cat.sample);
    setEstimatedAmount(cat.amount);
    setReleasedAmount(Math.round(cat.amount * 0.63 * 100) / 100);
    setStatusMessage(`Categoria ${cat.label} selecionada`);
  }

  function handleGenerateEstimate(e) {
    e.preventDefault();
    const text = description.toLowerCase();
    let nextAmount = estimatedAmount || 450;

    if (!estimatedAmount) {
      if (text.includes("pintura") || text.includes("pintor")) nextAmount = 360;
      else if (text.includes("elétr") || text.includes("eletr") || text.includes("disjuntor")) nextAmount = 320;
      else if (text.includes("hidrá") || text.includes("hidra") || text.includes("vazamento") || text.includes("encan")) nextAmount = 280;
      else nextAmount = 450;
    }

    const nextCode = `#ord-${String(Math.floor(1000 + Math.random() * 9000))}`;
    setEstimatedAmount(nextAmount);
    setOrderCode(nextCode);
    setActiveStageIndex(1);
    setReleasedAmount(Math.round(nextAmount * 0.63 * 100) / 100);
    setStatusMessage(
      role === "prestador"
        ? `Proposta enviada • Pedido ${nextCode}`
        : `Orçamento gerado • Pedido ${nextCode}`
    );
  }

  function handleHireProvider(provider) {
    setSelectedProvider(provider);
    setActiveStageIndex(2);
    setStatusMessage(`Profissional ${provider.name} selecionado`);
  }

  async function handleReleaseFinalPayment() {
    setActiveStageIndex(3);
    setReleasedAmount(grossAmount);
    setStatusMessage(
      role === "prestador"
        ? `Entrega enviada • Líquido de ${formatBRL(providerNet)} liberável`
        : "Conclusão aprovada • Saldo liberado"
    );

    try {
      await fetch("/api/escrow", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderId: orderCode,
          milestone: role === "prestador" ? "ENTREGA_ENVIADA_PRESTADOR" : "CONCLUSAO_APROVADA",
          amount: grossAmount,
          releasedAmount: grossAmount,
          platformFee,
          providerNet,
        }),
      });
    } catch {
      // Mantém atualização visual imediata
    }
  }

  async function handleSaveReview() {
    setSavingReview(true);
    setReviewFeedback("");
    const numericRating = Number(ratingValue || 5);

    try {
      const res = await fetch("/api/reputation", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderId: orderCode,
          providerId: selectedProvider?.id || "prov-carlos",
          rating: numericRating,
          comment: description || `${selectedCategory} em ${city}/${uf}`,
        }),
      });
      if (res.ok) {
        setReviewFeedback("Avaliação salva no banco");
      } else {
        setReviewFeedback("Avaliação registrada localmente");
      }
    } catch {
      setReviewFeedback("Avaliação registrada localmente");
    } finally {
      setSavingReview(false);
    }
  }

  const milestones = [
    { title: "Reserva", subtitle: "Concluído", done: activeStageIndex >= 0 },
    { title: "Início da Obra", subtitle: "30% Liberado", done: activeStageIndex >= 1 },
    { title: "Entrega Parcial", subtitle: "40% Ativo", active: activeStageIndex === 2, done: activeStageIndex > 2 },
    { title: "Conclusão Final", subtitle: "30%", done: activeStageIndex >= 3 },
  ];

  const marketMin = Math.round(grossAmount * 0.85);
  const marketMax = Math.round(grossAmount * 1.25);
  const isProvider = role === "prestador";

  return (
    <main className="min-h-screen bg-[#f4f5f7] text-slate-800 vozobra-zoom-shell">
      <style jsx global>{`
        @media (min-width: 1024px) {
          .vozobra-zoom-shell {
            zoom: 1.08;
          }
        }
        .vozobra-zoom-shell {
          font-size: 15px;
        }
      `}</style>

      <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8 space-y-6">
        <header className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200/90 bg-white px-5 py-3.5 shadow-xs">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-500 text-sm font-black text-white shadow-xs">
              VO
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-lg font-extrabold tracking-tight text-slate-900">
                  VozObra AI
                </h1>
                <span
                  className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                    isProvider
                      ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                      : "border-amber-200 bg-amber-50 text-amber-800"
                  }`}
                >
                  {isProvider ? "Área do Prestador • 90% Líquido" : "Custódia Ativa"}
                </span>
              </div>
              <p className="text-[13px] text-slate-600">
                Reformas, reparos e gestão por marcos • {city} - {uf}
              </p>
            </div>
          </div>

          <div
            role="tablist"
            aria-label="Alternar perfil"
            className="inline-flex rounded-full border border-slate-300 bg-slate-100 p-1 text-xs font-bold"
          >
            <button
              type="button"
              role="tab"
              aria-selected={!isProvider}
              onClick={() => handleRoleSwitch("cliente")}
              className={`rounded-full px-4 py-2 transition cursor-pointer ${
                !isProvider
                  ? "bg-amber-500 text-white shadow-xs"
                  : "text-slate-700 hover:bg-white hover:text-slate-900"
              }`}
            >
              Sou Cliente
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={isProvider}
              onClick={() => handleRoleSwitch("prestador")}
              className={`rounded-full px-4 py-2 transition cursor-pointer ${
                isProvider
                  ? "bg-emerald-600 text-white shadow-xs"
                  : "text-slate-700 hover:bg-white hover:text-slate-900"
              }`}
            >
              Sou Prestador
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-3 py-1.5 font-semibold text-slate-700">
              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-slate-800 text-[10px] font-bold text-white">
                K
              </span>
              Kennedy
            </span>
            <button
              type="button"
              onClick={() => {
                setCity((prev) => (prev === "Pouso Alegre" ? "São José dos Campos" : "Pouso Alegre"));
                setUf((prev) => (prev === "MG" ? "SP" : "MG"));
              }}
              className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1.5 font-medium text-slate-600 hover:bg-slate-100 transition cursor-pointer"
              title="Alternar cidade"
            >
              {city} - {uf}
            </button>
          </div>
        </header>

        <section className="grid grid-cols-1 gap-5 lg:grid-cols-3 items-stretch">
          <form
            onSubmit={handleGenerateEstimate}
            className="flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs space-y-4"
          >
            <div className="space-y-4">
              <div className="flex items-center gap-3 border-b border-slate-100 pb-3">
                <span
                  className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-xs font-extrabold text-white ${
                    isProvider ? "bg-emerald-600" : "bg-amber-500"
                  }`}
                >
                  01
                </span>
                <div>
                  <p
                    className={`text-[10px] font-extrabold uppercase tracking-wider ${
                      isProvider ? "text-emerald-700" : "text-amber-600"
                    }`}
                  >
                    {isProvider
                      ? "Passo 1 • Oportunidade & Proposta"
                      : "Passo 1 • Peça seu Serviço"}
                  </p>
                  <h2 className="text-[15px] font-bold text-slate-900">
                    {isProvider
                      ? "Detalhe o serviço e sua disponibilidade"
                      : "Fale ou escreva o que precisa"}
                  </h2>
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-700">
                  {isProvider
                    ? "Resumo Técnico ou Áudio da Execução"
                    : "Descrever Serviço (Voz ou Texto)"}
                </label>
                <button
                  type="button"
                  onClick={handleVoiceClick}
                  className={`flex w-full flex-col items-center justify-center gap-1 rounded-xl border px-4 py-4 text-center transition cursor-pointer ${
                    isRecording
                      ? "border-amber-600 bg-amber-600 text-white"
                      : isProvider
                      ? "border-emerald-600/80 bg-gradient-to-r from-emerald-600 to-teal-600 text-white hover:brightness-105"
                      : "border-amber-500/80 bg-gradient-to-r from-amber-500 to-orange-500 text-white hover:brightness-105"
                  }`}
                >
                  <span className="text-sm font-bold">
                    {isRecording ? "Gravando Áudio..." : "Gravar Áudio"}
                  </span>
                  <span className="text-[11px] text-white/90">
                    Tocar para falar
                  </span>
                </button>
              </div>

              <textarea
                rows={4}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder={
                  isProvider
                    ? "Ex: Disponível para reboco, assentamento de piso e entrega por etapas em Pouso Alegre..."
                    : "Ex: Preciso de pedreiro para reboco de parede e assentamento de piso no quarto..."
                }
                className="w-full rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 text-[13px] leading-relaxed text-slate-800 placeholder:text-slate-400 focus:border-amber-400 focus:bg-white focus:outline-none"
              />

              <label className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition">
                <span>{isProvider ? "Enviar Foto de Progresso / Obra" : "Enviar Foto da Obra"}</span>
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) {
                      setPhotoName(file.name);
                      setStatusMessage(`Foto anexada: ${file.name}`);
                    }
                  }}
                />
              </label>
              {photoName && (
                <p className="text-[11px] text-slate-500 truncate">Foto: {photoName}</p>
              )}

              <div className="space-y-2">
                <p className="text-[11px] font-semibold text-slate-600">
                  {isProvider ? "Especialidades rápidas:" : "Categorias rápidas:"}
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {QUICK_CATEGORIES.map((cat) => {
                    const active = selectedCategory === cat.label;
                    return (
                      <button
                        key={cat.label}
                        type="button"
                        onClick={() => handleSelectCategory(cat)}
                        className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition cursor-pointer ${
                          active
                            ? isProvider
                              ? "border-emerald-300 bg-emerald-50 text-emerald-800"
                              : "border-amber-300 bg-amber-50 text-amber-800"
                            : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
                        }`}
                      >
                        {cat.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="pt-2 space-y-2 text-center">
              <button
                type="submit"
                className={`w-full rounded-xl px-4 py-2.5 text-xs font-extrabold text-white shadow-xs transition cursor-pointer ${
                  isProvider
                    ? "bg-emerald-600 hover:bg-emerald-700"
                    : "bg-amber-500 hover:bg-amber-600"
                }`}
              >
                {isProvider ? "Calcular Repasse & Enviar Proposta" : "Gerar Orçamento por IA"}
              </button>
              <p className="text-[11px] text-slate-500">
                {statusMessage}
              </p>
            </div>
          </form>

          <div className="flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs space-y-4">
            <div className="space-y-4">
              <div className="flex items-center gap-3 border-b border-slate-100 pb-3">
                <span
                  className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-xs font-extrabold text-white ${
                    isProvider ? "bg-emerald-600" : "bg-amber-500"
                  }`}
                >
                  02
                </span>
                <div>
                  <p
                    className={`text-[10px] font-extrabold uppercase tracking-wider ${
                      isProvider ? "text-emerald-700" : "text-amber-600"
                    }`}
                  >
                    {isProvider
                      ? "Passo 2 • Repasse Líquido & Demanda"
                      : "Passo 2 • Orçamento & Profissionais"}
                  </p>
                  <h2 className="text-[15px] font-bold text-slate-900">
                    {isProvider
                      ? "Veja seu líquido (90%) e referências"
                      : "Veja preços e profissionais"}
                  </h2>
                </div>
              </div>

              <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3.5 space-y-2">
                <p className="text-[11px] font-semibold text-slate-500">
                  {isProvider ? "Seu Líquido Estimado (90%)" : "Valor Estimado"}
                </p>
                <div className="text-3xl font-black tracking-tight text-slate-900">
                  {isProvider ? formatBRL(providerNet) : formatBRL(grossAmount)}
                </div>
                <p className="text-[11px] font-medium text-emerald-700">
                  {isProvider
                    ? `Valor bruto do serviço: ${formatBRL(grossAmount)} • Custódia protegida`
                    : "Pagamento 100% Protegido em Custódia"}
                </p>
                <div className="grid grid-cols-2 gap-2 border-t border-slate-200/80 pt-2 text-[11px]">
                  <div>
                    <span className="block text-slate-500">Líquido Prestador (90%)</span>
                    <strong className="text-emerald-700">{formatBRL(providerNet)}</strong>
                  </div>
                  <div>
                    <span className="block text-slate-500">Taxa Plataforma (10%)</span>
                    <strong className="text-slate-900">{formatBRL(platformFee)}</strong>
                  </div>
                </div>
              </div>

              <div className="rounded-xl border border-slate-200/80 bg-white p-3 space-y-2">
                <p className="text-[11px] font-bold text-slate-800">
                  Estimativa de Escopo: {selectedCategory} (3 dias • {city}/{uf})
                </p>
                <div className="grid grid-cols-2 gap-2 text-[11px]">
                  <div className="rounded-lg bg-slate-50 p-2">
                    <span className="block text-slate-500">Faixa de Mercado</span>
                    <strong className="text-slate-900">
                      {formatBRL(marketMin)} - {formatBRL(marketMax)}
                    </strong>
                  </div>
                  <div className="rounded-lg bg-slate-50 p-2">
                    <span className="block text-slate-500">
                      {isProvider ? "Líquido Sugerido (90%)" : "Sugerido"}
                    </span>
                    <strong className="text-slate-900">
                      {isProvider ? formatBRL(providerNet) : formatBRL(grossAmount)}
                    </strong>
                  </div>
                </div>
              </div>

              <div className="space-y-2">
                <p className="text-xs font-bold text-slate-800">
                  {isProvider ? "Profissionais na Região" : "Profissionais Sugeridos"}
                </p>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {SUGGESTED_PROVIDERS.map((prov) => {
                    const isSelected = selectedProvider?.id === prov.id;
                    const provNet = Math.round(prov.dailyRate * 0.9 * 100) / 100;
                    return (
                      <div
                        key={prov.id}
                        className={`rounded-xl border p-3 text-xs space-y-2 transition ${
                          isSelected
                            ? "border-amber-400 bg-amber-50/40"
                            : "border-slate-200 bg-slate-50/50"
                        }`}
                      >
                        <div className="flex items-center gap-2">
                          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-800 text-xs font-bold text-white">
                            {prov.name.charAt(0)}
                          </span>
                          <div className="min-w-0">
                            <p className="truncate font-bold text-slate-900">{prov.name}</p>
                            <p className="truncate text-[11px] text-slate-500">{prov.role}</p>
                          </div>
                        </div>
                        <div className="flex items-center justify-between text-[11px] text-slate-600">
                          <span>{prov.rating} ★ • {prov.jobs} obras</span>
                          <strong className="text-slate-900">
                            {isProvider ? `${formatBRL(provNet)} liq.` : `${formatBRL(prov.dailyRate)}/dia`}
                          </strong>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleHireProvider(prov)}
                          className="w-full rounded-lg bg-amber-500 px-3 py-1.5 text-[11px] font-bold text-white hover:bg-amber-600 transition cursor-pointer"
                        >
                          {isProvider
                            ? isSelected
                              ? "Perfil Ativo"
                              : "Ver Perfil"
                            : isSelected
                            ? "Selecionado"
                            : "Contratar Agora"}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>

          <div className="flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs space-y-4">
            <div className="space-y-4">
              <div className="flex items-center gap-3 border-b border-slate-100 pb-3">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-emerald-600 text-xs font-extrabold text-white">
                  03
                </span>
                <div>
                  <p className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-700">
                    Passo 3 • Acompanhe a Obra
                  </p>
                  <h2 className="text-[15px] font-bold text-slate-900">
                    {isProvider ? "Execução, Marcos & Repasse" : "Acompanhamento & Pagamento"}
                  </h2>
                </div>
              </div>

              <div className="space-y-1">
                <p className="text-xs font-bold text-slate-900">
                  Pedido Ativo {orderCode} • {selectedCategory}
                </p>
                <p className="text-[11px] text-slate-500">
                  Em Execução • Garantido por Custódia ({selectedProvider?.name || "Carlos Silva"})
                </p>
              </div>

              <div className="space-y-2">
                <p className="text-[11px] font-bold text-slate-700">Custódia por Marcos</p>
                <div className="grid grid-cols-4 gap-1.5 text-center">
                  {milestones.map((m, idx) => (
                    <button
                      key={m.title}
                      type="button"
                      onClick={() => setActiveStageIndex(idx)}
                      className={`rounded-xl border p-2 text-[10px] transition cursor-pointer ${
                        m.active
                          ? "border-blue-300 bg-blue-50/70"
                          : m.done
                          ? "border-emerald-200 bg-emerald-50/60"
                          : "border-slate-200 bg-slate-50"
                      }`}
                    >
                      <span
                        className={`mx-auto mb-1 flex h-5 w-5 items-center justify-center rounded-full text-[10px] font-bold ${
                          m.active
                            ? "bg-blue-600 text-white"
                            : m.done
                            ? "bg-emerald-600 text-white"
                            : "bg-slate-200 text-slate-500"
                        }`}
                      >
                        {m.done ? "✓" : idx + 1}
                      </span>
                      <span className="block font-bold text-slate-800 leading-tight">{m.title}</span>
                      <span className="block text-[9px] text-slate-500 mt-0.5">{m.subtitle}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5 rounded-xl border border-slate-200/80 bg-slate-50/70 p-3 text-xs">
                <div>
                  <span className="block text-[11px] text-slate-500">
                    {isProvider ? "Recebido em marcos" : "Liberado ao prestador"}
                  </span>
                  <strong className="text-sm font-extrabold text-slate-900">
                    {formatBRL(releasedAmount)}
                  </strong>
                </div>
                <div>
                  <span className="block text-[11px] text-slate-500">Seguro em Custódia</span>
                  <strong className="text-sm font-extrabold text-slate-900">
                    {formatBRL(escrowRemaining)}
                  </strong>
                </div>
              </div>

              <button
                type="button"
                onClick={handleReleaseFinalPayment}
                className="w-full rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-extrabold text-white shadow-xs hover:bg-emerald-700 transition cursor-pointer"
              >
                {isProvider
                  ? `✓ Enviar Conclusão & Solicitar Repasse (${formatBRL(providerNet)})`
                  : "✓ Liberar Pagamento Final (Aprovar Conclusão)"}
              </button>

              <div className="space-y-2 border-t border-slate-100 pt-3">
                <p className="text-xs font-bold text-slate-800">
                  {isProvider ? "Reputação & Feedback do Serviço" : "Avaliação & Reputação Pós-Serviço"}
                </p>
                <p className="text-[11px] text-slate-500">Nota do Serviço</p>
                <div className="flex items-center gap-2">
                  <select
                    value={ratingValue}
                    onChange={(e) => setRatingValue(e.target.value)}
                    className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold text-slate-800"
                  >
                    <option value="5.0">5.0 ★ Excelente</option>
                    <option value="4.5">4.5 ★ Muito Bom</option>
                    <option value="4.0">4.0 ★ Bom</option>
                    <option value="3.0">3.0 ★ Regular</option>
                  </select>
                  <button
                    type="button"
                    onClick={handleSaveReview}
                    disabled={savingReview}
                    className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-800 hover:bg-slate-50 transition cursor-pointer"
                  >
                    {savingReview ? "Salvando..." : "Salvar Avaliação no Banco"}
                  </button>
                </div>
                {reviewFeedback && (
                  <p className="text-[11px] font-semibold text-emerald-700">{reviewFeedback}</p>
                )}
              </div>
            </div>
          </div>
        </section>

        <section className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-xs font-extrabold text-slate-800">
              Negociação, Confiança e Radar de Oportunidades • {city}/{uf}
            </h2>
            <button
              type="button"
              onClick={() => setShowFullModules((prev) => !prev)}
              className="text-[11px] font-bold text-amber-600 hover:text-amber-700 cursor-pointer"
            >
              {showFullModules ? "Recolher detalhes" : "Ver detalhes (10% / 90%)"}
            </button>
          </div>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-3 text-xs">
            <div className="rounded-xl border border-slate-200/80 bg-slate-50/60 p-3 space-y-1">
              <p className="font-bold text-slate-800">Agente de Negociação Comercial</p>
              <div className="grid grid-cols-3 gap-2 pt-1 text-[11px]">
                <div>
                  <span className="block text-slate-500">Contraproposta</span>
                  <strong className="text-slate-900">{formatBRL(Math.round(grossAmount * 1.05))}</strong>
                </div>
                <div>
                  <span className="block text-slate-500">Taxa (10%)</span>
                  <strong className="text-slate-900">{formatBRL(platformFee)}</strong>
                </div>
                <div>
                  <span className="block text-slate-500">Líquido (90%)</span>
                  <strong className="text-emerald-700">{formatBRL(providerNet)}</strong>
                </div>
              </div>
            </div>

            <div className="rounded-xl border border-slate-200/80 bg-slate-50/60 p-3 space-y-1">
              <p className="font-bold text-slate-800">Agente Antifraude &amp; Reputação</p>
              <p className="text-[11px] text-slate-600 pt-1">
                Selo Verificado VozObra • <strong>94/100</strong> Alta Confiança
              </p>
            </div>

            <div className="rounded-xl border border-slate-200/80 bg-slate-50/60 p-3 space-y-1">
              <p className="font-bold text-slate-800">Radar de Demanda na Praça</p>
              <div className="grid grid-cols-3 gap-2 pt-1 text-[11px]">
                <div>
                  <span className="block text-slate-500">Hidráulica</span>
                  <strong className="text-slate-900">R$ 280,00</strong>
                </div>
                <div>
                  <span className="block text-slate-500">Reforma</span>
                  <strong className="text-slate-900">R$ 850,00</strong>
                </div>
                <div>
                  <span className="block text-slate-500">Elétrica</span>
                  <strong className="text-slate-900">R$ 320,00</strong>
                </div>
              </div>
            </div>
          </div>

          {showFullModules && (
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-700 flex flex-wrap items-center justify-between gap-2">
              <span>
                Perfil ativo: <strong>{isProvider ? "Prestador" : "Cliente"}</strong> • Pedido:{" "}
                <strong>{orderCode}</strong>
              </span>
              <span>
                Repasse líquido garantido: <strong>90% ({formatBRL(providerNet)})</strong> • Taxa:{" "}
                <strong>10% ({formatBRL(platformFee)})</strong>
              </span>
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
