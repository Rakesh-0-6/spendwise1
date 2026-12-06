import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { accounts, transactions, budgets, savingsGoals, recurringPayments, debts, emergencyContributions, categories } from "@/db/schema";
import { eq, and, desc } from "drizzle-orm";
import { requireUser } from "@/lib/auth";
import { num, computeHealth, forecastNextMonth, insightsFromData, monthKey } from "@/lib/finance";

export async function GET(req: NextRequest) {
  const user = await requireUser(req);
  if (!user) return NextResponse.json({ error: "Not authenticated." }, { status: 401 });
  const url = new URL(req.url);
  const range = url.searchParams.get("range") ?? "thisMonth";
  const customFrom = url.searchParams.get("from") ?? "";
  const customTo = url.searchParams.get("to") ?? "";

  try {
    const [accs, txns, bds, goals, recs, dbts, emcs, cats] = await Promise.all([
      db.select().from(accounts).where(eq(accounts.userId, user.id)),
      db.select().from(transactions).where(eq(transactions.userId, user.id)).orderBy(desc(transactions.date)).limit(3000),
      db.select().from(budgets).where(eq(budgets.userId, user.id)),
      db.select().from(savingsGoals).where(eq(savingsGoals.userId, user.id)),
      db.select().from(recurringPayments).where(eq(recurringPayments.userId, user.id)),
      db.select().from(debts).where(eq(debts.userId, user.id)),
      db.select().from(emergencyContributions).where(eq(emergencyContributions.userId, user.id)),
      db.select().from(categories).where(eq(categories.userId, user.id)),
    ]);

    const now = new Date();
    let from = "";
    let to = now.toISOString().slice(0, 10);
    const y = now.getFullYear();
    const m = now.getMonth();
    const pad = (v: number) => String(v).padStart(2, "0");
    if (range === "today") from = to;
    else if (range === "week") { const d = new Date(now); d.setDate(d.getDate() - 6); from = d.toISOString().slice(0, 10); }
    else if (range === "thisMonth") from = `${y}-${pad(m + 1)}-01`;
    else if (range === "lastMonth") { const d = new Date(y, m - 1, 1); from = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-01`; to = new Date(y, m, 0).toISOString().slice(0, 10); }
    else if (range === "last3") { const d = new Date(y, m - 2, 1); from = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-01`; }
    else if (range === "year") from = `${y}-01-01`;
    else if (range === "fy") { const s = m >= 3 ? y : y - 1; from = `${s}-04-01`; to = `${s + 1}-03-31`; }
    else if (range === "custom" && customFrom) { from = customFrom.slice(0, 10); if (customTo) to = customTo.slice(0, 10); }
    else from = `${y}-${pad(m + 1)}-01`;

    const inRange = txns.filter((t) => t.date >= from && t.date <= to);
    const nonTransfer = (list: typeof txns) => list.filter((t) => t.kind !== "transfer");
    const inc = (list: typeof txns) => nonTransfer(list).filter((t) => t.kind === "income").reduce((a, t) => a + num(t.amount), 0);
    const exp = (list: typeof txns) => nonTransfer(list).filter((t) => t.kind === "expense").reduce((a, t) => a + num(t.amount), 0);

    const income = inc(inRange);
    const expenses = exp(inRange);
    const savings = income - expenses;
    const totalIncomeAll = inc(txns);
    const totalExpAll = exp(txns);
    const netWorth = accs.reduce((a, c) => a + num(c.balance), 0) + totalIncomeAll - totalExpAll - accs.reduce((a, c) => a + num(c.balance), 0) + accs.reduce((a, c) => a + num(c.balance), 0);
    // net worth = account balances (live) — they already reflect income/expense deltas, so use them plus outstanding debt negative
    const debtOutstanding = dbts.reduce((a, d) => a + num(d.outstanding), 0);
    const balanceLive = accs.reduce((a, c) => a + num(c.balance), 0);
    const netWorthFinal = balanceLive - debtOutstanding;

    // monthly series last 12 months
    const series: Array<{ key: string; label: string; income: number; expenses: number; savings: number }> = [];
    for (let i = 11; i >= 0; i--) {
      const d = new Date(y, m - i, 1);
      const key = `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
      const list = txns.filter((t) => monthKey(t.date) === key);
      series.push({ key, label: d.toLocaleString("en", { month: "short" }), income: inc(list), expenses: exp(list), savings: inc(list) - exp(list) });
    }
    // weekly pattern (Mon..Sun) from in-range expenses
    const weekly = [0, 0, 0, 0, 0, 0, 0];
    const weeklyCount = [0, 0, 0, 0, 0, 0, 0];
    for (const t of inRange) {
      if (t.kind !== "expense") continue;
      const dow = (new Date(t.date + "T00:00:00").getDay() + 6) % 7;
      weekly[dow] += num(t.amount);
      weeklyCount[dow]++;
    }
    // category split
    const byCat: Record<string, number> = {};
    for (const t of inRange) if (t.kind === "expense") byCat[t.category] = (byCat[t.category] ?? 0) + num(t.amount);
    // savings growth cumulative by month
    let cum = 0;
    const savingsGrowth = series.map((s) => { cum += s.savings; return { key: s.key, label: s.label, cumulative: cum }; });

    // current vs previous month
    const ck = `${y}-${pad(m + 1)}`;
    const pk = monthKey(new Date(y, m - 1, 1));
    const curL = txns.filter((t) => monthKey(t.date) === ck);
    const prevL = txns.filter((t) => monthKey(t.date) === pk);
    const byCatCur: Record<string, number> = {};
    const byCatPrev: Record<string, number> = {};
    for (const t of curL) if (t.kind === "expense") byCatCur[t.category] = (byCatCur[t.category] ?? 0) + num(t.amount);
    for (const t of prevL) if (t.kind === "expense") byCatPrev[t.category] = (byCatPrev[t.category] ?? 0) + num(t.amount);
    const recActive = recs.filter((r) => r.isActive).reduce((a, r) => a + num(r.amount), 0);
    const insights = insightsFromData({ thisMonthExp: exp(curL), lastMonthExp: exp(prevL), byCatThis: byCatCur, byCatLast: byCatPrev, recurringTotal: recActive, totalExp: exp(curL), savingsRate: exp(curL) + inc(curL) > 0 ? (inc(curL) - exp(curL)) / Math.max(1, inc(curL)) : 0 });

    // forecast
    const monthlyExpHist = series.map((s) => s.expenses);
    const forecast = forecastNextMonth(monthlyExpHist);
    const upcomingBills = recs.filter((r) => r.isActive).sort((a, b) => String(a.nextDue).localeCompare(String(b.nextDue))).slice(0, 8);
    const forecastBills = upcomingBills.reduce((a, r) => a + num(r.amount), 0);
    const emiTotal = dbts.reduce((a, d) => a + num(d.emiAmount), 0);

    // health
    const last6 = series.slice(-6);
    const consistency = last6.filter((s) => s.savings > 0).length;
    const avgExp = monthlyExpHist.filter((v) => v > 0).slice(-3);
    const avgExpV = avgExp.length ? avgExp.reduce((a, b) => a + b, 0) / avgExp.length : 0;
    const emergSaved = emcs.reduce((a, c) => a + num(c.amount), 0);
    const emergTarget = num(user.emergencyTarget);
    const emergMonths = avgExpV > 0 ? emergSaved / avgExpV : emergSaved > 0 ? 1 : 0;
    const budgetsHit = bds.length ? bds.filter((b) => { const spent = txns.filter((t) => t.kind === "expense" && monthKey(t.date) === ck && ((b.category ?? "Overall") === "Overall" || t.category === b.category)).reduce((a, t) => a + num(t.amount), 0); return spent <= num(b.amount); }).length / bds.length : 0.7;
    const incomeM = inc(curL) || income || 1;
    const health = computeHealth({ savingsRate: incomeM > 0 ? (inc(curL) - exp(curL)) / incomeM : 0, budgetAdherence: bds.length ? budgetsHit : 0.7, consistencyMonths: consistency, emergencyMonths: emergTarget > 0 ? (emergSaved / Math.max(1, emergTarget)) * 6 : emergMonths, debtLoad: emiTotal / Math.max(1, incomeM), recurringShare: exp(curL) > 0 ? recActive / exp(curL) : 0.2 });
    // neutral-data guard: if almost no data, pin near 50
    const thinData = txns.length < 5;
    const healthFinal = thinData ? { ...health, score: Math.max(45, Math.min(60, health.score)), methodology: health.methodology + " Thin-data mode: score held near 50 until you add more history." } : health;

    // budget utilization
    const budgetUtil = bds.map((b) => {
      const spent = txns.filter((t) => t.kind === "expense" && monthKey(t.date) === ck && ((b.category ?? "Overall") === "Overall" || t.category === b.category)).reduce((a, t) => a + num(t.amount), 0);
      return { id: b.id, name: b.name, category: b.category, amount: num(b.amount), spent, pct: num(b.amount) > 0 ? spent / num(b.amount) : 0 };
    });

    const recent = [...txns].sort((a, b) => String(b.date).localeCompare(String(a.date))).slice(0, 8);
    const savingsGoalsTotal = goals.reduce((a, g) => a + num(g.savedAmount), 0);

    return NextResponse.json({
      range: { from, to },
      totals: { income, expenses, savings, balance: balanceLive, netWorth: netWorthFinal, debtOutstanding, savingsGoalsTotal, monthlySavings: inc(curL) - exp(curL), monthlySpending: exp(curL) },
      series, weekly, weeklyCount, byCat, savingsGrowth,
      compare: { cur: ck, prev: pk, curIncome: inc(curL), curExp: exp(curL), prevIncome: inc(prevL), prevExp: exp(prevL) },
      insights, forecast: { ...forecast, recurringBills: forecastBills, emiTotal, estEndBalance: Math.round(balanceLive + inc(curL) - forecast.estimate) },
      health: healthFinal,
      budgetUtil,
      recent,
      upcomingBills,
      counts: { transactions: txns.length, accounts: accs.length, categories: cats.length },
      meta: { thinData },
    });
  } catch (e) {
    console.error("analytics error", e);
    return NextResponse.json({ error: "Analytics failed." }, { status: 500 });
  }
}
