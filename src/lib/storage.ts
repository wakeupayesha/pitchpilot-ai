import type { ActivityEntry, AppSettings, StartupProject } from "../types";

const PROJECTS_KEY = "pitchpilot_projects_v1";
const ACTIVE_PROJECT_KEY = "pitchpilot_active_project_v1";
const ACTIVITY_KEY = "pitchpilot_activity_v1";
const SETTINGS_KEY = "pitchpilot_settings_v1";

export const DEFAULT_SETTINGS: AppSettings = {
  defaultCurrency: "USD",
  defaultGeographicMarket: "",
  defaultRoadmapDays: 7,
  founderName: "",
};

function safeReadJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function safeWriteJson(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage quota or restricted context
  }
}

export function loadProjects(): StartupProject[] {
  const data = safeReadJson<StartupProject[]>(PROJECTS_KEY, []);
  return Array.isArray(data) ? data : [];
}

export function saveProjects(projects: StartupProject[]): void {
  safeWriteJson(PROJECTS_KEY, projects);
}

export function loadActiveProjectId(): string | null {
  try {
    return localStorage.getItem(ACTIVE_PROJECT_KEY);
  } catch {
    return null;
  }
}

export function saveActiveProjectId(id: string | null): void {
  try {
    if (id) localStorage.setItem(ACTIVE_PROJECT_KEY, id);
    else localStorage.removeItem(ACTIVE_PROJECT_KEY);
  } catch {
    // Ignore storage restriction
  }
}

export function loadActivity(): ActivityEntry[] {
  const data = safeReadJson<ActivityEntry[]>(ACTIVITY_KEY, []);
  return Array.isArray(data) ? data : [];
}

export function saveActivity(entries: ActivityEntry[]): void {
  safeWriteJson(ACTIVITY_KEY, entries.slice(0, 40));
}

export function loadSettings(): AppSettings {
  const stored = safeReadJson<Partial<AppSettings>>(SETTINGS_KEY, {});
  return {
    ...DEFAULT_SETTINGS,
    ...stored,
  };
}

export function saveSettings(settings: AppSettings): void {
  safeWriteJson(SETTINGS_KEY, settings);
}

export function clearAllLocalData(): void {
  try {
    localStorage.removeItem(PROJECTS_KEY);
    localStorage.removeItem(ACTIVE_PROJECT_KEY);
    localStorage.removeItem(ACTIVITY_KEY);
    localStorage.removeItem(SETTINGS_KEY);
  } catch {
    // Ignore
  }
}

export function createEmptyProject(name: string, defaultMarket = ""): StartupProject {
  const now = new Date().toISOString();
  return {
    id: `proj_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    name: name.trim() || "Untitled Startup",
    idea: {
      startupName: name.trim() || "",
      description: "",
      industry: "",
      targetAudience: "",
      geographicMarket: defaultMarket,
      problem: "",
      solution: "",
      startingBudget: "",
      stage: "Idea",
    },
    createdAt: now,
    updatedAt: now,
  };
}

export function getProjectProgress(project: StartupProject) {
  const steps = [
    { key: "idea", label: "Idea", done: Boolean(project.idea.startupName.trim() && project.idea.description.trim()) },
    { key: "evaluation", label: "Evaluation", done: Boolean(project.evaluation) },
    { key: "model", label: "Business Model", done: Boolean(project.leanCanvas) },
    { key: "validation", label: "Validation", done: Boolean(project.realityCheck) },
    { key: "market", label: "Market Analysis", done: Boolean(project.marketAnalysis) },
    { key: "pitch", label: "Pitch Deck", done: Boolean(project.pitchDeck) },
  ];
  const completedCount = steps.filter((s) => s.done).length;
  return { steps, completedCount, total: steps.length, percent: Math.round((completedCount / steps.length) * 100) };
}
