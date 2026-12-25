import React from "react";
import { Check, Copy, Download, ExternalLink, Globe2, Loader2, Printer, Sparkles } from "lucide-react";
import type { MarketAnalysisInput, MarketAnalysisResult, SourceType, StartupProject } from "../types";
import { aiApi } from "../lib/api";
import { copyText, downloadTextFile, isSafeHttpUrl, marketAnalysisToMarkdown, sanitizeFilename } from "../lib/exportUtils";
import { ErrorBanner, FieldLabel, inputClassName, LoadingState, Panel, SectionHeader } from "./ui";

const SOURCE_LABEL: Record<SourceType, { label: string; className: string }> = {
  user_provided: { label: "User provided", className: "text-[#22B8CF]" },
  verified_external: { label: "External search", className: "text-emerald-300" },
  ai_assumption: { label: "AI hypothesis", className: "text-amber-300" },
};

export function MarketAnalysisView({
  project,
  defaultMarket,
  onSaveMarket,
  onNotify,
}: {
  project: StartupProject | null;
  defaultMarket: string;
  onSaveMarket: (input: MarketAnalysisInput, result: MarketAnalysisResult) => void;
  onNotify: (kind: "success" | "error" | "info", text: string) => void;
}) {
  const buildDefaultInput = (): MarketAnalysisInput => ({
    startupIdea: project?.marketInput?.startupIdea || project?.idea.description || "",
    industry: project?.marketInput?.industry || project?.idea.industry || "",
    geographicMarket: project?.marketInput?.geographicMarket || project?.idea.geographicMarket || defaultMarket,
    targetCustomerSegment: project?.marketInput?.targetCustomerSegment || project?.idea.targetAudience || "",
    knownCompetitors: project?.marketInput?.knownCompetitors || "",
    useWebSearch: project?.marketInput?.useWebSearch ?? false,
  });

  const [form, setForm] = React.useState<MarketAnalysisInput>(buildDefaultInput);
  const [sourceFilter, setSourceFilter] = React.useState<"all" | SourceType>("all");
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState("");
  const [formError, setFormError] = React.useState("");
  const [copied, setCopied] = React.useState(false);

  React.useEffect(() => {
    setForm(buildDefaultInput());
    setError("");
    setFormError("");
  }, [project?.id, defaultMarket]);

  const handleAnalyze = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (form.startupIdea.trim().length < 10) {
      setFormError("Describe the startup idea (at least 10 characters).");
      return;
    }
    if (form.industry.trim().length < 2 || form.geographicMarket.trim().length < 2 || form.targetCustomerSegment.trim().length < 3) {
      setFormError("Fill in industry, geographic market, and target customer segment.");
      return;
    }
    setFormError("");
    setError("");
    setLoading(true);
    try {
      const result = await aiApi.analyzeMarket(form);
      onSaveMarket(form, result);
      onNotify("success", "Market and competitor analysis saved.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to run market analysis.");
    } finally {
      setLoading(false);
    }
  };

  const analysis = project?.marketAnalysis;

  const handleCopy = async () => {
    if (!analysis) return;
    if (await copyText(marketAnalysisToMarkdown(project?.name || "Startup", analysis))) {
      setCopied(true);
      onNotify("success", "Market analysis copied to clipboard.");
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const handleDownloadMd = () => {
    if (!analysis) return;
    const name = project?.name || "startup";
    downloadTextFile(
      `${sanitizeFilename(name)}-market-analysis.md`,
      marketAnalysisToMarkdown(name, analysis),
      "text/markdown;charset=utf-8"
    );
    onNotify("success", "Downloaded Market Analysis (.md).");
  };

  const filteredCompetitors =
    analysis?.competitorTable.filter((row) => (sourceFilter === "all" ? true : row.sourceType === sourceFilter)) ?? [];

  return (
    <div className="space-y-8">
      <SectionHeader
        title="Market & Competitor Analysis"
        description="Analyze customer pain points, entry barriers, and competitor positioning. Outputs strictly separate user-provided inputs, externally grounded search results, and AI hypotheses."
        actions={
          analysis ? (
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
          ) : undefined
        }
      />

      {error ? <ErrorBanner message={error} onRetry={() => handleAnalyze()} onDismiss={() => setError("")} /> : null}

      <Panel>
        <form onSubmit={handleAnalyze} className="space-y-5">
          <div>
            <FieldLabel htmlFor="mkt-idea" required>
              Startup Idea
            </FieldLabel>
            <textarea
              id="mkt-idea"
              rows={2}
              value={form.startupIdea}
              onChange={(e) => setForm({ ...form, startupIdea: e.target.value })}
              placeholder="Summarize the product or service you are bringing to market."
              className={inputClassName}
            />
          </div>

          <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
            <div>
              <FieldLabel htmlFor="mkt-industry" required>
                Industry
              </FieldLabel>
              <input
                id="mkt-industry"
                type="text"
                value={form.industry}
                onChange={(e) => setForm({ ...form, industry: e.target.value })}
                placeholder="e.g. Student Transportation"
                className={inputClassName}
              />
            </div>
            <div>
              <FieldLabel htmlFor="mkt-geo" required>
                Target Geographic Market
              </FieldLabel>
              <input
                id="mkt-geo"
                type="text"
                value={form.geographicMarket}
                onChange={(e) => setForm({ ...form, geographicMarket: e.target.value })}
                placeholder="e.g. Islamabad, Pakistan"
                className={inputClassName}
              />
            </div>
            <div>
              <FieldLabel htmlFor="mkt-seg" required>
                Target Customer Segment
              </FieldLabel>
              <input
                id="mkt-seg"
                type="text"
                value={form.targetCustomerSegment}
                onChange={(e) => setForm({ ...form, targetCustomerSegment: e.target.value })}
                placeholder="e.g. Daily university commuters"
                className={inputClassName}
              />
            </div>
          </div>

          <div>
            <FieldLabel htmlFor="mkt-comp" hint="Optional">
              Known Competitors
            </FieldLabel>
            <input
              id="mkt-comp"
              type="text"
              value={form.knownCompetitors}
              onChange={(e) => setForm({ ...form, knownCompetitors: e.target.value })}
              placeholder="List any real competitors you already know (comma-separated)"
              className={inputClassName}
            />
          </div>

          <div className="flex flex-col gap-4 border-t border-[#1E2C47] pt-5 sm:flex-row sm:items-center sm:justify-between">
            <label className="flex items-start gap-2.5 text-sm text-[#CBD5E1] cursor-pointer">
              <input
                type="checkbox"
                checked={form.useWebSearch}
                onChange={(e) => setForm({ ...form, useWebSearch: e.target.checked })}
                className="mt-0.5 h-4 w-4 rounded border-[#33466E] bg-[#0B1120] accent-[#7C5CFC]"
              />
              <span>
                <span className="font-medium text-white">Enable live Google Search grounding</span>
                <span className="block text-xs text-[#64748B]">
                  When enabled, retrieves web citations before structuring analysis. Leave off for hypothesis-only mapping.
                </span>
              </span>
            </label>

            <button
              type="submit"
              disabled={loading}
              className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg bg-[#7C5CFC] px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#6D4CF0] disabled:opacity-60 whitespace-nowrap"
            >
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
              <span>{loading ? "Analyzing Market..." : analysis ? "Re-run Analysis" : "Analyze Market"}</span>
            </button>
          </div>

          {formError ? <p className="text-sm text-rose-400">{formError}</p> : null}
        </form>
      </Panel>

      {loading ? (
        <LoadingState
          title="Building evidence-conscious market analysis"
          subtitle={
            form.useWebSearch
              ? "Searching public web context, then categorizing competitors and entry barriers with explicit source labels."
              : "Mapping customer pain points, competitor categories, and hypotheses requiring independent verification."
          }
        />
      ) : null}

      {analysis && !loading ? (
        <div className="space-y-6">
          {/* Source provenance notice */}
          <Panel className={analysis.researchMode === "live_search_grounded" ? "border-emerald-500/35" : "border-amber-500/35"}>
            <div className="flex items-start gap-3">
              <Globe2
                className={`mt-0.5 h-4.5 w-4.5 shrink-0 ${
                  analysis.researchMode === "live_search_grounded" ? "text-emerald-300" : "text-amber-300"
                }`}
              />
              <div className="space-y-1">
                <p className="text-sm font-medium text-white">
                  {analysis.researchMode === "live_search_grounded"
                    ? "Supplemented with Live Google Search Context"
                    : "AI-Generated Hypotheses (No Live Research Performed)"}
                </p>
                <p className="text-xs leading-relaxed text-[#CBD5E1]">{analysis.searchNote}</p>
                <p className="text-xs leading-relaxed text-[#94A3B8]">{analysis.researchDisclaimer}</p>
              </div>
            </div>

            {analysis.sources && analysis.sources.length > 0 ? (
              <div className="mt-4 border-t border-[#1E2C47] pt-3">
                <p className="text-xs font-medium text-[#94A3B8]">Referenced External Sources</p>
                <ul className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {analysis.sources
                    .filter((src) => isSafeHttpUrl(src.url))
                    .map((src, i) => (
                      <li key={i}>
                        <a
                          href={src.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex max-w-full items-center gap-1.5 text-xs text-[#22B8CF] hover:text-white"
                        >
                          <ExternalLink className="h-3 w-3 shrink-0" />
                          <span className="truncate">{src.title || src.url}</span>
                        </a>
                      </li>
                    ))}
                </ul>
              </div>
            ) : null}
          </Panel>

          {/* Customer Analysis, Pain Points & Opportunities */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            <Panel>
              <div className="flex items-baseline justify-between gap-2">
                <h2 className="text-base font-semibold text-white">Target Customer Analysis</h2>
                <span className={`text-[11px] font-medium ${SOURCE_LABEL[analysis.targetCustomerAnalysis.sourceType].className}`}>
                  {SOURCE_LABEL[analysis.targetCustomerAnalysis.sourceType].label}
                </span>
              </div>
              <p className="mt-3 text-sm leading-relaxed text-[#CBD5E1]">{analysis.targetCustomerAnalysis.summary}</p>
            </Panel>

            <Panel>
              <h2 className="text-base font-semibold text-white">Customer Pain Points</h2>
              <ul className="mt-3 divide-y divide-[#1E2C47]">
                {analysis.painPoints.map((pp, idx) => (
                  <li key={idx} className="py-2.5 first:pt-0 last:pb-0">
                    <p className="text-sm text-[#E6ECF5]">{pp.point}</p>
                    <p className="mt-1 text-[11px] text-[#94A3B8]">
                      Severity: {pp.severity} ·{" "}
                      <span className={SOURCE_LABEL[pp.sourceType].className}>
                        {SOURCE_LABEL[pp.sourceType].label}
                      </span>
                    </p>
                  </li>
                ))}
              </ul>
            </Panel>

            <Panel>
              <h2 className="text-base font-semibold text-white">Market Opportunities</h2>
              <ul className="mt-3 divide-y divide-[#1E2C47]">
                {analysis.marketOpportunities.map((op, idx) => (
                  <li key={idx} className="py-2.5 first:pt-0 last:pb-0">
                    <p className="text-sm text-[#E6ECF5]">{op.opportunity}</p>
                    <p className={`mt-1 text-[11px] ${SOURCE_LABEL[op.sourceType].className}`}>
                      {SOURCE_LABEL[op.sourceType].label}
                    </p>
                  </li>
                ))}
              </ul>
            </Panel>
          </div>

          {/* Competitor Comparison Table */}
          <Panel>
            <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
              <div>
                <h2 className="text-base font-semibold text-white">Competitor &amp; Category Comparison</h2>
                <p className="mt-0.5 text-xs text-[#94A3B8]">
                  Categories without verified links are hypotheses requiring field checks.
                </p>
              </div>
              <div className="no-print flex flex-wrap items-center rounded-lg border border-[#243352] bg-[#0B1120] p-1 w-fit">
                {(
                  [
                    ["all", "All"],
                    ["user_provided", "User"],
                    ["verified_external", "Search"],
                    ["ai_assumption", "Hypotheses"],
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setSourceFilter(key)}
                    className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                      sourceFilter === key ? "bg-[#1C2944] text-white" : "text-[#94A3B8] hover:text-white"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[920px] text-left text-xs">
                <thead>
                  <tr className="border-b border-[#243352] font-medium text-[#94A3B8]">
                    <th className="py-2.5 pr-4">Competitor / Category</th>
                    <th className="py-2.5 pr-4">Target Audience</th>
                    <th className="py-2.5 pr-4">Main Offering</th>
                    <th className="py-2.5 pr-4">Potential Strengths</th>
                    <th className="py-2.5 pr-4">Potential Weaknesses</th>
                    <th className="py-2.5 pr-4">Differentiation Opportunity</th>
                    <th className="py-2.5">Source</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1E2C47]">
                  {filteredCompetitors.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-6 text-center text-[#64748B]">
                        No entries match the selected source filter.
                      </td>
                    </tr>
                  ) : (
                    filteredCompetitors.map((row, idx) => (
                      <tr key={idx} className="align-top hover:bg-[#162038]/40">
                        <td className="py-3 pr-4 font-medium text-white">{row.competitorOrCategory}</td>
                        <td className="py-3 pr-4 text-[#CBD5E1]">{row.targetAudience}</td>
                        <td className="py-3 pr-4 text-[#CBD5E1]">{row.mainOffering}</td>
                        <td className="py-3 pr-4 text-[#94A3B8]">{row.potentialStrengths}</td>
                        <td className="py-3 pr-4 text-[#94A3B8]">{row.potentialWeaknesses}</td>
                        <td className="py-3 pr-4 text-[#E6ECF5]">{row.differentiationOpportunity}</td>
                        <td className={`py-3 font-medium whitespace-nowrap ${SOURCE_LABEL[row.sourceType].className}`}>
                          {SOURCE_LABEL[row.sourceType].label}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </Panel>

          {/* Positioning, Challenges, Barriers & Verification */}
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
            <Panel>
              <h2 className="text-base font-semibold text-white">Competitive Positioning &amp; Differentiation</h2>
              <p className="mt-2.5 text-sm leading-relaxed text-[#CBD5E1]">{analysis.competitivePositioning}</p>
              <h3 className="mt-4 text-xs font-semibold text-[#22B8CF]">Differentiation Opportunities</h3>
              <ul className="mt-2 space-y-1.5 text-sm text-[#CBD5E1]">
                {analysis.differentiationOpportunities.map((d, i) => (
                  <li key={i}>• {d}</li>
                ))}
              </ul>
            </Panel>

            <Panel>
              <h2 className="text-base font-semibold text-white">Entry Challenges &amp; Barriers</h2>
              <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <h3 className="text-xs font-semibold text-amber-300">Market Entry Challenges</h3>
                  <ul className="mt-2 space-y-1.5 text-xs leading-relaxed text-[#CBD5E1]">
                    {analysis.entryChallenges.map((c, i) => (
                      <li key={i}>• {c}</li>
                    ))}
                  </ul>
                </div>
                <div>
                  <h3 className="text-xs font-semibold text-rose-300">Barriers to Entry</h3>
                  <ul className="mt-2 space-y-1.5 text-xs leading-relaxed text-[#CBD5E1]">
                    {analysis.barriersToEntry.map((b, i) => (
                      <li key={i}>• {b}</li>
                    ))}
                  </ul>
                </div>
              </div>
              <div className="mt-4 border-t border-[#1E2C47] pt-3">
                <h3 className="text-xs font-semibold text-[#A78BFA]">Items Requiring Manual Verification</h3>
                <ul className="mt-2 space-y-1 text-xs text-[#94A3B8]">
                  {analysis.verificationNeeded.map((v, i) => (
                    <li key={i}>• {v}</li>
                  ))}
                </ul>
              </div>
            </Panel>
          </div>
        </div>
      ) : null}
    </div>
  );
}
