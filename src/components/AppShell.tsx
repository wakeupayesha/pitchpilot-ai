import React from "react";
import {
  Calculator,
  FolderKanban,
  Gauge,
  Globe2,
  LayoutDashboard,
  LayoutGrid,
  Menu,
  Plus,
  Presentation,
  Settings,
  ShieldAlert,
  X,
} from "lucide-react";
import type { SectionId, StartupProject } from "../types";

export const NAV_ITEMS: Array<{
  id: SectionId;
  label: string;
  icon: React.FC<{ className?: string }>;
}> = [
  { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
  { id: "evaluator", label: "Idea Evaluator", icon: Gauge },
  { id: "business-model", label: "Business Model", icon: LayoutGrid },
  { id: "reality-check", label: "Startup Reality Check", icon: ShieldAlert },
  { id: "market-analysis", label: "Market Analysis", icon: Globe2 },
  { id: "pitch-deck", label: "Pitch Deck", icon: Presentation },
  { id: "financial-planner", label: "Financial Planner", icon: Calculator },
  { id: "saved-projects", label: "Saved Projects", icon: FolderKanban },
  { id: "settings", label: "Settings", icon: Settings },
];

export function AppShell({
  activeSection,
  onSelectSection,
  projects,
  activeProject,
  onSelectProject,
  onOpenNewProject,
  children,
}: {
  activeSection: SectionId;
  onSelectSection: (section: SectionId) => void;
  projects: StartupProject[];
  activeProject: StartupProject | null;
  onSelectProject: (id: string) => void;
  onOpenNewProject: () => void;
  children: React.ReactNode;
}) {
  const [mobileMenuOpen, setMobileMenuOpen] = React.useState(false);

  const handleNav = (id: SectionId) => {
    onSelectSection(id);
    setMobileMenuOpen(false);
  };

  return (
    <div className="min-h-screen bg-[#0B1120] text-[#E6ECF5] lg:flex">
      {/* Desktop Sidebar */}
      <aside className="no-print hidden lg:flex lg:w-64 lg:shrink-0 lg:flex-col lg:border-r lg:border-[#1E2C47] lg:bg-[#0E1629]">
        <div className="flex h-16 items-center px-6 border-b border-[#1E2C47]">
          <button
            type="button"
            onClick={() => handleNav("dashboard")}
            className="flex items-center gap-2.5 text-left whitespace-nowrap shrink-0"
          >
            <svg width="26" height="26" viewBox="0 0 28 28" fill="none" aria-hidden="true" className="shrink-0">
              <rect width="28" height="28" rx="7" fill="#7C5CFC" />
              <path d="M8.5 19.5L14 7.5L19.5 19.5L14 16.2L8.5 19.5Z" fill="#FFFFFF" />
            </svg>
            <span className="font-display text-base font-bold tracking-tight text-white">PitchPilot AI</span>
          </button>
        </div>

        <nav className="flex-1 space-y-1 px-3 py-5 overflow-y-auto" aria-label="Main navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNav(item.id)}
                className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors whitespace-nowrap ${
                  active
                    ? "bg-[#7C5CFC]/15 text-white"
                    : "text-[#94A3B8] hover:bg-[#162038] hover:text-[#E6ECF5]"
                }`}
              >
                <Icon className={`h-4 w-4 shrink-0 ${active ? "text-[#A78BFA]" : "text-[#64748B]"}`} />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="border-t border-[#1E2C47] p-4">
          <p className="text-xs leading-relaxed text-[#64748B]">
            Projects are saved locally in this browser and do not sync across devices.
          </p>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen ? (
        <div className="no-print fixed inset-0 z-50 flex lg:hidden">
          <div className="fixed inset-0 bg-black/70" onClick={() => setMobileMenuOpen(false)} />
          <aside className="relative z-10 flex w-72 max-w-[85vw] flex-col border-r border-[#1E2C47] bg-[#0E1629]">
            <div className="flex h-16 items-center justify-between border-b border-[#1E2C47] px-5">
              <div className="flex items-center gap-2.5">
                <svg width="24" height="24" viewBox="0 0 28 28" fill="none" aria-hidden="true">
                  <rect width="28" height="28" rx="7" fill="#7C5CFC" />
                  <path d="M8.5 19.5L14 7.5L19.5 19.5L14 16.2L8.5 19.5Z" fill="#FFFFFF" />
                </svg>
                <span className="font-display text-base font-bold text-white">PitchPilot AI</span>
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close navigation menu"
                className="rounded-lg p-1.5 text-[#94A3B8] hover:bg-[#162038] hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <nav className="flex-1 space-y-1 px-3 py-4 overflow-y-auto" aria-label="Mobile navigation">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = activeSection === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleNav(item.id)}
                    className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors whitespace-nowrap ${
                      active
                        ? "bg-[#7C5CFC]/15 text-white"
                        : "text-[#94A3B8] hover:bg-[#162038] hover:text-[#E6ECF5]"
                    }`}
                  >
                    <Icon className={`h-4 w-4 shrink-0 ${active ? "text-[#A78BFA]" : "text-[#64748B]"}`} />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
          </aside>
        </div>
      ) : null}

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="no-print sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-[#1E2C47] bg-[#0B1120]/95 px-4 backdrop-blur sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="rounded-lg p-2 text-[#94A3B8] hover:bg-[#162038] hover:text-white lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex min-w-0 items-center gap-2 text-sm">
              <span className="hidden text-[#64748B] sm:inline">Workspace</span>
              <span className="hidden text-[#3B4C6D] sm:inline" aria-hidden="true">
                /
              </span>
              {projects.length > 0 ? (
                <select
                  aria-label="Active startup project"
                  value={activeProject?.id || ""}
                  onChange={(e) => onSelectProject(e.target.value)}
                  className="max-w-[200px] truncate rounded-lg border border-[#243352] bg-[#111A2E] px-3 py-1.5 text-sm font-medium text-[#F1F5FB] focus:border-[#7C5CFC] focus:outline-none sm:max-w-xs"
                >
                  {projects.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              ) : (
                <span className="truncate font-medium text-[#CBD5E1]">No active project</span>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={onOpenNewProject}
            className="inline-flex shrink-0 items-center gap-2 rounded-lg bg-[#7C5CFC] px-3.5 py-2 text-sm font-medium text-white transition-colors hover:bg-[#6D4CF0] whitespace-nowrap"
          >
            <Plus className="h-4 w-4 shrink-0" />
            <span>New Project</span>
          </button>
        </header>

        <main className="mx-auto w-full max-w-[1280px] flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          {children}
        </main>
      </div>
    </div>
  );
}
