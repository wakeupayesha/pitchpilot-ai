import React from "react";
import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  Loader2,
  Maximize2,
  MessageSquare,
  Presentation,
  RefreshCw,
  Save,
  Sparkles,
  X,
} from "lucide-react";
import type { PitchDeckResult, PitchSlide, SectionId, StartupProject } from "../types";
import { aiApi } from "../lib/api";
import { buildAllScenarios, formatMoney } from "../lib/financialMath";
import { copyText, downloadTextFile, exportPitchDeckHtml, pitchDeckToMarkdown, sanitizeFilename } from "../lib/exportUtils";
import { EmptyState, ErrorBanner, FieldLabel, inputClassName, LoadingState, Panel, SectionHeader } from "./ui";

export function PitchDeckView({
  project,
  defaultCurrency,
  onSaveDeck,
  onNavigate,
  onNotify,
}: {
  project: StartupProject | null;
  defaultCurrency: string;
  onSaveDeck: (deck: PitchDeckResult) => void;
  onNavigate: (section: SectionId) => void;
  onNotify: (kind: "success" | "error" | "info", text: string) => void;
}) {
  const [slides, setSlides] = React.useState<PitchSlide[]>(project?.pitchDeck?.slides ?? []);
  const [activeIdx, setActiveIdx] = React.useState(0);
  const [bulletsDraft, setBulletsDraft] = React.useState("");
  const [showNotes, setShowNotes] = React.useState(false);
  const [slideGuidanceOpen, setSlideGuidanceOpen] = React.useState(false);
  const [slideGuidance, setSlideGuidance] = React.useState("");
  const [loading, setLoading] = React.useState(false);
  const [regenIdx, setRegenIdx] = React.useState<number | null>(null);
  const [dirty, setDirty] = React.useState(false);
  const [presentMode, setPresentMode] = React.useState(false);
  const [error, setError] = React.useState("");
  const [copied, setCopied] = React.useState(false);

  React.useEffect(() => {
    const nextSlides = project?.pitchDeck?.slides ?? [];
    setSlides(nextSlides);
    setActiveIdx(0);
    setBulletsDraft(nextSlides[0]?.bullets.join("\n") ?? "");
    setDirty(false);
    setError("");
    setSlideGuidanceOpen(false);
    setSlideGuidance("");
  }, [project?.id, project?.pitchDeck?.generatedAt]);

  React.useEffect(() => {
    const slide = slides[activeIdx];
    if (slide) {
      setBulletsDraft(slide.bullets.join("\n"));
    }
    setSlideGuidanceOpen(false);
    setSlideGuidance("");
  }, [activeIdx]);

  React.useEffect(() => {
    if (!presentMode) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setPresentMode(false);
      if (e.key === "ArrowRight") setActiveIdx((i) => Math.min(slides.length - 1, i + 1));
      if (e.key === "ArrowLeft") setActiveIdx((i) => Math.max(0, i - 1));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [presentMode, slides.length]);

  const hasIdea = Boolean(
    project?.idea.startupName.trim() &&
      project?.idea.description.trim() &&
      project?.idea.problem.trim() &&
      project?.idea.solution.trim()
  );

  const deckCurrency = project?.financialPlan?.currency || defaultCurrency;

  const financialChartData = React.useMemo(() => {
    if (!project?.financialPlan?.inputs) return null;
    const sc = buildAllScenarios(project.financialPlan.inputs);
    return (["conservative", "realistic", "optimistic"] as const).map((k) => ({
      name: sc[k].label,
      Revenue: sc[k].annualRevenue,
      Profit: sc[k].annualProfit,
    }));
  }, [project?.financialPlan?.inputs]);

  const handleGenerate = async () => {
    if (!project || !hasIdea) {
      onNotify("info", "Add your startup idea details in Idea Evaluator before generating a pitch deck.");
      onNavigate("evaluator");
      return;
    }
    setLoading(true);
    setError("");
    try {
      const financialSummary = project.financialPlan?.inputs
        ? (() => {
            const sc = buildAllScenarios(project.financialPlan.inputs);
            return {
              note: "Estimates based on user assumptions",
              conservative: { annualRevenue: sc.conservative.annualRevenue, annualProfit: sc.conservative.annualProfit },
              realistic: {
                annualRevenue: sc.realistic.annualRevenue,
                annualProfit: sc.realistic.annualProfit,
                breakEvenCustomersPerMonth: sc.realistic.breakEvenCustomersPerMonth,
              },
              optimistic: { annualRevenue: sc.optimistic.annualRevenue, annualProfit: sc.optimistic.annualProfit },
            };
          })()
        : undefined;

      const deck = await aiApi.generatePitchDeck({
        idea: project.idea,
        evaluation: project.evaluation,
        leanCanvas: project.leanCanvas,
        marketAnalysis: project.marketAnalysis,
        financialSummary,
        currency: deckCurrency,
      });
      setSlides(deck.slides);
      setActiveIdx(0);
      setBulletsDraft(deck.slides[0]?.bullets.join("\n") ?? "");
      setDirty(false);
      onSaveDeck(deck);
      onNotify("success", `Generated ${deck.slides.length}-slide pitch deck for ${project.name}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to generate pitch deck.");
    } finally {
      setLoading(false);
    }
  };

  const handleRegenerateSlide = async (idx: number, guidance?: string) => {
    const slide = slides[idx];
    if (!project || !slide) return;
    setRegenIdx(idx);
    setError("");
    try {
      const updated = await aiApi.regeneratePitchSlide(
        project.idea,
        slide.slideNumber,
        slide.category,
        { title: slide.title, subtitle: slide.subtitle, bullets: slide.bullets },
        guidance
      );
      const next = slides.map((s, i) => (i === idx ? { ...s, ...updated } : s));
      setSlides(next);
      if (idx === activeIdx) {
        setBulletsDraft(updated.bullets.join("\n"));
      }
      setDirty(false);
      setSlideGuidanceOpen(false);
      setSlideGuidance("");
      onSaveDeck({ slides: next, generatedAt: new Date().toISOString() });
      onNotify("success", `Regenerated Slide ${slide.slideNumber}: ${slide.category}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to regenerate slide.");
    } finally {
      setRegenIdx(null);
    }
  };

  const updateSlide = (patch: Partial<PitchSlide>) => {
    setSlides((prev) => prev.map((s, i) => (i === activeIdx ? { ...s, ...patch } : s)));
    setDirty(true);
  };

  const handleBulletsChange = (rawText: string) => {
    setBulletsDraft(rawText);
    const cleaned = rawText
      .split("\n")
      .map((line) => line.trim())
      .filter((line) => line.length > 0);
    setSlides((prev) =>
      prev.map((s, i) => (i === activeIdx ? { ...s, bullets: cleaned.length > 0 ? cleaned : [""] } : s))
    );
    setDirty(true);
  };

  const handleSave = () => {
    const cleanedSlides = slides.map((s) => ({
      ...s,
      bullets: s.bullets.map((b) => b.trim()).filter(Boolean),
    }));
    setSlides(cleanedSlides);
    onSaveDeck({ slides: cleanedSlides, generatedAt: new Date().toISOString() });
    setDirty(false);
    onNotify("success", "Pitch deck changes saved.");
  };

  const handleCopy = async () => {
    if (!project || slides.length === 0) return;
    if (await copyText(pitchDeckToMarkdown(project.name, { slides, generatedAt: new Date().toISOString() }))) {
      setCopied(true);
      onNotify("success", "Pitch deck copied to clipboard.");
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const handleDownloadMd = () => {
    if (!project || slides.length === 0) return;
    downloadTextFile(
      `${sanitizeFilename(project.name)}-pitch-deck.md`,
      pitchDeckToMarkdown(project.name, { slides, generatedAt: new Date().toISOString() }),
      "text/markdown;charset=utf-8"
    );
    onNotify("success", "Downloaded Pitch Deck (.md).");
  };

  const handleExport = () => {
    if (!project || slides.length === 0) return;
    exportPitchDeckHtml(project.name, { slides, generatedAt: new Date().toISOString() });
    onNotify("success", "Downloaded printable pitch deck (open and Print → Save as PDF).");
  };

  const activeSlide = slides[activeIdx];
  const isHeroSlide = activeSlide?.slideNumber === 1 || activeSlide?.slideNumber === 13;

  return (
    <div className="space-y-6">
      <SectionHeader
        title="AI Pitch Deck Generator"
        description="Generate a 13-slide structured investor deck grounded in your saved startup evaluation, Lean Canvas, market analysis, and financial estimates. Missing data is explicitly labeled as a placeholder."
        actions={
          <div className="no-print flex flex-wrap items-center gap-2">
            {slides.length > 0 ? (
              <>
                <button
                  type="button"
                  onClick={handleSave}
                  disabled={!dirty}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#243352] bg-[#162038] px-3 py-2 text-xs font-medium text-[#E6ECF5] hover:bg-[#1E2C47] disabled:opacity-45 whitespace-nowrap"
                >
                  <Save className="h-3.5 w-3.5" />
                  <span>{dirty ? "Save" : "Saved"}</span>
                </button>
                <button
                  type="button"
                  onClick={handleCopy}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#243352] bg-[#162038] px-3 py-2 text-xs font-medium text-[#E6ECF5] hover:bg-[#1E2C47] whitespace-nowrap"
                >
                  {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
                  <span>{copied ? "Copied" : "Copy"}</span>
                </button>
                <button
                  type="button"
                  onClick={handleDownloadMd}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#243352] bg-[#162038] px-3 py-2 text-xs font-medium text-[#E6ECF5] hover:bg-[#1E2C47] whitespace-nowrap"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>.MD</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPresentMode(true)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#243352] bg-[#162038] px-3 py-2 text-xs font-medium text-[#E6ECF5] hover:bg-[#1E2C47] whitespace-nowrap"
                >
                  <Maximize2 className="h-3.5 w-3.5" />
                  <span>Preview</span>
                </button>
                <button
                  type="button"
                  onClick={handleExport}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#243352] bg-[#162038] px-3 py-2 text-xs font-medium text-[#E6ECF5] hover:bg-[#1E2C47] whitespace-nowrap"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>PDF / HTML</span>
                </button>
              </>
            ) : null}
            <button
              type="button"
              onClick={handleGenerate}
              disabled={loading || !project}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#7C5CFC] px-4 py-2 text-xs font-medium text-white hover:bg-[#6D4CF0] disabled:opacity-50 whitespace-nowrap"
            >
              {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
              <span>{slides.length > 0 ? "Regenerate Deck" : "Generate 13-Slide Deck"}</span>
            </button>
          </div>
        }
      />

      {error ? <ErrorBanner message={error} onRetry={handleGenerate} onDismiss={() => setError("")} /> : null}

      {!project ? (
        <EmptyState
          icon={<Presentation className="h-5 w-5" />}
          title="No active project selected"
          description="Create or select a startup project to build its 13-slide pitch presentation."
          actionLabel="Go to Idea Evaluator"
          onAction={() => onNavigate("evaluator")}
        />
      ) : loading ? (
        <LoadingState
          title="Drafting 13-slide startup pitch deck"
          subtitle="Synthesizing your idea details, Lean Canvas, market analysis, and financial estimates without fabricating traction."
        />
      ) : slides.length === 0 ? (
        <EmptyState
          icon={<Presentation className="h-5 w-5" />}
          title={hasIdea ? `Ready to generate pitch deck for ${project.name}` : "Add startup details first"}
          description={
            hasIdea
              ? "Click Generate 13-Slide Deck to assemble your presentation. Previously completed modules are automatically folded in."
              : "Complete your startup name, description, problem, and solution in Idea Evaluator first."
          }
          actionLabel={hasIdea ? "Generate 13-Slide Deck" : "Open Idea Evaluator"}
          onAction={hasIdea ? handleGenerate : () => onNavigate("evaluator")}
        />
      ) : activeSlide ? (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Slide outline sidebar */}
          <div className="no-print lg:col-span-3 space-y-1.5 max-h-[680px] overflow-y-auto pr-1">
            {slides.map((s, idx) => (
              <button
                key={s.slideNumber}
                type="button"
                onClick={() => setActiveIdx(idx)}
                className={`flex w-full items-start gap-2.5 rounded-lg border px-3 py-2.5 text-left transition-colors ${
                  idx === activeIdx
                    ? "border-[#7C5CFC]/70 bg-[#7C5CFC]/15 text-white"
                    : "border-[#1E2C47] bg-[#111A2E] text-[#94A3B8] hover:border-[#33466E] hover:text-[#E6ECF5]"
                }`}
              >
                <span className="font-mono text-xs text-[#64748B] pt-0.5 tabular-nums w-5 shrink-0">
                  {String(s.slideNumber).padStart(2, "0")}
                </span>
                <div className="min-w-0">
                  <p className="truncate text-xs font-medium">{s.category}</p>
                  <p className="truncate text-[11px] text-[#64748B]">{s.title}</p>
                </div>
              </button>
            ))}
          </div>

          {/* Active slide preview + editor */}
          <div className="lg:col-span-9 space-y-5">
            {/* Visual slide stage */}
            <div className="print-surface flex min-h-[360px] flex-col justify-between rounded-xl border border-[#2A3B5E] bg-[#0E1629] p-6 sm:p-10">
              <div>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <p className="text-xs font-medium text-[#22B8CF]">
                    Slide {activeSlide.slideNumber} of {slides.length} · {activeSlide.category}
                  </p>
                  <div className="no-print flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setShowNotes((v) => !v)}
                      className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs transition-colors ${
                        showNotes
                          ? "border-[#7C5CFC]/60 bg-[#7C5CFC]/15 text-white"
                          : "border-[#243352] text-[#CBD5E1] hover:bg-[#1C2944]"
                      }`}
                    >
                      <MessageSquare className="h-3 w-3" />
                      <span>Speaker Notes</span>
                    </button>
                    <button
                      type="button"
                      disabled={regenIdx === activeIdx}
                      onClick={() => setSlideGuidanceOpen((v) => !v)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#243352] px-2.5 py-1 text-xs text-[#CBD5E1] hover:bg-[#1C2944] hover:text-white disabled:opacity-50"
                    >
                      <RefreshCw className={`h-3 w-3 ${regenIdx === activeIdx ? "animate-spin" : ""}`} />
                      <span>Regenerate Slide</span>
                    </button>
                  </div>
                </div>

                {slideGuidanceOpen ? (
                  <div className="no-print mt-3 flex flex-col gap-2 rounded-lg border border-[#243352] bg-[#0B1120] p-3 sm:flex-row sm:items-center">
                    <input
                      type="text"
                      value={slideGuidance}
                      onChange={(e) => setSlideGuidance(e.target.value)}
                      placeholder="Optional guidance (e.g. shorter bullets, emphasize pilot ask)"
                      className={`${inputClassName} py-1.5 text-xs flex-1`}
                    />
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => setSlideGuidanceOpen(false)}
                        className="rounded px-2.5 py-1.5 text-xs text-[#94A3B8] hover:text-white"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        disabled={regenIdx === activeIdx}
                        onClick={() => handleRegenerateSlide(activeIdx, slideGuidance.trim() || undefined)}
                        className="rounded-lg bg-[#7C5CFC] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#6D4CF0] disabled:opacity-50"
                      >
                        {regenIdx === activeIdx ? "Regenerating..." : "Apply & Regenerate"}
                      </button>
                    </div>
                  </div>
                ) : null}

                <div className={isHeroSlide ? "py-6 text-center" : ""}>
                  <h2 className="mt-4 text-2xl font-bold tracking-tight text-white sm:text-3xl">
                    {activeSlide.title}
                  </h2>
                  <p className={`mt-2 text-base text-[#94A3B8] ${isHeroSlide ? "mx-auto max-w-2xl" : ""}`}>
                    {activeSlide.subtitle}
                  </p>
                </div>

                <div
                  className={`mt-5 grid grid-cols-1 gap-6 ${
                    activeSlide.slideNumber === 11 && financialChartData
                      ? "md:grid-cols-2 items-center"
                      : isHeroSlide
                        ? "max-w-2xl mx-auto"
                        : ""
                  }`}
                >
                  <ul className="space-y-3 text-sm leading-relaxed text-[#E6ECF5] sm:text-base">
                    {activeSlide.bullets.filter(Boolean).map((bullet, i) => (
                      <li key={i} className="flex gap-3">
                        <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[#7C5CFC]" aria-hidden="true" />
                        <span>{bullet}</span>
                      </li>
                    ))}
                  </ul>

                  {activeSlide.slideNumber === 11 && financialChartData ? (
                    <div className="h-48 w-full rounded-lg border border-[#1E2C47] bg-[#0B1120] p-3">
                      <p className="mb-1 text-[11px] text-[#64748B]">12-Month Scenario Estimate ({deckCurrency})</p>
                      <ResponsiveContainer width="100%" height="88%">
                        <BarChart data={financialChartData}>
                          <XAxis dataKey="name" tick={{ fill: "#94A3B8", fontSize: 10 }} stroke="#243352" />
                          <YAxis
                            tickFormatter={(v) => formatMoney(Number(v), deckCurrency, true)}
                            tick={{ fill: "#94A3B8", fontSize: 10 }}
                            stroke="#243352"
                            width={54}
                          />
                          <Tooltip
                            formatter={(value) => formatMoney(Number(value), deckCurrency)}
                            contentStyle={{
                              backgroundColor: "#0E1629",
                              border: "1px solid #243352",
                              borderRadius: "8px",
                              fontSize: "11px",
                            }}
                          />
                          <Bar dataKey="Revenue" fill="#22B8CF" radius={[3, 3, 0, 0]} />
                          <Bar dataKey="Profit" fill="#7C5CFC" radius={[3, 3, 0, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  ) : null}
                </div>

                {showNotes ? (
                  <div className="no-print mt-6 rounded-lg border border-[#243352] bg-[#0B1120] p-3.5 text-xs leading-relaxed text-[#CBD5E1]">
                    <span className="font-semibold text-[#A78BFA]">Speaker Notes: </span>
                    {activeSlide.speakerNotes}
                  </div>
                ) : null}
              </div>

              <div className="mt-8 flex flex-col gap-2 border-t border-[#1E2C47] pt-4 text-xs text-[#64748B] sm:flex-row sm:items-center sm:justify-between">
                <span>{project.name} · PitchPilot AI Draft</span>
                <span className="text-amber-300/90">{activeSlide.dataNote}</span>
              </div>
            </div>

            {/* Slide Navigation */}
            <div className="no-print flex items-center justify-between">
              <button
                type="button"
                onClick={() => setActiveIdx((i) => Math.max(0, i - 1))}
                disabled={activeIdx === 0}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#243352] bg-[#111A2E] px-3.5 py-2 text-xs font-medium text-[#E6ECF5] hover:bg-[#1C2944] disabled:opacity-40"
              >
                <ChevronLeft className="h-4 w-4" />
                <span>Previous Slide</span>
              </button>
              <span className="font-mono text-xs text-[#94A3B8] tabular-nums">
                {activeIdx + 1} / {slides.length}
              </span>
              <button
                type="button"
                onClick={() => setActiveIdx((i) => Math.min(slides.length - 1, i + 1))}
                disabled={activeIdx === slides.length - 1}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#243352] bg-[#111A2E] px-3.5 py-2 text-xs font-medium text-[#E6ECF5] hover:bg-[#1C2944] disabled:opacity-40"
              >
                <span>Next Slide</span>
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>

            {/* Inline Slide Editor */}
            <Panel className="no-print space-y-4">
              <h3 className="text-sm font-semibold text-white">Edit Slide Content</h3>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div>
                  <FieldLabel htmlFor="slide-title">Headline</FieldLabel>
                  <input
                    id="slide-title"
                    type="text"
                    value={activeSlide.title}
                    onChange={(e) => updateSlide({ title: e.target.value })}
                    className={inputClassName}
                  />
                </div>
                <div>
                  <FieldLabel htmlFor="slide-sub">Subtitle</FieldLabel>
                  <input
                    id="slide-sub"
                    type="text"
                    value={activeSlide.subtitle}
                    onChange={(e) => updateSlide({ subtitle: e.target.value })}
                    className={inputClassName}
                  />
                </div>
              </div>
              <div>
                <FieldLabel htmlFor="slide-bullets" hint="Press Enter to start a new bullet">
                  Key Points
                </FieldLabel>
                <textarea
                  id="slide-bullets"
                  rows={5}
                  value={bulletsDraft}
                  onChange={(e) => handleBulletsChange(e.target.value)}
                  className={inputClassName}
                />
              </div>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div>
                  <FieldLabel htmlFor="slide-notes">Speaker Notes</FieldLabel>
                  <textarea
                    id="slide-notes"
                    rows={3}
                    value={activeSlide.speakerNotes}
                    onChange={(e) => updateSlide({ speakerNotes: e.target.value })}
                    className={inputClassName}
                  />
                </div>
                <div>
                  <FieldLabel htmlFor="slide-datanote">Placeholder / Assumption Note</FieldLabel>
                  <textarea
                    id="slide-datanote"
                    rows={3}
                    value={activeSlide.dataNote}
                    onChange={(e) => updateSlide({ dataNote: e.target.value })}
                    className={inputClassName}
                  />
                </div>
              </div>
            </Panel>
          </div>
        </div>
      ) : null}

      {/* Fullscreen Preview Overlay */}
      {presentMode && activeSlide ? (
        <div className="no-print fixed inset-0 z-50 flex flex-col justify-between bg-[#060A14] p-6 sm:p-12">
          <div className="flex items-center justify-between gap-4">
            <span className="text-xs font-medium text-[#22B8CF]">
              {project?.name} · Slide {activeSlide.slideNumber} of {slides.length} · {activeSlide.category}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowNotes((v) => !v)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#243352] px-3 py-1.5 text-xs text-[#CBD5E1] hover:bg-[#162038] hover:text-white"
              >
                <MessageSquare className="h-3.5 w-3.5" />
                <span>{showNotes ? "Hide Notes" : "Show Notes"}</span>
              </button>
              <button
                type="button"
                onClick={() => setPresentMode(false)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#243352] px-3 py-1.5 text-xs text-[#CBD5E1] hover:bg-[#162038] hover:text-white"
              >
                <X className="h-4 w-4" />
                <span>Exit Preview</span>
              </button>
            </div>
          </div>

          <div className="mx-auto w-full max-w-4xl">
            <h1 className="text-3xl font-bold tracking-tight text-white sm:text-5xl">{activeSlide.title}</h1>
            <p className="mt-4 text-lg text-[#94A3B8] sm:text-2xl">{activeSlide.subtitle}</p>
            <ul className="mt-8 space-y-4 text-lg text-[#E6ECF5] sm:text-xl">
              {activeSlide.bullets.filter(Boolean).map((b, i) => (
                <li key={i} className="flex gap-4">
                  <span className="mt-3 h-2 w-2 shrink-0 rounded-full bg-[#7C5CFC]" aria-hidden="true" />
                  <span>{b}</span>
                </li>
              ))}
            </ul>
            {showNotes ? (
              <div className="mt-8 rounded-lg border border-[#243352] bg-[#0E1629] p-4 text-sm text-[#CBD5E1]">
                <span className="font-semibold text-[#A78BFA]">Speaker Notes: </span>
                {activeSlide.speakerNotes}
              </div>
            ) : null}
            <p className="mt-6 text-xs text-amber-300/90">{activeSlide.dataNote}</p>
          </div>

          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={() => setActiveIdx((i) => Math.max(0, i - 1))}
              disabled={activeIdx === 0}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#243352] px-4 py-2 text-sm text-[#E6ECF5] hover:bg-[#162038] disabled:opacity-35"
            >
              <ChevronLeft className="h-4 w-4" />
              Previous
            </button>
            <span className="text-xs text-[#64748B]">Use arrow keys to navigate · Esc to close</span>
            <button
              type="button"
              onClick={() => setActiveIdx((i) => Math.min(slides.length - 1, i + 1))}
              disabled={activeIdx === slides.length - 1}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#243352] px-4 py-2 text-sm text-[#E6ECF5] hover:bg-[#162038] disabled:opacity-35"
            >
              Next
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
