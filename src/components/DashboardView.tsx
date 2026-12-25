import React from "react";
import {
  ArrowRight,
  Calculator,
  Check,
  Gauge,
  Globe2,
  LayoutGrid,
  Plus,
  Presentation,
  ShieldAlert,
} from "lucide-react";
import type { ActivityEntry, AppSettings, SectionId, StartupProject } from "../types";
import { getProjectProgress } from "../lib/storage";
import { EmptyState, Panel } from "./ui";

const TOOLS: Array<{
  id: SectionId;
  title: string;
  description: string;
  icon: React.FC<{ className?: string }>;
}> = [
  {
    id: "evaluator",
    title: "AI Idea Evaluator",
    description: "Score your idea across eight dimensions with strengths, weaknesses, and concrete next steps.",
    icon: Gauge,
  },
  {
    id: "business-model",
    title: "Lean Canvas Builder",
    description: "Generate, edit, and export a 9-block business model specific to your startup.",
    icon: LayoutGrid,
  },
  {
    id: "reality-check",
    title: "Startup Reality Check",
    description: "Uncover risky assumptions, answer tough questions, and build a 7- or 14-day test plan.",
    icon: ShieldAlert,
  },
  {
    id: "market-analysis",
    title: "Market & Competitor Analysis",
    description: "Compare competitor categories while separating facts from assumptions requiring verification.",
    icon: Globe2,
  },
  {
    id: "financial-planner",
    title: "Financial Planner",
    description: "Model Conservative, Realistic, and Optimistic 12-month projections and break-even targets.",
    icon: Calculator,
  },
  {
    id: "pitch-deck",
    title: "Pitch Deck Generator",
    description: "Draft and refine a 13-slide investor deck with transparent placeholders where data is missing.",
    icon: Presentation,
  },
];

export function DashboardView({
  projects,
  activeProject,
  activity,
  settings,
  onNavigate,
  onSelectProject,
  onOpenNewProject,
}: {
  projects: StartupProject[];
  activeProject: StartupProject | null;
  activity: ActivityEntry[];
  settings: AppSettings;
  onNavigate: (section: SectionId) => void;
  onSelectProject: (id: string) => void;
  onOpenNewProject: () => void;
}) {
  const evaluatedProjects = projects.filter((p) => Boolean(p.evaluation));
  const avgScore =
    evaluatedProjects.length > 0
      ? Math.round(
          evaluatedProjects.reduce((sum, p) => sum + (p.evaluation?.overallScore ?? 0), 0) /
            evaluatedProjects.length
        )
      : null;

  const progress = activeProject ? getProjectProgress(activeProject) : null;
  const greeting = settings.founderName.trim() ? `Welcome back, ${settings.founderName.trim()}` : "Welcome to PitchPilot AI";

  return (
    <div className="space-y-8">
      {/* Hero / Workspace intro */}
      <div className="flex flex-col gap-5 border-b border-[#243352] pb-7 sm:flex-row sm:items-end sm:justify-between">
        <div className="max-w-2xl">
          <h1 className="text-2xl font-semibold tracking-tight text-white sm:text-3xl">{greeting}</h1>
          <p className="mt-2 text-sm leading-relaxed text-[#94A3B8] sm:text-base">
            Don't just validate an idea. Challenge it, improve it, and prepare it for the real world — from raw concept to business model, reality check, financials, and pitch deck.
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenNewProject}
          className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg bg-[#7C5CFC] px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#6D4CF0] whitespace-nowrap"
        >
          <Plus className="h-4 w-4" />
          <span>Create New Startup Project</span>
        </button>
      </div>

      {/* Key metrics strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Panel>
          <p className="text-xs font-medium text-[#94A3B8]">Total Saved Projects</p>
          <p className="mt-2 font-mono text-3xl font-semibold text-white tabular-nums">{projects.length}</p>
          <p className="mt-1 text-xs text-[#64748B]">Stored locally in this browser</p>
        </Panel>
        <Panel>
          <p className="text-xs font-medium text-[#94A3B8]">Evaluated Ideas</p>
          <p className="mt-2 font-mono text-3xl font-semibold text-white tabular-nums">{evaluatedProjects.length}</p>
          <p className="mt-1 text-xs text-[#64748B]">With 8-dimension critiques</p>
        </Panel>
        <Panel>
          <p className="text-xs font-medium text-[#94A3B8]">Average Evaluation Score</p>
          <p className="mt-2 font-mono text-3xl font-semibold text-[#22B8CF] tabular-nums">
            {avgScore !== null ? `${avgScore}/100` : "—"}
          </p>
          <p className="mt-1 text-xs text-[#64748B]">AI assessment, not probability</p>
        </Panel>
        <Panel>
          <p className="text-xs font-medium text-[#94A3B8]">Active Project Progress</p>
          <p className="mt-2 font-mono text-3xl font-semibold text-white tabular-nums">
            {progress ? `${progress.completedCount}/${progress.total}` : "0/6"}
          </p>
          <p className="mt-1 truncate text-xs text-[#64748B]">
            {activeProject ? activeProject.name : "Create a project to begin"}
          </p>
        </Panel>
      </div>

      {/* Workflow progress for active project */}
      {activeProject && progress ? (
        <Panel>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-base font-semibold text-white">Development Roadmap — {activeProject.name}</h2>
              <p className="mt-1 text-xs text-[#94A3B8]">
                {activeProject.idea.industry || "Industry unset"} · {activeProject.idea.geographicMarket || "Market unset"} · {progress.percent}% complete
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                const nextKey = progress.steps.find((s) => !s.done)?.key;
                const target: SectionId =
                  nextKey === "model"
                    ? "business-model"
                    : nextKey === "validation"
                      ? "reality-check"
                      : nextKey === "market"
                        ? "market-analysis"
                        : nextKey === "pitch"
                          ? "pitch-deck"
                          : "evaluator";
                onNavigate(target);
              }}
              className="inline-flex items-center gap-1.5 text-sm font-medium text-[#A78BFA] hover:text-white whitespace-nowrap"
            >
              <span>Continue Roadmap</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>

          <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {progress.steps.map((step, idx) => {
              const targetSection: SectionId =
                step.key === "idea" || step.key === "evaluation"
                  ? "evaluator"
                  : step.key === "model"
                    ? "business-model"
                    : step.key === "validation"
                      ? "reality-check"
                      : step.key === "market"
                        ? "market-analysis"
                        : "pitch-deck";
              return (
                <button
                  key={step.key}
                  type="button"
                  onClick={() => onNavigate(targetSection)}
                  className={`flex flex-col items-start rounded-lg border px-3.5 py-3 text-left transition-colors ${
                    step.done
                      ? "border-emerald-500/35 bg-emerald-950/20 hover:bg-emerald-950/35"
                      : "border-[#243352] bg-[#0B1120] hover:border-[#3A4F7A]"
                  }`}
                >
                  <div className="flex w-full items-center justify-between text-xs">
                    <span className="font-mono text-[#64748B]">0{idx + 1}</span>
                    {step.done ? (
                      <Check className="h-3.5 w-3.5 text-emerald-400" />
                    ) : (
                      <span className="text-[#64748B]">Pending</span>
                    )}
                  </div>
                  <span className={`mt-2 text-xs font-medium ${step.done ? "text-emerald-100" : "text-[#CBD5E1]"}`}>
                    {step.label}
                  </span>
                </button>
              );
            })}
          </div>
        </Panel>
      ) : (
        <EmptyState
          icon={<Plus className="h-5 w-5" />}
          title="Start your first startup workspace"
          description="Create a project to evaluate your idea, build a Lean Canvas, run a critical reality check, analyze your market, model finances, and draft a pitch deck."
          actionLabel="Create New Startup Project"
          onAction={onOpenNewProject}
        />
      )}

      {/* Six Tools Quick Access */}
      <section>
        <div className="mb-4 flex items-end justify-between">
          <div>
            <h2 className="text-lg font-semibold text-white">Startup Development Suite</h2>
            <p className="mt-0.5 text-sm text-[#94A3B8]">
              Jump into any tool directly — you do not need to finish every previous step first.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {TOOLS.map((tool) => {
            const Icon = tool.icon;
            return (
              <button
                key={tool.id}
                type="button"
                onClick={() => onNavigate(tool.id)}
                className="group flex flex-col items-start rounded-xl border border-[#243352] bg-[#111A2E] p-5 text-left transition-colors hover:border-[#7C5CFC]/60 hover:bg-[#141F36]"
              >
                <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#1C2944] text-[#A78BFA] transition-colors group-hover:bg-[#7C5CFC] group-hover:text-white">
                  <Icon className="h-4.5 w-4.5" />
                </div>
                <h3 className="mt-4 text-base font-semibold text-[#F1F5FB]">{tool.title}</h3>
                <p className="mt-1.5 flex-1 text-sm leading-relaxed text-[#94A3B8]">{tool.description}</p>
                <span className="mt-4 inline-flex items-center gap-1.5 text-xs font-medium text-[#22B8CF] group-hover:text-white">
                  Open tool
                  <ArrowRight className="h-3.5 w-3.5" />
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Recent evaluated ideas & recent activity */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Panel>
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-white">Recently Evaluated Ideas</h2>
            <button
              type="button"
              onClick={() => onNavigate("saved-projects")}
              className="text-xs font-medium text-[#A78BFA] hover:text-white"
            >
              View all
            </button>
          </div>
          {evaluatedProjects.length === 0 ? (
            <p className="mt-6 text-sm text-[#64748B]">
              No evaluated ideas yet. Run the Idea Evaluator to see scored critiques here.
            </p>
          ) : (
            <div className="mt-4 divide-y divide-[#1E2C47]">
              {evaluatedProjects.slice(0, 5).map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => {
                    onSelectProject(p.id);
                    onNavigate("evaluator");
                  }}
                  className="flex w-full items-center justify-between gap-4 py-3 text-left transition-colors hover:bg-[#162038]/50 px-2 rounded-lg"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-[#F1F5FB]">{p.name}</p>
                    <p className="truncate text-xs text-[#64748B]">
                      {p.idea.industry || "General"} · {p.idea.stage}
                    </p>
                  </div>
                  <span className="shrink-0 font-mono text-sm font-semibold text-[#22B8CF] tabular-nums">
                    {p.evaluation?.overallScore}/100
                  </span>
                </button>
              ))}
            </div>
          )}
        </Panel>

        <Panel>
          <h2 className="text-base font-semibold text-white">Recent Startup Activity</h2>
          {activity.length === 0 ? (
            <p className="mt-6 text-sm text-[#64748B]">
              Your evaluations, canvas edits, reality checks, and pitch deck generations will appear here.
            </p>
          ) : (
            <div className="mt-4 divide-y divide-[#1E2C47]">
              {activity.slice(0, 6).map((entry) => (
                <div key={entry.id} className="flex items-start justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm text-[#E6ECF5]">{entry.action}</p>
                    <p className="truncate text-xs text-[#64748B]">{entry.projectName}</p>
                  </div>
                  <span className="shrink-0 font-mono text-xs text-[#64748B] tabular-nums">
                    {new Date(entry.timestamp).toLocaleDateString(undefined, { month: "short", day: "numeric" })}
                  </span>
                </div>
              ))}
            </div>
          )}
        </Panel>
      </div>
    </div>
  );
}
