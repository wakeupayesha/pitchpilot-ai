import React from "react";
import { Copy, Download, FileText, FolderKanban, Pencil, Plus, Search, Trash2 } from "lucide-react";
import type { SectionId, StartupProject } from "../types";
import { getProjectProgress } from "../lib/storage";
import { downloadTextFile, exportFullProjectMarkdown, exportProjectJson, sanitizeFilename } from "../lib/exportUtils";
import { ConfirmModal, EmptyState, inputClassName, Panel, SectionHeader } from "./ui";

export function SavedProjectsView({
  projects,
  activeProjectId,
  defaultCurrency,
  onSelectProject,
  onNavigate,
  onOpenNewProject,
  onRenameProject,
  onDuplicateProject,
  onDeleteProject,
  onNotify,
}: {
  projects: StartupProject[];
  activeProjectId: string | null;
  defaultCurrency: string;
  onSelectProject: (id: string) => void;
  onNavigate: (section: SectionId) => void;
  onOpenNewProject: () => void;
  onRenameProject: (id: string, name: string) => void;
  onDuplicateProject: (id: string) => void;
  onDeleteProject: (id: string) => void;
  onNotify: (kind: "success" | "error" | "info", text: string) => void;
}) {
  const [query, setQuery] = React.useState("");
  const [editingId, setEditingId] = React.useState<string | null>(null);
  const [editingName, setEditingName] = React.useState("");
  const [pendingDelete, setPendingDelete] = React.useState<StartupProject | null>(null);

  const filtered = projects.filter((p) => {
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return (
      p.name.toLowerCase().includes(q) ||
      p.idea.industry.toLowerCase().includes(q) ||
      p.idea.geographicMarket.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Saved Projects"
        description="Manage multiple startup concepts stored locally in this browser. Projects are not automatically synchronized across devices."
        actions={
          <button
            type="button"
            onClick={onOpenNewProject}
            className="inline-flex items-center gap-2 rounded-lg bg-[#7C5CFC] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#6D4CF0] whitespace-nowrap"
          >
            <Plus className="h-4 w-4" />
            <span>New Project</span>
          </button>
        }
      />

      {projects.length > 0 ? (
        <div className="relative max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter by name, industry, or market"
            className={`${inputClassName} pl-9`}
          />
        </div>
      ) : null}

      {projects.length === 0 ? (
        <EmptyState
          icon={<FolderKanban className="h-5 w-5" />}
          title="No saved startup projects"
          description="Create your first project to save evaluations, Lean Canvases, reality checks, financial plans, and pitch decks in this browser."
          actionLabel="Create First Project"
          onAction={onOpenNewProject}
        />
      ) : filtered.length === 0 ? (
        <Panel>
          <p className="text-sm text-[#94A3B8]">No projects match “{query}”.</p>
        </Panel>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {filtered.map((project) => {
            const progress = getProjectProgress(project);
            const isActive = project.id === activeProjectId;
            return (
              <Panel key={project.id} className={isActive ? "border-[#7C5CFC]/60" : ""}>
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    {editingId === project.id ? (
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          if (editingName.trim().length >= 2) {
                            onRenameProject(project.id, editingName.trim());
                            setEditingId(null);
                          }
                        }}
                        className="flex items-center gap-2"
                      >
                        <input
                          type="text"
                          value={editingName}
                          onChange={(e) => setEditingName(e.target.value)}
                          autoFocus
                          className={`${inputClassName} py-1.5`}
                        />
                        <button
                          type="submit"
                          className="rounded-lg bg-[#7C5CFC] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#6D4CF0]"
                        >
                          Save
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingId(null)}
                          className="rounded-lg border border-[#243352] px-2.5 py-1.5 text-xs text-[#CBD5E1]"
                        >
                          Cancel
                        </button>
                      </form>
                    ) : (
                      <div className="flex items-center gap-2">
                        <h3 className="truncate text-base font-semibold text-white">{project.name}</h3>
                        {isActive ? (
                          <span className="shrink-0 text-xs font-medium text-[#A78BFA]">· Active</span>
                        ) : null}
                      </div>
                    )}
                    <p className="mt-1 truncate text-xs text-[#94A3B8]">
                      {project.idea.industry || "Industry unset"} · {project.idea.geographicMarket || "Market unset"} · {project.idea.stage}
                    </p>
                  </div>

                  {project.evaluation ? (
                    <div className="shrink-0 text-right">
                      <p className="font-mono text-lg font-semibold text-[#22B8CF] tabular-nums">
                        {project.evaluation.overallScore}
                      </p>
                      <p className="text-[11px] text-[#64748B]">Score</p>
                    </div>
                  ) : null}
                </div>

                {project.idea.description ? (
                  <p className="mt-3 line-clamp-2 text-sm text-[#94A3B8]">{project.idea.description}</p>
                ) : (
                  <p className="mt-3 text-sm italic text-[#64748B]">No description added yet.</p>
                )}

                <div className="mt-4">
                  <div className="flex items-center justify-between text-xs text-[#94A3B8]">
                    <span>Workflow Progress</span>
                    <span className="font-mono tabular-nums">{progress.completedCount}/{progress.total} modules</span>
                  </div>
                  <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-[#1C2944]">
                    <div
                      className="h-full rounded-full bg-[#7C5CFC] transition-all"
                      style={{ width: `${progress.percent}%` }}
                    />
                  </div>
                </div>

                <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-[#1E2C47] pt-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        onSelectProject(project.id);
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
                      className="rounded-lg bg-[#1C2944] px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-[#7C5CFC]"
                    >
                      Open Workspace
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        downloadTextFile(
                          `${sanitizeFilename(project.name)}-dossier.md`,
                          exportFullProjectMarkdown(project, defaultCurrency),
                          "text/markdown;charset=utf-8"
                        );
                        onNotify("success", `Exported full startup dossier for "${project.name}".`);
                      }}
                      title="Export complete startup dossier (.md)"
                      className="inline-flex items-center gap-1 rounded-lg border border-[#243352] px-2.5 py-1.5 text-xs text-[#CBD5E1] transition-colors hover:bg-[#162038]"
                    >
                      <FileText className="h-3.5 w-3.5" />
                      Dossier
                    </button>
                    <button
                      type="button"
                      onClick={() => exportProjectJson(project)}
                      title="Export project JSON backup"
                      className="inline-flex items-center gap-1 rounded-lg border border-[#243352] px-2.5 py-1.5 text-xs text-[#CBD5E1] transition-colors hover:bg-[#162038]"
                    >
                      <Download className="h-3.5 w-3.5" />
                      JSON
                    </button>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => onDuplicateProject(project.id)}
                      aria-label={`Duplicate ${project.name}`}
                      title="Duplicate project to test a pivot"
                      className="rounded-lg p-1.5 text-[#94A3B8] hover:bg-[#162038] hover:text-white"
                    >
                      <Copy className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingId(project.id);
                        setEditingName(project.name);
                      }}
                      aria-label={`Rename ${project.name}`}
                      title="Rename project"
                      className="rounded-lg p-1.5 text-[#94A3B8] hover:bg-[#162038] hover:text-white"
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setPendingDelete(project)}
                      aria-label={`Delete ${project.name}`}
                      title="Delete project"
                      className="rounded-lg p-1.5 text-[#94A3B8] hover:bg-rose-950/50 hover:text-rose-300"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </Panel>
            );
          })}
        </div>
      )}

      <ConfirmModal
        open={Boolean(pendingDelete)}
        title="Delete Startup Project"
        description={`Are you sure you want to permanently remove "${pendingDelete?.name ?? ""}" and all of its saved evaluations, canvases, market notes, and pitch slides from this browser?`}
        confirmLabel="Delete Project"
        onCancel={() => setPendingDelete(null)}
        onConfirm={() => {
          if (pendingDelete) {
            onDeleteProject(pendingDelete.id);
            setPendingDelete(null);
          }
        }}
      />
    </div>
  );
}
