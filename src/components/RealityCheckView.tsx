import React from "react";
import { AlertTriangle, Check, CheckCircle2, Copy, Download, HelpCircle, Loader2, Printer, ShieldAlert, Sparkles } from "lucide-react";
import type { RealityCheckResult, SectionId, StartupProject } from "../types";
import { aiApi } from "../lib/api";
import { copyText, downloadTextFile, realityCheckToMarkdown, sanitizeFilename } from "../lib/exportUtils";
import { EmptyState, ErrorBanner, LoadingState, Panel, SectionHeader } from "./ui";

const RISK_META = {
  high: { label: "High Risk", text: "text-rose-300", border: "border-rose-500/35", icon: AlertTriangle },
  medium: { label: "Medium Risk", text: "text-amber-300", border: "border-amber-500/35", icon: HelpCircle },
  low: { label: "Low Risk", text: "text-emerald-300", border: "border-emerald-500/35", icon: CheckCircle2 },
} as const;

export function RealityCheckView({
  project,
  defaultDays,
  onSaveRealityCheck,
  onNavigate,
  onNotify,
}: {
  project: StartupProject | null;
  defaultDays: 7 | 14;
  onSaveRealityCheck: (result: RealityCheckResult) => void;
  onNavigate: (section: SectionId) => void;
  onNotify: (kind: "success" | "error" | "info", text: string) => void;
}) {
  const [timeframe, setTimeframe] = React.useState<7 | 14>(project?.realityCheck?.timeframeDays ?? defaultDays);
  const [riskFilter, setRiskFilter] = React.useState<"all" | "high" | "medium" | "low">("all");
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState("");
  const [copied, setCopied] = React.useState(false);

  React.useEffect(() => {
    setTimeframe(project?.realityCheck?.timeframeDays ?? defaultDays);
    setError("");
  }, [project?.id, defaultDays]);

  const hasIdea = Boolean(project?.idea.startupName.trim() && project?.idea.description.trim() && project?.idea.problem.trim() && project?.idea.solution.trim());

  const handleRun = async () => {
    if (!project || !hasIdea) {
      onNotify("info", "Complete your startup idea details in Idea Evaluator before running Reality Check.");
      onNavigate("evaluator");
      return;
    }
    setLoading(true);
    setError("");
    try {
      const result = await aiApi.runRealityCheck(project.idea, timeframe, project.evaluation, project.leanCanvas);
      onSaveRealityCheck(result);
      onNotify("success", `${timeframe}-day Reality Check completed for ${project.name}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to run Startup Reality Check.");
    } finally {
      setLoading(false);
    }
  };

  const rc = project?.realityCheck;
  const completedSet = new Set(rc?.completedDays ?? []);

  const handleToggleDay = (day: number) => {
    if (!rc) return;
    const next = completedSet.has(day)
      ? (rc.completedDays ?? []).filter((d) => d !== day)
      : [...(rc.completedDays ?? []), day];
    onSaveRealityCheck({ ...rc, completedDays: next });
  };

  const handleCopy = async () => {
    if (!project || !rc) return;
    if (await copyText(realityCheckToMarkdown(project.name, rc))) {
      setCopied(true);
      onNotify("success", "Reality Check copied to clipboard.");
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const handleDownloadMd = () => {
    if (!project || !rc) return;
    downloadTextFile(
      `${sanitizeFilename(project.name)}-reality-check.md`,
      realityCheckToMarkdown(project.name, rc),
      "text/markdown;charset=utf-8"
    );
    onNotify("success", "Downloaded Reality Check (.md).");
  };

  const filteredAssumptions =
    rc?.assumptions.filter((a) => (riskFilter === "all" ? true : a.riskLevel === riskFilter)) ?? [];

  return (
    <div className="space-y-8">
      <SectionHeader
        title="Startup Reality Check"
        description="Pressure-test your idea before spending time or money. Identify risky assumptions, answer skeptical investor questions, and execute concrete validation experiments."
        actions={
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="flex items-center rounded-lg border border-[#243352] bg-[#0B1120] p-1">
              <button
                type="button"
                onClick={() => setTimeframe(7)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  timeframe === 7 ? "bg-[#1C2944] text-white" : "text-[#94A3B8] hover:text-white"
                }`}
              >
                7-Day Plan
              </button>
              <button
                type="button"
                onClick={() => setTimeframe(14)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  timeframe === 14 ? "bg-[#1C2944] text-white" : "text-[#94A3B8] hover:text-white"
                }`}
              >
                14-Day Plan
              </button>
            </div>
            {rc ? (
              <div className="no-print flex items-center gap-1.5">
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
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#243352] bg-[#162038] px-3 py-2 text-xs font-medium text-[#E6ECF5] hover:bg-[#1E2C47] whitespace-nowrap"
                >
                  <Printer className="h-3.5 w-3.5" />
                  <span>Print</span>
                </button>
              </div>
            ) : null}
            <button
              type="button"
              onClick={handleRun}
              disabled={loading || !project}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#7C5CFC] px-4 py-2 text-sm font-medium text-white hover:bg-[#6D4CF0] disabled:opacity-50 whitespace-nowrap"
            >
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
              <span>{rc ? "Re-run Check" : "Run Reality Check"}</span>
            </button>
          </div>
        }
      />

      {error ? <ErrorBanner message={error} onRetry={handleRun} onDismiss={() => setError("")} /> : null}

      {!project ? (
        <EmptyState
          icon={<ShieldAlert className="h-5 w-5" />}
          title="No active project selected"
          description="Create or open a startup project to challenge its core assumptions."
          actionLabel="Go to Idea Evaluator"
          onAction={() => onNavigate("evaluator")}
        />
      ) : loading ? (
        <LoadingState
          title="Challenging assumptions and building validation plan"
          subtitle={`Generating high-risk assumptions, skeptical founder questions, experiments, and a ${timeframe}-day action plan.`}
        />
      ) : !rc ? (
        <EmptyState
          icon={<ShieldAlert className="h-5 w-5" />}
          title={hasIdea ? `Ready to challenge ${project.name}` : "Add startup idea details first"}
          description={
            hasIdea
              ? "Select a 7-day or 14-day validation window and run the Reality Check engine to surface blind spots."
              : "Complete your startup details in Idea Evaluator so the reality check questions are specific to your venture."
          }
          actionLabel={hasIdea ? "Run Reality Check" : "Open Idea Evaluator"}
          onAction={hasIdea ? handleRun : () => onNavigate("evaluator")}
        />
      ) : (
        <div className="space-y-8">
          {/* E. Reality Check Summary */}
          <section>
            <h2 className="mb-4 text-lg font-semibold text-white">Reality Check Summary</h2>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
              <Panel className="border-rose-500/30">
                <p className="text-xs font-medium text-rose-300">Biggest Risk</p>
                <p className="mt-2 text-sm leading-relaxed text-[#E6ECF5]">{rc.summary.biggestRisk}</p>
              </Panel>
              <Panel className="border-amber-500/30">
                <p className="text-xs font-medium text-amber-300">Most Important Assumption</p>
                <p className="mt-2 text-sm leading-relaxed text-[#E6ECF5]">{rc.summary.mostImportantAssumption}</p>
              </Panel>
              <Panel className="border-[#22B8CF]/30">
                <p className="text-xs font-medium text-[#22B8CF]">Most Affordable Experiment</p>
                <p className="mt-2 text-sm leading-relaxed text-[#E6ECF5]">{rc.summary.mostAffordableExperiment}</p>
              </Panel>
              <Panel className="border-[#7C5CFC]/40">
                <p className="text-xs font-medium text-[#A78BFA]">Recommended Immediate Action</p>
                <p className="mt-2 text-sm leading-relaxed text-[#E6ECF5]">{rc.summary.immediateAction}</p>
              </Panel>
            </div>
          </section>

          {/* A. Assumption Detector */}
          <section className="space-y-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="text-lg font-semibold text-white">Assumption Detector</h2>
                <p className="text-xs text-[#94A3B8]">
                  Underlying beliefs your startup depends on — classified by risk severity.
                </p>
              </div>
              <div className="flex items-center rounded-lg border border-[#243352] bg-[#0B1120] p-1">
                {(["all", "high", "medium", "low"] as const).map((level) => (
                  <button
                    key={level}
                    type="button"
                    onClick={() => setRiskFilter(level)}
                    className={`rounded-md px-3 py-1.5 text-xs font-medium capitalize transition-colors whitespace-nowrap ${
                      riskFilter === level ? "bg-[#1C2944] text-white" : "text-[#94A3B8] hover:text-white"
                    }`}
                  >
                    {level === "all" ? "All" : level}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {filteredAssumptions.map((assumption, idx) => {
                const meta = RISK_META[assumption.riskLevel];
                const Icon = meta.icon;
                return (
                  <Panel key={idx} className={meta.border}>
                    <div className="flex items-center gap-2 text-xs font-medium">
                      <Icon className={`h-3.5 w-3.5 ${meta.text}`} />
                      <span className={meta.text}>{meta.label}</span>
                    </div>
                    <h3 className="mt-2.5 text-sm font-semibold leading-snug text-white">{assumption.statement}</h3>
                    <p className="mt-2 text-xs leading-relaxed text-[#CBD5E1]">
                      <span className="font-medium text-[#94A3B8]">Why validate: </span>
                      {assumption.whyValidate}
                    </p>
                    <p className="mt-1.5 text-xs leading-relaxed text-[#94A3B8]">
                      <span className="font-medium text-[#64748B]">Missing evidence: </span>
                      {assumption.missingEvidence}
                    </p>
                  </Panel>
                );
              })}
            </div>
          </section>

          {/* B. Founder Challenge */}
          <Panel>
            <h2 className="text-lg font-semibold text-white">Founder Challenge ({rc.founderChallenge.length} Questions)</h2>
            <p className="mt-1 text-xs text-[#94A3B8]">
              Tough questions a skeptical investor, customer, or domain veteran would ask before committing.
            </p>
            <div className="mt-5 divide-y divide-[#1E2C47]">
              {rc.founderChallenge.map((q, idx) => (
                <div key={idx} className="py-4 first:pt-0 last:pb-0">
                  <div className="flex items-baseline gap-3">
                    <span className="font-mono text-xs text-[#A78BFA] shrink-0">Q{idx + 1}</span>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium leading-snug text-white">{q.question}</p>
                      <p className="mt-1.5 text-xs text-[#94A3B8]">
                        <span className="text-[#22B8CF]">{q.perspective}</span>
                        <span className="mx-1.5 text-[#3B4C6D]" aria-hidden="true">·</span>
                        <span>{q.whyItMatters}</span>
                      </p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </Panel>

          {/* C. Validation Experiments */}
          <section className="space-y-4">
            <h2 className="text-lg font-semibold text-white">Validation Experiments</h2>
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              {rc.validationExperiments.map((exp, idx) => (
                <Panel key={idx}>
                  <p className="text-xs text-[#94A3B8]">
                    {exp.costCategory} · {exp.duration}
                  </p>
                  <h3 className="mt-1.5 text-sm font-semibold text-white">{exp.objective}</h3>
                  <p className="mt-2 text-xs text-[#CBD5E1]">
                    <span className="text-[#64748B]">Assumption tested: </span>
                    {exp.assumptionTargeted}
                  </p>
                  <p className="mt-1.5 text-xs text-[#CBD5E1]">
                    <span className="text-[#64748B]">Required resources: </span>
                    {exp.requiredResources}
                  </p>
                  <div className="mt-4 grid grid-cols-1 gap-3 border-t border-[#1E2C47] pt-3 sm:grid-cols-2">
                    <div>
                      <p className="text-[11px] font-medium text-emerald-300">Supports Assumption If</p>
                      <p className="mt-1 text-xs leading-relaxed text-[#CBD5E1]">{exp.supportSignal}</p>
                    </div>
                    <div>
                      <p className="text-[11px] font-medium text-rose-300">Challenges Assumption If</p>
                      <p className="mt-1 text-xs leading-relaxed text-[#CBD5E1]">{exp.challengeSignal}</p>
                    </div>
                  </div>
                </Panel>
              ))}
            </div>
          </section>

          {/* D. Validation Roadmap */}
          <Panel>
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="text-lg font-semibold text-white">{rc.timeframeDays}-Day Validation Roadmap</h2>
                {timeframe !== rc.timeframeDays ? (
                  <p className="mt-0.5 text-xs text-amber-300">
                    Showing your saved {rc.timeframeDays}-day plan. Click Re-run Check to generate a {timeframe}-day plan.
                  </p>
                ) : (
                  <p className="mt-0.5 text-xs text-[#94A3B8]">
                    Check off days as you complete real-world validation tasks.
                  </p>
                )}
              </div>
              <span className="font-mono text-xs text-[#22B8CF] tabular-nums">
                {completedSet.size}/{rc.roadmap.length} days completed
              </span>
            </div>
            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[680px] text-left text-sm">
                <thead>
                  <tr className="border-b border-[#243352] text-xs font-medium text-[#94A3B8]">
                    <th className="py-2.5 pr-3 w-10">Done</th>
                    <th className="py-2.5 pr-4 w-20">Day</th>
                    <th className="py-2.5 pr-4 w-48">Milestone</th>
                    <th className="py-2.5 pr-4">Action</th>
                    <th className="py-2.5 w-52">Deliverable</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1E2C47]">
                  {rc.roadmap.map((step) => {
                    const checked = completedSet.has(step.day);
                    return (
                      <tr key={step.day} className={`align-top hover:bg-[#162038]/40 ${checked ? "opacity-70" : ""}`}>
                        <td className="py-3 pr-3">
                          <input
                            type="checkbox"
                            aria-label={`Mark Day ${step.day} complete`}
                            checked={checked}
                            onChange={() => handleToggleDay(step.day)}
                            className="h-4 w-4 rounded border-[#33466E] bg-[#0B1120] accent-emerald-500 cursor-pointer"
                          />
                        </td>
                        <td className="py-3 pr-4 font-mono text-xs text-[#22B8CF] tabular-nums">Day {step.day}</td>
                        <td className={`py-3 pr-4 font-medium ${checked ? "line-through text-[#94A3B8]" : "text-[#F1F5FB]"}`}>
                          {step.title}
                        </td>
                        <td className="py-3 pr-4 text-xs leading-relaxed text-[#CBD5E1]">{step.action}</td>
                        <td className="py-3 text-xs leading-relaxed text-[#94A3B8]">{step.deliverable}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </Panel>
        </div>
      )}
    </div>
  );
}
