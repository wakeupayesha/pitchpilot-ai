import React, { useEffect } from "react";
import { AlertCircle, CheckCircle2, Info, Loader2, X } from "lucide-react";
import type { ToastMessage } from "../types";

export function SectionHeader({
  title,
  description,
  actions,
}: {
  title: string;
  description: string;
  actions?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-4 border-b border-[#243352] pb-6 sm:flex-row sm:items-end sm:justify-between">
      <div className="max-w-2xl">
        <h1 className="text-2xl font-semibold tracking-tight text-[#F1F5FB] sm:text-3xl">{title}</h1>
        <p className="mt-2 text-sm leading-relaxed text-[#94A3B8]">{description}</p>
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2.5 shrink-0">{actions}</div> : null}
    </div>
  );
}

export function Panel({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={`rounded-xl border border-[#243352] bg-[#111A2E] p-5 sm:p-6 ${className}`}>
      {children}
    </div>
  );
}

export function FieldLabel({
  htmlFor,
  children,
  required,
  hint,
}: {
  htmlFor?: string;
  children: React.ReactNode;
  required?: boolean;
  hint?: string;
}) {
  return (
    <div className="mb-1.5 flex items-baseline justify-between gap-2">
      <label htmlFor={htmlFor} className="text-sm font-medium text-[#CBD5E1]">
        {children}
        {required ? <span className="ml-1 text-[#A78BFA]">*</span> : null}
      </label>
      {hint ? <span className="text-xs text-[#64748B]">{hint}</span> : null}
    </div>
  );
}

export const inputClassName =
  "w-full rounded-lg border border-[#243352] bg-[#0B1120] px-3.5 py-2.5 text-sm text-[#E6ECF5] placeholder-[#52627E] transition-colors focus:border-[#7C5CFC] focus:outline-none focus:ring-1 focus:ring-[#7C5CFC]/50";

export function ErrorBanner({
  message,
  onRetry,
  onDismiss,
}: {
  message: string;
  onRetry?: () => void;
  onDismiss?: () => void;
}) {
  return (
    <div
      role="alert"
      className="flex flex-col gap-3 rounded-xl border border-rose-500/40 bg-rose-950/35 p-4 text-sm text-rose-100 sm:flex-row sm:items-center sm:justify-between"
    >
      <div className="flex items-start gap-3">
        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
        <p className="leading-relaxed">{message}</p>
      </div>
      <div className="flex items-center gap-2 shrink-0">
        {onRetry ? (
          <button
            type="button"
            onClick={onRetry}
            className="rounded-lg border border-rose-400/40 bg-rose-500/15 px-3 py-1.5 text-xs font-medium text-rose-100 transition-colors hover:bg-rose-500/25 whitespace-nowrap"
          >
            Try Again
          </button>
        ) : null}
        {onDismiss ? (
          <button
            type="button"
            onClick={onDismiss}
            aria-label="Dismiss error"
            className="rounded-lg p-1.5 text-rose-300 transition-colors hover:bg-rose-500/15"
          >
            <X className="h-4 w-4" />
          </button>
        ) : null}
      </div>
    </div>
  );
}

export function LoadingState({ title, subtitle }: { title: string; subtitle: string }) {
  return (
    <div className="rounded-xl border border-[#243352] bg-[#111A2E] p-10 text-center">
      <Loader2 className="mx-auto h-7 w-7 animate-spin text-[#7C5CFC]" />
      <h3 className="mt-4 text-base font-semibold text-[#F1F5FB]">{title}</h3>
      <p className="mx-auto mt-1.5 max-w-md text-sm text-[#94A3B8]">{subtitle}</p>
    </div>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  actionLabel,
  onAction,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <div className="rounded-xl border border-dashed border-[#2A3B5E] bg-[#111A2E]/60 px-6 py-12 text-center">
      <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-lg bg-[#162038] text-[#94A3B8]">
        {icon}
      </div>
      <h3 className="mt-4 text-base font-semibold text-[#F1F5FB]">{title}</h3>
      <p className="mx-auto mt-1.5 max-w-md text-sm text-[#94A3B8]">{description}</p>
      {actionLabel && onAction ? (
        <button
          type="button"
          onClick={onAction}
          className="mt-5 inline-flex items-center justify-center rounded-lg bg-[#7C5CFC] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#6D4CF0] whitespace-nowrap"
        >
          {actionLabel}
        </button>
      ) : null}
    </div>
  );
}

export function ConfirmModal({
  open,
  title,
  description,
  confirmLabel = "Delete",
  destructive = true,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  destructive?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onCancel();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onCancel]);

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4" role="dialog" aria-modal="true">
      <div className="w-full max-w-md rounded-xl border border-[#243352] bg-[#111A2E] p-6 shadow-2xl">
        <h3 className="text-lg font-semibold text-[#F1F5FB]">{title}</h3>
        <p className="mt-2 text-sm leading-relaxed text-[#94A3B8]">{description}</p>
        <div className="mt-6 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onCancel}
            className="rounded-lg border border-[#243352] px-4 py-2 text-sm font-medium text-[#CBD5E1] transition-colors hover:bg-[#162038] whitespace-nowrap"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className={`rounded-lg px-4 py-2 text-sm font-medium text-white transition-colors whitespace-nowrap ${
              destructive ? "bg-rose-600 hover:bg-rose-500" : "bg-[#7C5CFC] hover:bg-[#6D4CF0]"
            }`}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

export function ToastStack({
  toasts,
  onDismiss,
}: {
  toasts: ToastMessage[];
  onDismiss: (id: string) => void;
}) {
  if (toasts.length === 0) return null;
  return (
    <div className="no-print fixed bottom-5 right-5 z-50 flex w-full max-w-sm flex-col gap-2 px-4 sm:px-0">
      {toasts.map((t) => {
        const style =
          t.kind === "success"
            ? "border-emerald-500/40 bg-[#0F2422] text-emerald-100"
            : t.kind === "error"
              ? "border-rose-500/40 bg-[#26141B] text-rose-100"
              : "border-[#384A70] bg-[#162038] text-[#E6ECF5]";
        const Icon = t.kind === "success" ? CheckCircle2 : t.kind === "error" ? AlertCircle : Info;
        return (
          <div
            key={t.id}
            role="status"
            className={`flex items-start gap-2.5 rounded-lg border px-3.5 py-3 text-sm shadow-xl ${style}`}
          >
            <Icon className="mt-0.5 h-4 w-4 shrink-0" />
            <span className="flex-1 leading-snug">{t.text}</span>
            <button
              type="button"
              onClick={() => onDismiss(t.id)}
              aria-label="Close notification"
              className="shrink-0 opacity-70 hover:opacity-100"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
}

export function CreateProjectModal({
  open,
  defaultMarket,
  onCreate,
  onCancel,
}: {
  open: boolean;
  defaultMarket: string;
  onCreate: (name: string, industry: string, market: string) => void;
  onCancel: () => void;
}) {
  const [name, setName] = React.useState("");
  const [industry, setIndustry] = React.useState("");
  const [market, setMarket] = React.useState(defaultMarket);
  const [error, setError] = React.useState("");

  useEffect(() => {
    if (open) {
      setName("");
      setIndustry("");
      setMarket(defaultMarket);
      setError("");
    }
  }, [open, defaultMarket]);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (name.trim().length < 2) {
      setError("Enter a startup or project name (at least 2 characters).");
      return;
    }
    onCreate(name.trim(), industry.trim(), market.trim());
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4" role="dialog" aria-modal="true">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-md rounded-xl border border-[#243352] bg-[#111A2E] p-6 shadow-2xl"
      >
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-semibold text-[#F1F5FB]">Create Startup Project</h3>
          <button type="button" onClick={onCancel} aria-label="Close modal" className="text-[#94A3B8] hover:text-white">
            <X className="h-5 w-5" />
          </button>
        </div>
        <p className="mt-1.5 text-sm text-[#94A3B8]">
          Projects are saved locally in this browser and can be reopened anytime.
        </p>

        <div className="mt-5 space-y-4">
          <div>
            <FieldLabel htmlFor="new-proj-name" required>
              Startup Name
            </FieldLabel>
            <input
              id="new-proj-name"
              type="text"
              autoFocus
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                setError("");
              }}
              placeholder="e.g. CampusRide, HarvestLink"
              className={inputClassName}
            />
          </div>
          <div>
            <FieldLabel htmlFor="new-proj-industry" hint="Optional">
              Industry or Domain
            </FieldLabel>
            <input
              id="new-proj-industry"
              type="text"
              value={industry}
              onChange={(e) => setIndustry(e.target.value)}
              placeholder="e.g. AgriTech, EdTech, FinTech"
              className={inputClassName}
            />
          </div>
          <div>
            <FieldLabel htmlFor="new-proj-market" hint="Optional">
              Geographic Market
            </FieldLabel>
            <input
              id="new-proj-market"
              type="text"
              value={market}
              onChange={(e) => setMarket(e.target.value)}
              placeholder="e.g. Pakistan, United States, Global"
              className={inputClassName}
            />
          </div>
          {error ? <p className="text-xs text-rose-400">{error}</p> : null}
        </div>

        <div className="mt-6 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onCancel}
            className="rounded-lg border border-[#243352] px-4 py-2 text-sm font-medium text-[#CBD5E1] transition-colors hover:bg-[#162038]"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="rounded-lg bg-[#7C5CFC] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#6D4CF0]"
          >
            Create Project
          </button>
        </div>
      </form>
    </div>
  );
}
