"use client";

import { useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion, useReducedMotion, useScroll, useTransform } from "framer-motion";
import {
  ArrowDownLeft, ArrowRight, ArrowUpRight, CalendarDays, ChevronLeft, ChevronRight, CircleGauge,
  Landmark, Plus, ShieldCheck, Target, WalletCards,
} from "lucide-react";
import { useFinance } from "@/context/FinanceContext";
import {
  accountBalance, budgetAllowance, budgetSpent, calculateTotals, filterByRange, formatDate, getPeriodRange,
  goalProgress, goalSaved, money, monthlySeries, netWorth, percentChange, previousRange,
} from "@/lib/finance";
import type { Transaction } from "@/lib/finance-types";
import { CashFlowChart } from "../shared/Charts";
import { Button, CategoryDot, Disclosure, EmptyState, ProgressBar, Segmented, StatCard } from "../shared/ui";

type View = "month" | "quarter" | "year";

export default function Dashboard({ openTransaction }: { openTransaction: (transaction?: Transaction) => void }) {
  const { state } = useFinance();
  const router = useRouter();
  const [view, setView] = useState<View>("month");
  const [anchor, setAnchor] = useState(() => new Date());
  const heroRef = useRef<HTMLElement>(null);
  const reduceMotion = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: heroRef, offset: ["start start", "end start"] });
  const visualY = useTransform(scrollYProgress, [0, 1], [0, reduceMotion ? 0 : 100]);
  const visualScale = useTransform(scrollYProgress, [0, 1], [1, reduceMotion ? 1 : 0.9]);
  const visualRotate = useTransform(scrollYProgress, [0, 1], [0, reduceMotion ? 0 : -3]);
  const copyOpacity = useTransform(scrollYProgress, [0, 0.75], [1, reduceMotion ? 1 : 0.25]);
  const range = useMemo(() => getPeriodRange(view, anchor), [view, anchor]);
  const previous = useMemo(() => previousRange(range), [range]);
  const current = useMemo(() => filterByRange(state.transactions, range), [state.transactions, range]);
  const totals = useMemo(() => calculateTotals(current), [current]);
  const previousTotals = useMemo(() => calculateTotals(filterByRange(state.transactions, previous)), [state.transactions, previous]);
  const series = useMemo(() => monthlySeries(state, view === "year" ? 12 : 6, anchor), [state, view, anchor]);
  const balance = netWorth(state);
  const savings = state.goals.reduce((sum, goal) => sum + goalSaved(goal), 0);
  const monthRange = getPeriodRange("month", new Date());
  const monthExpenses = calculateTotals(filterByRange(state.transactions, monthRange)).expenses;
  const budgetRemaining = state.preferences.monthlyBudget - monthExpenses;
  const overallPercent = state.preferences.monthlyBudget > 0 ? (monthExpenses / state.preferences.monthlyBudget) * 100 : 0;
  const totalDebt = state.debts.reduce((sum, debt) => sum + debt.outstanding, 0);
  const essentialCoverage = state.preferences.essentialExpenses > 0 ? state.preferences.emergencySavings / state.preferences.essentialExpenses : 0;
  const upcoming = [...state.bills].filter((bill) => bill.active).sort((a, b) => a.nextDueDate.localeCompare(b.nextDueDate)).slice(0, 5);
  const recent = [...state.transactions].sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt)).slice(0, 6);
  const firstName = state.preferences.displayName.split(" ")[0] || "there";
  const shiftAnchor = (amount: number) => setAnchor((currentAnchor) => new Date(currentAnchor.getFullYear(), currentAnchor.getMonth() + amount * (view === "month" ? 1 : view === "quarter" ? 3 : 12), 1));

  return <div className="dashboard-page">
    <section className="dashboard-hero" ref={heroRef}>
      <div className="hero-ambient" /><div className="hero-grid" />
      <motion.div className="dashboard-hero-copy" style={{ opacity: copyOpacity }}>
        <motion.div className="hero-greeting" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.55 }}><span className="live-dot" />Your financial position · {range.label}</motion.div>
        <div className="hero-title-mask"><motion.h1 initial={{ y: "110%" }} animate={{ y: 0 }} transition={{ duration: 0.75, ease: [0.22, 1, 0.36, 1] }}>Good to see you, {firstName}.<br /><em>Your money, in focus.</em></motion.h1></div>
        <motion.p initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.25 }}>Understand your money. Make smarter decisions. Every figure below is calculated from your tracked workspace.</motion.p>
        <motion.div className="hero-balance" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3, duration: 0.6 }}><span>Total balance across manual accounts</span><strong>{money(balance, state.preferences.currency)}</strong><small className={totals.net >= 0 ? "positive" : "negative"}>{totals.net >= 0 ? <ArrowUpRight size={14} /> : <ArrowDownLeft size={14} />}{money(Math.abs(totals.net), state.preferences.currency)} net cash flow in {range.label}</small></motion.div>
        <motion.div className="hero-actions" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.48 }}><Button variant="primary" onClick={() => openTransaction()}><Plus size={16} />Add transaction</Button><Link className="button button-secondary" href="/analytics">Explore analytics<ArrowRight size={15} /></Link></motion.div>
      </motion.div>
      <motion.div className="hero-financial-visual" style={{ y: visualY, scale: visualScale, rotate: visualRotate }} initial={{ opacity: 0, x: 50 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.18, duration: 0.8, ease: [0.22, 1, 0.36, 1] }}>
        <div className="visual-topline"><div><span>Cash-flow trajectory</span><small>Six-month recorded activity</small></div><span className="premium-label">LIVE WORKSPACE</span></div>
        <CashFlowChart data={series.slice(-6)} currency={state.preferences.currency} height={250} />
        <div className="visual-metrics"><div><span>Income</span><strong className="positive">+{money(totals.income, state.preferences.currency)}</strong></div><div><span>Expenses</span><strong>−{money(totals.expenses, state.preferences.currency)}</strong></div><div><span>Savings rate</span><strong>{totals.savingsRate.toFixed(1)}%</strong></div></div>
        <div className="account-stack">{state.accounts.slice(0, 3).map((account, index) => <motion.div key={account.id} style={{ "--account-index": index } as React.CSSProperties} initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.5 + index * 0.1 }}><i style={{ background: account.color }} /><span>{account.name}</span><strong>{money(accountBalance(account, state.transactions), state.preferences.currency)}</strong></motion.div>)}</div>
      </motion.div>
      <div className="hero-scroll-note"><span />Scroll to understand the details</div>
    </section>

    <div className="page-container dashboard-content">
      <div className="dashboard-toolbar"><div className="period-nav"><button aria-label="Previous period" onClick={() => shiftAnchor(-1)}><ChevronLeft size={16} /></button><div><CalendarDays size={15} /><strong>{range.label}</strong><span>{formatDate(range.from)} – {formatDate(range.to)}</span></div><button aria-label="Next period" onClick={() => shiftAnchor(1)}><ChevronRight size={16} /></button></div><Segmented value={view} onChange={setView} label="Dashboard period" options={[{ value: "month", label: "Monthly" }, { value: "quarter", label: "Quarterly" }, { value: "year", label: "Yearly" }]} /></div>
      {state.preferences.sampleData && <div className="sample-banner"><span>Sample workspace</span><p>You are exploring labelled demonstration data. Add, edit, import, or reset it at any time.</p><Link href="/settings">Manage data<ArrowRight size={14} /></Link></div>}
      <div className="stat-grid stat-grid-six">
        <StatCard label="Total balance" value={money(balance, state.preferences.currency)} detail="Across all manual accounts" tone="gold" icon={<WalletCards size={17} />} onClick={() => router.push("/accounts")} />
        <StatCard label="Total income" value={money(totals.income, state.preferences.currency)} trend={percentChange(totals.income, previousTotals.income)} detail="vs previous period" tone="positive" icon={<ArrowUpRight size={17} />} onClick={() => router.push("/transactions?type=income")} />
        <StatCard label="Total expenses" value={money(totals.expenses, state.preferences.currency)} trend={percentChange(totals.expenses, previousTotals.expenses)} detail="vs previous period" tone="negative" icon={<ArrowDownLeft size={17} />} onClick={() => router.push("/transactions?type=expense")} />
        <StatCard label="Available monthly budget" value={money(budgetRemaining, state.preferences.currency)} detail={`${Math.round(overallPercent)}% of current month limit used`} tone={budgetRemaining < 0 ? "negative" : "neutral"} icon={<CircleGauge size={17} />} onClick={() => router.push("/budgets")} />
        <StatCard label="Total goal savings" value={money(savings, state.preferences.currency)} detail={`${state.goals.length} manually tracked goals`} tone="positive" icon={<Target size={17} />} onClick={() => router.push("/goals")} />
        <StatCard label="Savings rate" value={`${totals.savingsRate.toFixed(1)}%`} trend={totals.savingsRate - previousTotals.savingsRate} detail="percentage-point change" icon={<ShieldCheck size={17} />} onClick={() => router.push("/analytics")} />
      </div>

      <div className="dashboard-main-grid">
        <section className="panel cashflow-panel"><header className="panel-header"><div><span className="eyebrow">Money in motion</span><h3>Income versus expenses</h3><p>Recorded cash flow, with net balance shown in blue.</p></div><Link href="/analytics" className="text-link">Full report<ArrowRight size={14} /></Link></header><CashFlowChart data={series} currency={state.preferences.currency} /><div className="chart-legend"><span><i className="emerald-bg" />Income</span><span><i className="gold-bg" />Expenses</span><span><i className="blue-bg" />Net cash flow</span></div></section>
        <section className="panel budget-snapshot"><header className="panel-header"><div><span className="eyebrow">Current month</span><h3>Budget utilisation</h3><p>Eligible expenses only; transfers excluded.</p></div><Link href="/budgets" className="icon-button" aria-label="Open budget planner"><ArrowRight size={16} /></Link></header><div className="overall-budget"><div><span>Overall monthly limit</span><strong>{money(monthExpenses, state.preferences.currency)} <small>/ {money(state.preferences.monthlyBudget, state.preferences.currency)}</small></strong></div><b>{Math.round(overallPercent)}%</b></div><ProgressBar value={overallPercent} danger={overallPercent >= 100} /><div className="budget-list">{state.budgets.slice(0, 5).map((budget) => { const spent = budgetSpent(budget, state.transactions); const allowance = budgetAllowance(budget, state.transactions); const percent = allowance > 0 ? spent / allowance * 100 : 0; return <Link href="/budgets" key={budget.id} className="budget-list-row"><div><span><CategoryDot category={budget.category} />{budget.category}</span><small>{money(spent, state.preferences.currency)} of {money(allowance, state.preferences.currency)}</small></div><ProgressBar value={percent} danger={percent >= 100} /><strong>{Math.round(percent)}%</strong></Link>; })}</div>{state.budgets.length === 0 && <EmptyState title="No category budgets" description="Create limits to see utilisation here." />}</section>
      </div>

      <div className="dashboard-secondary-grid">
        <section className="panel recent-panel"><header className="panel-header"><div><h3>Recent transactions</h3><p>Your latest recorded activity across every account.</p></div><Link href="/transactions" className="text-link">View all<ArrowRight size={14} /></Link></header>{recent.length ? <div className="transaction-list">{recent.map((transaction) => <button className="transaction-row" key={transaction.id} onClick={() => openTransaction(transaction)}><span className={`transaction-type-icon ${transaction.type}`}>{transaction.type === "income" ? <ArrowUpRight size={16} /> : transaction.type === "transfer" ? <Landmark size={16} /> : <ArrowDownLeft size={16} />}</span><span className="transaction-main"><strong>{transaction.title}</strong><small>{transaction.category} · {formatDate(transaction.date, state.preferences.dateFormat)}</small></span><span className={`transaction-amount ${transaction.type}`}>{transaction.type === "income" ? "+" : transaction.type === "expense" ? "−" : ""}{money(transaction.amount, state.preferences.currency)}</span></button>)}</div> : <EmptyState title="No activity yet" description="Add your first income, expense, or transfer." action={<Button variant="primary" onClick={() => openTransaction()}>Add transaction</Button>} />}</section>
        <section className="panel goals-snapshot"><header className="panel-header"><div><h3>Savings goals</h3><p>Manual allocations, not bank balances.</p></div><Link href="/goals" className="text-link">All goals<ArrowRight size={14} /></Link></header><div className="goal-snapshot-list">{state.goals.slice(0, 4).map((goal) => <Link href="/goals" key={goal.id}><div><span><i style={{ background: goal.color }} />{goal.name}</span><strong>{Math.round(goalProgress(goal))}%</strong></div><ProgressBar value={goalProgress(goal)} color={goal.color} /><small>{money(goalSaved(goal), state.preferences.currency)} of {money(goal.target, state.preferences.currency)}</small></Link>)}</div>{!state.goals.length && <EmptyState title="No goals yet" description="Give your next milestone a name and a target." />}</section>
      </div>

      <div className="dashboard-tertiary-grid">
        <section className="panel upcoming-panel"><header className="panel-header"><div><h3>Upcoming recurring payments</h3><p>Schedules you have explicitly tracked.</p></div><Link href="/calendar" className="text-link">Calendar<ArrowRight size={14} /></Link></header><div className="upcoming-list">{upcoming.map((bill) => <Link href="/bills" key={bill.id}><span className="date-tile"><strong>{formatDate(bill.nextDueDate).slice(0, 2)}</strong><small>{formatDate(bill.nextDueDate).slice(3, 6)}</small></span><span><strong>{bill.name}</strong><small>{bill.frequency} · {bill.category}</small></span><b>{money(bill.amount, state.preferences.currency)}</b></Link>)}</div></section>
        <section className="panel health-panel"><header className="panel-header"><div><span className="eyebrow">Deterministic indicators</span><h3>Financial health, at a glance</h3><p>Simple measures from your own inputs, not a credit score.</p></div></header><div className="health-list"><div><span className={totals.savingsRate >= 20 ? "health-good" : "health-watch"}><ShieldCheck size={17} /></span><div><strong>Cash-flow margin</strong><p>{totals.savingsRate >= 20 ? "A positive buffer above 20% this period." : totals.savingsRate >= 0 ? "Positive, with room to build a larger buffer." : "Expenses exceeded income in this period."}</p></div><b>{totals.savingsRate.toFixed(0)}%</b></div><div><span className={essentialCoverage >= 6 ? "health-good" : "health-watch"}><Target size={17} /></span><div><strong>Emergency coverage</strong><p>Based on your essential-expense estimate.</p></div><b>{essentialCoverage.toFixed(1)} mo</b></div><div><span className={totalDebt < balance ? "health-good" : "health-watch"}><Landmark size={17} /></span><div><strong>Recorded debt</strong><p>Outstanding balances you entered manually.</p></div><b>{money(totalDebt, state.preferences.currency)}</b></div></div></section>
      </div>
      <Disclosure title={`Expand ${range.label.toLowerCase()} financial summary`}><div className="expanded-summary"><div><span>Valid records</span><strong>{totals.count}</strong></div><div><span>Income records</span><strong>{current.filter((item) => item.type === "income").length}</strong></div><div><span>Expense records</span><strong>{current.filter((item) => item.type === "expense").length}</strong></div><div><span>Internal transfers excluded</span><strong>{current.filter((item) => item.type === "transfer").length}</strong></div><div><span>Previous period income</span><strong>{money(previousTotals.income, state.preferences.currency)}</strong></div><div><span>Previous period expenses</span><strong>{money(previousTotals.expenses, state.preferences.currency)}</strong></div></div></Disclosure>
    </div>
  </div>;
}
