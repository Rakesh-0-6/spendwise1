"use client";

import { useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowDownLeft, ArrowUpRight, ChevronLeft, ChevronRight, Copy, Download, FileSpreadsheet, FilterX, Paperclip, Pencil, Plus, Search, Trash2, Upload } from "lucide-react";
import { useFinance } from "@/context/FinanceContext";
import { EXPENSE_CATEGORIES, INCOME_CATEGORIES, calculateTotals, downloadFile, formatDate, money, parseCSV, transactionsToCSV } from "@/lib/finance";
import type { Transaction, TransactionDraft, TransactionType } from "@/lib/finance-types";
import { Badge, Button, CategoryDot, ConfirmDialog, EmptyState, Field, IconButton, Input, Modal, PageHeader, Select, StatCard } from "../shared/ui";

type SortKey = "date-desc" | "date-asc" | "amount-desc" | "amount-asc" | "title";

export default function Transactions({ openTransaction }: { openTransaction: (transaction?: Transaction) => void }) {
  const { state, deleteTransaction, duplicateTransaction, importTransactions, notify } = useFinance();
  const searchParams = useSearchParams();
  const initialType = searchParams.get("type");
  const [query, setQuery] = useState("");
  const [type, setType] = useState<"all" | TransactionType>(initialType === "income" || initialType === "expense" || initialType === "transfer" ? initialType : "all");
  const [category, setCategory] = useState("all");
  const [account, setAccount] = useState("all");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [sort, setSort] = useState<SortKey>("date-desc");
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<Transaction | null>(null);
  const [deleting, setDeleting] = useState<Transaction | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const perPage = 12;
  const categories = [...new Set([...EXPENSE_CATEGORIES, ...INCOME_CATEGORIES, ...state.customExpenseCategories, ...state.customIncomeCategories, ...state.transactions.map((item) => item.category)])];
  const filtered = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    return state.transactions.filter((item) => {
      const searchText = `${item.title} ${item.category} ${item.notes} ${item.tags.join(" ")} ${item.receipt ?? ""}`.toLowerCase();
      return (!normalized || searchText.includes(normalized)) && (type === "all" || item.type === type) && (category === "all" || item.category === category) && (account === "all" || item.accountId === account || item.toAccountId === account) && (!from || item.date >= from) && (!to || item.date <= to);
    }).sort((a, b) => sort === "date-asc" ? a.date.localeCompare(b.date) : sort === "amount-desc" ? b.amount - a.amount : sort === "amount-asc" ? a.amount - b.amount : sort === "title" ? a.title.localeCompare(b.title) : b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt));
  }, [state.transactions, query, type, category, account, from, to, sort]);
  const totals = calculateTotals(filtered);
  const pages = Math.max(1, Math.ceil(filtered.length / perPage));
  const safePage = Math.min(page, pages);
  const visible = filtered.slice((safePage - 1) * perPage, safePage * perPage);
  const reset = () => { setQuery(""); setType("all"); setCategory("all"); setAccount("all"); setFrom(""); setTo(""); setPage(1); };
  const accountName = (id?: string) => state.accounts.find((item) => item.id === id)?.name ?? "Unknown account";

  const importCSV = async (file: File) => {
    try {
      const rows = parseCSV(await file.text());
      if (rows.length < 2) { notify("The CSV has no transaction rows.", "error"); return; }
      const headers = rows[0].map((header) => header.toLowerCase().replace(/[^a-z]/g, ""));
      const at = (row: string[], name: string) => row[headers.indexOf(name)] ?? "";
      const drafts: TransactionDraft[] = [];
      const errors: string[] = [];
      rows.slice(1).forEach((row, index) => {
        const transactionType = at(row, "type").toLowerCase();
        const amount = Number(at(row, "amount"));
        const date = at(row, "date");
        if (!["income", "expense", "transfer"].includes(transactionType) || !Number.isFinite(amount) || amount <= 0 || !/^\d{4}-\d{2}-\d{2}$/.test(date) || !at(row, "title")) { errors.push(`Row ${index + 2}`); return; }
        const accountText = at(row, "accountid") || at(row, "account");
        const matched = state.accounts.find((item) => item.id === accountText || item.name.toLowerCase() === accountText.toLowerCase());
        const sourceAccountId = matched?.id ?? state.accounts[0]?.id ?? "";
        const destinationText = at(row, "destinationaccountid") || at(row, "destinationaccount");
        const destination = state.accounts.find((item) => item.id === destinationText || item.name.toLowerCase() === destinationText.toLowerCase());
        if (transactionType === "transfer" && (!destination || destination.id === sourceAccountId)) { errors.push(`Row ${index + 2}`); return; }
        drafts.push({ title: at(row, "title"), type: transactionType as TransactionType, amount, category: at(row, "category") || "Other", date, paymentMethod: at(row, "paymentmethod") || "Bank Transfer", accountId: sourceAccountId, toAccountId: transactionType === "transfer" ? destination?.id : undefined, notes: at(row, "notes"), tags: at(row, "tags").split("|").filter(Boolean), receipt: at(row, "receipt") || undefined, recurringKey: at(row, "recurringkey") || undefined });
      });
      if (drafts.length) importTransactions(drafts);
      if (errors.length) notify(`${errors.length} invalid row${errors.length === 1 ? "" : "s"} skipped: ${errors.slice(0, 5).join(", ")}${errors.length > 5 ? "…" : ""}`, "error");
      if (!drafts.length && !errors.length) notify("No new transactions found.", "info");
    } catch { notify("Could not read this CSV. Check the file and try again.", "error"); }
    if (fileRef.current) fileRef.current.value = "";
  };

  return <div className="page-container inner-page">
    <PageHeader eyebrow="Every rupee, accounted for" title="Transactions" description="A complete, searchable ledger of income, expenses, and internal transfers." actions={<><input ref={fileRef} className="sr-only" type="file" accept=".csv,text/csv" onChange={(event) => { const file = event.target.files?.[0]; if (file) void importCSV(file); }} /><Button onClick={() => fileRef.current?.click()}><Upload size={15} />Import CSV</Button><Button onClick={() => downloadFile(`spendwise-transactions-${new Date().toISOString().slice(0, 10)}.csv`, transactionsToCSV(filtered), "text/csv;charset=utf-8")}><Download size={15} />Export</Button><Button variant="primary" onClick={() => openTransaction()}><Plus size={16} />Add transaction</Button></>} />
    <div className="stat-grid stat-grid-four compact-stats"><StatCard label="Filtered income" value={money(totals.income, state.preferences.currency)} tone="positive" detail={`${filtered.filter((item) => item.type === "income").length} income records`} /><StatCard label="Filtered expenses" value={money(totals.expenses, state.preferences.currency)} tone="negative" detail={`${filtered.filter((item) => item.type === "expense").length} expense records`} /><StatCard label="Net cash flow" value={money(totals.net, state.preferences.currency)} tone={totals.net >= 0 ? "positive" : "negative"} detail="Transfers excluded" /><StatCard label="Matching records" value={filtered.length.toString()} detail={`${state.transactions.length} in your complete ledger`} /></div>
    <section className="panel ledger-panel">
      <div className="ledger-tools"><div className="search-field"><Search size={16} /><Input value={query} onChange={(event) => { setQuery(event.target.value); setPage(1); }} placeholder="Search title, notes, tags or receipts…" aria-label="Search transactions" />{query && <button onClick={() => setQuery("")} aria-label="Clear search">×</button>}</div><Select value={type} onChange={(event) => { setType(event.target.value as typeof type); setPage(1); }} aria-label="Filter type"><option value="all">All types</option><option value="income">Income</option><option value="expense">Expenses</option><option value="transfer">Transfers</option></Select><Select value={category} onChange={(event) => { setCategory(event.target.value); setPage(1); }} aria-label="Filter category"><option value="all">All categories</option>{categories.map((item) => <option key={item}>{item}</option>)}</Select><Select value={account} onChange={(event) => { setAccount(event.target.value); setPage(1); }} aria-label="Filter account"><option value="all">All accounts</option>{state.accounts.map((item) => <option value={item.id} key={item.id}>{item.name}</option>)}</Select></div>
      <div className="ledger-tools ledger-tools-secondary"><div className="date-filter"><Field label="From"><Input type="date" value={from} onChange={(event) => { setFrom(event.target.value); setPage(1); }} /></Field><Field label="To"><Input type="date" value={to} onChange={(event) => { setTo(event.target.value); setPage(1); }} /></Field></div><Select value={sort} onChange={(event) => setSort(event.target.value as SortKey)} aria-label="Sort transactions"><option value="date-desc">Newest first</option><option value="date-asc">Oldest first</option><option value="amount-desc">Highest amount</option><option value="amount-asc">Lowest amount</option><option value="title">Title A–Z</option></Select><Button onClick={reset}><FilterX size={15} />Clear filters</Button><button className="text-link template-link" onClick={() => downloadFile("spendwise-import-template.csv", "Title,Type,Amount,Category,Date,Payment Method,Account ID,Destination Account ID,Notes,Tags,Receipt,Recurring Key\nExample coffee,expense,250,Food,2026-01-15,UPI,hdfc,,Morning coffee,cafe|personal,,\n", "text/csv")}><FileSpreadsheet size={14} />CSV template</button></div>
      {visible.length ? <div className="table-scroll"><table className="data-table"><thead><tr><th>Transaction</th><th>Category</th><th>Account</th><th>Date</th><th>Type</th><th className="align-right">Amount</th><th><span className="sr-only">Actions</span></th></tr></thead><tbody><AnimatePresence initial={false}>{visible.map((transaction) => <motion.tr layout key={transaction.id} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}><td><button className="table-title" onClick={() => setSelected(transaction)}><span className={`transaction-type-icon ${transaction.type}`}>{transaction.type === "income" ? <ArrowUpRight size={15} /> : transaction.type === "transfer" ? <Copy size={15} /> : <ArrowDownLeft size={15} />}</span><span><strong>{transaction.title}</strong><small>{transaction.notes || transaction.tags.join(" · ") || "No additional note"}{transaction.receipt && <Paperclip size={11} />}</small></span></button></td><td><span className="category-cell"><CategoryDot category={transaction.category} />{transaction.category}</span></td><td><span className="account-cell">{accountName(transaction.accountId)}{transaction.toAccountId && <small>→ {accountName(transaction.toAccountId)}</small>}</span></td><td className="mono table-date">{formatDate(transaction.date, state.preferences.dateFormat)}</td><td><Badge tone={transaction.type === "income" ? "positive" : transaction.type === "transfer" ? "blue" : "neutral"}>{transaction.type}</Badge></td><td className={`align-right amount-cell ${transaction.type}`}>{transaction.type === "income" ? "+" : transaction.type === "expense" ? "−" : ""}{money(transaction.amount, state.preferences.currency, 2)}</td><td><div className="row-actions"><IconButton label={`Edit ${transaction.title}`} onClick={() => openTransaction(transaction)}><Pencil size={14} /></IconButton><IconButton label={`Duplicate ${transaction.title}`} onClick={() => duplicateTransaction(transaction.id)}><Copy size={14} /></IconButton><IconButton label={`Delete ${transaction.title}`} onClick={() => setDeleting(transaction)}><Trash2 size={14} /></IconButton></div></td></motion.tr>)}</AnimatePresence></tbody></table></div> : <EmptyState title="No transactions match" description="Try clearing a filter, or add a new record to your ledger." action={<><Button onClick={reset}>Clear filters</Button><Button variant="primary" onClick={() => openTransaction()}>Add transaction</Button></>} icon={<Search size={25} />} />}
      <footer className="table-footer"><span>Showing {visible.length ? (safePage - 1) * perPage + 1 : 0}–{Math.min(safePage * perPage, filtered.length)} of {filtered.length}</span><div><IconButton label="Previous page" disabled={safePage <= 1} onClick={() => setPage(safePage - 1)}><ChevronLeft size={16} /></IconButton><span>Page {safePage} of {pages}</span><IconButton label="Next page" disabled={safePage >= pages} onClick={() => setPage(safePage + 1)}><ChevronRight size={16} /></IconButton></div></footer>
    </section>
    <Modal open={Boolean(selected)} onClose={() => setSelected(null)} title={selected?.title ?? "Transaction details"} description={selected ? `${selected.type} recorded on ${formatDate(selected.date, state.preferences.dateFormat)}` : undefined}>
      {selected && <div className="transaction-details"><div className={`detail-amount ${selected.type}`}>{selected.type === "income" ? "+" : selected.type === "expense" ? "−" : ""}{money(selected.amount, state.preferences.currency, 2)}</div><dl><div><dt>Category</dt><dd>{selected.category}</dd></div><div><dt>Account</dt><dd>{accountName(selected.accountId)}</dd></div>{selected.toAccountId && <div><dt>Destination</dt><dd>{accountName(selected.toAccountId)}</dd></div>}<div><dt>Payment method</dt><dd>{selected.paymentMethod}</dd></div><div><dt>Notes</dt><dd>{selected.notes || "None"}</dd></div><div><dt>Tags</dt><dd>{selected.tags.length ? selected.tags.map((tag) => <Badge key={tag}>{tag}</Badge>) : "None"}</dd></div><div><dt>Receipt reference</dt><dd>{selected.receipt || "None"}</dd></div>{selected.recurringKey && <div><dt>Recurring key</dt><dd className="mono">{selected.recurringKey}</dd></div>}</dl><div className="modal-actions spread"><Button variant="danger" onClick={() => { setDeleting(selected); setSelected(null); }}><Trash2 size={15} />Delete</Button><div><Button onClick={() => { duplicateTransaction(selected.id); setSelected(null); }}><Copy size={15} />Duplicate</Button><Button variant="primary" onClick={() => { openTransaction(selected); setSelected(null); }}><Pencil size={15} />Edit</Button></div></div></div>}
    </Modal>
    <ConfirmDialog open={Boolean(deleting)} onClose={() => setDeleting(null)} onConfirm={() => deleting && deleteTransaction(deleting.id)} title={`Delete “${deleting?.title ?? "transaction"}”?`} description="This record will be removed from totals, charts, account balances, and reports." />
  </div>;
}
