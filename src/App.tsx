import React from "react";
import type {
  ActivityEntry,
  AppSettings,
  EvaluationResult,
  FinancialPlanData,
  LeanCanvasData,
  MarketAnalysisInput,
  MarketAnalysisResult,
  PitchDeckResult,
  RealityCheckResult,
  SectionId,
  StartupIdeaInput,
  StartupProject,
  ToastKind,
  ToastMessage,
} from "./types";
import {
  clearAllLocalData,
  createEmptyProject,
  DEFAULT_SETTINGS,
  loadActiveProjectId,
  loadActivity,
  loadProjects,
  loadSettings,
  saveActiveProjectId,
  saveActivity,
  saveProjects,
  saveSettings,
} from "./lib/storage";
import { AppShell } from "./components/AppShell";
import { DashboardView } from "./components/DashboardView";
import { IdeaEvaluatorView } from "./components/IdeaEvaluatorView";
import { LeanCanvasView } from "./components/LeanCanvasView";
import { RealityCheckView } from "./components/RealityCheckView";
import { MarketAnalysisView } from "./components/MarketAnalysisView";
import { FinancialPlannerView } from "./components/FinancialPlannerView";
import { PitchDeckView } from "./components/PitchDeckView";
import { SavedProjectsView } from "./components/SavedProjectsView";
import { SettingsView } from "./components/SettingsView";
import { CreateProjectModal, ToastStack } from "./components/ui";

export default function App() {
  const [activeSection, setActiveSection] = React.useState<SectionId>("dashboard");
  const [projects, setProjects] = React.useState<StartupProject[]>(() => loadProjects());
  const [activeProjectId, setActiveProjectId] = React.useState<string | null>(() => {
    const stored = loadActiveProjectId();
    const list = loadProjects();
    if (stored && list.some((p) => p.id === stored)) return stored;
    return list[0]?.id ?? null;
  });
  const [activity, setActivity] = React.useState<ActivityEntry[]>(() => loadActivity());
  const [settings, setSettings] = React.useState<AppSettings>(() => loadSettings());
  const [toasts, setToasts] = React.useState<ToastMessage[]>([]);
  const [createModalOpen, setCreateModalOpen] = React.useState(false);

  React.useEffect(() => {
    saveProjects(projects);
  }, [projects]);

  React.useEffect(() => {
    saveActiveProjectId(activeProjectId);
  }, [activeProjectId]);

  React.useEffect(() => {
    saveActivity(activity);
  }, [activity]);

  React.useEffect(() => {
    saveSettings(settings);
  }, [settings]);

  const activeProject = React.useMemo(
    () => projects.find((p) => p.id === activeProjectId) ?? null,
    [projects, activeProjectId]
  );

  const notify = React.useCallback((kind: ToastKind, text: string) => {
    const id = `toast_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-3), { id, kind, text }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  const logActivity = React.useCallback((projectId: string, projectName: string, action: string) => {
    const entry: ActivityEntry = {
      id: `act_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      projectId,
      projectName,
      action,
      timestamp: new Date().toISOString(),
    };
    setActivity((prev) => [entry, ...prev].slice(0, 40));
  }, []);

  const ensureActiveProject = React.useCallback(
    (fallbackIdea?: Partial<StartupIdeaInput>): StartupProject => {
      if (activeProject) return activeProject;
      const created = createEmptyProject(
        fallbackIdea?.startupName?.trim() || "New Startup Project",
        settings.defaultGeographicMarket
      );
      if (fallbackIdea) {
        created.idea = { ...created.idea, ...fallbackIdea };
      }
      setProjects((prev) => [created, ...prev]);
      setActiveProjectId(created.id);
      return created;
    },
    [activeProject, settings.defaultGeographicMarket]
  );

  const updateProject = React.useCallback((id: string, updater: (p: StartupProject) => StartupProject) => {
    setProjects((prev) =>
      prev.map((p) => (p.id === id ? { ...updater(p), updatedAt: new Date().toISOString() } : p))
    );
  }, []);

  const handleCreateProject = (name: string, industry: string, market: string) => {
    const created = createEmptyProject(name, market || settings.defaultGeographicMarket);
    created.idea.industry = industry;
    setProjects((prev) => [created, ...prev]);
    setActiveProjectId(created.id);
    setCreateModalOpen(false);
    logActivity(created.id, created.name, "Created startup project");
    notify("success", `Project "${created.name}" created.`);
    setActiveSection("evaluator");
  };

  const handleSaveIdea = (idea: StartupIdeaInput, evaluation?: EvaluationResult) => {
    if (!activeProject) {
      const created = createEmptyProject(idea.startupName || "New Startup", idea.geographicMarket);
      created.idea = idea;
      if (evaluation) created.evaluation = evaluation;
      setProjects((prev) => [created, ...prev]);
      setActiveProjectId(created.id);
      logActivity(created.id, created.name, evaluation ? "Evaluated startup idea" : "Saved startup idea draft");
      return;
    }
    const nextName = idea.startupName.trim() || activeProject.name;
    updateProject(activeProject.id, (p) => ({
      ...p,
      name: nextName,
      idea,
      evaluation: evaluation ?? p.evaluation,
    }));
    logActivity(activeProject.id, nextName, evaluation ? `Evaluated idea (${Math.round(evaluation.overallScore)}/100)` : "Updated startup idea details");
  };

  const handleSaveCanvas = (canvas: LeanCanvasData) => {
    const target = ensureActiveProject();
    updateProject(target.id, (p) => ({ ...p, leanCanvas: canvas }));
    logActivity(target.id, target.name, "Updated Lean Canvas business model");
  };

  const handleSaveRealityCheck = (result: RealityCheckResult) => {
    const target = ensureActiveProject();
    updateProject(target.id, (p) => ({ ...p, realityCheck: result }));
    logActivity(target.id, target.name, `Completed ${result.timeframeDays}-day Reality Check`);
  };

  const handleSaveMarket = (input: MarketAnalysisInput, result: MarketAnalysisResult) => {
    const target = ensureActiveProject({
      description: input.startupIdea,
      industry: input.industry,
      geographicMarket: input.geographicMarket,
      targetAudience: input.targetCustomerSegment,
    });
    updateProject(target.id, (p) => ({ ...p, marketInput: input, marketAnalysis: result }));
    logActivity(target.id, target.name, "Completed market & competitor analysis");
  };

  const handleSaveFinancials = (plan: Omit<FinancialPlanData, "updatedAt">) => {
    const target = ensureActiveProject();
    updateProject(target.id, (p) => ({
      ...p,
      financialPlan: {
        ...plan,
        advice: plan.advice ?? p.financialPlan?.advice,
        updatedAt: new Date().toISOString(),
      },
    }));
    logActivity(
      target.id,
      target.name,
      plan.advice ? "Generated AI financial risk review" : "Updated financial plan assumptions"
    );
  };

  const handleSaveDeck = (deck: PitchDeckResult) => {
    const target = ensureActiveProject();
    updateProject(target.id, (p) => ({ ...p, pitchDeck: deck }));
    logActivity(target.id, target.name, `Saved ${deck.slides.length}-slide pitch deck`);
  };

  const handleRenameProject = (id: string, name: string) => {
    updateProject(id, (p) => ({
      ...p,
      name,
      idea: { ...p.idea, startupName: name },
    }));
    notify("success", `Renamed project to "${name}".`);
  };

  const handleDuplicateProject = (id: string) => {
    const source = projects.find((p) => p.id === id);
    if (!source) return;
    const now = new Date().toISOString();
    const copyName = `${source.name} (Copy)`;
    const cloned: StartupProject = {
      ...JSON.parse(JSON.stringify(source)),
      id: `proj_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      name: copyName,
      idea: { ...source.idea, startupName: copyName },
      createdAt: now,
      updatedAt: now,
    };
    setProjects((prev) => [cloned, ...prev]);
    setActiveProjectId(cloned.id);
    logActivity(cloned.id, cloned.name, `Duplicated from "${source.name}"`);
    notify("success", `Duplicated "${source.name}" as "${copyName}".`);
  };

  const handleDeleteProject = (id: string) => {
    const deleted = projects.find((p) => p.id === id);
    const remaining = projects.filter((p) => p.id !== id);
    setProjects(remaining);
    if (activeProjectId === id) {
      setActiveProjectId(remaining[0]?.id ?? null);
    }
    setActivity((prev) => prev.filter((a) => a.projectId !== id));
    if (deleted) notify("info", `Deleted "${deleted.name}".`);
  };

  const handleImportProjects = (imported: StartupProject[]) => {
    setProjects((prev) => {
      const existingIds = new Set(prev.map((p) => p.id));
      const next = [...prev];
      for (const item of imported) {
        if (existingIds.has(item.id)) {
          const idx = next.findIndex((p) => p.id === item.id);
          if (idx !== -1) next[idx] = item;
        } else {
          next.unshift(item);
        }
      }
      return next;
    });
    if (!activeProjectId && imported[0]) {
      setActiveProjectId(imported[0].id);
    }
  };

  const handleClearAllData = () => {
    clearAllLocalData();
    setProjects([]);
    setActiveProjectId(null);
    setActivity([]);
    setSettings(DEFAULT_SETTINGS);
    notify("info", "Cleared all local browser data.");
  };

  return (
    <AppShell
      activeSection={activeSection}
      onSelectSection={setActiveSection}
      projects={projects}
      activeProject={activeProject}
      onSelectProject={(id) => setActiveProjectId(id)}
      onOpenNewProject={() => setCreateModalOpen(true)}
    >
      {activeSection === "dashboard" ? (
        <DashboardView
          projects={projects}
          activeProject={activeProject}
          activity={activity}
          settings={settings}
          onNavigate={setActiveSection}
          onSelectProject={(id) => setActiveProjectId(id)}
          onOpenNewProject={() => setCreateModalOpen(true)}
        />
      ) : null}

      {activeSection === "evaluator" ? (
        <IdeaEvaluatorView
          project={activeProject}
          defaultMarket={settings.defaultGeographicMarket}
          onSaveIdea={(idea) => handleSaveIdea(idea)}
          onSaveEvaluation={(idea, evaluation) => handleSaveIdea(idea, evaluation)}
          onNavigate={setActiveSection}
          onNotify={notify}
        />
      ) : null}

      {activeSection === "business-model" ? (
        <LeanCanvasView
          project={activeProject}
          onSaveCanvas={handleSaveCanvas}
          onNavigate={setActiveSection}
          onNotify={notify}
        />
      ) : null}

      {activeSection === "reality-check" ? (
        <RealityCheckView
          project={activeProject}
          defaultDays={settings.defaultRoadmapDays}
          onSaveRealityCheck={handleSaveRealityCheck}
          onNavigate={setActiveSection}
          onNotify={notify}
        />
      ) : null}

      {activeSection === "market-analysis" ? (
        <MarketAnalysisView
          project={activeProject}
          defaultMarket={settings.defaultGeographicMarket}
          onSaveMarket={handleSaveMarket}
          onNotify={notify}
        />
      ) : null}

      {activeSection === "financial-planner" ? (
        <FinancialPlannerView
          project={activeProject}
          defaultCurrency={settings.defaultCurrency}
          onSaveFinancials={handleSaveFinancials}
          onNotify={notify}
        />
      ) : null}

      {activeSection === "pitch-deck" ? (
        <PitchDeckView
          project={activeProject}
          defaultCurrency={settings.defaultCurrency}
          onSaveDeck={handleSaveDeck}
          onNavigate={setActiveSection}
          onNotify={notify}
        />
      ) : null}

      {activeSection === "saved-projects" ? (
        <SavedProjectsView
          projects={projects}
          activeProjectId={activeProjectId}
          defaultCurrency={settings.defaultCurrency}
          onSelectProject={(id) => setActiveProjectId(id)}
          onNavigate={setActiveSection}
          onOpenNewProject={() => setCreateModalOpen(true)}
          onRenameProject={handleRenameProject}
          onDuplicateProject={handleDuplicateProject}
          onDeleteProject={handleDeleteProject}
          onNotify={notify}
        />
      ) : null}

      {activeSection === "settings" ? (
        <SettingsView
          settings={settings}
          projects={projects}
          onSaveSettings={setSettings}
          onImportProjects={handleImportProjects}
          onClearAllData={handleClearAllData}
          onNotify={notify}
        />
      ) : null}

      <CreateProjectModal
        open={createModalOpen}
        defaultMarket={settings.defaultGeographicMarket}
        onCreate={handleCreateProject}
        onCancel={() => setCreateModalOpen(false)}
      />

      <ToastStack
        toasts={toasts}
        onDismiss={(id) => setToasts((prev) => prev.filter((t) => t.id !== id))}
      />
    </AppShell>
  );
}
