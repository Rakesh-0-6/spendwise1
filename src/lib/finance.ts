export const DEFAULT_CATEGORIES = [
  { name: "Food & Dining", kind: "expense", icon: "🍛", color: "#f59e0b" },
  { name: "Shopping", kind: "expense", icon: "🛍️", color: "#ec4899" },
  { name: "Transportation", kind: "expense", icon: "🛵", color: "#3b82f6" },
  { name: "Housing & Rent", kind: "expense", icon: "🏠", color: "#8b5cf6" },
  { name: "Electricity & Utilities", kind: "expense", icon: "💡", color: "#eab308" },
  { name: "Healthcare", kind: "expense", icon: "🏥", color: "#ef4444" },
  { name: "Education", kind: "expense", icon: "📚", color: "#0ea5e9" },
  { name: "Entertainment", kind: "expense", icon: "🎬", color: "#a855f7" },
  { name: "Travel", kind: "expense", icon: "✈️", color: "#14b8a6" },
  { name: "Investments", kind: "expense", icon: "📈", color: "#10b981" },
  { name: "Savings", kind: "expense", icon: "🐖", color: "#22c55e" },
  { name: "Salary", kind: "income", icon: "💼", color: "#10b981" },
  { name: "Freelance", kind: "income", icon: "💻", color: "#06b6d4" },
  { name: "Business", kind: "income", icon: "🏪", color: "#6366f1" },
  { name: "Other", kind: "expense", icon: "📦", color: "#64748b" },
  { name: "Other Income", kind: "income", icon: "➕", color: "#64748b" },
];

export const PAYMENT_METHODS = ["Cash", "UPI", "Debit Card", "Credit Card", "Bank Transfer", "Wallet"];

export function inr(n: number | string | null | undefined): string {
  const v = Number(n ?? 0);
  if (!isFinite(v)) return "₹0";
  return "₹" + v.toLocaleString("en-IN", { maximumFractionDigits: 2, minimumFractionDigits: v % 1 === 0 ? 0 : 2 });
}

export function inrShort(n: number): string {
  const abs = Math.abs(n);
  if (abs >= 1e7) return `₹${(n / 1e7).toFixed(2)} Cr`;
  if (abs >= 1e5) return `₹${(n / 1e5).toFixed(2)} L`;
  if (abs >= 1e3) return `₹${(n / 1e3).toFixed(1)}K`;
  return inr(n);
}

export function num(v: unknown): number {
  const n = Number(v ?? 0);
  return isFinite(n) ? n : 0;
}

export function monthKey(d: Date | string): string {
  const dt = new Date(d);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}`;
}

export function startOfDay(d: Date): Date {
  const c = new Date(d);
  c.setHours(0, 0, 0, 0);
  return c;
}

export function addMonths(dateStr: string, n: number): string {
  const d = new Date(dateStr + "T00:00:00");
  d.setMonth(d.getMonth() + n);
  return d.toISOString().slice(0, 10);
}

export function nextDueDate(current: string, freq: string): string {
  const d = new Date(current + "T00:00:00");
  if (freq === "weekly") d.setDate(d.getDate() + 7);
  else if (freq === "yearly") d.setFullYear(d.getFullYear() + 1);
  else if (freq === "quarterly") d.setMonth(d.getMonth() + 3);
  else d.setMonth(d.getMonth() + 1);
  return d.toISOString().slice(0, 10);
}

export function fyRange(date = new Date()): { start: string; end: string; label: string } {
  const y = date.getFullYear();
  const m = date.getMonth();
  const fyStartYear = m >= 3 ? y : y - 1;
  return {
    start: `${fyStartYear}-04-01`,
    end: `${fyStartYear + 1}-03-31`,
    label: `FY ${fyStartYear}-${String(fyStartYear + 1).slice(2)}`,
  };
}

// New-regime FY 2025-26 slabs (simplified): 0-4L nil, 4-8L 5%, 8-12L 10%, 12-16L 15%, 16-20L 20%, 20-24L 25%, >24L 30%. Rebate up to 12L taxable.
export function estimateTaxNewRegime(annualIncome: number): { tax: number; slab: string; effective: number; note: string } {
  const slabs: Array<[number, number]> = [
    [400000, 0],
    [800000, 0.05],
    [1200000, 0.1],
    [1600000, 0.15],
    [2000000, 0.2],
    [2400000, 0.25],
    [Infinity, 0.3],
  ];
  let tax = 0;
  let prev = 0;
  for (const [limit, rate] of slabs) {
    if (annualIncome <= prev) break;
    const taxable = Math.min(annualIncome, limit) - prev;
    tax += taxable * rate;
    prev = limit;
  }
  if (annualIncome <= 1200000) tax = 0; // rebate 87A
  const cess = tax * 0.04;
  const total = Math.round(tax + cess);
  return {
    tax: total,
    slab: "New regime FY 2025-26",
    effective: annualIncome > 0 ? (total / annualIncome) * 100 : 0,
    note: annualIncome <= 1200000 ? "Rebate u/s 87A: zero tax up to ₹12L (new regime)." : "Includes 4% health & education cess. Estimate only — not tax advice.",
  };
}

export type TxnLike = { kind: string; amount: string | number; date: string; category: string };

export function computeHealth(parts: {
  savingsRate: number;
  budgetAdherence: number; // 0..1 (1 = all within budget)
  consistencyMonths: number; // months with savings>0 in last 6
  emergencyMonths: number; // months of expenses covered
  debtLoad: number; // 0..1 emi/income
  recurringShare: number; // 0..1 recurring/expenses
}): { score: number; bands: Array<{ label: string; score: number; tip: string }>; methodology: string } {
  const clamp = (v: number) => Math.max(0, Math.min(100, Math.round(v)));
  const savingsScore = parts.savingsRate >= 0.2 ? 100 : parts.savingsRate >= 0.1 ? 75 : parts.savingsRate > 0 ? 50 : parts.savingsRate === 0 ? 30 : 15;
  const budgetScore = clamp(parts.budgetAdherence * 100);
  const consistScore = clamp((parts.consistencyMonths / 6) * 100);
  const emergScore = parts.emergencyMonths >= 6 ? 100 : parts.emergencyMonths >= 3 ? 75 : parts.emergencyMonths >= 1 ? 50 : parts.emergencyMonths > 0 ? 30 : 10;
  const debtScore = parts.debtLoad <= 0.2 ? 100 : parts.debtLoad <= 0.35 ? 70 : parts.debtLoad <= 0.5 ? 45 : 20;
  const recurScore = parts.recurringShare <= 0.4 ? 90 : parts.recurringShare <= 0.6 ? 65 : 40;
  const score = Math.round(savingsScore * 0.25 + budgetScore * 0.2 + consistScore * 0.15 + emergScore * 0.15 + debtScore * 0.15 + recurScore * 0.1);
  return {
    score,
    bands: [
      { label: "Saving consistency", score: savingsScore, tip: savingsScore < 75 ? "Aim to save ≥20% of income; automate a transfer on salary day." : "Great saving discipline — keep automating it." },
      { label: "Budget management", score: budgetScore, tip: budgetScore < 70 ? "Review over-budget categories and set realistic caps." : "Budgets under control." },
      { label: "Saving regularity", score: consistScore, tip: consistScore < 60 ? "Save something every month, even small, to build streaks." : "Consistent saver." },
      { label: "Emergency fund", score: emergScore, tip: emergScore < 75 ? "Build 3–6 months of expenses in a separate fund." : "Solid safety buffer." },
      { label: "Debt load", score: debtScore, tip: debtScore < 70 ? "Keep total EMIs under 35% of income; prepay high-interest loans first." : "Healthy debt levels." },
      { label: "Recurring burden", score: recurScore, tip: recurScore < 65 ? "Audit subscriptions — cancel duplicates and unused plans." : "Recurring costs look balanced." },
    ],
    methodology:
      "Score = 25% savings rate + 20% budget adherence + 15% monthly saving consistency (last 6 mo) + 15% emergency cover + 15% debt load + 10% recurring share. New users with little data start near 50 (neutral) — thin data is never scored as poor.",
  };
}

export function forecastNextMonth(monthlyExpenses: number[]): { estimate: number; low: number; high: number; assumption: string } {
  if (!monthlyExpenses.length) return { estimate: 0, low: 0, high: 0, assumption: "No history yet — add transactions to enable forecasting." };
  const last3 = monthlyExpenses.slice(-3);
  const avg = last3.reduce((a, b) => a + b, 0) / last3.length;
  const dev = Math.sqrt(last3.reduce((a, b) => a + (b - avg) ** 2, 0) / last3.length);
  return {
    estimate: Math.round(avg),
    low: Math.round(Math.max(0, avg - dev)),
    high: Math.round(avg + dev),
    assumption: `3-month moving average of actual spends (n=${last3.length}). Estimates only; festivals, travel or EMIs can shift actuals.`,
  };
}

export function insightsFromData(args: {
  thisMonthExp: number;
  lastMonthExp: number;
  byCatThis: Record<string, number>;
  byCatLast: Record<string, number>;
  recurringTotal: number;
  totalExp: number;
  savingsRate: number;
}): string[] {
  const out: string[] = [];
  const { thisMonthExp, lastMonthExp } = args;
  if (lastMonthExp > 0) {
    const pct = ((thisMonthExp - lastMonthExp) / lastMonthExp) * 100;
    if (Math.abs(pct) >= 3)
      out.push(
        pct > 0
          ? `You spent ${pct.toFixed(0)}% more this month (${inr(thisMonthExp)}) vs last month (${inr(lastMonthExp)}).`
          : `Nice — you spent ${Math.abs(pct).toFixed(0)}% less this month vs last month, saving ${inr(lastMonthExp - thisMonthExp)}.`
      );
  }
  const sorted = Object.entries(args.byCatThis).sort((a, b) => b[1] - a[1]);
  if (sorted.length >= 3) out.push(`Your top categories: ${sorted[0][0]} (${inr(sorted[0][1])}), ${sorted[1][0]} (${inr(sorted[1][1])}), ${sorted[2][0]} (${inr(sorted[2][1])}).`);
  else if (sorted.length) out.push(`Your biggest category is ${sorted[0][0]} at ${inr(sorted[0][1])} this month.`);
  for (const [cat, amt] of sorted.slice(0, 4)) {
    const prev = args.byCatLast[cat] ?? 0;
    if (prev > 0) {
      const pct = ((amt - prev) / prev) * 100;
      if (pct >= 15) out.push(`⚠️ ${cat} is up ${pct.toFixed(0)}% vs last month (${inr(prev)} → ${inr(amt)}).`);
    }
  }
  if (sorted.length) {
    const [topCat, topAmt] = sorted[0];
    const cut = Math.round(topAmt * 0.1);
    if (cut > 0) out.push(`Trimming ${topCat} by 10% (~${inr(cut)}/mo) could add ~${inr(cut * 12)} to yearly savings.`);
  }
  if (args.totalExp > 0) {
    const share = (args.recurringTotal / args.totalExp) * 100;
    if (share >= 40) out.push(`Recurring bills are ${share.toFixed(0)}% of spending — audit subscriptions for unused plans.`);
  }
  if (args.savingsRate < 0.1 && args.totalExp > 0) out.push(`Savings rate is below 10%. Try a pay-yourself-first auto-transfer on salary day.`);
  else if (args.savingsRate >= 0.2) out.push(`Excellent — you're saving ${Math.round(args.savingsRate * 100)}% of income. Consider moving surplus to an emergency fund or SIP.`);
  if (!out.length) out.push("Add more transactions to unlock sharper insights — every entry makes advice more accurate.");
  return out.slice(0, 8);
}

export function csvEscape(v: unknown): string {
  const s = String(v ?? "");
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function sanitizeFileName(s: string): string {
  return s.replace(/[^a-zA-Z0-9-_]+/g, "-").slice(0, 60) || "file";
}
