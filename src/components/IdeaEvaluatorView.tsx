import React from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { ArrowRight, Check, Copy, Download, Loader2, Printer, Save, Sparkles } from "lucide-react";
import type { EvaluationResult, SectionId, StartupIdeaInput, StartupProject, StartupStage } from "../types";
import { aiApi } from "../lib/api";
import { copyText, downloadTextFile, evaluationToMarkdown, exportEvaluationHtml, sanitizeFilename } from "../lib/exportUtils";
import { ErrorBanner, FieldLabel, inputClassName, LoadingState, Panel, SectionHeader } from "./ui";

const STAGES: StartupStage[] = ["Idea", "Research", "Validation", "Prototype / MVP", "Early Launch"];

function scoreTone(score: number): { text: string; bar: string; label: string } {
  if (score >= 75) return { text: "text-emerald-300", bar: "bg-emerald-500", label: "Strong" };
  if (score >= 55) return { text: "text-[#22B8CF]", bar: "bg-[#22B8CF]", label: "Developing" };
  if (score >= 40) return { text: "text-amber-300", bar: "bg-amber-500", label: "Weak" };
  return { text: "text-rose-300", bar: "bg-rose-500", label: "Critical Gap" };
}

export function IdeaEvaluatorView({
  project,
  defaultMarket,
  onSaveIdea,
  onSaveEvaluation,
  onNavigate,
  onNotify,
}: {
  project: StartupProject | null;
  defaultMarket: string;
  onSaveIdea: (idea: StartupIdeaInput, evaluation?: EvaluationResult) => void;
  onSaveEvaluation: (idea: StartupIdeaInput, evaluation: EvaluationResult) => void;
  onNavigate: (section: SectionId) => void;
  onNotify: (kind: "success" | "error" | "info", text: string) => void;
}) {
  const [form, setForm] = React.useState<StartupIdeaInput>(
    project?.idea ?? {
      startupName: "",
      description: "",
      industry: "",
      targetAudience: "",
      geographicMarket: defaultMarket,
      problem: "",
      solution: "",
      startingBudget: "",
      stage: "Idea",
    }
  );
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState("");
  const [formError, setFormError] = React.useState("");
  const [copied, setCopied] = React.useState(false);

  React.useEffect(() => {
    setForm(
      project?.idea ?? {
        startupName: "",
        description: "",
        industry: "",
        targetAudience: "",
        geographicMarket: defaultMarket,
        problem: "",
        solution: "",
        startingBudget: "",
        stage: "Idea",
      }
    );
    setError("");
    setFormError("");
  }, [project?.id, defaultMarket]);

  const validate = (): string | null => {
    if (form.startupName.trim().length < 2) return "Enter a startup name (at least 2 characters).";
    if (form.industry.trim().length < 2) return "Specify an industry or business domain.";
    if (form.geographicMarket.trim().length < 2) return "Specify a target geographic market or country.";
    if (form.targetAudience.trim().length < 3) return "Describe the target audience.";
    if (form.problem.trim().length < 10) return "Describe the problem being solved (at least 10 characters).";
    if (form.solution.trim().length < 10) return "Describe your proposed solution (at least 10 characters).";
    if (form.description.trim().length < 15) return "Add a brief business idea description (at least 15 characters).";
    return null;
  };

  const handleAnalyze = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const validationMsg = validate();
    if (validationMsg) {
      setFormError(validationMsg);
      return;
    }
    setFormError("");
    setError("");
    setLoading(true);
    try {
      const result = await aiApi.evaluateIdea(form);
      onSaveEvaluation(form, result);
      onNotify("success", `Evaluation completed for ${form.startupName}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to evaluate startup idea.");
    } finally {
      setLoading(false);
    }
  };

  const handleCopySummary = async () => {
    const ev = project?.evaluation;
    if (!ev) return;
    if (await copyText(evaluationToMarkdown(form.startupName || project?.name || "Startup", ev))) {
      setCopied(true);
      onNotify("success", "Evaluation summary copied to clipboard.");
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const handleDownloadMd = () => {
    const ev = project?.evaluation;
    if (!ev) return;
    const name = form.startupName || project?.name || "startup";
    downloadTextFile(`${sanitizeFilename(name)}-evaluation.md`, evaluationToMarkdown(name, ev), "text/markdown;charset=utf-8");
    onNotify("success", "Downloaded Idea Evaluation (.md).");
  };

  const handleExportHtml = () => {
    const ev = project?.evaluation;
    if (!ev) return;
    exportEvaluationHtml(form.startupName || project?.name || "Startup", ev);
    onNotify("success", "Downloaded printable Evaluation report (open and Print → Save as PDF).");
  };

  const evaluation = project?.evaluation;
  const chartData =
    evaluation?.dimensions.map((d) => ({
      dimension: d.name.length > 16 ? `${d.name.slice(0, 15)}…` : d.name,
      fullName: d.name,
      score: d.score,
    })) ?? [];

  return (
    <div className="space-y-8">
      <SectionHeader
        title="AI Idea Evaluator"
        description="Submit your startup concept for a critical, eight-dimension AI evaluation. Weaknesses, blind spots, and feasibility risks are surfaced honestly."
        actions={
          evaluation ? (
            <>
              <button
                type="button"
                onClick={handleCopySummary}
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
                onClick={handleExportHtml}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#243352] bg-[#162038] px-3 py-2 text-xs font-medium text-[#E6ECF5] hover:bg-[#1E2C47] whitespace-nowrap"
              >
                <Printer className="h-3.5 w-3.5" />
                <span>PDF / Print</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigate("business-model")}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#1C2944] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#7C5CFC] whitespace-nowrap"
              >
                <span>Build Lean Canvas</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </>
          ) : undefined
        }
      />

      {error ? <ErrorBanner message={error} onRetry={() => handleAnalyze()} onDismiss={() => setError("")} /> : null}

      <Panel>
        <form onSubmit={handleAnalyze} className="space-y-5">
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
            <div>
              <FieldLabel htmlFor="eval-name" required>
                Startup Name
              </FieldLabel>
              <input
                id="eval-name"
                type="text"
                value={form.startupName}
                onChange={(e) => setForm({ ...form, startupName: e.target.value })}
                placeholder="e.g. HarvestLink"
                className={inputClassName}
              />
            </div>

            <div>
              <FieldLabel htmlFor="eval-industry" required>
                Industry or Domain
              </FieldLabel>
              <input
                id="eval-industry"
                type="text"
                value={form.industry}
                onChange={(e) => setForm({ ...form, industry: e.target.value })}
                placeholder="e.g. Local Food Supply / AgriTech"
                className={inputClassName}
              />
            </div>

            <div>
              <FieldLabel htmlFor="eval-market" required>
                Geographic Market / Country
              </FieldLabel>
              <input
                id="eval-market"
                type="text"
                value={form.geographicMarket}
                onChange={(e) => setForm({ ...form, geographicMarket: e.target.value })}
                placeholder="e.g. Lahore, Pakistan"
                className={inputClassName}
              />
            </div>

            <div>
              <FieldLabel htmlFor="eval-audience" required>
                Target Audience
              </FieldLabel>
              <input
                id="eval-audience"
                type="text"
                value={form.targetAudience}
                onChange={(e) => setForm({ ...form, targetAudience: e.target.value })}
                placeholder="e.g. Urban households buying weekly produce"
                className={inputClassName}
              />
            </div>

            <div>
              <FieldLabel htmlFor="eval-stage" required>
                Development Stage
              </FieldLabel>
              <select
                id="eval-stage"
                value={form.stage}
                onChange={(e) => setForm({ ...form, stage: e.target.value as StartupStage })}
                className={inputClassName}
              >
                {STAGES.map((stage) => (
                  <option key={stage} value={stage}>
                    {stage}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <FieldLabel htmlFor="eval-budget" hint="Optional">
                Available Starting Budget
              </FieldLabel>
              <input
                id="eval-budget"
                type="text"
                value={form.startingBudget}
                onChange={(e) => setForm({ ...form, startingBudget: e.target.value })}
                placeholder="e.g. $2,000 bootstrapped"
                className={inputClassName}
              />
            </div>
          </div>

          <div>
            <FieldLabel htmlFor="eval-desc" required>
              Business Idea Description
            </FieldLabel>
            <textarea
              id="eval-desc"
              rows={3}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="Explain what your startup does, how it delivers value, and how you expect to reach customers."
              className={inputClassName}
            />
          </div>

          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            <div>
              <FieldLabel htmlFor="eval-problem" required>
                Problem Being Solved
              </FieldLabel>
              <textarea
                id="eval-problem"
                rows={3}
                value={form.problem}
                onChange={(e) => setForm({ ...form, problem: e.target.value })}
                placeholder="What painful, recurring problem do target customers currently face?"
                className={inputClassName}
              />
            </div>
            <div>
              <FieldLabel htmlFor="eval-solution" required>
                Proposed Solution
              </FieldLabel>
              <textarea
                id="eval-solution"
                rows={3}
                value={form.solution}
                onChange={(e) => setForm({ ...form, solution: e.target.value })}
                placeholder="How does your product or service solve the problem better than alternatives?"
                className={inputClassName}
              />
            </div>
          </div>

          {formError ? <p className="text-sm text-rose-400">{formError}</p> : null}

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#1E2C47] pt-5">
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => {
                  onSaveIdea(form);
                  onNotify("success", "Project details saved locally.");
                }}
                className="inline-flex items-center gap-2 rounded-lg border border-[#243352] px-4 py-2 text-sm font-medium text-[#CBD5E1] transition-colors hover:bg-[#162038]"
              >
                <Save className="h-4 w-4" />
                <span>Save Draft</span>
              </button>
              {!project ? (
                <span className="text-xs text-[#64748B]">Analyzing will automatically create and save a new local project.</span>
              ) : null}
            </div>
            <button
              type="submit"
              disabled={loading}
              className="inline-flex items-center gap-2 rounded-lg bg-[#7C5CFC] px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#6D4CF0] disabled:opacity-60"
            >
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
              <span>{loading ? "Evaluating Idea..." : evaluation ? "Re-Analyze Idea" : "Analyze Idea"}</span>
            </button>
          </div>
        </form>
      </Panel>

      {loading ? (
        <LoadingState
          title="Analyzing startup across eight evaluation dimensions"
          subtitle="Stress-testing problem clarity, differentiation, feasibility, scalability, and unmanaged risks with Gemini."
        />
      ) : null}

      {evaluation && !loading ? (
        <div className="space-y-6">
          {/* Disclaimer + Overall Score */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            <Panel className="flex flex-col justify-between">
              <div>
                <p className="text-xs font-medium text-[#94A3B8]">Overall AI Assessment Score</p>
                <div className="mt-3 flex items-baseline gap-2">
                  <span className="font-mono text-5xl font-bold text-white tabular-nums">
                    {Math.round(evaluation.overallScore)}
                  </span>
                  <span className="font-mono text-lg text-[#64748B]">/ 100</span>
                </div>
                <p className={`mt-2 text-sm font-medium ${scoreTone(evaluation.overallScore).text}`}>
                  {scoreTone(evaluation.overallScore).label} · {evaluation.overallVerdict}
                </p>
                {evaluation.criticalBlindSpot ? (
                  <div className="mt-4 border-t border-[#1E2C47] pt-3">
                    <p className="text-[11px] font-medium text-amber-300">Critical Blind Spot</p>
                    <p className="mt-1 text-xs leading-relaxed text-[#CBD5E1]">{evaluation.criticalBlindSpot}</p>
                  </div>
                ) : null}
              </div>
              <p className="mt-5 border-t border-[#1E2C47] pt-4 text-xs leading-relaxed text-[#64748B]">
                {evaluation.disclaimer ||
                  "AI-generated assessment based solely on submitted information — not a scientifically validated probability of business success."}
              </p>
            </Panel>

            <Panel className="lg:col-span-2">
              <h2 className="text-base font-semibold text-white">Eight-Dimension Profile</h2>
              <div className="mt-4 h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <RadarChart data={chartData} outerRadius="72%">
                    <PolarGrid stroke="#243352" />
                    <PolarAngleAxis dataKey="dimension" tick={{ fill: "#94A3B8", fontSize: 11 }} />
                    <PolarRadiusAxis domain={[0, 100]} tick={{ fill: "#64748B", fontSize: 10 }} stroke="#243352" />
                    <Radar
                      name="Score"
                      dataKey="score"
                      stroke="#7C5CFC"
                      fill="#7C5CFC"
                      fillOpacity={0.28}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "#0E1629",
                        border: "1px solid #243352",
                        borderRadius: "8px",
                        fontSize: "12px",
                        color: "#E6ECF5",
                      }}
                    />
                  </RadarChart>
                </ResponsiveContainer>
              </div>
            </Panel>
          </div>

          {/* Horizontal Bar Chart + Detailed explanations */}
          <Panel>
            <h2 className="text-base font-semibold text-white">Dimension Breakdown &amp; Explanations</h2>
            <div className="mt-4 h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} layout="vertical" margin={{ left: 10, right: 20, top: 4, bottom: 4 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1E2C47" horizontal={false} />
                  <XAxis type="number" domain={[0, 100]} tick={{ fill: "#64748B", fontSize: 11 }} stroke="#243352" />
                  <YAxis type="category" dataKey="dimension" width={130} tick={{ fill: "#CBD5E1", fontSize: 11 }} stroke="#243352" />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "#0E1629",
                      border: "1px solid #243352",
                      borderRadius: "8px",
                      fontSize: "12px",
                      color: "#E6ECF5",
                    }}
                  />
                  <Bar dataKey="score" fill="#22B8CF" radius={[0, 4, 4, 0]} barSize={16} />
                </BarChart>
              </ResponsiveContainer>
            </div>

            <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2">
              {evaluation.dimensions.map((dim) => {
                const tone = scoreTone(dim.score);
                return (
                  <div key={dim.name} className="border-t border-[#1E2C47] pt-4">
                    <div className="flex items-baseline justify-between gap-2">
                      <h3 className="text-sm font-semibold text-[#F1F5FB]">{dim.name}</h3>
                      <span className={`font-mono text-sm font-semibold tabular-nums ${tone.text}`}>
                        {Math.round(dim.score)}/100 · {tone.label}
                      </span>
                    </div>
                    <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[#1C2944]">
                      <div className={`h-full rounded-full ${tone.bar}`} style={{ width: `${Math.min(100, Math.max(0, dim.score))}%` }} />
                    </div>
                    <p className="mt-2 text-sm leading-relaxed text-[#94A3B8]">{dim.explanation}</p>
                    {dim.evidenceStatus ? (
                      <p className="mt-1.5 text-[11px] text-[#64748B]">
                        Basis:{" "}
                        <span
                          className={
                            dim.evidenceStatus === "based_on_input"
                              ? "text-[#22B8CF]"
                              : dim.evidenceStatus === "assumption"
                                ? "text-amber-300"
                                : "text-[#94A3B8]"
                          }
                        >
                          {dim.evidenceStatus === "based_on_input"
                            ? "User-provided detail"
                            : dim.evidenceStatus === "assumption"
                              ? "Unverified assumption"
                              : "AI analytical estimate"}
                        </span>
                      </p>
                    ) : null}
                  </div>
                );
              })}
            </div>
          </Panel>

          {/* Strengths / Weaknesses / Challenges */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <Panel>
              <h2 className="text-base font-semibold text-emerald-300">Three Major Strengths</h2>
              <ul className="mt-4 space-y-3 text-sm leading-relaxed text-[#CBD5E1]">
                {evaluation.strengths.map((item, i) => (
                  <li key={i} className="flex gap-3">
                    <span className="font-mono text-xs text-emerald-400 pt-0.5">0{i + 1}</span>
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </Panel>

            <Panel>
              <h2 className="text-base font-semibold text-rose-300">Three Major Weaknesses</h2>
              <ul className="mt-4 space-y-3 text-sm leading-relaxed text-[#CBD5E1]">
                {evaluation.weaknesses.map((item, i) => (
                  <li key={i} className="flex gap-3">
                    <span className="font-mono text-xs text-rose-400 pt-0.5">0{i + 1}</span>
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </Panel>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            <Panel>
              <h2 className="text-base font-semibold text-amber-300">Potential Challenges</h2>
              <ul className="mt-4 space-y-2.5 text-sm leading-relaxed text-[#CBD5E1]">
                {evaluation.challenges.map((c, i) => (
                  <li key={i} className="border-t border-[#1E2C47] pt-2.5 first:border-t-0 first:pt-0">
                    {c}
                  </li>
                ))}
              </ul>
            </Panel>

            <Panel>
              <h2 className="text-base font-semibold text-white">Improvement Recommendations</h2>
              <ul className="mt-4 space-y-2.5 text-sm leading-relaxed text-[#CBD5E1]">
                {evaluation.recommendations.map((r, i) => (
                  <li key={i} className="border-t border-[#1E2C47] pt-2.5 first:border-t-0 first:pt-0">
                    {r}
                  </li>
                ))}
              </ul>
            </Panel>

            <Panel>
              <h2 className="text-base font-semibold text-[#22B8CF]">Suggested Next Steps</h2>
              <ul className="mt-4 space-y-2.5 text-sm leading-relaxed text-[#CBD5E1]">
                {evaluation.nextSteps.map((s, i) => (
                  <li key={i} className="flex gap-2.5 border-t border-[#1E2C47] pt-2.5 first:border-t-0 first:pt-0">
                    <span className="font-mono text-xs text-[#64748B] pt-0.5">{i + 1}.</span>
                    <span>{s}</span>
                  </li>
                ))}
              </ul>
            </Panel>
          </div>
        </div>
      ) : null}
    </div>
  );
}
