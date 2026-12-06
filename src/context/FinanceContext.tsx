"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { AlertCircle, Check, Info, X } from "lucide-react";
import { createDemoData, createEmptyData } from "@/lib/demo-data";
import { localWorkspaceStorage } from "@/services/workspace-storage";
import {
  budgetAllowance, budgetSpent, nextOccurrence, roundMoney, todayISO, validateImport,
} from "@/lib/finance";
import type {
  AccountDraft, BillDraft, BudgetDraft, DebtDraft, FinanceState, GoalDraft, Preferences,
  Transaction, TransactionDraft,
} from "@/lib/finance-types";

type Result = { ok: boolean; message: string };
type Toast = { id: string; message: string; tone: "success" | "error" | "info" };
export type NotificationItem = { id: string; title: string; detail: string; tone: "gold" | "red" | "blue" | "emerald"; href: string; date: string };

interface FinanceContextValue {
  state: FinanceState;
  ready: boolean;
  storageStatus: "loading" | "saved" | "error";
  notifications: NotificationItem[];
  unreadCount: number;
  toasts: Toast[];
  notify: (message: string, tone?: Toast["tone"]) => void;
  saveTransaction: (draft: TransactionDraft, id?: string) => Result;
  deleteTransaction: (id: string) => void;
  duplicateTransaction: (id: string) => void;
  importTransactions: (transactions: TransactionDraft[]) => number;
  saveAccount: (draft: AccountDraft, id?: string) => Result;
  deleteAccount: (id: string) => Result;
  saveBudget: (draft: BudgetDraft, id?: string) => Result;
  deleteBudget: (id: string) => void;
  saveGoal: (draft: GoalDraft, id?: string) => Result;
  deleteGoal: (id: string) => void;
  contributeGoal: (id: string, amount: number, date: string, note: string) => Result;
  saveBill: (draft: BillDraft, id?: string) => Result;
  deleteBill: (id: string) => void;
  generateBill: (id: string, dueDate?: string) => Result;
  saveDebt: (draft: DebtDraft, id?: string) => Result;
  deleteDebt: (id: string) => void;
  recordDebtPayment: (id: string, amount: number, date: string, note: string, createTransaction: boolean) => Result;
  updatePreferences: (patch: Partial<Preferences>) => void;
  addCustomCategory: (name: string, type: "income" | "expense") => void;
  markNotification: (id: string) => void;
  markAllNotifications: () => void;
  resetDemo: () => void;
  clearWorkspace: () => void;
  restoreState: (value: unknown) => Result;
  completeOnboarding: (patch: Partial<Preferences>, openingBalance: number, accountId?: string) => void;
}

const FinanceContext = createContext<FinanceContextValue | null>(null);
const uid = (prefix: string) => `${prefix}-${typeof crypto !== "undefined" && crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`}`;

function deriveNotifications(state: FinanceState): NotificationItem[] {
  const items: NotificationItem[] = [];
  if (state.preferences.budgetAlerts) {
    const allBudgets = [
      ...state.budgets,
      { id: "overall", category: "Overall", limit: state.preferences.monthlyBudget, period: "monthly" as const, carryForward: false },
    ].filter((budget) => budget.limit > 0);
    allBudgets.forEach((budget) => {
      const spent = budget.id === "overall"
        ? state.transactions.filter((item) => item.type === "expense" && item.date.startsWith(todayISO().slice(0, 7))).reduce((total, item) => total + item.amount, 0)
        : budgetSpent(budget, state.transactions);
      const allowance = budget.id === "overall" ? budget.limit : budgetAllowance(budget, state.transactions);
      const percent = allowance > 0 ? (spent / allowance) * 100 : 0;
      const crossed = [...state.preferences.thresholds].sort((a, b) => b - a).find((threshold) => percent >= threshold);
      if (crossed !== undefined) items.push({
        id: `budget-${budget.id}-${crossed}-${todayISO().slice(0, 7)}`,
        title: `${budget.category} budget crossed ${crossed}%`,
        detail: `${Math.round(percent)}% used · ${crossed >= 100 ? "Review spending or adjust the limit." : "A gentle checkpoint, not an alarm."}`,
        tone: crossed >= 100 ? "red" : crossed >= 90 ? "gold" : "blue",
        href: "/budgets", date: todayISO(),
      });
    });
  }
  if (state.preferences.billReminders) {
    state.bills.filter((bill) => bill.active).forEach((bill) => {
      const days = Math.ceil((new Date(`${bill.nextDueDate}T12:00:00`).getTime() - new Date(`${todayISO()}T12:00:00`).getTime()) / 86400000);
      if (days <= bill.reminderDays) items.push({
        id: `bill-${bill.id}-${bill.nextDueDate}`,
        title: days < 0 ? `${bill.name} is overdue` : days === 0 ? `${bill.name} is due today` : `${bill.name} due in ${days} day${days === 1 ? "" : "s"}`,
        detail: `${bill.category} · Review the bill before posting a transaction.`,
        tone: days < 0 ? "red" : "gold", href: "/bills", date: bill.nextDueDate,
      });
    });
  }
  state.goals.filter((goal) => goal.initialSaved + goal.contributions.reduce((sum, item) => sum + item.amount, 0) >= goal.target).forEach((goal) => items.push({
    id: `goal-${goal.id}-complete`, title: `${goal.name} is fully funded`, detail: "Milestone reached. Review your next priority when you are ready.",
    tone: "emerald", href: "/goals", date: todayISO(),
  }));
  return items.sort((a, b) => b.date.localeCompare(a.date));
}

export function FinanceProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<FinanceState>(() => createDemoData());
  const [ready, setReady] = useState(false);
  const [storageStatus, setStorageStatus] = useState<"loading" | "saved" | "error">("loading");
  const [toasts, setToasts] = useState<Toast[]>([]);
  const hydrated = useRef(false);

  const notify = useCallback((message: string, tone: Toast["tone"] = "success") => {
    const id = uid("toast");
    setToasts((current) => [...current.slice(-2), { id, message, tone }]);
    window.setTimeout(() => setToasts((current) => current.filter((toast) => toast.id !== id)), 4200);
  }, []);

  useEffect(() => {
    const loaded = localWorkspaceStorage.load();
    setState(loaded.state);
    hydrated.current = true;
    setStorageStatus(loaded.error ? "error" : "saved");
    setReady(true);
  }, []);

  useEffect(() => {
    document.documentElement.dataset.theme = state.preferences.theme;
    document.documentElement.style.colorScheme = state.preferences.theme;
  }, [state.preferences.theme]);

  useEffect(() => {
    if (!ready || !hydrated.current) return;
    setStorageStatus(localWorkspaceStorage.save(state) ? "saved" : "error");
  }, [state, ready]);

  const saveTransaction = useCallback((draft: TransactionDraft, id?: string): Result => {
    if (!draft.title.trim()) return { ok: false, message: "Add a transaction title." };
    if (!Number.isFinite(draft.amount) || draft.amount <= 0) return { ok: false, message: "Amount must be greater than zero." };
    if (!draft.date || !state.accounts.some((account) => account.id === draft.accountId)) return { ok: false, message: "Choose a valid date and account." };
    if (draft.type === "transfer" && (!draft.toAccountId || draft.toAccountId === draft.accountId)) return { ok: false, message: "Choose a different destination account." };
    const transaction: Transaction = { ...draft, title: draft.title.trim(), amount: roundMoney(draft.amount), id: id ?? uid("txn"), createdAt: id ? state.transactions.find((item) => item.id === id)?.createdAt ?? new Date().toISOString() : new Date().toISOString() };
    setState((current) => ({ ...current, transactions: id ? current.transactions.map((item) => item.id === id ? transaction : item) : [transaction, ...current.transactions] }));
    notify(id ? "Transaction updated across your workspace." : draft.type === "transfer" ? "Transfer recorded. Income and expenses are unchanged." : "Transaction added to your workspace.");
    return { ok: true, message: "Saved" };
  }, [notify, state.accounts, state.transactions]);

  const deleteTransaction = useCallback((id: string) => {
    setState((current) => ({ ...current, transactions: current.transactions.filter((item) => item.id !== id) }));
    notify("Transaction deleted. Balances have been recalculated.", "info");
  }, [notify]);

  const duplicateTransaction = useCallback((id: string) => {
    const source = state.transactions.find((item) => item.id === id);
    if (!source) return;
    const copy = { ...source, id: uid("txn"), title: `${source.title} (copy)`, recurringKey: undefined, createdAt: new Date().toISOString() };
    setState((current) => ({ ...current, transactions: [copy, ...current.transactions] }));
    notify("Transaction duplicated. Edit the copy if needed.");
  }, [notify, state.transactions]);

  const importTransactions = useCallback((transactions: TransactionDraft[]) => {
    const existing = new Set(state.transactions.map((item) => `${item.title.toLowerCase()}|${item.amount}|${item.date}|${item.accountId}`));
    const recurringKeys = new Set(state.transactions.map((item) => item.recurringKey).filter(Boolean));
    const unique = transactions.filter((item) => !existing.has(`${item.title.toLowerCase()}|${item.amount}|${item.date}|${item.accountId}`) && (!item.recurringKey || !recurringKeys.has(item.recurringKey)));
    setState((current) => ({ ...current, transactions: [...unique.map((item) => ({ ...item, amount: roundMoney(item.amount), id: uid("import"), createdAt: new Date().toISOString() })), ...current.transactions] }));
    notify(`${unique.length} transaction${unique.length === 1 ? "" : "s"} imported${transactions.length - unique.length ? ` · ${transactions.length - unique.length} duplicates skipped` : ""}.`);
    return unique.length;
  }, [notify, state.transactions]);

  const saveAccount = useCallback((draft: AccountDraft, id?: string): Result => {
    if (!draft.name.trim() || !Number.isFinite(draft.openingBalance)) return { ok: false, message: "Enter a name and valid opening balance." };
    setState((current) => ({ ...current, accounts: id ? current.accounts.map((item) => item.id === id ? { ...draft, id } : item) : [...current.accounts, { ...draft, id: uid("account") }] }));
    notify(id ? "Account details updated." : "Manual account created.");
    return { ok: true, message: "Saved" };
  }, [notify]);

  const deleteAccount = useCallback((id: string): Result => {
    if (state.accounts.length <= 1) return { ok: false, message: "Keep at least one account in your workspace." };
    if (state.transactions.some((item) => item.accountId === id || item.toAccountId === id)) return { ok: false, message: "This account has transaction history. Reassign those records before deleting it." };
    setState((current) => ({ ...current, accounts: current.accounts.filter((item) => item.id !== id) }));
    notify("Account removed.", "info");
    return { ok: true, message: "Deleted" };
  }, [notify, state.accounts.length, state.transactions]);

  const saveBudget = useCallback((draft: BudgetDraft, id?: string): Result => {
    if (!draft.category || !Number.isFinite(draft.limit) || draft.limit <= 0) return { ok: false, message: "Enter a category and a limit above zero." };
    if (state.budgets.some((item) => item.id !== id && item.category === draft.category && item.period === draft.period)) return { ok: false, message: "A budget already exists for this category and period." };
    setState((current) => ({ ...current, budgets: id ? current.budgets.map((item) => item.id === id ? { ...draft, id } : item) : [...current.budgets, { ...draft, id: uid("budget") }] }));
    notify(id ? "Budget limit updated." : "Category budget created.");
    return { ok: true, message: "Saved" };
  }, [notify, state.budgets]);

  const deleteBudget = useCallback((id: string) => {
    setState((current) => ({ ...current, budgets: current.budgets.filter((item) => item.id !== id) }));
    notify("Category budget removed.", "info");
  }, [notify]);

  const saveGoal = useCallback((draft: GoalDraft, id?: string): Result => {
    if (!draft.name.trim() || draft.target <= 0 || draft.initialSaved < 0 || !draft.dueDate) return { ok: false, message: "Enter a goal, positive target, existing savings, and target date." };
    setState((current) => ({ ...current, goals: id ? current.goals.map((item) => item.id === id ? { ...item, ...draft } : item) : [...current.goals, { ...draft, id: uid("goal"), contributions: [] }] }));
    notify(id ? "Savings goal updated." : "Savings goal created.");
    return { ok: true, message: "Saved" };
  }, [notify]);

  const deleteGoal = useCallback((id: string) => {
    setState((current) => ({ ...current, goals: current.goals.filter((item) => item.id !== id) }));
    notify("Savings goal deleted.", "info");
  }, [notify]);

  const contributeGoal = useCallback((id: string, amount: number, date: string, note: string): Result => {
    if (!Number.isFinite(amount) || amount <= 0 || !date) return { ok: false, message: "Enter a valid contribution and date." };
    setState((current) => ({ ...current, goals: current.goals.map((goal) => goal.id === id ? { ...goal, contributions: [...goal.contributions, { id: uid("contribution"), amount: roundMoney(amount), date, note }] } : goal) }));
    notify("Contribution added. Goal progress is up to date.");
    return { ok: true, message: "Saved" };
  }, [notify]);

  const saveBill = useCallback((draft: BillDraft, id?: string): Result => {
    if (!draft.name.trim() || draft.amount <= 0 || !draft.nextDueDate) return { ok: false, message: "Complete the bill name, amount, and next due date." };
    setState((current) => ({ ...current, bills: id ? current.bills.map((item) => item.id === id ? { ...draft, id } : item) : [...current.bills, { ...draft, id: uid("bill") }] }));
    notify(id ? "Recurring payment updated." : "Recurring payment added.");
    return { ok: true, message: "Saved" };
  }, [notify]);

  const deleteBill = useCallback((id: string) => {
    setState((current) => ({ ...current, bills: current.bills.filter((item) => item.id !== id) }));
    notify("Recurring payment deleted. Posted transactions were kept.", "info");
  }, [notify]);

  const generateBill = useCallback((id: string, dueDate?: string): Result => {
    const bill = state.bills.find((item) => item.id === id);
    if (!bill) return { ok: false, message: "Recurring payment not found." };
    const date = dueDate ?? bill.nextDueDate;
    const recurringKey = `${bill.id}:${date}`;
    if (state.transactions.some((item) => item.recurringKey === recurringKey)) return { ok: false, message: "This occurrence has already been posted. Duplicate prevented." };
    const transaction: Transaction = {
      id: uid("txn"), title: bill.name, amount: bill.amount, type: "expense", category: bill.category, date,
      paymentMethod: "Auto-debit", accountId: bill.accountId, notes: `Generated from recurring payment · ${date}`,
      tags: ["recurring"], recurringKey, createdAt: new Date().toISOString(),
    };
    setState((current) => ({ ...current, transactions: [transaction, ...current.transactions], bills: current.bills.map((item) => item.id === id ? { ...item, nextDueDate: nextOccurrence(date, item.frequency) } : item) }));
    notify(`${bill.name} posted once. Next due date advanced.`);
    return { ok: true, message: "Posted" };
  }, [notify, state.bills, state.transactions]);

  const saveDebt = useCallback((draft: DebtDraft, id?: string): Result => {
    if (!draft.name.trim() || draft.principal <= 0 || draft.outstanding < 0 || draft.emi <= 0) return { ok: false, message: "Enter a loan name, principal, outstanding balance, and payment amount." };
    setState((current) => ({ ...current, debts: id ? current.debts.map((item) => item.id === id ? { ...item, ...draft } : item) : [...current.debts, { ...draft, id: uid("debt"), payments: [] }] }));
    notify(id ? "Debt record updated." : "Debt record added.");
    return { ok: true, message: "Saved" };
  }, [notify]);

  const deleteDebt = useCallback((id: string) => {
    setState((current) => ({ ...current, debts: current.debts.filter((item) => item.id !== id) }));
    notify("Debt record deleted. Existing transactions were kept.", "info");
  }, [notify]);

  const recordDebtPayment = useCallback((id: string, amount: number, date: string, note: string, createTransaction: boolean): Result => {
    const debt = state.debts.find((item) => item.id === id);
    if (!debt || amount <= 0 || !date) return { ok: false, message: "Enter a valid payment amount and date." };
    const paymentId = uid("debt-payment");
    setState((current) => ({
      ...current,
      debts: current.debts.map((item) => item.id === id ? { ...item, outstanding: Math.max(0, roundMoney(item.outstanding - amount)), nextDueDate: nextOccurrence(date, item.frequency), payments: [{ id: paymentId, amount: roundMoney(amount), date, note }, ...item.payments] } : item),
      transactions: createTransaction ? [{ id: uid("txn"), title: `${debt.name} · payment`, amount: roundMoney(amount), type: "expense", category: "EMI & Debt", date, paymentMethod: "Bank Transfer", accountId: state.accounts[0]?.id ?? "", notes: note || "Manually recorded debt payment", tags: ["debt", "emi"], createdAt: new Date().toISOString() }, ...current.transactions] : current.transactions,
    }));
    notify(`Payment recorded${createTransaction ? " and added to expenses" : " without changing cash-flow totals"}.`);
    return { ok: true, message: "Saved" };
  }, [notify, state.accounts, state.debts]);

  const updatePreferences = useCallback((patch: Partial<Preferences>) => {
    setState((current) => ({ ...current, preferences: { ...current.preferences, ...patch } }));
  }, []);

  const addCustomCategory = useCallback((name: string, type: "income" | "expense") => {
    const clean = name.trim();
    if (!clean) return;
    setState((current) => type === "expense"
      ? { ...current, customExpenseCategories: [...new Set([...current.customExpenseCategories, clean])] }
      : { ...current, customIncomeCategories: [...new Set([...current.customIncomeCategories, clean])] });
    notify(`${clean} added to ${type} categories.`);
  }, [notify]);

  const markNotification = useCallback((id: string) => setState((current) => ({ ...current, readNotifications: [...new Set([...current.readNotifications, id])] })), []);
  const markAllNotifications = useCallback(() => setState((current) => ({ ...current, readNotifications: Array.from(new Set([...current.readNotifications, ...deriveNotifications(current).map((item) => item.id)])) })), []);

  const resetDemo = useCallback(() => {
    setState(createDemoData());
    notify("Demonstration workspace restored. Your previous local changes were replaced.", "info");
  }, [notify]);
  const clearWorkspace = useCallback(() => {
    setState({ ...createEmptyData(state.preferences.displayName), preferences: { ...createEmptyData().preferences, ...state.preferences, onboarded: true, sampleData: false, monthlyBudget: 0, monthlyIncome: 0 } });
    notify("Workspace cleared. Your appearance and profile preferences were kept.", "info");
  }, [notify, state.preferences]);
  const restoreState = useCallback((value: unknown): Result => {
    if (!validateImport(value)) return { ok: false, message: "This is not a valid SpendWise v3 backup." };
    setState(value);
    notify("Backup restored successfully.");
    return { ok: true, message: "Restored" };
  }, [notify]);

  const completeOnboarding = useCallback((patch: Partial<Preferences>, openingBalance: number, accountId?: string) => {
    setState((current) => ({
      ...current,
      accounts: current.accounts.map((account) => account.id === (accountId ?? current.accounts[0]?.id) ? { ...account, openingBalance: roundMoney(openingBalance) } : account),
      preferences: { ...current.preferences, ...patch, onboarded: true },
    }));
    notify("Your SpendWise workspace is ready.");
  }, [notify]);

  const notifications = useMemo(() => deriveNotifications(state), [state]);
  const unreadCount = notifications.filter((item) => !state.readNotifications.includes(item.id)).length;
  const value: FinanceContextValue = {
    state, ready, storageStatus, notifications, unreadCount, toasts, notify,
    saveTransaction, deleteTransaction, duplicateTransaction, importTransactions,
    saveAccount, deleteAccount, saveBudget, deleteBudget, saveGoal, deleteGoal, contributeGoal,
    saveBill, deleteBill, generateBill, saveDebt, deleteDebt, recordDebtPayment,
    updatePreferences, addCustomCategory, markNotification, markAllNotifications,
    resetDemo, clearWorkspace, restoreState, completeOnboarding,
  };

  return <FinanceContext.Provider value={value}>
    {children}
    <div className="toast-viewport" aria-live="polite" aria-atomic="false">
      <AnimatePresence initial={false}>
        {toasts.map((toast) => <motion.div key={toast.id} className={`toast toast-${toast.tone}`} initial={{ opacity: 0, y: 18, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, x: 30 }} role="status">
          {toast.tone === "success" ? <Check size={16} /> : toast.tone === "error" ? <AlertCircle size={16} /> : <Info size={16} />}
          <span>{toast.message}</span>
          <button aria-label="Dismiss message" onClick={() => setToasts((current) => current.filter((item) => item.id !== toast.id))}><X size={14} /></button>
        </motion.div>)}
      </AnimatePresence>
    </div>
  </FinanceContext.Provider>;
}

export function useFinance() {
  const context = useContext(FinanceContext);
  if (!context) throw new Error("useFinance must be used inside FinanceProvider");
  return context;
}
