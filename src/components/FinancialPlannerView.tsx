import React from "react";
import {
  Area,
  Bar,
  BarChart,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { AlertTriangle, Check, Copy, Download, Loader2, Plus, Printer, Save, Sparkles, Trash2 } from "lucide-react";
import type { CostItem, FinancialAdviceResult, FinancialInputs, FinancialPlanData, StartupProject } from "../types";
import { aiApi } from "../lib/api";
import {
  buildAllScenarios,
  CURRENCY_SYMBOLS,
  DEFAULT_FINANCIAL_INPUTS,
  formatMoney,
} from "../lib/financialMath";
import { copyText, exportFinancialCsv } from "../lib/exportUtils";
import { ErrorBanner, FieldLabel, inputClassName, Panel, SectionHeader } from "./ui";

const DEFAULT_STARTUP_ITEMS: CostItem[] = [
  { id: "sc_1", label: "Prototype / software setup", amount: 5000 },
  { id: "sc_2", label: "Initial marketing & launch test", amount: 4000 },
  { id: "sc_3", label: "Legal, registration & working reserve", amount: 6000 },
];

const DEFAULT_MONTHLY_ITEMS: CostItem[] = [
  { id: "me_1", label: "Hosting, software & tools", amount: 400 },
  { id: "me_2", label: "Marketing & customer acquisition", amount: 1200 },
  { id: "me_3", label: "Operations, support & admin", amount: 1600 },
];

export function FinancialPlannerView({
  project,
  defaultCurrency,
  onSaveFinancials,
  onNotify,
}: {
  project: StartupProject | null;
  defaultCurrency: "USD" | "EUR" | "GBP" | "PKR" | "INR" | "CAD";
  onSaveFinancials: (plan: Omit<FinancialPlanData, "updatedAt">) => void;
  onNotify: (kind: "success" | "error" | "info", text: string) => void;
}) {
  const [inputs, setInputs] = React.useState<FinancialInputs>(
    project?.financialPlan?.inputs ?? DEFAULT_FINANCIAL_INPUTS
  );
  const [currency, setCurrency] = React.useState<"USD" | "EUR" | "GBP" | "PKR" | "INR" | "CAD">(
    project?.financialPlan?.currency ?? defaultCurrency
  );
  const [startupItems, setStartupItems] = React.useState<CostItem[]>(
    project?.financialPlan?.startupCostItems ?? DEFAULT_STARTUP_ITEMS
  );
  const [monthlyItems, setMonthlyItems] = React.useState<CostItem[]>(
    project?.financialPlan?.monthlyExpenseItems ?? DEFAULT_MONTHLY_ITEMS
  );
  const [activeScenario, setActiveScenario] = React.useState<"conservative" | "realistic" | "optimistic">("realistic");
  const [loadingAdvice, setLoadingAdvice] = React.useState(false);
  const [error, setError] = React.useState("");
  const [copied, setCopied] = React.useState(false);

  React.useEffect(() => {
    setInputs(project?.financialPlan?.inputs ?? DEFAULT_FINANCIAL_INPUTS);
    setCurrency(project?.financialPlan?.currency ?? defaultCurrency);
    setStartupItems(project?.financialPlan?.startupCostItems ?? DEFAULT_STARTUP_ITEMS);
    setMonthlyItems(project?.financialPlan?.monthlyExpenseItems ?? DEFAULT_MONTHLY_ITEMS);
    setError("");
  }, [project?.id, defaultCurrency]);

  const scenarios = React.useMemo(() => buildAllScenarios(inputs), [inputs]);
  const current = scenarios[activeScenario];
  const sym = CURRENCY_SYMBOLS[currency] || "$";
  const startupItemTotal = startupItems.reduce((sum, item) => sum + item.amount, 0);
  const monthlyItemTotal = monthlyItems.reduce((sum, item) => sum + item.amount, 0);
  const negativeUnitMargin = inputs.pricePerCustomer <= inputs.variableCostPerCustomer;

  const scenarioComparisonData = (["conservative", "realistic", "optimistic"] as const).map((key) => ({
    scenario: scenarios[key].label,
    Revenue: scenarios[key].annualRevenue,
    Expenses: scenarios[key].annualExpenses,
    Profit: scenarios[key].annualProfit,
  }));

  const updateField = (key: keyof FinancialInputs, raw: string) => {
    const val = Number(raw);
    setInputs((prev) => ({
      ...prev,
      [key]: Number.isFinite(val) ? Math.max(0, val) : 0,
    }));
  };

  const updateCostItem = (
    setter: React.Dispatch<React.SetStateAction<CostItem[]>>,
    id: string,
    patch: Partial<CostItem>
  ) => {
    setter((prev) => prev.map((item) => (item.id === id ? { ...item, ...patch } : item)));
  };

  const buildPlanPayload = (advice?: FinancialAdviceResult): Omit<FinancialPlanData, "updatedAt"> => ({
    inputs,
    currency,
    startupCostItems: startupItems,
    monthlyExpenseItems: monthlyItems,
    advice: advice ?? project?.financialPlan?.advice,
  });

  const handleRequestAdvice = async () => {
    setLoadingAdvice(true);
    setError("");
    try {
      const summary = {
        conservative: {
          annualRevenue: scenarios.conservative.annualRevenue,
          annualExpenses: scenarios.conservative.annualExpenses,
          annualProfit: scenarios.conservative.annualProfit,
          breakEvenCustomersPerMonth: scenarios.conservative.breakEvenCustomersPerMonth,
          breakEvenMonth: scenarios.conservative.breakEvenMonth,
          grossMarginPct: scenarios.conservative.grossMarginPct,
          endingCashBalance: scenarios.conservative.endingCashBalance,
        },
        realistic: {
          annualRevenue: scenarios.realistic.annualRevenue,
          annualExpenses: scenarios.realistic.annualExpenses,
          annualProfit: scenarios.realistic.annualProfit,
          breakEvenCustomersPerMonth: scenarios.realistic.breakEvenCustomersPerMonth,
          breakEvenMonth: scenarios.realistic.breakEvenMonth,
          grossMarginPct: scenarios.realistic.grossMarginPct,
          endingCashBalance: scenarios.realistic.endingCashBalance,
        },
        optimistic: {
          annualRevenue: scenarios.optimistic.annualRevenue,
          annualExpenses: scenarios.optimistic.annualExpenses,
          annualProfit: scenarios.optimistic.annualProfit,
          breakEvenCustomersPerMonth: scenarios.optimistic.breakEvenCustomersPerMonth,
          breakEvenMonth: scenarios.optimistic.breakEvenMonth,
          grossMarginPct: scenarios.optimistic.grossMarginPct,
          endingCashBalance: scenarios.optimistic.endingCashBalance,
        },
      };
      const advice = await aiApi.interpretFinancials({
        idea: project?.idea,
        currency,
        inputs,
        costBreakdowns: {
          startupCosts: startupItems.map((i) => ({ label: i.label, amount: i.amount })),
          monthlyOperatingExpenses: monthlyItems.map((i) => ({ label: i.label, amount: i.amount })),
        },
        calculatedMetrics: summary,
      });
      onSaveFinancials(buildPlanPayload(advice));
      onNotify("success", "Financial risk review generated from your computed numbers.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to generate financial risk review.");
    } finally {
      setLoadingAdvice(false);
    }
  };

  const handleCopySummary = async () => {
    const text = [
      `Financial Plan — ${project?.name || "Startup"} (${currency})`,
      `Note: Estimates based strictly on user-provided assumptions.`,
      ``,
      `Scenario: ${current.label}`,
      `12-Month Est. Revenue: ${formatMoney(current.annualRevenue, currency)}`,
      `12-Month Est. Expenses: ${formatMoney(current.annualExpenses, currency)}`,
      `12-Month Est. Profit/Loss: ${formatMoney(current.annualProfit, currency)}`,
      `Gross Margin: ${current.grossMarginPct}%`,
      `Break-Even Customers/Mo: ${current.breakEvenCustomersPerMonth ?? "Unreachable"}`,
      `Ending Cash Balance: ${formatMoney(current.endingCashBalance, currency)}`,
    ].join("\n");
    if (await copyText(text)) {
      setCopied(true);
      onNotify("success", "Financial summary copied to clipboard.");
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const handleExportCsv = () => {
    exportFinancialCsv(
      project?.name || "startup",
      { ...buildPlanPayload(), updatedAt: new Date().toISOString() },
      activeScenario,
      currency
    );
    onNotify("success", `Exported ${current.label} monthly ledger (.csv).`);
  };

  const advice = project?.financialPlan?.advice;

  return (
    <div className="space-y-8">
      <SectionHeader
        title="Startup Financial Planner"
        description="Deterministic 12-month projections calculated mathematically from your assumptions. All numbers are estimates for planning purposes — not guaranteed outcomes or verified market data."
        actions={
          <div className="no-print flex flex-wrap items-center gap-2">
            <select
              aria-label="Currency"
              value={currency}
              onChange={(e) => setCurrency(e.target.value as typeof currency)}
              className="rounded-lg border border-[#243352] bg-[#111A2E] px-3 py-2 text-xs font-medium text-[#E6ECF5] focus:border-[#7C5CFC] focus:outline-none"
            >
              <option value="USD">USD ($)</option>
              <option value="EUR">EUR (€)</option>
              <option value="GBP">GBP (£)</option>
              <option value="PKR">PKR (Rs)</option>
              <option value="INR">INR (₹)</option>
              <option value="CAD">CAD (CA$)</option>
            </select>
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
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#243352] bg-[#162038] px-3 py-2 text-xs font-medium text-[#E6ECF5] hover:bg-[#1E2C47] whitespace-nowrap"
            >
              <Download className="h-3.5 w-3.5" />
              <span>CSV</span>
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#243352] bg-[#162038] px-3 py-2 text-xs font-medium text-[#E6ECF5] hover:bg-[#1E2C47] whitespace-nowrap"
            >
              <Printer className="h-3.5 w-3.5" />
              <span>Print</span>
            </button>
            <button
              type="button"
              onClick={() => {
                onSaveFinancials(buildPlanPayload());
                onNotify("success", "Financial plan and currency saved.");
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#243352] bg-[#162038] px-3 py-2 text-xs font-medium text-[#E6ECF5] hover:bg-[#1E2C47] whitespace-nowrap"
            >
              <Save className="h-3.5 w-3.5" />
              <span>Save</span>
            </button>
            <button
              type="button"
              onClick={handleRequestAdvice}
              disabled={loadingAdvice}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#7C5CFC] px-4 py-2 text-xs font-medium text-white hover:bg-[#6D4CF0] disabled:opacity-60 whitespace-nowrap"
            >
              {loadingAdvice ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
              <span>AI Risk Review</span>
            </button>
          </div>
        }
      />

      {error ? <ErrorBanner message={error} onRetry={handleRequestAdvice} onDismiss={() => setError("")} /> : null}

      {/* Editable Core Inputs */}
      <Panel>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-base font-semibold text-white">Model Assumptions</h2>
          <span className="text-xs text-[#64748B]">Updates all projections instantly</span>
        </div>
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <FieldLabel htmlFor="fin-init">Initial Investment Budget ({sym.trim()})</FieldLabel>
            <input
              id="fin-init"
              type="number"
              min={0}
              step={100}
              value={inputs.initialInvestment}
              onChange={(e) => updateField("initialInvestment", e.target.value)}
              className={`${inputClassName} font-mono tabular-nums`}
            />
          </div>
          <div>
            <FieldLabel htmlFor="fin-opex">Monthly Operating Expenses ({sym.trim()})</FieldLabel>
            <input
              id="fin-opex"
              type="number"
              min={0}
              step={50}
              value={inputs.monthlyOperatingExpenses}
              onChange={(e) => updateField("monthlyOperatingExpenses", e.target.value)}
              className={`${inputClassName} font-mono tabular-nums`}
            />
          </div>
          <div>
            <FieldLabel htmlFor="fin-price">Price per Customer / Month ({sym.trim()})</FieldLabel>
            <input
              id="fin-price"
              type="number"
              min={0}
              step={1}
              value={inputs.pricePerCustomer}
              onChange={(e) => updateField("pricePerCustomer", e.target.value)}
              className={`${inputClassName} font-mono tabular-nums`}
            />
          </div>
          <div>
            <FieldLabel htmlFor="fin-cust">Starting Monthly Customers</FieldLabel>
            <input
              id="fin-cust"
              type="number"
              min={0}
              step={1}
              value={inputs.startingMonthlyCustomers}
              onChange={(e) => updateField("startingMonthlyCustomers", e.target.value)}
              className={`${inputClassName} font-mono tabular-nums`}
            />
          </div>
          <div>
            <FieldLabel htmlFor="fin-var">Variable Cost per Customer ({sym.trim()})</FieldLabel>
            <input
              id="fin-var"
              type="number"
              min={0}
              step={1}
              value={inputs.variableCostPerCustomer}
              onChange={(e) => updateField("variableCostPerCustomer", e.target.value)}
              className={`${inputClassName} font-mono tabular-nums`}
            />
          </div>
          <div>
            <FieldLabel htmlFor="fin-growth">Expected Monthly Growth Rate (%)</FieldLabel>
            <input
              id="fin-growth"
              type="number"
              min={0}
              max={200}
              step={0.5}
              value={inputs.monthlyGrowthRatePct}
              onChange={(e) => updateField("monthlyGrowthRatePct", e.target.value)}
              className={`${inputClassName} font-mono tabular-nums`}
            />
          </div>
        </div>

        {negativeUnitMargin ? (
          <div className="mt-4 flex items-start gap-2.5 rounded-lg border border-amber-500/40 bg-amber-950/25 p-3 text-xs text-amber-200">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
            <span>
              Your price per customer ({formatMoney(inputs.pricePerCustomer, currency)}) does not exceed your variable cost ({formatMoney(inputs.variableCostPerCustomer, currency)}). Break-even is mathematically unreachable until unit price increases or variable cost drops.
            </span>
          </div>
        ) : null}
      </Panel>

      {/* Itemized Startup Costs & Monthly Expense Breakdown */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Panel>
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-white">Estimated Startup Costs Breakdown</h2>
              <p className="text-xs text-[#64748B] font-mono tabular-nums">
                Itemized sum: {formatMoney(startupItemTotal, currency)}
              </p>
            </div>
            <div className="no-print flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setInputs((prev) => ({ ...prev, initialInvestment: startupItemTotal }));
                  onNotify("info", `Applied ${formatMoney(startupItemTotal, currency)} to Initial Investment.`);
                }}
                className="rounded-lg border border-[#243352] px-2.5 py-1 text-[11px] font-medium text-[#22B8CF] hover:bg-[#162038]"
              >
                Use Total
              </button>
              <button
                type="button"
                onClick={() =>
                  setStartupItems((prev) => [...prev, { id: `sc_${Date.now()}`, label: "New item", amount: 0 }])
                }
                aria-label="Add startup cost item"
                className="rounded-lg border border-[#243352] p-1 text-[#CBD5E1] hover:bg-[#162038]"
              >
                <Plus className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
          <div className="mt-4 space-y-2.5">
            {startupItems.map((item) => (
              <div key={item.id} className="flex items-center gap-2">
                <input
                  type="text"
                  aria-label="Startup cost label"
                  value={item.label}
                  onChange={(e) => updateCostItem(setStartupItems, item.id, { label: e.target.value })}
                  className={`${inputClassName} py-1.5 text-xs flex-1`}
                />
                <input
                  type="number"
                  min={0}
                  aria-label="Startup cost amount"
                  value={item.amount}
                  onChange={(e) =>
                    updateCostItem(setStartupItems, item.id, { amount: Math.max(0, Number(e.target.value) || 0) })
                  }
                  className={`${inputClassName} py-1.5 text-xs font-mono tabular-nums w-28 text-right`}
                />
                <button
                  type="button"
                  onClick={() => setStartupItems((prev) => prev.filter((x) => x.id !== item.id))}
                  aria-label="Remove startup cost item"
                  className="no-print rounded p-1.5 text-[#64748B] hover:text-rose-300"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        </Panel>

        <Panel>
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-white">Monthly Expense Breakdown</h2>
              <p className="text-xs text-[#64748B] font-mono tabular-nums">
                Itemized sum: {formatMoney(monthlyItemTotal, currency)} / mo
              </p>
            </div>
            <div className="no-print flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setInputs((prev) => ({ ...prev, monthlyOperatingExpenses: monthlyItemTotal }));
                  onNotify("info", `Applied ${formatMoney(monthlyItemTotal, currency)}/mo to Monthly OpEx.`);
                }}
                className="rounded-lg border border-[#243352] px-2.5 py-1 text-[11px] font-medium text-[#22B8CF] hover:bg-[#162038]"
              >
                Use Total
              </button>
              <button
                type="button"
                onClick={() =>
                  setMonthlyItems((prev) => [...prev, { id: `me_${Date.now()}`, label: "New expense", amount: 0 }])
                }
                aria-label="Add monthly expense item"
                className="rounded-lg border border-[#243352] p-1 text-[#CBD5E1] hover:bg-[#162038]"
              >
                <Plus className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
          <div className="mt-4 space-y-2.5">
            {monthlyItems.map((item) => (
              <div key={item.id} className="flex items-center gap-2">
                <input
                  type="text"
                  aria-label="Monthly expense label"
                  value={item.label}
                  onChange={(e) => updateCostItem(setMonthlyItems, item.id, { label: e.target.value })}
                  className={`${inputClassName} py-1.5 text-xs flex-1`}
                />
                <input
                  type="number"
                  min={0}
                  aria-label="Monthly expense amount"
                  value={item.amount}
                  onChange={(e) =>
                    updateCostItem(setMonthlyItems, item.id, { amount: Math.max(0, Number(e.target.value) || 0) })
                  }
                  className={`${inputClassName} py-1.5 text-xs font-mono tabular-nums w-28 text-right`}
                />
                <button
                  type="button"
                  onClick={() => setMonthlyItems((prev) => prev.filter((x) => x.id !== item.id))}
                  aria-label="Remove monthly expense item"
                  className="no-print rounded p-1.5 text-[#64748B] hover:text-rose-300"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        </Panel>
      </div>

      {/* Scenario Switcher */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center rounded-lg border border-[#243352] bg-[#0E1629] p-1 w-fit">
          {(["conservative", "realistic", "optimistic"] as const).map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => setActiveScenario(key)}
              className={`rounded-md px-4 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                activeScenario === key ? "bg-[#7C5CFC] text-white" : "text-[#94A3B8] hover:text-white"
              }`}
            >
              {scenarios[key].label}
            </button>
          ))}
        </div>
        <p className="text-xs text-[#94A3B8]">{current.description}</p>
      </div>

      {/* KPI Metrics Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Panel>
          <p className="text-xs text-[#94A3B8]">12-Month Est. Revenue</p>
          <p className="mt-2 font-mono text-2xl font-semibold text-white tabular-nums">
            {formatMoney(current.annualRevenue, currency)}
          </p>
          <p className="mt-1 text-xs text-[#64748B] tabular-nums">
            Month 12: {formatMoney(current.month12Revenue, currency)} ({current.month12Customers} customers)
          </p>
        </Panel>
        <Panel>
          <p className="text-xs text-[#94A3B8]">12-Month Est. Expenses</p>
          <p className="mt-2 font-mono text-2xl font-semibold text-white tabular-nums">
            {formatMoney(current.annualExpenses, currency)}
          </p>
          <p className="mt-1 text-xs text-[#64748B] tabular-nums">
            Gross margin: {current.grossMarginPct}% · Contribution: {formatMoney(current.contributionMarginPerCustomer, currency)}/cust
          </p>
        </Panel>
        <Panel>
          <p className="text-xs text-[#94A3B8]">12-Month Est. Profit / Loss</p>
          <p
            className={`mt-2 font-mono text-2xl font-semibold tabular-nums ${
              current.annualProfit >= 0 ? "text-emerald-300" : "text-rose-300"
            }`}
          >
            {formatMoney(current.annualProfit, currency)}
          </p>
          <p className="mt-1 text-xs text-[#64748B] tabular-nums">
            Ending cash: {formatMoney(current.endingCashBalance, currency)}
          </p>
        </Panel>
        <Panel>
          <p className="text-xs text-[#94A3B8]">Break-Even Target</p>
          <p className="mt-2 font-mono text-2xl font-semibold text-[#22B8CF] tabular-nums">
            {current.breakEvenCustomersPerMonth !== null
              ? `${current.breakEvenCustomersPerMonth} cust/mo`
              : "Unreachable"}
          </p>
          <p className="mt-1 text-xs text-[#64748B]">
            {current.breakEvenMonth
              ? `Monthly break-even at Month ${current.breakEvenMonth}`
              : current.runwayMonthsBeforeProfit
                ? `Est. initial runway: ${current.runwayMonthsBeforeProfit} mo`
                : "Not reached within 12 months"}
          </p>
        </Panel>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Panel className="lg:col-span-2">
          <h2 className="text-base font-semibold text-white">
            12-Month Revenue, Expenses &amp; Net Profit ({current.label})
          </h2>
          <div className="mt-4 h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={current.rows} margin={{ top: 10, right: 16, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1E2C47" />
                <XAxis dataKey="label" tick={{ fill: "#94A3B8", fontSize: 11 }} stroke="#243352" />
                <YAxis
                  tickFormatter={(v) => formatMoney(Number(v), currency, true)}
                  tick={{ fill: "#94A3B8", fontSize: 11 }}
                  stroke="#243352"
                />
                <Tooltip
                  formatter={(value) => formatMoney(Number(value), currency)}
                  contentStyle={{
                    backgroundColor: "#0E1629",
                    border: "1px solid #243352",
                    borderRadius: "8px",
                    fontSize: "12px",
                  }}
                />
                <Legend wrapperStyle={{ fontSize: "12px" }} />
                <Area type="monotone" dataKey="revenue" name="Revenue" fill="#22B8CF" fillOpacity={0.18} stroke="#22B8CF" strokeWidth={2} />
                <Line type="monotone" dataKey="totalExpenses" name="Total Expenses" stroke="#F59E0B" strokeWidth={2} dot={false} />
                <Line type="monotone" dataKey="netProfit" name="Net Profit" stroke="#7C5CFC" strokeWidth={2.5} dot={{ r: 2.5 }} />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </Panel>

        <Panel>
          <h2 className="text-base font-semibold text-white">Scenario Comparison (12-Mo)</h2>
          <div className="mt-4 h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={scenarioComparisonData} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1E2C47" />
                <XAxis dataKey="scenario" tick={{ fill: "#94A3B8", fontSize: 11 }} stroke="#243352" />
                <YAxis
                  tickFormatter={(v) => formatMoney(Number(v), currency, true)}
                  tick={{ fill: "#94A3B8", fontSize: 11 }}
                  stroke="#243352"
                />
                <Tooltip
                  formatter={(value) => formatMoney(Number(value), currency)}
                  contentStyle={{
                    backgroundColor: "#0E1629",
                    border: "1px solid #243352",
                    borderRadius: "8px",
                    fontSize: "12px",
                  }}
                />
                <Legend wrapperStyle={{ fontSize: "12px" }} />
                <Bar dataKey="Revenue" fill="#22B8CF" radius={[4, 4, 0, 0]} />
                <Bar dataKey="Profit" fill="#7C5CFC" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Panel>
      </div>

      {/* Monthly breakdown table */}
      <Panel>
        <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
          <h2 className="text-base font-semibold text-white">Monthly Projection Ledger ({current.label})</h2>
          <span className="text-xs text-[#64748B]">Estimates based strictly on user-provided assumptions</span>
        </div>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[720px] text-left text-xs">
            <thead>
              <tr className="border-b border-[#243352] font-medium text-[#94A3B8]">
                <th className="py-2.5 pr-3">Month</th>
                <th className="py-2.5 pr-3 text-right">Customers</th>
                <th className="py-2.5 pr-3 text-right">Revenue</th>
                <th className="py-2.5 pr-3 text-right">Fixed Costs</th>
                <th className="py-2.5 pr-3 text-right">Variable Costs</th>
                <th className="py-2.5 pr-3 text-right">Net Profit</th>
                <th className="py-2.5 text-right">Cash Balance</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1E2C47] font-mono tabular-nums">
              {current.rows.map((r) => (
                <tr key={r.month} className="hover:bg-[#162038]/40">
                  <td className="py-2.5 pr-3 font-sans text-[#E6ECF5]">Month {r.month}</td>
                  <td className="py-2.5 pr-3 text-right text-[#CBD5E1]">{r.customers}</td>
                  <td className="py-2.5 pr-3 text-right text-[#22B8CF]">{formatMoney(r.revenue, currency)}</td>
                  <td className="py-2.5 pr-3 text-right text-[#94A3B8]">{formatMoney(r.fixedCosts, currency)}</td>
                  <td className="py-2.5 pr-3 text-right text-[#94A3B8]">{formatMoney(r.variableCosts, currency)}</td>
                  <td className={`py-2.5 pr-3 text-right ${r.netProfit >= 0 ? "text-emerald-300" : "text-rose-300"}`}>
                    {formatMoney(r.netProfit, currency)}
                  </td>
                  <td className={`py-2.5 text-right ${r.cashBalance >= 0 ? "text-[#E6ECF5]" : "text-rose-300"}`}>
                    {formatMoney(r.cashBalance, currency)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>

      {/* AI Risk Review */}
      {advice ? (
        <Panel>
          <h2 className="text-base font-semibold text-white">AI Financial Risk &amp; Unit Economics Review</h2>
          <p className="mt-2 text-sm leading-relaxed text-[#CBD5E1]">{advice.overallAssessment}</p>

          <div className="mt-5 grid grid-cols-1 gap-6 md:grid-cols-2">
            <div>
              <h3 className="text-xs font-semibold text-[#22B8CF]">Unit Economics Observations</h3>
              <ul className="mt-2 space-y-1.5 text-sm text-[#CBD5E1]">
                {advice.unitEconomicsObservations.map((o, i) => (
                  <li key={i}>• {o}</li>
                ))}
              </ul>
              <h3 className="mt-4 text-xs font-semibold text-[#A78BFA]">Break-Even Realism</h3>
              <ul className="mt-2 space-y-1.5 text-sm text-[#CBD5E1]">
                {advice.breakEvenObservations.map((o, i) => (
                  <li key={i}>• {o}</li>
                ))}
              </ul>
            </div>

            <div>
              <h3 className="text-xs font-semibold text-rose-300">Key Financial Risks</h3>
              <div className="mt-2 space-y-3">
                {advice.riskObservations.map((r, i) => (
                  <div key={i} className="border-t border-[#1E2C47] pt-2.5 first:border-t-0 first:pt-0">
                    <p className="text-sm font-medium text-white">
                      {r.title}{" "}
                      <span
                        className={`text-xs font-normal ${
                          r.severity === "high"
                            ? "text-rose-300"
                            : r.severity === "medium"
                              ? "text-amber-300"
                              : "text-emerald-300"
                        }`}
                      >
                        · {r.severity} risk
                      </span>
                    </p>
                    <p className="mt-0.5 text-xs leading-relaxed text-[#94A3B8]">{r.detail}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="mt-5 border-t border-[#1E2C47] pt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
            <div>
              <h3 className="text-xs font-semibold text-emerald-300">Actionable Recommendations</h3>
              <ul className="mt-2 space-y-1 text-xs leading-relaxed text-[#CBD5E1]">
                {advice.actionableRecommendations.map((a, i) => (
                  <li key={i}>• {a}</li>
                ))}
              </ul>
            </div>
            <div>
              <h3 className="text-xs font-semibold text-amber-300">Assumptions to Verify</h3>
              <ul className="mt-2 space-y-1 text-xs leading-relaxed text-[#94A3B8]">
                {advice.assumptionsToVerify.map((a, i) => (
                  <li key={i}>• {a}</li>
                ))}
              </ul>
            </div>
          </div>
        </Panel>
      ) : null}
    </div>
  );
}
