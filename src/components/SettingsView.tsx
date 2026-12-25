import React from "react";
import { Download, RefreshCw, Trash2, Upload } from "lucide-react";
import type { AppSettings, StartupProject } from "../types";
import { checkBackendHealth } from "../lib/api";
import { downloadTextFile } from "../lib/exportUtils";
import { ConfirmModal, FieldLabel, inputClassName, Panel, SectionHeader } from "./ui";

export function SettingsView({
  settings,
  projects,
  onSaveSettings,
  onImportProjects,
  onClearAllData,
  onNotify,
}: {
  settings: AppSettings;
  projects: StartupProject[];
  onSaveSettings: (next: AppSettings) => void;
  onImportProjects: (imported: StartupProject[]) => void;
  onClearAllData: () => void;
  onNotify: (kind: "success" | "error" | "info", text: string) => void;
}) {
  const [draft, setDraft] = React.useState<AppSettings>(settings);
  const [health, setHealth] = React.useState<{
    checked: boolean;
    loading: boolean;
    ok?: boolean;
    geminiConfigured?: boolean;
    runtime?: string;
    error?: string;
  }>({ checked: false, loading: false });
  const [confirmClear, setConfirmClear] = React.useState(false);
  const fileRef = React.useRef<HTMLInputElement>(null);

  React.useEffect(() => {
    setDraft(settings);
  }, [settings]);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveSettings(draft);
    onNotify("success", "Workspace preferences saved.");
  };

  const runHealthCheck = async () => {
    setHealth({ checked: false, loading: true });
    try {
      const res = await checkBackendHealth();
      setHealth({
        checked: true,
        loading: false,
        ok: res.ok,
        geminiConfigured: res.geminiConfigured,
        runtime: res.runtime,
      });
    } catch (err) {
      setHealth({
        checked: true,
        loading: false,
        ok: false,
        error: err instanceof Error ? err.message : "Could not reach backend.",
      });
    }
  };

  const handleExportAll = () => {
    downloadTextFile(
      `pitchpilot-backup-${new Date().toISOString().slice(0, 10)}.json`,
      JSON.stringify({ version: 1, exportedAt: new Date().toISOString(), projects }, null, 2),
      "application/json;charset=utf-8"
    );
    onNotify("success", `Exported ${projects.length} project(s) as JSON backup.`);
  };

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const list: unknown = Array.isArray(parsed)
        ? parsed
        : parsed && typeof parsed === "object" && "projects" in parsed
          ? (parsed as { projects: unknown }).projects
          : [parsed];
      if (!Array.isArray(list)) {
        throw new Error("Invalid backup file structure.");
      }
      const valid = list.filter(
        (item): item is StartupProject =>
          Boolean(item && typeof item === "object" && "id" in item && "name" in item && "idea" in item)
      );
      if (valid.length === 0) {
        throw new Error("No valid PitchPilot projects found in the selected file.");
      }
      onImportProjects(valid);
      onNotify("success", `Imported ${valid.length} project(s).`);
    } catch (err) {
      onNotify("error", err instanceof Error ? err.message : "Could not import JSON file.");
    } finally {
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Settings"
        description="Configure default workspace preferences, verify the server connection, and back up your local browser projects."
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Panel>
          <h2 className="text-base font-semibold text-white">Workspace Preferences</h2>
          <form onSubmit={handleSave} className="mt-5 space-y-4">
            <div>
              <FieldLabel htmlFor="set-founder" hint="Optional">
                Your Name
              </FieldLabel>
              <input
                id="set-founder"
                type="text"
                value={draft.founderName}
                onChange={(e) => setDraft({ ...draft, founderName: e.target.value })}
                placeholder="Displayed in dashboard greeting"
                className={inputClassName}
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <FieldLabel htmlFor="set-currency">Default Currency</FieldLabel>
                <select
                  id="set-currency"
                  value={draft.defaultCurrency}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      defaultCurrency: e.target.value as AppSettings["defaultCurrency"],
                    })
                  }
                  className={inputClassName}
                >
                  <option value="USD">USD ($)</option>
                  <option value="EUR">EUR (€)</option>
                  <option value="GBP">GBP (£)</option>
                  <option value="PKR">PKR (Rs)</option>
                  <option value="INR">INR (₹)</option>
                  <option value="CAD">CAD (CA$)</option>
                </select>
              </div>
              <div>
                <FieldLabel htmlFor="set-roadmap">Default Validation Plan</FieldLabel>
                <select
                  id="set-roadmap"
                  value={draft.defaultRoadmapDays}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      defaultRoadmapDays: Number(e.target.value) === 14 ? 14 : 7,
                    })
                  }
                  className={inputClassName}
                >
                  <option value={7}>7-Day Action Plan</option>
                  <option value={14}>14-Day Action Plan</option>
                </select>
              </div>
            </div>

            <div>
              <FieldLabel htmlFor="set-market" hint="Optional">
                Default Geographic Market
              </FieldLabel>
              <input
                id="set-market"
                type="text"
                value={draft.defaultGeographicMarket}
                onChange={(e) => setDraft({ ...draft, defaultGeographicMarket: e.target.value })}
                placeholder="e.g. Pakistan, United Kingdom, North America"
                className={inputClassName}
              />
            </div>

            <button
              type="submit"
              className="rounded-lg bg-[#7C5CFC] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#6D4CF0]"
            >
              Save Preferences
            </button>
          </form>
        </Panel>

        <div className="space-y-6">
          <Panel>
            <h2 className="text-base font-semibold text-white">Server AI Connection</h2>
            <p className="mt-1.5 text-sm leading-relaxed text-[#94A3B8]">
              All Gemini requests are executed securely through the server backend. Your API key is never requested or stored in the browser — manage it via server environment variables (<code className="font-mono text-xs text-[#CBD5E1]">GEMINI_API_KEY</code>) or the Secrets panel.
            </p>
            <div className="mt-4 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={runHealthCheck}
                disabled={health.loading}
                className="inline-flex items-center gap-2 rounded-lg border border-[#243352] bg-[#162038] px-3.5 py-2 text-sm font-medium text-[#E6ECF5] transition-colors hover:bg-[#1E2C47] disabled:opacity-60"
              >
                <RefreshCw className={`h-4 w-4 ${health.loading ? "animate-spin" : ""}`} />
                <span>Check Backend Connection</span>
              </button>
            </div>
            {health.checked ? (
              <div className="mt-4 rounded-lg border border-[#243352] bg-[#0B1120] p-3.5 text-sm">
                {health.ok ? (
                  <div className="space-y-1">
                    <p className="font-medium text-emerald-300">Backend reachable ({health.runtime})</p>
                    <p className="text-xs text-[#94A3B8]">
                      Gemini key status:{" "}
                      <span className={health.geminiConfigured ? "text-emerald-300 font-medium" : "text-amber-300 font-medium"}>
                        {health.geminiConfigured ? "Configured on server" : "Not detected — set GEMINI_API_KEY on server"}
                      </span>
                    </p>
                  </div>
                ) : (
                  <p className="text-rose-300">{health.error || "Backend check failed."}</p>
                )}
              </div>
            ) : null}
          </Panel>

          <Panel>
            <h2 className="text-base font-semibold text-white">Local Browser Storage &amp; Backup</h2>
            <p className="mt-1.5 text-sm leading-relaxed text-[#94A3B8]">
              You currently have <span className="font-mono text-[#E6ECF5] tabular-nums">{projects.length}</span> project(s) stored in this browser's <code className="font-mono text-xs text-[#CBD5E1]">localStorage</code>. Data is not automatically synchronized across devices or browsers.
            </p>
            <div className="mt-5 flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={handleExportAll}
                disabled={projects.length === 0}
                className="inline-flex items-center gap-2 rounded-lg border border-[#243352] bg-[#162038] px-3.5 py-2 text-xs font-medium text-[#E6ECF5] transition-colors hover:bg-[#1E2C47] disabled:opacity-50"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Export All (JSON)</span>
              </button>
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="inline-flex items-center gap-2 rounded-lg border border-[#243352] bg-[#162038] px-3.5 py-2 text-xs font-medium text-[#E6ECF5] transition-colors hover:bg-[#1E2C47]"
              >
                <Upload className="h-3.5 w-3.5" />
                <span>Import Backup</span>
              </button>
              <input ref={fileRef} type="file" accept="application/json" onChange={handleImport} className="hidden" />
              <button
                type="button"
                onClick={() => setConfirmClear(true)}
                className="inline-flex items-center gap-2 rounded-lg border border-rose-500/35 px-3.5 py-2 text-xs font-medium text-rose-300 transition-colors hover:bg-rose-950/40"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>Clear Local Data</span>
              </button>
            </div>
          </Panel>
        </div>
      </div>

      <ConfirmModal
        open={confirmClear}
        title="Clear All Local Browser Data"
        description="This permanently deletes all saved startup projects, evaluations, business models, pitch decks, and preferences from this browser."
        confirmLabel="Clear Everything"
        onCancel={() => setConfirmClear(false)}
        onConfirm={() => {
          onClearAllData();
          setConfirmClear(false);
        }}
      />
    </div>
  );
}
