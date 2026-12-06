"use client";

import { useMemo, useState } from "react";
import { ArrowDownRight, ArrowUpRight, Download, FileText, Printer, TrendingDown, TrendingUp } from "lucide-react";
import { useFinance } from "@/context/FinanceContext";
import {
  budgetAllowance, budgetSpent, calculateTotals, categoryBreakdown, categoryTrends, compactMoney,
  csvCell, downloadFile, filterByRange, formatDate, getPeriodRange, money, monthlySeries,
  percentChange, previousRange, sum,
} from "@/lib/finance";
import { BalanceLineChart, BudgetUtilisationChart, CashFlowChart, CategoryDonut, CategoryTrendChart, IncomeExpenseBars, SpendingTrendBars } from "../shared/Charts";
import { Button, Field, Input, PageHeader, Segmented, Select, StatCard } from "../shared/ui";

type ReportPeriod = "month" | "year" | "custom";

export default function Analytics() {
  const { state, notify } = useFinance();
  const [period, setPeriod] = useState<ReportPeriod>("month");
  const [anchor, setAnchor] = useState(() => new Date());
  const [customFrom, setCustomFrom] = useState(getPeriodRange("month").from);
  const [customTo, setCustomTo] = useState(getPeriodRange("month").to);
  const [reportReady, setReportReady] = useState(false);
  const [pdfLoading, setPdfLoading] = useState(false);
  const range = useMemo(() => getPeriodRange(period, anchor, { from: customFrom, to: customTo }), [period, anchor, customFrom, customTo]);
  const previous = previousRange(range);
  const transactions = filterByRange(state.transactions, range);
  const totals = calculateTotals(transactions);
  const prior = calculateTotals(filterByRange(state.transactions, previous));
  const categories = categoryBreakdown(state.transactions, range);
  const previousCategories = categoryBreakdown(state.transactions, previous);
  const series = monthlySeries(state, period === "year" ? 12 : 6, anchor);
  const topCategories = categories.slice(0, 4).map((item) => item.name);
  const trends = categoryTrends(state.transactions, topCategories, period === "year" ? 12 : 6, anchor);
  const days = Math.max(1, Math.round((new Date(`${range.to}T12:00:00`).getTime() - new Date(`${range.from}T12:00:00`).getTime()) / 86400000) + 1);
  const averageMonthlyExpenses = totals.expenses / Math.max(1, days / 30.4375);
  const weekdaySpending = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((label, day) => ({ label, amount: sum(transactions.filter((item) => item.type === "expense" && new Date(`${item.date}T12:00:00`).getDay() === day).map((item) => item.amount)) })).slice(1).concat([{ label: "Sun", amount: sum(transactions.filter((item) => item.type === "expense" && new Date(`${item.date}T12:00:00`).getDay() === 0).map((item) => item.amount)) }]);
  const budgetData = state.budgets.map((budget) => ({ name: budget.category, spent: budgetSpent(budget, state.transactions, anchor), limit: budgetAllowance(budget, state.transactions, anchor) }));
  const categoryChanges = categories.map((category) => {
    const before = previousCategories.find((item) => item.name === category.name)?.value ?? 0;
    return { ...category, before, change: category.value - before, percent: percentChange(category.value, before) };
  }).sort((a, b) => Math.abs(b.change) - Math.abs(a.change));

  const reportCSV = () => {
    const lines = [
      ["SpendWise Financial Report"], [range.label], [`${range.from} to ${range.to}`], [],
      ["Metric", "Value"], ["Total Income", totals.income], ["Total Expenses", totals.expenses], ["Net Cash Flow", totals.net], ["Savings Rate (%)", totals.savingsRate.toFixed(2)], ["Average Monthly Expenses", averageMonthlyExpenses.toFixed(2)], [],
      ["Category", "Current Spending", "Previous Period", "Change"], ...categoryChanges.map((item) => [item.name, item.value, item.before, item.change]), [],
      ["Month", "Income", "Expenses", "Net", "Balance"], ...series.map((item) => [item.month, item.income, item.expenses, item.net, item.balance]),
    ];
    downloadFile(`spendwise-report-${range.from}-to-${range.to}.csv`, lines.map((row) => row.map(csvCell).join(",")).join("\n"), "text/csv;charset=utf-8");
    notify("CSV financial report downloaded.");
  };
  const reportPDF = async () => {
    setPdfLoading(true);
    try {
      const { jsPDF } = await import("jspdf");
      const document = new jsPDF({ unit: "mm", format: "a4" });
      const amount = (value: number) => `${state.preferences.currency} ${new Intl.NumberFormat(state.preferences.currency === "INR" ? "en-IN" : "en-US", { maximumFractionDigits: 2 }).format(value)}`;
      document.setFillColor(9, 11, 15); document.rect(0, 0, 210, 42, "F");
      document.setTextColor(198, 167, 106); document.setFont("helvetica", "bold"); document.setFontSize(11); document.text("SPENDWISE / FINANCIAL REPORT", 18, 17);
      document.setTextColor(244, 245, 247); document.setFontSize(23); document.text(range.label, 18, 30);
      document.setTextColor(21, 25, 34); document.setFontSize(10); document.setFont("helvetica", "normal"); document.text(`${formatDate(range.from)} to ${formatDate(range.to)}  |  Generated ${formatDate(new Date().toISOString().slice(0, 10))}`, 18, 51);
      const metrics = [["Total income", amount(totals.income)], ["Total expenses", amount(totals.expenses)], ["Net cash flow", amount(totals.net)], ["Savings rate", `${totals.savingsRate.toFixed(1)}%`], ["Average monthly expenses", amount(averageMonthlyExpenses)], ["Highest spending category", categories[0] ? `${categories[0].name} (${amount(categories[0].value)})` : "None"]];
      let y = 65;
      metrics.forEach(([label, value]) => { document.setDrawColor(231, 233, 237); document.line(18, y + 4, 192, y + 4); document.setTextColor(115, 124, 137); document.text(label, 18, y); document.setTextColor(21, 25, 34); document.setFont("helvetica", "bold"); document.text(value, 192, y, { align: "right" }); document.setFont("helvetica", "normal"); y += 12; });
      y += 7; document.setFontSize(14); document.setFont("helvetica", "bold"); document.text("Category spending", 18, y); y += 10; document.setFontSize(10);
      categoryChanges.slice(0, 12).forEach((item) => { if (y > 265) { document.addPage(); y = 22; } document.setTextColor(21, 25, 34); document.text(item.name, 18, y); document.text(amount(item.value), 120, y, { align: "right" }); document.setTextColor(item.change <= 0 ? 24 : 239, item.change <= 0 ? 199 : 100, item.change <= 0 ? 139 : 100); document.text(`${item.change >= 0 ? "+" : ""}${amount(item.change)}`, 192, y, { align: "right" }); y += 9; });
      document.setFontSize(8); document.setTextColor(115, 124, 137); document.text("Calculations use valid income and expense records. Internal transfers are excluded. Manually tracked figures are not bank or lender statements.", 18, 285, { maxWidth: 174 });
      document.save(`spendwise-${period}-report-${range.from}.pdf`);
      notify("PDF financial summary downloaded.");
    } catch { notify("PDF generation was not available. CSV export is still ready.", "error"); }
    finally { setPdfLoading(false); }
  };

  return <div className="page-container inner-page analytics-page">
    <PageHeader eyebrow="Patterns worth noticing" title="Analytics & Reports" description="Compare real financial behaviour, inspect the drivers, and take a portable report with you." actions={<><Button onClick={() => window.print()}><Printer size={15} />Print</Button><Button onClick={reportCSV}><Download size={15} />Export CSV</Button><Button variant="primary" loading={pdfLoading} onClick={() => void reportPDF()}><FileText size={15} />PDF summary</Button></>} />
    <section className="panel report-controls"><div><span className="eyebrow">Reporting window</span><strong>{range.label}</strong><small>{formatDate(range.from)} – {formatDate(range.to)}</small></div><Segmented value={period} onChange={(value) => { setPeriod(value); setReportReady(false); }} label="Report period" options={[{ value: "month", label: "Monthly" }, { value: "year", label: "Yearly" }, { value: "custom", label: "Custom range" }]} />{period !== "custom" ? <Select value={anchor.getFullYear().toString()} onChange={(event) => setAnchor(new Date(Number(event.target.value), period === "month" ? anchor.getMonth() : 0, 1))} aria-label="Report year">{Array.from({ length: 5 }, (_, index) => new Date().getFullYear() - index).map((year) => <option key={year}>{year}</option>)}</Select> : <div className="custom-range"><Field label="From"><Input type="date" value={customFrom} max={customTo} onChange={(event) => setCustomFrom(event.target.value)} /></Field><Field label="To"><Input type="date" value={customTo} min={customFrom} onChange={(event) => setCustomTo(event.target.value)} /></Field></div>}{period === "month" && <Select value={anchor.getMonth().toString()} onChange={(event) => setAnchor(new Date(anchor.getFullYear(), Number(event.target.value), 1))} aria-label="Report month">{Array.from({ length: 12 }, (_, month) => <option value={month} key={month}>{new Intl.DateTimeFormat("en-IN", { month: "long" }).format(new Date(2026, month, 1))}</option>)}</Select>}<Button variant="gold" onClick={() => { setReportReady(true); notify(`${range.label} report generated from ${totals.count} valid records.`); }}>Generate report</Button></section>
    {reportReady && <div className="report-ready"><FileText size={17} /><div><strong>{range.label} report is ready</strong><span>{totals.count} records analysed · {categories.length} spending categories · figures calculated just now</span></div><Button onClick={reportCSV}>Download CSV</Button></div>}
    <div className="stat-grid stat-grid-four"><StatCard label="Total income" value={money(totals.income, state.preferences.currency)} trend={percentChange(totals.income, prior.income)} detail="vs previous equivalent period" tone="positive" /><StatCard label="Total expenses" value={money(totals.expenses, state.preferences.currency)} trend={percentChange(totals.expenses, prior.expenses)} detail="vs previous equivalent period" tone="negative" /><StatCard label="Savings rate" value={`${totals.savingsRate.toFixed(1)}%`} trend={totals.savingsRate - prior.savingsRate} detail="percentage-point change" /><StatCard label="Average monthly expenses" value={money(averageMonthlyExpenses, state.preferences.currency)} detail={`Across ${(days / 30.4375).toFixed(1)} months`} /></div>
    <div className="analytics-highlight"><div><span className="eyebrow">Largest category this period</span><h2>{categories[0]?.name ?? "No expenses yet"}</h2><p>{categories[0] ? `${money(categories[0].value, state.preferences.currency)} · ${(categories[0].value / Math.max(1, totals.expenses) * 100).toFixed(1)}% of all eligible spending.` : "Add expense records to reveal category patterns."}</p></div><strong>{categories[0] ? compactMoney(categories[0].value, state.preferences.currency) : "—"}</strong></div>
    <div className="analytics-grid">
      <section className="panel analytics-wide"><header className="panel-header"><div><h3>Income versus expenses</h3><p>Monthly comparison using actual transaction records.</p></div><div className="chart-legend"><span><i className="emerald-bg" />Income</span><span><i className="gold-bg" />Expenses</span></div></header><IncomeExpenseBars data={series} currency={state.preferences.currency} /></section>
      <section className="panel"><header className="panel-header"><div><h3>Category distribution</h3><p>Where eligible expenses went in {range.label}.</p></div></header><CategoryDonut data={categories} currency={state.preferences.currency} /></section>
      <section className="panel analytics-wide"><header className="panel-header"><div><h3>Monthly cash flow</h3><p>Income, expenses and the resulting net position.</p></div></header><CashFlowChart data={series} currency={state.preferences.currency} /></section>
      <section className="panel"><header className="panel-header"><div><h3>Spending rhythm</h3><p>Eligible expenses grouped by weekday.</p></div></header><SpendingTrendBars data={weekdaySpending} currency={state.preferences.currency} /></section>
      <section className="panel analytics-wide"><header className="panel-header"><div><h3>Category-wise trends</h3><p>Movement across your four largest current categories.</p></div></header><CategoryTrendChart data={trends} categories={topCategories} currency={state.preferences.currency} /></section>
      <section className="panel"><header className="panel-header"><div><h3>Budget utilisation</h3><p>Spent versus current allowance, including carry-forward.</p></div></header><BudgetUtilisationChart data={budgetData} currency={state.preferences.currency} /></section>
      <section className="panel"><header className="panel-header"><div><h3>Net balance history</h3><p>Opening balances plus cumulative recorded cash flow.</p></div></header><BalanceLineChart data={series} currency={state.preferences.currency} /></section>
      <section className="panel"><header className="panel-header"><div><h3>Savings growth</h3><p>Cumulative retained cash flow, excluding opening balances.</p></div></header><BalanceLineChart data={series} currency={state.preferences.currency} mode="savings" /></section>
    </div>
    <section className="panel category-comparison"><header className="panel-header"><div><span className="eyebrow">Current versus previous</span><h3>What changed</h3><p>Absolute and percentage movement by category, ranked by largest rupee change.</p></div></header><div className="table-scroll"><table className="data-table"><thead><tr><th>Category</th><th>Previous period</th><th>Current period</th><th>Change</th><th>Trend</th></tr></thead><tbody>{categoryChanges.map((item) => <tr key={item.name}><td><strong>{item.name}</strong></td><td className="mono">{money(item.before, state.preferences.currency)}</td><td className="mono">{money(item.value, state.preferences.currency)}</td><td className={`mono ${item.change > 0 ? "negative" : "positive"}`}>{item.change >= 0 ? "+" : ""}{money(item.change, state.preferences.currency)}</td><td><span className={item.change > 0 ? "change-pill up" : "change-pill down"}>{item.change > 0 ? <TrendingUp size={13} /> : <TrendingDown size={13} />}{Math.abs(item.percent).toFixed(1)}%</span></td></tr>)}</tbody></table></div></section>
    <div className="report-methodology"><ArrowUpRight size={16} /><p><strong>Calculation note.</strong> Income and expenses include valid records within the selected inclusive dates. Transfers are excluded. Savings rate is net cash flow divided by income when income is positive. Average monthly expenses use a 30.4375-day month.</p><ArrowDownRight size={16} /></div>
  </div>;
}
