import type { FinancialInputs } from "../types";

export interface MonthlyProjectionRow {
  month: number;
  label: string;
  customers: number;
  revenue: number;
  variableCosts: number;
  fixedCosts: number;
  totalExpenses: number;
  netProfit: number;
  cumulativeProfit: number;
  cashBalance: number;
}

export interface ScenarioProjection {
  key: "conservative" | "realistic" | "optimistic";
  label: string;
  description: string;
  effectiveGrowthRatePct: number;
  startingCustomers: number;
  effectivePrice: number;
  rows: MonthlyProjectionRow[];
  annualRevenue: number;
  annualExpenses: number;
  annualProfit: number;
  endingCashBalance: number;
  month12Customers: number;
  month12Revenue: number;
  breakEvenCustomersPerMonth: number | null;
  breakEvenMonth: number | null;
  grossMarginPct: number;
  contributionMarginPerCustomer: number;
  runwayMonthsBeforeProfit: number | null;
}

export const CURRENCY_SYMBOLS: Record<string, string> = {
  USD: "$",
  EUR: "€",
  GBP: "£",
  PKR: "Rs ",
  INR: "₹",
  CAD: "CA$",
};

export function formatMoney(amount: number, currency = "USD", compact = false): string {
  const symbol = CURRENCY_SYMBOLS[currency] || "$";
  const abs = Math.abs(amount);
  const sign = amount < 0 ? "-" : "";
  if (compact && abs >= 1_000_000) {
    return `${sign}${symbol}${(abs / 1_000_000).toFixed(2)}M`;
  }
  if (compact && abs >= 10_000) {
    return `${sign}${symbol}${(abs / 1_000).toFixed(1)}k`;
  }
  return `${sign}${symbol}${Math.round(abs).toLocaleString("en-US")}`;
}

export function buildScenarioProjection(
  inputs: FinancialInputs,
  key: "conservative" | "realistic" | "optimistic"
): ScenarioProjection {
  const multipliers = {
    conservative: {
      label: "Conservative",
      description: "0.75× starting customers, 0.5× growth rate, 0.9× price realization",
      custMult: 0.75,
      growthMult: 0.5,
      priceMult: 0.9,
      opexMult: 1.05,
    },
    realistic: {
      label: "Realistic",
      description: "Exact user-provided baseline assumptions",
      custMult: 1.0,
      growthMult: 1.0,
      priceMult: 1.0,
      opexMult: 1.0,
    },
    optimistic: {
      label: "Optimistic",
      description: "1.25× starting customers, 1.4× growth rate, 1.05× price realization",
      custMult: 1.25,
      growthMult: 1.4,
      priceMult: 1.05,
      opexMult: 1.0,
    },
  }[key];

  const startingCustomers = Math.max(1, Math.round(inputs.startingMonthlyCustomers * multipliers.custMult));
  const effectiveGrowthRatePct = Math.max(0, Number((inputs.monthlyGrowthRatePct * multipliers.growthMult).toFixed(2)));
  const effectivePrice = Math.max(0, inputs.pricePerCustomer * multipliers.priceMult);
  const fixedCosts = Math.max(0, inputs.monthlyOperatingExpenses * multipliers.opexMult);
  const varCost = Math.max(0, inputs.variableCostPerCustomer);

  const contributionMargin = effectivePrice - varCost;
  const grossMarginPct = effectivePrice > 0 ? (contributionMargin / effectivePrice) * 100 : 0;
  const breakEvenCustomersPerMonth =
    contributionMargin > 0 ? Math.ceil(fixedCosts / contributionMargin) : null;

  const rows: MonthlyProjectionRow[] = [];
  let cumulativeProfit = 0;
  let cashBalance = inputs.initialInvestment;
  let breakEvenMonth: number | null = null;
  let firstNegativeBurn = 0;

  for (let month = 1; month <= 12; month++) {
    const customers = Math.round(startingCustomers * Math.pow(1 + effectiveGrowthRatePct / 100, month - 1));
    const revenue = Number((customers * effectivePrice).toFixed(2));
    const variableCosts = Number((customers * varCost).toFixed(2));
    const totalExpenses = Number((fixedCosts + variableCosts).toFixed(2));
    const netProfit = Number((revenue - totalExpenses).toFixed(2));
    cumulativeProfit = Number((cumulativeProfit + netProfit).toFixed(2));
    cashBalance = Number((cashBalance + netProfit).toFixed(2));

    if (breakEvenMonth === null && netProfit >= 0) {
      breakEvenMonth = month;
    }
    if (month === 1 && netProfit < 0) {
      firstNegativeBurn = Math.abs(netProfit);
    }

    rows.push({
      month,
      label: `M${month}`,
      customers,
      revenue,
      variableCosts,
      fixedCosts: Number(fixedCosts.toFixed(2)),
      totalExpenses,
      netProfit,
      cumulativeProfit,
      cashBalance,
    });
  }

  const annualRevenue = rows.reduce((sum, r) => sum + r.revenue, 0);
  const annualExpenses = rows.reduce((sum, r) => sum + r.totalExpenses, 0);
  const annualProfit = annualRevenue - annualExpenses;
  const last = rows[rows.length - 1];

  return {
    key,
    label: multipliers.label,
    description: multipliers.description,
    effectiveGrowthRatePct,
    startingCustomers,
    effectivePrice: Number(effectivePrice.toFixed(2)),
    rows,
    annualRevenue: Math.round(annualRevenue),
    annualExpenses: Math.round(annualExpenses),
    annualProfit: Math.round(annualProfit),
    endingCashBalance: Math.round(last.cashBalance),
    month12Customers: last.customers,
    month12Revenue: Math.round(last.revenue),
    breakEvenCustomersPerMonth,
    breakEvenMonth,
    grossMarginPct: Number(grossMarginPct.toFixed(1)),
    contributionMarginPerCustomer: Number(contributionMargin.toFixed(2)),
    runwayMonthsBeforeProfit:
      firstNegativeBurn > 0 && inputs.initialInvestment > 0
        ? Number((inputs.initialInvestment / firstNegativeBurn).toFixed(1))
        : null,
  };
}

export function buildAllScenarios(inputs: FinancialInputs) {
  return {
    conservative: buildScenarioProjection(inputs, "conservative"),
    realistic: buildScenarioProjection(inputs, "realistic"),
    optimistic: buildScenarioProjection(inputs, "optimistic"),
  };
}

export const DEFAULT_FINANCIAL_INPUTS: FinancialInputs = {
  initialInvestment: 15000,
  monthlyOperatingExpenses: 3200,
  pricePerCustomer: 45,
  startingMonthlyCustomers: 30,
  variableCostPerCustomer: 12,
  monthlyGrowthRatePct: 12,
};
