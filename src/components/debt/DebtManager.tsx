"use client";

import { useMemo, useState, type FormEvent } from "react";
import { AlertCircle, ArrowDownRight, CalendarClock, Landmark, Pencil, Plus, Receipt, Trash2 } from "lucide-react";
import { useFinance } from "@/context/FinanceContext";
import { estimateDebtPayoff, formatDate, money, roundMoney, shiftMonth, todayISO, type MonthlyPoint } from "@/lib/finance";
import type { Debt, Frequency } from "@/lib/finance-types";
import { BalanceLineChart } from "../shared/Charts";
import { DebtForm, DebtPaymentForm } from "../shared/EntityForms";
import { Badge, Button, ConfirmDialog, Disclosure, EmptyState, Field, IconButton, Input, Modal, PageHeader, ProgressBar, Select, StatCard } from "../shared/ui";

const monthlyPayment = (amount: number, frequency: Frequency) => frequency === "weekly" ? amount * 52 / 12 : frequency === "yearly" ? amount / 12 : amount;

type SimulationRow = { month: number; payment: number; interest: number; principal: number; balance: number };
function simulateDebt(principal: number, annualRate: number, regularPayment: number, extra: number) {
  const rows: SimulationRow[] = [];
  let balance = principal;
  let totalInterest = 0;
  const rate = annualRate / 1200;
  if (principal <= 0) return { rows, totalInterest: 0, totalPaid: 0, valid: true };
  if (regularPayment + extra <= principal * rate) return { rows, totalInterest: 0, totalPaid: 0, valid: false };
  for (let month = 1; month <= 600 && balance > 0.005; month += 1) {
    const interest = balance * rate;
    const payment = Math.min(balance + interest, regularPayment + extra);
    const principalPaid = payment - interest;
    balance = Math.max(0, balance - principalPaid);
    totalInterest += interest;
    rows.push({ month, payment: roundMoney(payment), interest: roundMoney(interest), principal: roundMoney(principalPaid), balance: roundMoney(balance) });
  }
  return { rows, totalInterest: roundMoney(totalInterest), totalPaid: roundMoney(rows.reduce((sum, row) => sum + row.payment, 0)), valid: rows.length < 600 };
}

export default function DebtManager() {
  const { state, deleteDebt } = useFinance();
  const [editing, setEditing] = useState<Debt | null | "new">(null);
  const [paying, setPaying] = useState<Debt | null>(null);
  const [deleting, setDeleting] = useState<Debt | null>(null);
  const first = state.debts[0];
  const [principal, setPrincipal] = useState(first?.outstanding.toString() ?? "300000");
  const [rate, setRate] = useState(first?.interestRate.toString() ?? "10.5");
  const [payment, setPayment] = useState(first?.emi.toString() ?? "10000");
  const [extra, setExtra] = useState("2000");
  const outstanding = state.debts.reduce((sum, debt) => sum + debt.outstanding, 0);
  const original = state.debts.reduce((sum, debt) => sum + debt.principal, 0);
  const obligations = state.debts.reduce((sum, debt) => sum + monthlyPayment(debt.emi, debt.frequency), 0);
  const next = [...state.debts].sort((a, b) => a.nextDueDate.localeCompare(b.nextDueDate))[0];
  const baseline = useMemo(() => simulateDebt(Number(principal), Number(rate), Number(payment), 0), [principal, rate, payment]);
  const accelerated = useMemo(() => simulateDebt(Number(principal), Number(rate), Number(payment), Number(extra)), [principal, rate, payment, extra]);
  const chartData: MonthlyPoint[] = useMemo(() => accelerated.rows.filter((_, index) => index % Math.max(1, Math.floor(accelerated.rows.length / 18)) === 0 || index === accelerated.rows.length - 1).map((row) => ({ key: String(row.month), month: `M${row.month}`, income: 0, expenses: 0, net: 0, balance: row.balance, savings: 0 })), [accelerated]);
  const interestSaved = Math.max(0, baseline.totalInterest - accelerated.totalInterest);
  const monthsSaved = Math.max(0, baseline.rows.length - accelerated.rows.length);

  return <div className="page-container inner-page">
    <PageHeader eyebrow="A clear path to zero" title="Debt & EMI Manager" description="Track lender-reported figures separately, model payments, and understand the cost of interest." actions={<Button variant="primary" onClick={() => setEditing("new")}><Plus size={16} />Add debt record</Button>} />
    <div className="stat-grid stat-grid-four"><StatCard label="Total outstanding debt" value={money(outstanding, state.preferences.currency)} tone="negative" detail="Sum of manually entered balances" icon={<Landmark size={17} />} /><StatCard label="Monthly EMI obligations" value={money(obligations, state.preferences.currency)} detail="Normalised from payment frequencies" icon={<Receipt size={17} />} /><StatCard label="Principal repaid" value={`${original > 0 ? Math.max(0, (original - outstanding) / original * 100).toFixed(1) : "0.0"}%`} detail={`${money(Math.max(0, original - outstanding), state.preferences.currency)} below original principal`} tone="positive" /><StatCard label="Next upcoming payment" value={next ? money(next.emi, state.preferences.currency) : "—"} detail={next ? `${next.name} · ${formatDate(next.nextDueDate, state.preferences.dateFormat)}` : "No debt records"} icon={<CalendarClock size={17} />} /></div>
    {state.debts.length ? <div className="debt-grid">{state.debts.map((debt) => {
      const progress = debt.principal > 0 ? Math.max(0, (debt.principal - debt.outstanding) / debt.principal * 100) : 0;
      const estimate = estimateDebtPayoff(debt.outstanding, debt.interestRate, monthlyPayment(debt.emi, debt.frequency));
      return <article className="debt-card" key={debt.id}><header><div><span className="debt-icon"><Landmark size={18} /></span><div><h3>{debt.name}</h3><p>{debt.interestRate.toFixed(2)}% recorded annual interest</p></div></div><div className="row-actions"><IconButton label={`Edit ${debt.name}`} onClick={() => setEditing(debt)}><Pencil size={14} /></IconButton><IconButton label={`Delete ${debt.name}`} onClick={() => setDeleting(debt)}><Trash2 size={14} /></IconButton></div></header><div className="debt-outstanding"><span>Recorded outstanding</span><strong>{money(debt.outstanding, state.preferences.currency)}</strong><small>of {money(debt.principal, state.preferences.currency)} original principal</small></div><ProgressBar value={progress} color="#18C78B" /><div className="debt-progress-label"><span>{progress.toFixed(1)}% principal reduction</span><Badge tone={debt.outstanding === 0 ? "positive" : "blue"}>{debt.outstanding === 0 ? "Recorded as repaid" : debt.frequency}</Badge></div><div className="debt-details"><div><span>Regular payment</span><strong>{money(debt.emi, state.preferences.currency)}</strong></div><div><span>Next due</span><strong>{formatDate(debt.nextDueDate, state.preferences.dateFormat)}</strong></div><div><span>Expected end</span><strong>{formatDate(debt.endDate, state.preferences.dateFormat)}</strong></div><div><span>Estimated months left</span><strong>{estimate.valid ? estimate.months : "Payment too low"}</strong></div></div><Button variant="primary" onClick={() => setPaying(debt)}><Plus size={15} />Record payment</Button><Disclosure title={`Payment history (${debt.payments.length})`}><div className="debt-history">{debt.payments.length ? debt.payments.map((item) => <div key={item.id}><span><strong>{money(item.amount, state.preferences.currency)}</strong><small>{item.note || "Recorded payment"}</small></span><time>{formatDate(item.date, state.preferences.dateFormat)}</time></div>) : <p>No payments recorded in SpendWise. Your entered outstanding balance is still used.</p>}</div></Disclosure></article>;
    })}</div> : <EmptyState title="No debt records" description="Add a loan or EMI to track outstanding balances and upcoming payments." action={<Button variant="primary" onClick={() => setEditing("new")}>Add debt record</Button>} />}
    <section className="panel debt-calculator"><header className="panel-header"><div><span className="eyebrow">Hypothetical planning tool</span><h3>Debt repayment simulator</h3><p>Explore how an additional monthly payment could change a simplified reducing-balance schedule.</p></div><Badge tone="gold">Estimate only</Badge></header><div className="calculator-layout"><form className="calculator-inputs" onSubmit={(event: FormEvent) => event.preventDefault()}><Field label="Outstanding principal"><Input type="number" min="0" step="100" value={principal} onChange={(event) => setPrincipal(event.target.value)} /></Field><Field label="Annual interest rate (%)"><Input type="number" min="0" max="100" step="0.01" value={rate} onChange={(event) => setRate(event.target.value)} /></Field><Field label="Regular monthly payment"><Input type="number" min="0" step="100" value={payment} onChange={(event) => setPayment(event.target.value)} /></Field><Field label="Additional monthly payment"><Input type="number" min="0" step="100" value={extra} onChange={(event) => setExtra(event.target.value)} /></Field><Select aria-label="Load a recorded debt" value="" onChange={(event) => { const debt = state.debts.find((item) => item.id === event.target.value); if (debt) { setPrincipal(debt.outstanding.toString()); setRate(debt.interestRate.toString()); setPayment(monthlyPayment(debt.emi, debt.frequency).toFixed(0)); } }}><option value="">Load figures from a recorded debt…</option>{state.debts.map((debt) => <option value={debt.id} key={debt.id}>{debt.name}</option>)}</Select><div className="form-note"><AlertCircle size={15} /><span>Assumes fixed rate, equal monthly payments, no fees, and no rate changes. Official lender amortisation may differ.</span></div></form><div className="calculator-results">{accelerated.valid ? <><div className="payoff-comparison"><div><span>Without extra payment</span><strong>{baseline.rows.length} months</strong><small>{money(baseline.totalInterest, state.preferences.currency)} estimated interest</small></div><ArrowDownRight size={22} /><div className="accent"><span>With extra payment</span><strong>{accelerated.rows.length} months</strong><small>{money(accelerated.totalInterest, state.preferences.currency)} estimated interest</small></div></div><div className="saving-scenario"><div><span>Potential interest avoided</span><strong>{money(interestSaved, state.preferences.currency)}</strong></div><div><span>Potential time saved</span><strong>{monthsSaved} months</strong></div><div><span>Estimated debt-free date</span><strong>{formatDate(shiftMonth(todayISO(), accelerated.rows.length), state.preferences.dateFormat)}</strong></div></div><BalanceLineChart data={chartData.length ? chartData : [{ key: "0", month: "Now", income: 0, expenses: 0, net: 0, balance: Number(principal), savings: 0 }]} currency={state.preferences.currency} height={220} /><Disclosure title="Inspect first six estimated payments"><div className="table-scroll"><table className="data-table"><thead><tr><th>Month</th><th>Payment</th><th>Interest</th><th>Principal</th><th>Balance</th></tr></thead><tbody>{accelerated.rows.slice(0, 6).map((row) => <tr key={row.month}><td>{row.month}</td><td>{money(row.payment, state.preferences.currency)}</td><td>{money(row.interest, state.preferences.currency)}</td><td>{money(row.principal, state.preferences.currency)}</td><td>{money(row.balance, state.preferences.currency)}</td></tr>)}</tbody></table></div></Disclosure></> : <EmptyState title="Payment does not cover initial interest" description="Increase the regular or additional payment to produce a finite hypothetical schedule." />}</div></div></section>
    <Modal open={editing !== null} onClose={() => setEditing(null)} title={editing === "new" ? "Add a debt record" : "Edit debt record"} description="Keep your own record of principal, outstanding balance, rate, and payment schedule."><DebtForm debt={editing === "new" || editing === null ? undefined : editing} onClose={() => setEditing(null)} /></Modal>
    <Modal open={Boolean(paying)} onClose={() => setPaying(null)} title={`Record payment · ${paying?.name ?? "debt"}`} description="Reduce your tracked outstanding balance and optionally add the payment to expenses.">{paying && <DebtPaymentForm debt={paying} onClose={() => setPaying(null)} />}</Modal>
    <ConfirmDialog open={Boolean(deleting)} onClose={() => setDeleting(null)} onConfirm={() => deleting && deleteDebt(deleting.id)} title={`Delete ${deleting?.name ?? "debt record"}?`} description="The debt record and its manual payment history will be removed. Posted expense transactions remain." />
  </div>;
}
