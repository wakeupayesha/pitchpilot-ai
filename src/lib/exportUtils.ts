import type {
  EvaluationResult,
  FinancialPlanData,
  LeanCanvasData,
  MarketAnalysisResult,
  PitchDeckResult,
  RealityCheckResult,
  StartupProject,
} from "../types";
import { buildAllScenarios, formatMoney } from "./financialMath";

function escapeHtml(raw: string): string {
  return String(raw)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function escapeCsvCell(value: string | number): string {
  const s = String(value);
  if (/[",\n\r]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export function sanitizeFilename(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "pitchpilot-export";
}

export function downloadTextFile(filename: string, content: string, mimeType = "text/plain;charset=utf-8"): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      const textarea = document.createElement("textarea");
      textarea.value = text;
      textarea.style.position = "fixed";
      textarea.style.opacity = "0";
      document.body.appendChild(textarea);
      textarea.select();
      const ok = document.execCommand("copy");
      document.body.removeChild(textarea);
      return ok;
    } catch {
      return false;
    }
  }
}

export function evaluationToMarkdown(startupName: string, ev: EvaluationResult): string {
  return [
    `# Idea Evaluation — ${startupName}`,
    ``,
    `Overall Score: ${Math.round(ev.overallScore)}/100`,
    `Verdict: ${ev.overallVerdict}`,
    ev.criticalBlindSpot ? `Critical Blind Spot: ${ev.criticalBlindSpot}` : "",
    `Disclaimer: ${ev.disclaimer}`,
    ``,
    `## Dimension Scores`,
    ...ev.dimensions.map(
      (d) => `- **${d.name}** (${Math.round(d.score)}/100${d.evidenceStatus ? ` · ${d.evidenceStatus.replace(/_/g, " ")}` : ""}): ${d.explanation}`
    ),
    ``,
    `## Major Strengths`,
    ...ev.strengths.map((s) => `- ${s}`),
    ``,
    `## Major Weaknesses`,
    ...ev.weaknesses.map((w) => `- ${w}`),
    ``,
    `## Potential Challenges`,
    ...ev.challenges.map((c) => `- ${c}`),
    ``,
    `## Improvement Recommendations`,
    ...ev.recommendations.map((r) => `- ${r}`),
    ``,
    `## Suggested Next Steps`,
    ...ev.nextSteps.map((n, i) => `${i + 1}. ${n}`),
  ]
    .filter((line, idx, arr) => !(line === "" && arr[idx - 1] === ""))
    .join("\n");
}

export function exportEvaluationHtml(startupName: string, ev: EvaluationResult): void {
  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>Idea Evaluation — ${escapeHtml(startupName)}</title>
<style>
  body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; color: #0f172a; margin: 32px; background: #fff; line-height: 1.5; }
  h1 { margin: 0 0 4px; font-size: 24px; }
  h2 { font-size: 14px; text-transform: uppercase; letter-spacing: 0.04em; color: #4f46e5; margin: 22px 0 8px; }
  .meta { font-size: 12px; color: #475569; margin-bottom: 18px; }
  .score { font-size: 32px; font-weight: 700; color: #0f172a; }
  .dim { border-bottom: 1px solid #e2e8f0; padding: 8px 0; font-size: 13px; }
  ul { margin: 6px 0; padding-left: 18px; font-size: 13px; }
  .note { margin-top: 20px; font-size: 11px; color: #64748b; border-top: 1px solid #cbd5e1; padding-top: 10px; }
</style>
</head>
<body>
  <h1>Idea Evaluation: ${escapeHtml(startupName)}</h1>
  <div class="meta">Exported from PitchPilot AI · ${escapeHtml(new Date(ev.generatedAt).toLocaleString())}</div>
  <div class="score">${escapeHtml(String(Math.round(ev.overallScore)))}/100</div>
  <p><strong>${escapeHtml(ev.overallVerdict)}</strong></p>
  ${ev.criticalBlindSpot ? `<p><strong>Critical Blind Spot:</strong> ${escapeHtml(ev.criticalBlindSpot)}</p>` : ""}
  <h2>Dimension Breakdown</h2>
  ${ev.dimensions
    .map(
      (d) =>
        `<div class="dim"><strong>${escapeHtml(d.name)} — ${escapeHtml(String(Math.round(d.score)))}/100</strong><br/>${escapeHtml(d.explanation)}</div>`
    )
    .join("")}
  <h2>Strengths</h2><ul>${ev.strengths.map((s) => `<li>${escapeHtml(s)}</li>`).join("")}</ul>
  <h2>Weaknesses</h2><ul>${ev.weaknesses.map((w) => `<li>${escapeHtml(w)}</li>`).join("")}</ul>
  <h2>Potential Challenges</h2><ul>${ev.challenges.map((c) => `<li>${escapeHtml(c)}</li>`).join("")}</ul>
  <h2>Recommendations</h2><ul>${ev.recommendations.map((r) => `<li>${escapeHtml(r)}</li>`).join("")}</ul>
  <h2>Next Steps</h2><ul>${ev.nextSteps.map((s) => `<li>${escapeHtml(s)}</li>`).join("")}</ul>
  <div class="note">${escapeHtml(ev.disclaimer)} Use Print → Save as PDF to generate a PDF file.</div>
</body>
</html>`;
  downloadTextFile(`${sanitizeFilename(startupName)}-evaluation.html`, html, "text/html;charset=utf-8");
}

export function leanCanvasToMarkdown(startupName: string, canvas: LeanCanvasData): string {
  return [
    `# Lean Canvas — ${startupName}`,
    ``,
    `Updated: ${new Date(canvas.updatedAt).toLocaleString()}`,
    `Note: ${canvas.assumptionsNote}`,
    ``,
    `## 1. Problem`,
    canvas.problem,
    ``,
    `## 2. Customer Segments`,
    canvas.customerSegments,
    ``,
    `## 3. Unique Value Proposition`,
    canvas.uniqueValueProposition,
    ``,
    `## 4. Solution`,
    canvas.solution,
    ``,
    `## 5. Channels`,
    canvas.channels,
    ``,
    `## 6. Revenue Streams`,
    canvas.revenueStreams,
    ``,
    `## 7. Cost Structure`,
    canvas.costStructure,
    ``,
    `## 8. Key Metrics`,
    canvas.keyMetrics,
    ``,
    `## 9. Unfair Advantage`,
    canvas.unfairAdvantage,
  ].join("\n");
}

export function exportLeanCanvasHtml(startupName: string, canvas: LeanCanvasData): void {
  const sections: Array<[string, string]> = [
    ["1. Problem", canvas.problem],
    ["2. Customer Segments", canvas.customerSegments],
    ["3. Unique Value Proposition", canvas.uniqueValueProposition],
    ["4. Solution", canvas.solution],
    ["5. Channels", canvas.channels],
    ["6. Revenue Streams", canvas.revenueStreams],
    ["7. Cost Structure", canvas.costStructure],
    ["8. Key Metrics", canvas.keyMetrics],
    ["9. Unfair Advantage", canvas.unfairAdvantage],
  ];

  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>Lean Canvas — ${escapeHtml(startupName)}</title>
<style>
  body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; color: #0f172a; margin: 32px; background: #fff; }
  h1 { margin: 0 0 6px; font-size: 24px; }
  .meta { font-size: 12px; color: #475569; margin-bottom: 20px; }
  .grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; }
  .card { border: 1px solid #cbd5e1; border-radius: 6px; padding: 14px; page-break-inside: avoid; }
  .card h2 { font-size: 12px; text-transform: uppercase; letter-spacing: 0.04em; color: #4f46e5; margin: 0 0 8px; }
  .card p { font-size: 13px; line-height: 1.5; margin: 0; white-space: pre-wrap; }
  .note { margin-top: 20px; font-size: 11px; color: #64748b; border-top: 1px solid #e2e8f0; padding-top: 12px; }
  @media print { body { margin: 16px; } }
</style>
</head>
<body>
  <h1>Lean Canvas: ${escapeHtml(startupName)}</h1>
  <div class="meta">Exported from PitchPilot AI · ${escapeHtml(new Date().toLocaleDateString())}</div>
  <div class="grid">
    ${sections
      .map(
        ([title, body]) => `<div class="card"><h2>${escapeHtml(title)}</h2><p>${escapeHtml(body)}</p></div>`
      )
      .join("")}
  </div>
  <div class="note">${escapeHtml(canvas.assumptionsNote)} Use your browser's Print → Save as PDF to create a PDF document.</div>
</body>
</html>`;

  downloadTextFile(`${sanitizeFilename(startupName)}-lean-canvas.html`, html, "text/html;charset=utf-8");
}

export function realityCheckToMarkdown(startupName: string, rc: RealityCheckResult): string {
  const completed = new Set(rc.completedDays ?? []);
  return [
    `# Startup Reality Check — ${startupName} (${rc.timeframeDays}-Day Plan)`,
    ``,
    `## Summary`,
    `- **Biggest Risk**: ${rc.summary.biggestRisk}`,
    `- **Most Important Assumption**: ${rc.summary.mostImportantAssumption}`,
    `- **Most Affordable Experiment**: ${rc.summary.mostAffordableExperiment}`,
    `- **Immediate Action**: ${rc.summary.immediateAction}`,
    ``,
    `## Assumption Detector`,
    ...rc.assumptions.map(
      (a) => `- **[${a.riskLevel.toUpperCase()} RISK]** ${a.statement}\n  - Why validate: ${a.whyValidate}\n  - Missing evidence: ${a.missingEvidence}`
    ),
    ``,
    `## Founder Challenge Questions`,
    ...rc.founderChallenge.map((q, i) => `${i + 1}. **${q.question}** (${q.perspective})\n   - Why it matters: ${q.whyItMatters}`),
    ``,
    `## Validation Experiments`,
    ...rc.validationExperiments.map(
      (e) =>
        `- **${e.objective}** (${e.costCategory}, ${e.duration})\n  - Assumption: ${e.assumptionTargeted}\n  - Resources: ${e.requiredResources}\n  - Supports if: ${e.supportSignal}\n  - Challenges if: ${e.challengeSignal}`
    ),
    ``,
    `## ${rc.timeframeDays}-Day Validation Roadmap`,
    ...rc.roadmap.map(
      (r) => `- [${completed.has(r.day) ? "x" : " "}] **Day ${r.day}: ${r.title}** — ${r.action} (Deliverable: ${r.deliverable})`
    ),
  ].join("\n");
}

export function marketAnalysisToMarkdown(startupName: string, ma: MarketAnalysisResult): string {
  return [
    `# Market & Competitor Analysis — ${startupName}`,
    ``,
    `Mode: ${ma.researchMode === "live_search_grounded" ? "Live Search Grounded" : "AI Hypotheses Only"}`,
    `Note: ${ma.searchNote}`,
    `Disclaimer: ${ma.researchDisclaimer}`,
    ``,
    `## Target Customer Analysis (${ma.targetCustomerAnalysis.sourceType})`,
    ma.targetCustomerAnalysis.summary,
    ``,
    `## Customer Pain Points`,
    ...ma.painPoints.map((p) => `- ${p.point} (Severity: ${p.severity} · ${p.sourceType})`),
    ``,
    `## Market Opportunities`,
    ...ma.marketOpportunities.map((o) => `- ${o.opportunity} (${o.sourceType})`),
    ``,
    `## Competitive Positioning`,
    ma.competitivePositioning,
    ``,
    `## Competitor Comparison Table`,
    `| Competitor / Category | Audience | Offering | Strengths | Weaknesses | Differentiation | Source |`,
    `| --- | --- | --- | --- | --- | --- | --- |`,
    ...ma.competitorTable.map(
      (r) =>
        `| ${r.competitorOrCategory} | ${r.targetAudience} | ${r.mainOffering} | ${r.potentialStrengths} | ${r.potentialWeaknesses} | ${r.differentiationOpportunity} | ${r.sourceType} |`
    ),
    ``,
    `## Entry Challenges`,
    ...ma.entryChallenges.map((c) => `- ${c}`),
    ``,
    `## Barriers to Entry`,
    ...ma.barriersToEntry.map((b) => `- ${b}`),
    ``,
    `## Verification Checklist`,
    ...ma.verificationNeeded.map((v) => `- [ ] ${v}`),
    ...(ma.sources.length > 0
      ? [``, `## External Sources`, ...ma.sources.map((s) => `- ${s.title ? `${s.title}: ` : ""}${s.url}`)]
      : []),
  ].join("\n");
}

export function pitchDeckToMarkdown(startupName: string, deck: PitchDeckResult): string {
  return [
    `# Pitch Deck — ${startupName}`,
    ``,
    ...deck.slides.flatMap((s) => [
      `## Slide ${s.slideNumber}: ${s.category} — ${s.title}`,
      `*${s.subtitle}*`,
      ``,
      ...s.bullets.map((b) => `- ${b}`),
      ``,
      `> Speaker Notes: ${s.speakerNotes}`,
      `> Data Note: ${s.dataNote}`,
      ``,
    ]),
  ].join("\n");
}

export function exportPitchDeckHtml(startupName: string, deck: PitchDeckResult): void {
  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>Pitch Deck — ${escapeHtml(startupName)}</title>
<style>
  body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; margin: 0; padding: 24px; background: #f1f5f9; color: #0f172a; }
  .slide { background: #0f172a; color: #e2e8f0; max-width: 960px; margin: 0 auto 24px; padding: 48px 56px; border-radius: 10px; min-height: 460px; box-sizing: border-box; display: flex; flex-direction: column; justify-content: space-between; page-break-after: always; }
  .kicker { font-size: 12px; letter-spacing: 0.08em; color: #38bdf8; margin-bottom: 12px; }
  h1 { font-size: 30px; margin: 0 0 10px; color: #ffffff; }
  .sub { font-size: 16px; color: #cbd5e1; margin: 0 0 24px; }
  ul { margin: 0; padding-left: 20px; font-size: 16px; line-height: 1.65; }
  li { margin-bottom: 8px; }
  .notes { margin-top: 20px; padding: 12px 14px; background: rgba(255,255,255,0.06); border-radius: 6px; font-size: 12px; color: #cbd5e1; }
  .footer { border-top: 1px solid #334155; margin-top: 24px; padding-top: 14px; font-size: 12px; color: #94a3b8; display: flex; justify-content: space-between; gap: 16px; }
  @media print { body { background: #fff; padding: 0; } .slide { border-radius: 0; margin: 0; min-height: 92vh; print-color-adjust: exact; -webkit-print-color-adjust: exact; } }
</style>
</head>
<body>
  ${deck.slides
    .map(
      (s) => `<section class="slide">
        <div>
          <div class="kicker">Slide ${escapeHtml(String(s.slideNumber))} · ${escapeHtml(s.category)}</div>
          <h1>${escapeHtml(s.title)}</h1>
          <p class="sub">${escapeHtml(s.subtitle)}</p>
          <ul>${s.bullets.map((b) => `<li>${escapeHtml(b)}</li>`).join("")}</ul>
          <div class="notes"><strong>Speaker Notes:</strong> ${escapeHtml(s.speakerNotes)}</div>
        </div>
        <div class="footer">
          <span>${escapeHtml(startupName)} · PitchPilot AI Draft</span>
          <span>${escapeHtml(s.dataNote)}</span>
        </div>
      </section>`
    )
    .join("")}
</body>
</html>`;

  downloadTextFile(`${sanitizeFilename(startupName)}-pitch-deck.html`, html, "text/html;charset=utf-8");
}

export function exportFinancialCsv(
  startupName: string,
  plan: FinancialPlanData,
  scenarioKey: "conservative" | "realistic" | "optimistic",
  currency: string
): void {
  const sc = buildAllScenarios(plan.inputs)[scenarioKey];
  const header = ["Month", "Customers", `Revenue (${currency})`, `Fixed Costs (${currency})`, `Variable Costs (${currency})`, `Total Expenses (${currency})`, `Net Profit (${currency})`, `Cumulative Profit (${currency})`, `Cash Balance (${currency})`];
  const lines = [
    header.map(escapeCsvCell).join(","),
    ...sc.rows.map((r) =>
      [r.month, r.customers, r.revenue, r.fixedCosts, r.variableCosts, r.totalExpenses, r.netProfit, r.cumulativeProfit, r.cashBalance]
        .map(escapeCsvCell)
        .join(",")
    ),
  ];
  downloadTextFile(
    `${sanitizeFilename(startupName)}-financials-${scenarioKey}.csv`,
    lines.join("\n"),
    "text/csv;charset=utf-8"
  );
}

export function exportFullProjectMarkdown(project: StartupProject, fallbackCurrency = "USD"): string {
  const sections: string[] = [
    `# PitchPilot AI — Startup Dossier: ${project.name}`,
    ``,
    `- Industry: ${project.idea.industry || "Not specified"}`,
    `- Geographic Market: ${project.idea.geographicMarket || "Not specified"}`,
    `- Target Audience: ${project.idea.targetAudience || "Not specified"}`,
    `- Stage: ${project.idea.stage}`,
    `- Starting Budget: ${project.idea.startingBudget || "Not specified"}`,
    `- Exported: ${new Date().toLocaleString()}`,
    ``,
    `## Concept Summary`,
    project.idea.description || "Not provided yet.",
    ``,
    `**Problem**: ${project.idea.problem || "Not provided yet."}`,
    `**Solution**: ${project.idea.solution || "Not provided yet."}`,
  ];

  if (project.evaluation) {
    sections.push("", "---", "", evaluationToMarkdown(project.name, project.evaluation));
  }
  if (project.leanCanvas) {
    sections.push("", "---", "", leanCanvasToMarkdown(project.name, project.leanCanvas));
  }
  if (project.realityCheck) {
    sections.push("", "---", "", realityCheckToMarkdown(project.name, project.realityCheck));
  }
  if (project.marketAnalysis) {
    sections.push("", "---", "", marketAnalysisToMarkdown(project.name, project.marketAnalysis));
  }
  if (project.financialPlan) {
    const currency = project.financialPlan.currency || fallbackCurrency;
    const sc = buildAllScenarios(project.financialPlan.inputs);
    sections.push(
      "",
      "---",
      "",
      `# Financial Projections (${currency})`,
      `*Estimates strictly based on user-provided assumptions.*`,
      `- Conservative 12-Mo Revenue: ${formatMoney(sc.conservative.annualRevenue, currency)} | Profit: ${formatMoney(sc.conservative.annualProfit, currency)} | Break-Even: ${sc.conservative.breakEvenCustomersPerMonth ?? "Unreachable"} cust/mo`,
      `- Realistic 12-Mo Revenue: ${formatMoney(sc.realistic.annualRevenue, currency)} | Profit: ${formatMoney(sc.realistic.annualProfit, currency)} | Break-Even: ${sc.realistic.breakEvenCustomersPerMonth ?? "Unreachable"} cust/mo`,
      `- Optimistic 12-Mo Revenue: ${formatMoney(sc.optimistic.annualRevenue, currency)} | Profit: ${formatMoney(sc.optimistic.annualProfit, currency)} | Break-Even: ${sc.optimistic.breakEvenCustomersPerMonth ?? "Unreachable"} cust/mo`
    );
  }
  if (project.pitchDeck) {
    sections.push("", "---", "", pitchDeckToMarkdown(project.name, project.pitchDeck));
  }

  return sections.join("\n");
}

export function exportProjectJson(project: StartupProject): void {
  downloadTextFile(
    `${sanitizeFilename(project.name)}-pitchpilot.json`,
    JSON.stringify(project, null, 2),
    "application/json;charset=utf-8"
  );
}

export function isSafeHttpUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}
