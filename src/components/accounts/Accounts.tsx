"use client";

import { useMemo, useState } from "react";
import { ArrowDownLeft, ArrowLeftRight, ArrowUpRight, Download, Landmark, Pencil, Plus, Trash2, WalletCards } from "lucide-react";
import { useFinance } from "@/context/FinanceContext";
import { accountBalance, calculateTotals, downloadFile, filterByRange, formatDate, getPeriodRange, money, netWorth, transactionsToCSV } from "@/lib/finance";
import type { Account } from "@/lib/finance-types";
import { AccountForm, TransactionForm } from "../shared/EntityForms";
import { Badge, Button, ConfirmDialog, EmptyState, IconButton, Modal, PageHeader, StatCard } from "../shared/ui";

export default function Accounts() {
  const { state, deleteAccount, notify } = useFinance();
  const [editing, setEditing] = useState<Account | null | "new">(null);
  const [deleting, setDeleting] = useState<Account | null>(null);
  const [selected, setSelected] = useState<Account | null>(null);
  const [transferOpen, setTransferOpen] = useState(false);
  const [activityAccount, setActivityAccount] = useState<Account | null>(null);
  const month = getPeriodRange("month");
  const monthTransactions = filterByRange(state.transactions, month);
  const totals = calculateTotals(monthTransactions);
  const opening = state.accounts.reduce((sum, account) => sum + account.openingBalance, 0);
  const transactionsFor = (account: Account) => state.transactions.filter((item) => item.accountId === account.id || item.toAccountId === account.id).sort((a, b) => b.date.localeCompare(a.date));
  const monthlyAccountChange = (account: Account) => monthTransactions.reduce((total, item) => {
    if (item.type === "transfer") return total + (item.toAccountId === account.id ? item.amount : item.accountId === account.id ? -item.amount : 0);
    if (item.accountId !== account.id) return total;
    return total + (item.type === "income" ? item.amount : -item.amount);
  }, 0);
  const selectedTransactions = useMemo(() => selected ? transactionsFor(selected) : [], [selected, state.transactions]);

  return <div className="page-container inner-page">
    <PageHeader eyebrow="Manual cash management" title="Accounts" description="See the balances behind your dashboard. Every account is manually tracked—never connected to a bank." actions={<><Button onClick={() => setTransferOpen(true)}><ArrowLeftRight size={15} />New transfer</Button><Button variant="primary" onClick={() => setEditing("new")}><Plus size={16} />Add account</Button></>} />
    <div className="manual-notice"><Landmark size={17} /><div><strong>No bank connections, no credentials.</strong><span>Balances equal opening balances plus recorded income, minus recorded expenses, adjusted for both sides of internal transfers.</span></div></div>
    <div className="stat-grid stat-grid-four"><StatCard label="Total manual balance" value={money(netWorth(state), state.preferences.currency)} tone="gold" detail={`${state.accounts.length} tracked accounts`} icon={<WalletCards size={17} />} /><StatCard label="Combined opening balances" value={money(opening, state.preferences.currency)} detail="Your explicit starting figures" /><StatCard label="Income this month" value={money(totals.income, state.preferences.currency)} tone="positive" detail="Excludes incoming transfers" /><StatCard label="Expenses this month" value={money(totals.expenses, state.preferences.currency)} tone="negative" detail="Excludes outgoing transfers" /></div>
    <div className="accounts-grid">{state.accounts.map((account) => {
      const balance = accountBalance(account, state.transactions);
      const change = monthlyAccountChange(account);
      const count = transactionsFor(account).length;
      return <article className="account-card" key={account.id} style={{ "--account-color": account.color } as React.CSSProperties}><header><span className="account-icon"><Landmark size={18} /></span><Badge>{account.type}</Badge><div className="row-actions"><IconButton label={`Edit ${account.name}`} onClick={() => setEditing(account)}><Pencil size={14} /></IconButton><IconButton label={`Delete ${account.name}`} onClick={() => setDeleting(account)}><Trash2 size={14} /></IconButton></div></header><h3>{account.name}</h3><span className="account-number">MANUAL · {account.id.slice(0, 12).toUpperCase()}</span><strong className="account-balance">{money(balance, state.preferences.currency, 2)}</strong><div className="account-change"><span className={change >= 0 ? "positive" : "negative"}>{change >= 0 ? <ArrowUpRight size={13} /> : <ArrowDownLeft size={13} />}{money(Math.abs(change), state.preferences.currency)} this month</span><small>{count} ledger records</small></div><div className="account-card-actions"><Button onClick={() => setSelected(account)}>View history</Button><Button onClick={() => setActivityAccount(account)}><Plus size={14} />Add activity</Button></div></article>;
    })}<button className="account-add-card" onClick={() => setEditing("new")}><Plus size={23} /><strong>Track another account</strong><span>Cash, savings, current, wallet, or your own account type.</span></button></div>
    <section className="panel transfer-explainer"><header className="panel-header"><div><span className="eyebrow">Clean accounting</span><h3>How transfers stay out of income and expenses</h3><p>A transfer reduces the source account and increases the destination by the same amount. Your combined balance is unchanged.</p></div><Button variant="primary" onClick={() => setTransferOpen(true)}><ArrowLeftRight size={15} />Record a transfer</Button></header><div className="transfer-formula"><div><span>Source account</span><strong>− Amount</strong></div><ArrowLeftRight size={22} /><div><span>Destination account</span><strong>+ Amount</strong></div><span className="formula-equals">=</span><div><span>Income & expenses</span><strong>₹0 impact</strong></div></div></section>
    <Modal open={editing !== null} onClose={() => setEditing(null)} title={editing === "new" ? "Add a manual account" : "Edit account"} description="Opening balances are starting inputs; subsequent activity comes from your ledger."><AccountForm account={editing === "new" || editing === null ? undefined : editing} onClose={() => setEditing(null)} /></Modal>
    <Modal open={transferOpen} onClose={() => setTransferOpen(false)} title="Transfer between accounts" description="Both balances update immediately. Income and expense totals remain unchanged."><TransactionForm presetType="transfer" onClose={() => setTransferOpen(false)} /></Modal>
    <Modal open={Boolean(activityAccount)} onClose={() => setActivityAccount(null)} title={`Add activity · ${activityAccount?.name ?? "account"}`} description="The selected account is already chosen. Every dependent balance updates on save." wide><TransactionForm presetAccountId={activityAccount?.id} onClose={() => setActivityAccount(null)} /></Modal>
    <Modal open={Boolean(selected)} onClose={() => setSelected(null)} title={selected?.name ?? "Account history"} description={selected ? `${selected.type} · ${money(accountBalance(selected, state.transactions), state.preferences.currency, 2)} current manual balance` : undefined} wide>
      {selected && <div className="account-history"><div className="account-history-head"><div><span>Opening balance</span><strong>{money(selected.openingBalance, state.preferences.currency)}</strong></div><div><span>Recorded balance change</span><strong>{money(accountBalance(selected, state.transactions) - selected.openingBalance, state.preferences.currency)}</strong></div><Button onClick={() => downloadFile(`${selected.name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-history.csv`, transactionsToCSV(selectedTransactions), "text/csv")}><Download size={14} />Export history</Button></div>{selectedTransactions.length ? <div className="table-scroll"><table className="data-table"><thead><tr><th>Details</th><th>Date</th><th>Direction</th><th className="align-right">Account impact</th></tr></thead><tbody>{selectedTransactions.map((item) => { const incoming = item.type === "income" || (item.type === "transfer" && item.toAccountId === selected.id); const impact = item.type === "transfer" ? (incoming ? item.amount : -item.amount) : item.accountId === selected.id ? (item.type === "income" ? item.amount : -item.amount) : 0; return <tr key={item.id}><td><strong>{item.title}</strong><small className="table-subline">{item.category}{item.type === "transfer" ? ` · ${item.accountId === selected.id ? "Outgoing transfer" : "Incoming transfer"}` : ""}</small></td><td>{formatDate(item.date, state.preferences.dateFormat)}</td><td><Badge tone={incoming ? "positive" : "neutral"}>{incoming ? "In" : "Out"}</Badge></td><td className={`align-right mono ${impact >= 0 ? "positive" : "negative"}`}>{impact >= 0 ? "+" : "−"}{money(Math.abs(impact), state.preferences.currency)}</td></tr>; })}</tbody></table></div> : <EmptyState title="No account history" description="Add a transaction or transfer using this account." />}</div>}
    </Modal>
    <ConfirmDialog open={Boolean(deleting)} onClose={() => setDeleting(null)} onConfirm={() => { if (deleting) { const result = deleteAccount(deleting.id); if (!result.ok) notify(result.message, "error"); } }} title={`Delete ${deleting?.name ?? "account"}?`} description="Accounts with transaction history cannot be deleted. This protects the integrity of your balances." />
  </div>;
}
