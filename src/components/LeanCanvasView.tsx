import React from "react";
import { Check, Copy, Download, Loader2, Printer, RefreshCw, Save, Sparkles } from "lucide-react";
import type { LeanCanvasData, LeanCanvasKey, SectionId, StartupProject } from "../types";
import { aiApi } from "../lib/api";
import { copyText, downloadTextFile, exportLeanCanvasHtml, leanCanvasToMarkdown, sanitizeFilename } from "../lib/exportUtils";
import { EmptyState, ErrorBanner, LoadingState, Panel, SectionHeader } from "./ui";

const CANVAS_SECTIONS: Array<{ key: LeanCanvasKey; title: string; subtitle: string }> = [
  { key: "problem", title: "1. Problem", subtitle: "Top 3 problems & existing alternatives" },
  { key: "solution", title: "4. Solution", subtitle: "Top 3 features solving the problem" },
  { key: "uniqueValueProposition", title: "3. Unique Value Proposition", subtitle: "Clear, compelling promise" },
  { key: "unfairAdvantage", title: "9. Unfair Advantage", subtitle: "Hard to copy or buy (be honest)" },
  { key: "customerSegments", title: "2. Customer Segments", subtitle: "Target users & early adopters" },
  { key: "keyMetrics", title: "8. Key Metrics", subtitle: "Signals of real traction" },
  { key: "channels", title: "5. Channels", subtitle: "Paths to reach customers" },
  { key: "costStructure", title: "7. Cost Structure", subtitle: "Fixed & variable cost drivers" },
  { key: "revenueStreams", title: "6. Revenue Streams", subtitle: "Pricing & monetization model" },
];

export function LeanCanvasView({
  project,
  onSaveCanvas,
  onNavigate,
  onNotify,
}: {
  project: StartupProject | null;
  onSaveCanvas: (canvas: LeanCanvasData) => void;
  onNavigate: (section: SectionId) => void;
  onNotify: (kind: "success" | "error" | "info", text: string) => void;
}) {
  const [draft, setDraft] = React.useState<LeanCanvasData | null>(project?.leanCanvas ?? null);
  const [loading, setLoading] = React.useState(false);
  const [regenKey, setRegenKey] = React.useState<LeanCanvasKey | null>(null);
  const [guidanceOpenKey, setGuidanceOpenKey] = React.useState<LeanCanvasKey | null>(null);
  const [guidanceText, setGuidanceText] = React.useState("");
  const [copiedBlockKey, setCopiedBlockKey] = React.useState<LeanCanvasKey | null>(null);
  const [dirty, setDirty] = React.useState(false);
  const [error, setError] = React.useState("");
  const [copied, setCopied] = React.useState(false);

  React.useEffect(() => {
    setDraft(project?.leanCanvas ?? null);
    setDirty(false);
    setError("");
  }, [project?.id, project?.leanCanvas?.updatedAt]);

  const hasIdea = Boolean(project?.idea.startupName.trim() && project?.idea.description.trim() && project?.idea.problem.trim() && project?.idea.solution.trim());

  const handleGenerate = async () => {
    if (!project || !hasIdea) {
      onNotify("info", "Fill in your startup name, description, problem, and solution in Idea Evaluator first.");
      onNavigate("evaluator");
      return;
    }
    setLoading(true);
    setError("");
    try {
      const result = await aiApi.generateLeanCanvas(project.idea, project.evaluation);
      setDraft(result);
      setDirty(false);
      onSaveCanvas(result);
      onNotify("success", "Lean Canvas generated and saved.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to generate Lean Canvas.");
    } finally {
      setLoading(false);
    }
  };

  const handleRegenerateSection = async (key: LeanCanvasKey, title: string, customGuidance?: string) => {
    if (!project || !draft) return;
    setRegenKey(key);
    setError("");
    try {
      const currentMap: Record<string, string> = {};
      for (const s of CANVAS_SECTIONS) {
        currentMap[s.key] = draft[s.key];
      }
      const res = await aiApi.regenerateLeanCanvasSection(project.idea, key, title, currentMap, customGuidance);
      const next: LeanCanvasData = {
        ...draft,
        [key]: res.content,
        updatedAt: new Date().toISOString(),
      };
      setDraft(next);
      setDirty(false);
      setGuidanceOpenKey(null);
      setGuidanceText("");
      onSaveCanvas(next);
      onNotify("success", `Updated ${title}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : `Failed to regenerate ${title}.`);
    } finally {
      setRegenKey(null);
    }
  };

  const handleCopyBlock = async (key: LeanCanvasKey, title: string) => {
    if (!draft) return;
    if (await copyText(`${title}\n${draft[key]}`)) {
      setCopiedBlockKey(key);
      onNotify("success", `Copied ${title}.`);
      setTimeout(() => setCopiedBlockKey((prev) => (prev === key ? null : prev)), 1800);
    }
  };

  const handleSaveEdits = () => {
    if (!draft) return;
    const saved: LeanCanvasData = { ...draft, updatedAt: new Date().toISOString() };
    onSaveCanvas(saved);
    setDirty(false);
    onNotify("success", "Lean Canvas edits saved.");
  };

  const handleCopy = async () => {
    if (!project || !draft) return;
    if (await copyText(leanCanvasToMarkdown(project.name, draft))) {
      setCopied(true);
      onNotify("success", "Lean Canvas copied to clipboard.");
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const handleDownloadMd = () => {
    if (!project || !draft) return;
    downloadTextFile(`${sanitizeFilename(project.name)}-lean-canvas.md`, leanCanvasToMarkdown(project.name, draft), "text/markdown;charset=utf-8");
    onNotify("success", "Downloaded Lean Canvas (.md).");
  };

  const handleExportPdfHtml = () => {
    if (!project || !draft) return;
    exportLeanCanvasHtml(project.name, draft);
    onNotify("success", "Downloaded printable Lean Canvas document (open and Print → Save as PDF).");
  };

  const renderCell = (key: LeanCanvasKey, className = "") => {
    const meta = CANVAS_SECTIONS.find((s) => s.key === key)!;
    if (!draft) return null;
    const isRegen = regenKey === key;
    return (
      <div
        key={key}
        className={`print-surface flex flex-col rounded-xl border border-[#243352] bg-[#111A2E] p-4 ${className}`}
      >
        <div className="flex items-start justify-between gap-2">
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#A78BFA]">{meta.title}</h3>
            <p className="mt-0.5 text-[11px] text-[#64748B]">{meta.subtitle}</p>
          </div>
          <div className="no-print flex items-center gap-0.5 shrink-0">
            <button
              type="button"
              onClick={() => handleCopyBlock(key, meta.title)}
              title={`Copy ${meta.title}`}
              aria-label={`Copy ${meta.title}`}
              className="rounded-md p-1.5 text-[#94A3B8] transition-colors hover:bg-[#1C2944] hover:text-white"
            >
              {copiedBlockKey === key ? (
                <Check className="h-3.5 w-3.5 text-emerald-400" />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )}
            </button>
            <button
              type="button"
              disabled={isRegen || loading}
              onClick={() => {
                if (guidanceOpenKey === key) {
                  setGuidanceOpenKey(null);
                  setGuidanceText("");
                } else {
                  setGuidanceOpenKey(key);
                  setGuidanceText("");
                }
              }}
              title={`Regenerate or refine ${meta.title}`}
              aria-label={`Regenerate ${meta.title}`}
              className="rounded-md p-1.5 text-[#94A3B8] transition-colors hover:bg-[#1C2944] hover:text-white disabled:opacity-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${isRegen ? "animate-spin text-[#22B8CF]" : ""}`} />
            </button>
          </div>
        </div>

        {guidanceOpenKey === key ? (
          <div className="no-print mt-2.5 flex flex-col gap-2 rounded-lg border border-[#243352] bg-[#0B1120] p-2">
            <input
              type="text"
              value={guidanceText}
              onChange={(e) => setGuidanceText(e.target.value)}
              placeholder="Optional direction (e.g. lower cost, local partners)"
              className="w-full rounded border border-[#243352] bg-[#111A2E] px-2 py-1.5 text-xs text-[#E6ECF5] placeholder-[#64748B] focus:border-[#7C5CFC] focus:outline-none"
            />
            <div className="flex items-center justify-end gap-1.5">
              <button
                type="button"
                onClick={() => setGuidanceOpenKey(null)}
                className="rounded px-2 py-1 text-[11px] text-[#94A3B8] hover:text-white"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isRegen}
                onClick={() => handleRegenerateSection(key, meta.title, guidanceText.trim() || undefined)}
                className="rounded bg-[#7C5CFC] px-2.5 py-1 text-[11px] font-medium text-white hover:bg-[#6D4CF0] disabled:opacity-50"
              >
                {isRegen ? "Refining..." : "Regenerate"}
              </button>
            </div>
          </div>
        ) : null}

        <textarea
          aria-label={meta.title}
          value={draft[key]}
          onChange={(e) => {
            setDraft({ ...draft, [key]: e.target.value });
            setDirty(true);
          }}
          rows={key === "costStructure" || key === "revenueStreams" ? 5 : 6}
          className="mt-3 w-full flex-1 resize-y rounded-lg border border-transparent bg-[#0B1120]/70 p-2.5 text-sm leading-relaxed text-[#E6ECF5] transition-colors focus:border-[#7C5CFC] focus:bg-[#0B1120] focus:outline-none"
        />
      </div>
    );
  };

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Smart Business Model (Lean Canvas)"
        description={
          project
            ? `Build, edit, and export a 9-block Lean Canvas tailored to ${project.name}.`
            : "Create or select a startup project to generate a Lean Canvas."
        }
        actions={
          <div className="no-print flex flex-wrap items-center gap-2">
            {draft ? (
              <>
                <button
                  type="button"
                  onClick={handleSaveEdits}
                  disabled={!dirty}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#243352] bg-[#162038] px-3 py-2 text-xs font-medium text-[#E6ECF5] hover:bg-[#1E2C47] disabled:opacity-45 whitespace-nowrap"
                >
                  <Save className="h-3.5 w-3.5" />
                  <span>{dirty ? "Save Changes" : "Saved"}</span>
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
                  onClick={handleExportPdfHtml}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#243352] bg-[#162038] px-3 py-2 text-xs font-medium text-[#E6ECF5] hover:bg-[#1E2C47] whitespace-nowrap"
                >
                  <Printer className="h-3.5 w-3.5" />
                  <span>Export PDF / Print</span>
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
              <span>{draft ? "Regenerate All" : "Generate Lean Canvas"}</span>
            </button>
          </div>
        }
      />

      {error ? <ErrorBanner message={error} onRetry={handleGenerate} onDismiss={() => setError("")} /> : null}

      {!project ? (
        <EmptyState
          icon={<Sparkles className="h-5 w-5" />}
          title="No active project selected"
          description="Create or open a startup project to build its 9-section Lean Canvas."
          actionLabel="Go to Idea Evaluator"
          onAction={() => onNavigate("evaluator")}
        />
      ) : loading ? (
        <LoadingState
          title="Generating tailored Lean Canvas"
          subtitle="Mapping your problem, segments, UVP, channels, cost structure, revenue hypotheses, and unfair advantage."
        />
      ) : !draft ? (
        <EmptyState
          icon={<Sparkles className="h-5 w-5" />}
          title={hasIdea ? `Ready to generate Lean Canvas for ${project.name}` : "Add your startup idea details first"}
          description={
            hasIdea
              ? "Click Generate Lean Canvas to populate all nine blocks using your saved idea details and evaluation."
              : "Complete the startup name, description, problem, and solution fields in Idea Evaluator so the canvas is tailored to your concept."
          }
          actionLabel={hasIdea ? "Generate Lean Canvas" : "Open Idea Evaluator"}
          onAction={hasIdea ? handleGenerate : () => onNavigate("evaluator")}
        />
      ) : (
        <div className="space-y-4">
          <div className="print-only hidden mb-4">
            <h1 className="text-xl font-bold">Lean Canvas — {project.name}</h1>
          </div>

          {/* Classic Lean Canvas 5-column desktop layout */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-5">
            {renderCell("problem", "lg:row-span-2")}
            <div className="flex flex-col gap-4 lg:row-span-2">
              {renderCell("solution", "flex-1")}
              {renderCell("keyMetrics", "flex-1")}
            </div>
            {renderCell("uniqueValueProposition", "lg:row-span-2")}
            <div className="flex flex-col gap-4 lg:row-span-2">
              {renderCell("unfairAdvantage", "flex-1")}
              {renderCell("channels", "flex-1")}
            </div>
            {renderCell("customerSegments", "lg:row-span-2")}
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {renderCell("costStructure")}
            {renderCell("revenueStreams")}
          </div>

          <Panel className="py-3.5 px-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-xs text-[#94A3B8]">
              {draft.assumptionsNote}
            </p>
            <button
              type="button"
              onClick={() => window.print()}
              className="no-print text-xs font-medium text-[#22B8CF] hover:text-white whitespace-nowrap"
            >
              Print Current View
            </button>
          </Panel>
        </div>
      )}
    </div>
  );
}
