"use client";

import { useMemo, useState, type FormEvent, type ReactNode } from "react";
import { ArrowRight, Check, CopyPlus, Info, Landmark, Sparkles } from "lucide-react";
import { useFinance } from "@/context/FinanceContext";
import {
  EXPENSE_CATEGORIES, INCOME_CATEGORIES, PAYMENT_METHODS, goalMonthlyRequirement, goalProgress,
  goalSaved, money, nextOccurrence, todayISO,
} from "@/lib/finance";
import type {
  Account, Budget, Debt, Frequency, RecurringBill, SavingsGoal, Transaction, TransactionDraft, TransactionType,
} from "@/lib/finance-types";
import { Button, Field, Input, Modal, ProgressBar, Segmented, Select } from "./ui";

function FormFooter({ onClose, label, disabled = false }: { onClose: () => void; label: string; disabled?: boolean }) {
  return <div className="modal-actions"><Button type="button" onClick={onClose}>Cancel</Button><Button type="submit" variant="primary" disabled={disabled}>{label}<ArrowRight size={15} /></Button></div>;
}
function FormError({ children }: { children: ReactNode }) {
  return children ? <div className="form-error" role="alert">{children}</div> : null;
}

export function TransactionForm({ transaction, onClose, presetType, presetAccountId }: { transaction?: Transaction; onClose: () => void; presetType?: TransactionType; presetAccountId?: string }) {
  const { state, saveTransaction, saveBill, addCustomCategory } = useFinance();
  const [type, setType] = useState<TransactionType>(transaction?.type ?? presetType ?? "expense");
  const [title, setTitle] = useState(transaction?.title ?? "");
  const [amount, setAmount] = useState(transaction?.amount.toString() ?? "");
  const [category, setCategory] = useState(transaction?.category ?? "Food");
  const [date, setDate] = useState(transaction?.date ?? todayISO());
  const [paymentMethod, setPaymentMethod] = useState(transaction?.paymentMethod ?? "UPI");
  const [accountId, setAccountId] = useState(transaction?.accountId ?? presetAccountId ?? state.accounts[0]?.id ?? "");
  const [toAccountId, setToAccountId] = useState(transaction?.toAccountId ?? state.accounts[1]?.id ?? "");
  const [notes, setNotes] = useState(transaction?.notes ?? "");
  const [tags, setTags] = useState(transaction?.tags.join(", ") ?? "");
  const [receipt, setReceipt] = useState(transaction?.receipt ?? "");
  const [customCategory, setCustomCategory] = useState("");
  const [showCustom, setShowCustom] = useState(false);
  const [repeat, setRepeat] = useState(false);
  const [frequency, setFrequency] = useState<Frequency>("monthly");
  const [error, setError] = useState("");
  const [duplicate, setDuplicate] = useState(false);
  const [force, setForce] = useState(false);
  const categories = type === "income" ? [...INCOME_CATEGORIES, ...state.customIncomeCategories] : [...EXPENSE_CATEGORIES, ...state.customExpenseCategories];

  const changeType = (next: TransactionType) => {
    setType(next);
    setCategory(next === "income" ? "Salary" : next === "transfer" ? "Internal Transfer" : "Food");
    setShowCustom(false);
    setDuplicate(false);
  };
  const submit = (event: FormEvent) => {
    event.preventDefault();
    setError("");
    const finalCategory = showCustom ? customCategory.trim() : type === "transfer" ? "Internal Transfer" : category;
    if (showCustom && !finalCategory) { setError("Name your custom category."); return; }
    const draft: TransactionDraft = {
      title, amount: Number(amount), type, category: finalCategory, date, paymentMethod, accountId,
      toAccountId: type === "transfer" ? toAccountId : undefined, notes,
      tags: tags.split(",").map((tag) => tag.trim()).filter(Boolean), receipt: receipt || undefined,
      recurringKey: transaction?.recurringKey,
    };
    if (!transaction && !force && !duplicate) {
      const match = state.transactions.find((item) => item.title.trim().toLowerCase() === title.trim().toLowerCase() && item.amount === Number(amount) && item.date === date && item.accountId === accountId && item.type === type);
      if (match) { setDuplicate(true); return; }
    }
    const result = saveTransaction(draft, transaction?.id);
    if (!result.ok) { setError(result.message); return; }
    if (showCustom && finalCategory) addCustomCategory(finalCategory, type === "income" ? "income" : "expense");
    if (repeat && !transaction && type === "expense") {
      saveBill({ name: title, amount: Number(amount), frequency, nextDueDate: nextOccurrence(date, frequency), category: finalCategory, accountId, reminderDays: 3, autoGenerate: false, active: true });
    }
    onClose();
  };
  return <form className="entity-form" onSubmit={submit}>
    <Segmented value={type} onChange={changeType} label="Transaction type" options={[{ value: "expense", label: "Expense" }, { value: "income", label: "Income" }, { value: "transfer", label: "Transfer" }]} />
    {type === "transfer" && <div className="form-note"><Info size={15} /><span>Transfers move money between your manual accounts. They never count as income or expenses.</span></div>}
    <FormError>{error}</FormError>
    {duplicate && <div className="duplicate-warning"><CopyPlus size={18} /><div><strong>Possible duplicate found</strong><p>A matching title, amount, date, account, and type already exists. Review it, or select “Save anyway” to confirm this is separate.</p></div></div>}
    <Field label="Title"><Input value={title} onChange={(event) => { setTitle(event.target.value); setDuplicate(false); setForce(false); }} placeholder={type === "income" ? "e.g. Client design retainer" : type === "transfer" ? "e.g. Move to travel wallet" : "e.g. Dinner with friends"} required /></Field>
    <div className="form-grid">
      <Field label={`Amount (${state.preferences.currency})`}><Input type="number" min="0.01" step="0.01" value={amount} onChange={(event) => { setAmount(event.target.value); setDuplicate(false); setForce(false); }} placeholder="0.00" required /></Field>
      <Field label="Date"><Input type="date" value={date} onChange={(event) => { setDate(event.target.value); setDuplicate(false); setForce(false); }} required /></Field>
    </div>
    {type !== "transfer" && <Field label="Category">
      <Select value={showCustom ? "__custom" : category} onChange={(event) => { if (event.target.value === "__custom") setShowCustom(true); else { setShowCustom(false); setCategory(event.target.value); } }}>
        {categories.map((item) => <option key={item}>{item}</option>)}<option value="__custom">+ Create custom category</option>
      </Select>
    </Field>}
    {showCustom && <Field label="Custom category name"><Input value={customCategory} onChange={(event) => setCustomCategory(event.target.value)} placeholder="e.g. Pet Care" autoFocus /></Field>}
    <div className="form-grid">
      <Field label={type === "transfer" ? "From account" : "Account"}><Select value={accountId} onChange={(event) => setAccountId(event.target.value)}>{state.accounts.map((account) => <option value={account.id} key={account.id}>{account.name}</option>)}</Select></Field>
      {type === "transfer" ? <Field label="To account"><Select value={toAccountId} onChange={(event) => setToAccountId(event.target.value)}>{state.accounts.map((account) => <option value={account.id} key={account.id}>{account.name}</option>)}</Select></Field>
        : <Field label="Payment method"><Select value={paymentMethod} onChange={(event) => setPaymentMethod(event.target.value)}>{PAYMENT_METHODS.map((method) => <option key={method}>{method}</option>)}</Select></Field>}
    </div>
    <Field label="Notes" hint="Optional"><textarea className="input textarea" rows={3} value={notes} onChange={(event) => setNotes(event.target.value)} placeholder="Context that will be useful later" /></Field>
    <div className="form-grid">
      <Field label="Tags" hint="Comma separated"><Input value={tags} onChange={(event) => setTags(event.target.value)} placeholder="work, deductible" /></Field>
      <Field label="Receipt reference" hint="Filename stored locally"><Input type="file" accept="image/*,.pdf" onChange={(event) => setReceipt(event.target.files?.[0]?.name ?? "")} /></Field>
    </div>
    {receipt && <p className="receipt-note">Receipt reference: {receipt}. The file itself is not uploaded or persisted.</p>}
    {!transaction && type === "expense" && <div className="repeat-control"><label><input type="checkbox" checked={repeat} onChange={(event) => setRepeat(event.target.checked)} /><span><strong>Repeats on a schedule</strong><small>Also creates a recurring bill for future occurrences.</small></span></label>{repeat && <Select value={frequency} onChange={(event) => setFrequency(event.target.value as Frequency)}><option value="daily">Daily</option><option value="weekly">Weekly</option><option value="monthly">Monthly</option><option value="yearly">Yearly</option></Select>}</div>}
    <div className="modal-actions"><Button type="button" onClick={onClose}>Cancel</Button><Button type="submit" variant="primary" onClick={() => { if (duplicate) setForce(true); }}>{duplicate ? "Save anyway" : transaction ? "Save changes" : "Add transaction"}<ArrowRight size={15} /></Button></div>
  </form>;
}

export function AccountForm({ account, onClose }: { account?: Account; onClose: () => void }) {
  const { saveAccount } = useFinance();
  const [name, setName] = useState(account?.name ?? "");
  const [type, setType] = useState<Account["type"]>(account?.type ?? "Savings Account");
  const [openingBalance, setOpeningBalance] = useState(account?.openingBalance.toString() ?? "0");
  const [color, setColor] = useState(account?.color ?? "#C6A76A");
  const [error, setError] = useState("");
  const submit = (event: FormEvent) => { event.preventDefault(); const result = saveAccount({ name, type, openingBalance: Number(openingBalance), color }, account?.id); if (result.ok) onClose(); else setError(result.message); };
  return <form className="entity-form" onSubmit={submit}><FormError>{error}</FormError><div className="form-note"><Landmark size={16} /><span>This is a manually tracked balance, not a live bank connection.</span></div>
    <Field label="Account name"><Input value={name} onChange={(event) => setName(event.target.value)} placeholder="e.g. HDFC Savings" required /></Field>
    <div className="form-grid"><Field label="Account type"><Select value={type} onChange={(event) => setType(event.target.value as Account["type"])}>{["Cash", "Savings Account", "Current Account", "Wallet", "Other"].map((item) => <option key={item}>{item}</option>)}</Select></Field><Field label="Opening balance"><Input type="number" step="0.01" value={openingBalance} onChange={(event) => setOpeningBalance(event.target.value)} required /></Field></div>
    <Field label="Accent colour"><div className="colour-options">{["#C6A76A", "#6C9EFF", "#18C78B", "#B28DFF", "#EF6464"].map((item) => <button type="button" key={item} aria-label={`Use ${item}`} className={color === item ? "active" : ""} style={{ background: item }} onClick={() => setColor(item)}>{color === item && <Check size={14} />}</button>)}</div></Field>
    <FormFooter onClose={onClose} label={account ? "Save account" : "Create account"} />
  </form>;
}

export function BudgetForm({ budget, onClose }: { budget?: Budget; onClose: () => void }) {
  const { state, saveBudget } = useFinance();
  const [category, setCategory] = useState(budget?.category ?? "Food");
  const [limit, setLimit] = useState(budget?.limit.toString() ?? "");
  const [period, setPeriod] = useState<Budget["period"]>(budget?.period ?? "monthly");
  const [carryForward, setCarryForward] = useState(budget?.carryForward ?? false);
  const [error, setError] = useState("");
  const submit = (event: FormEvent) => { event.preventDefault(); const result = saveBudget({ category, limit: Number(limit), period, carryForward }, budget?.id); if (result.ok) onClose(); else setError(result.message); };
  return <form className="entity-form" onSubmit={submit}><FormError>{error}</FormError>
    <Field label="Expense category"><Select value={category} onChange={(event) => setCategory(event.target.value)}>{[...EXPENSE_CATEGORIES, ...state.customExpenseCategories].map((item) => <option key={item}>{item}</option>)}</Select></Field>
    <div className="form-grid"><Field label="Spending limit"><Input type="number" min="1" step="0.01" value={limit} onChange={(event) => setLimit(event.target.value)} placeholder="10000" required /></Field><Field label="Budget period"><Select value={period} onChange={(event) => setPeriod(event.target.value as Budget["period"])}><option value="monthly">Monthly</option><option value="quarterly">Quarterly</option><option value="yearly">Yearly</option></Select></Field></div>
    <label className="toggle-row"><span><strong>Carry forward unused allowance</strong><small>Unused allowance from the immediately preceding period is added to this period.</small></span><input type="checkbox" checked={carryForward} onChange={(event) => setCarryForward(event.target.checked)} /></label>
    <FormFooter onClose={onClose} label={budget ? "Save budget" : "Create budget"} />
  </form>;
}

export function GoalForm({ goal, onClose }: { goal?: SavingsGoal; onClose: () => void }) {
  const { saveGoal } = useFinance();
  const [name, setName] = useState(goal?.name ?? "");
  const [target, setTarget] = useState(goal?.target.toString() ?? "");
  const [initialSaved, setInitialSaved] = useState(goal?.initialSaved.toString() ?? "0");
  const [dueDate, setDueDate] = useState(goal?.dueDate ?? `${new Date().getFullYear() + 1}-12-31`);
  const [color, setColor] = useState(goal?.color ?? "#C6A76A");
  const [error, setError] = useState("");
  const submit = (event: FormEvent) => { event.preventDefault(); const result = saveGoal({ name, target: Number(target), initialSaved: Number(initialSaved), dueDate, color }, goal?.id); if (result.ok) onClose(); else setError(result.message); };
  return <form className="entity-form" onSubmit={submit}><FormError>{error}</FormError><div className="form-note"><Info size={15} /><span>Goal savings are manually tracked allocations and do not represent a separate bank balance.</span></div>
    <Field label="Goal name"><Input value={name} onChange={(event) => setName(event.target.value)} placeholder="e.g. Emergency Fund" required /></Field>
    <div className="form-grid"><Field label="Target amount"><Input type="number" min="1" step="0.01" value={target} onChange={(event) => setTarget(event.target.value)} required /></Field><Field label="Target date"><Input type="date" value={dueDate} onChange={(event) => setDueDate(event.target.value)} required /></Field></div>
    <Field label={goal ? "Savings outside contributions" : "Already saved"} hint={goal ? "Contribution history remains separate" : "Optional"}><Input type="number" min="0" step="0.01" value={initialSaved} onChange={(event) => setInitialSaved(event.target.value)} /></Field>
    <Field label="Goal colour"><div className="colour-options">{["#C6A76A", "#6C9EFF", "#18C78B", "#B28DFF", "#EF6464"].map((item) => <button type="button" key={item} className={color === item ? "active" : ""} style={{ background: item }} onClick={() => setColor(item)} aria-label={`Use ${item}`} />)}</div></Field>
    <FormFooter onClose={onClose} label={goal ? "Save goal" : "Create goal"} />
  </form>;
}

export function ContributionForm({ goal, onClose }: { goal: SavingsGoal; onClose: () => void }) {
  const { state, contributeGoal } = useFinance();
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState(todayISO());
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const saved = goalSaved(goal);
  const submit = (event: FormEvent) => { event.preventDefault(); const result = contributeGoal(goal.id, Number(amount), date, note); if (result.ok) onClose(); else setError(result.message); };
  return <form className="entity-form" onSubmit={submit}><FormError>{error}</FormError>
    <div className="contribution-preview"><div><span>{goal.name}</span><strong>{money(saved, state.preferences.currency)} <small>of {money(goal.target, state.preferences.currency)}</small></strong></div><b>{Math.round(goalProgress(goal))}%</b></div><ProgressBar value={goalProgress(goal)} color={goal.color} />
    <Field label="Contribution amount"><Input type="number" min="0.01" step="0.01" value={amount} onChange={(event) => setAmount(event.target.value)} placeholder={Math.ceil(goalMonthlyRequirement(goal)).toString()} autoFocus required /></Field>
    <div className="quick-amounts">{[500, 1000, 5000, 10000].map((value) => <Button type="button" key={value} onClick={() => setAmount(value.toString())}>+ {money(value, state.preferences.currency)}</Button>)}</div>
    <div className="form-grid"><Field label="Contribution date"><Input type="date" value={date} onChange={(event) => setDate(event.target.value)} /></Field><Field label="Note" hint="Optional"><Input value={note} onChange={(event) => setNote(event.target.value)} placeholder="Monthly allocation" /></Field></div>
    <FormFooter onClose={onClose} label="Add contribution" />
  </form>;
}

export function BillForm({ bill, onClose }: { bill?: RecurringBill; onClose: () => void }) {
  const { state, saveBill } = useFinance();
  const [name, setName] = useState(bill?.name ?? "");
  const [amount, setAmount] = useState(bill?.amount.toString() ?? "");
  const [frequency, setFrequency] = useState<Frequency>(bill?.frequency ?? "monthly");
  const [nextDueDate, setNextDueDate] = useState(bill?.nextDueDate ?? todayISO());
  const [category, setCategory] = useState(bill?.category ?? "Utilities");
  const [accountId, setAccountId] = useState(bill?.accountId ?? state.accounts[0]?.id ?? "");
  const [reminderDays, setReminderDays] = useState(bill?.reminderDays.toString() ?? "3");
  const [autoGenerate, setAutoGenerate] = useState(bill?.autoGenerate ?? false);
  const [active, setActive] = useState(bill?.active ?? true);
  const [error, setError] = useState("");
  const submit = (event: FormEvent) => { event.preventDefault(); const result = saveBill({ name, amount: Number(amount), frequency, nextDueDate, category, accountId, reminderDays: Number(reminderDays), autoGenerate, active }, bill?.id); if (result.ok) onClose(); else setError(result.message); };
  return <form className="entity-form" onSubmit={submit}><FormError>{error}</FormError>
    <Field label="Payment name"><Input value={name} onChange={(event) => setName(event.target.value)} placeholder="e.g. Electricity bill" required /></Field>
    <div className="form-grid"><Field label="Amount"><Input type="number" min="0.01" step="0.01" value={amount} onChange={(event) => setAmount(event.target.value)} required /></Field><Field label="Frequency"><Select value={frequency} onChange={(event) => setFrequency(event.target.value as Frequency)}><option value="daily">Daily</option><option value="weekly">Weekly</option><option value="monthly">Monthly</option><option value="yearly">Yearly</option></Select></Field></div>
    <div className="form-grid"><Field label="Next due date"><Input type="date" value={nextDueDate} onChange={(event) => setNextDueDate(event.target.value)} required /></Field><Field label="Category"><Select value={category} onChange={(event) => setCategory(event.target.value)}>{[...EXPENSE_CATEGORIES, ...state.customExpenseCategories].map((item) => <option key={item}>{item}</option>)}</Select></Field></div>
    <div className="form-grid"><Field label="Pay from"><Select value={accountId} onChange={(event) => setAccountId(event.target.value)}>{state.accounts.map((account) => <option value={account.id} key={account.id}>{account.name}</option>)}</Select></Field><Field label="Remind days before"><Input type="number" min="0" max="90" value={reminderDays} onChange={(event) => setReminderDays(event.target.value)} /></Field></div>
    <label className="toggle-row"><span><strong>Active schedule</strong><small>Pause reminders and calendar occurrences without deleting history.</small></span><input type="checkbox" checked={active} onChange={(event) => setActive(event.target.checked)} /></label>
    <label className="toggle-row"><span><strong>Auto-generate preference</strong><small>Marks this bill for automatic posting when background sync becomes available. This local prototype still requires you to select “Post transaction”.</small></span><input type="checkbox" checked={autoGenerate} onChange={(event) => setAutoGenerate(event.target.checked)} /></label>
    <FormFooter onClose={onClose} label={bill ? "Save schedule" : "Add recurring payment"} />
  </form>;
}

export function DebtForm({ debt, onClose }: { debt?: Debt; onClose: () => void }) {
  const { saveDebt } = useFinance();
  const [name, setName] = useState(debt?.name ?? "");
  const [principal, setPrincipal] = useState(debt?.principal.toString() ?? "");
  const [outstanding, setOutstanding] = useState(debt?.outstanding.toString() ?? "");
  const [interestRate, setInterestRate] = useState(debt?.interestRate.toString() ?? "10");
  const [emi, setEmi] = useState(debt?.emi.toString() ?? "");
  const [frequency, setFrequency] = useState<Frequency>(debt?.frequency ?? "monthly");
  const [startDate, setStartDate] = useState(debt?.startDate ?? todayISO());
  const [endDate, setEndDate] = useState(debt?.endDate ?? `${new Date().getFullYear() + 5}-12-31`);
  const [nextDueDate, setNextDueDate] = useState(debt?.nextDueDate ?? todayISO());
  const [error, setError] = useState("");
  const submit = (event: FormEvent) => { event.preventDefault(); const result = saveDebt({ name, principal: Number(principal), outstanding: Number(outstanding), interestRate: Number(interestRate), emi: Number(emi), frequency, startDate, endDate, nextDueDate }, debt?.id); if (result.ok) onClose(); else setError(result.message); };
  return <form className="entity-form" onSubmit={submit}><FormError>{error}</FormError><div className="form-note"><Info size={15} /><span>User-entered records and estimates only. Always use your lender statement for official balances and dates.</span></div>
    <Field label="Loan name"><Input value={name} onChange={(event) => setName(event.target.value)} placeholder="e.g. Car Loan · HDFC" required /></Field>
    <div className="form-grid"><Field label="Original loan amount"><Input type="number" min="1" step="0.01" value={principal} onChange={(event) => setPrincipal(event.target.value)} required /></Field><Field label="Current outstanding"><Input type="number" min="0" step="0.01" value={outstanding} onChange={(event) => setOutstanding(event.target.value)} required /></Field></div>
    <div className="form-grid"><Field label="Interest rate" hint="% per year"><Input type="number" min="0" max="100" step="0.01" value={interestRate} onChange={(event) => setInterestRate(event.target.value)} /></Field><Field label="Regular payment / EMI"><Input type="number" min="1" step="0.01" value={emi} onChange={(event) => setEmi(event.target.value)} required /></Field></div>
    <div className="form-grid"><Field label="Payment frequency"><Select value={frequency} onChange={(event) => setFrequency(event.target.value as Frequency)}><option value="weekly">Weekly</option><option value="monthly">Monthly</option><option value="yearly">Yearly</option></Select></Field><Field label="Next payment date"><Input type="date" value={nextDueDate} onChange={(event) => setNextDueDate(event.target.value)} /></Field></div>
    <div className="form-grid"><Field label="Start date"><Input type="date" value={startDate} onChange={(event) => setStartDate(event.target.value)} /></Field><Field label="Expected end date"><Input type="date" value={endDate} onChange={(event) => setEndDate(event.target.value)} /></Field></div>
    <FormFooter onClose={onClose} label={debt ? "Save debt record" : "Add debt record"} />
  </form>;
}

export function DebtPaymentForm({ debt, onClose }: { debt: Debt; onClose: () => void }) {
  const { state, recordDebtPayment } = useFinance();
  const [amount, setAmount] = useState(debt.emi.toString());
  const [date, setDate] = useState(todayISO());
  const [note, setNote] = useState("Regular scheduled payment");
  const [createTransaction, setCreateTransaction] = useState(true);
  const [error, setError] = useState("");
  const submit = (event: FormEvent) => { event.preventDefault(); const result = recordDebtPayment(debt.id, Number(amount), date, note, createTransaction); if (result.ok) onClose(); else setError(result.message); };
  return <form className="entity-form" onSubmit={submit}><FormError>{error}</FormError>
    <div className="contribution-preview"><div><span>{debt.name}</span><strong>{money(debt.outstanding, state.preferences.currency)} <small>recorded outstanding</small></strong></div></div>
    <div className="form-grid"><Field label="Payment amount"><Input type="number" min="0.01" step="0.01" value={amount} onChange={(event) => setAmount(event.target.value)} required /></Field><Field label="Payment date"><Input type="date" value={date} onChange={(event) => setDate(event.target.value)} required /></Field></div>
    <Field label="Note"><Input value={note} onChange={(event) => setNote(event.target.value)} /></Field>
    <label className="toggle-row"><span><strong>Also add an expense transaction</strong><small>Turn off if this payment is already in your transactions, to avoid double counting.</small></span><input type="checkbox" checked={createTransaction} onChange={(event) => setCreateTransaction(event.target.checked)} /></label>
    <FormFooter onClose={onClose} label="Record payment" />
  </form>;
}

export function Onboarding({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { state, completeOnboarding, clearWorkspace } = useFinance();
  const [step, setStep] = useState(0);
  const [name, setName] = useState(state.preferences.displayName);
  const [currency, setCurrency] = useState(state.preferences.currency);
  const [openingBalance, setOpeningBalance] = useState(state.accounts[0]?.openingBalance.toString() ?? "0");
  const [monthlyIncome, setMonthlyIncome] = useState(state.preferences.monthlyIncome.toString());
  const [monthlyBudget, setMonthlyBudget] = useState(state.preferences.monthlyBudget.toString());
  const [goal, setGoal] = useState("Build a resilient emergency fund");
  const [keepSample, setKeepSample] = useState(true);
  const finish = () => {
    if (!keepSample) clearWorkspace();
    completeOnboarding({ displayName: name.trim() || "My Workspace", currency, monthlyIncome: Number(monthlyIncome) || 0, monthlyBudget: Number(monthlyBudget) || 0, financialIntention: goal.trim(), sampleData: keepSample }, Number(openingBalance) || 0, keepSample ? state.accounts[0]?.id : "primary");
    onClose();
  };
  return <Modal open={open} onClose={onClose} title="Make your money make sense." description="A two-minute setup. Everything stays in this browser until you export it." wide>
    <div className="onboarding-steps">{["Your profile", "Monthly picture", "Your starting point"].map((label, index) => <div className={index === step ? "active" : index < step ? "done" : ""} key={label}><span>{index < step ? <Check size={13} /> : index + 1}</span><small>{label}</small></div>)}</div>
    {step === 0 && <div className="onboarding-pane"><span className="eyebrow">Welcome to SpendWise</span><h3>First, what should we call you?</h3><p>Your display name personalises the dashboard. No account or bank login is required.</p><div className="form-grid"><Field label="Display name"><Input value={name} onChange={(event) => setName(event.target.value)} placeholder="Your name" /></Field><Field label="Preferred currency"><Select value={currency} onChange={(event) => setCurrency(event.target.value as typeof currency)}><option value="INR">INR · Indian Rupee (₹)</option><option value="USD">USD · US Dollar ($)</option><option value="EUR">EUR · Euro (€)</option><option value="GBP">GBP · Pound (£)</option></Select></Field></div></div>}
    {step === 1 && <div className="onboarding-pane"><span className="eyebrow">Optional, but useful</span><h3>Set your monthly baseline.</h3><p>You can change or skip any of these figures. They are planning inputs, not fetched bank data.</p><Field label="Opening balance for your first account"><Input type="number" step="0.01" value={openingBalance} onChange={(event) => setOpeningBalance(event.target.value)} /></Field><div className="form-grid"><Field label="Typical monthly income"><Input type="number" min="0" value={monthlyIncome} onChange={(event) => setMonthlyIncome(event.target.value)} /></Field><Field label="Monthly spending budget"><Input type="number" min="0" value={monthlyBudget} onChange={(event) => setMonthlyBudget(event.target.value)} /></Field></div></div>}
    {step === 2 && <div className="onboarding-pane"><span className="eyebrow">Start with context</span><h3>Explore with sample data, or begin clean.</h3><p>The sample workspace contains six months of individually labelled transactions, accounts, goals, bills and loans. It is always marked as sample data and can be reset.</p><label className="sample-choice"><input type="radio" checked={keepSample} onChange={() => setKeepSample(true)} /><Sparkles size={20} /><span><strong>Keep the sample workspace</strong><small>Recommended for exploring every feature immediately.</small></span></label><label className="sample-choice"><input type="radio" checked={!keepSample} onChange={() => setKeepSample(false)} /><Landmark size={20} /><span><strong>Start with an empty workspace</strong><small>Keep your settings and one manual account; remove sample records.</small></span></label><Field label="First financial intention" hint="Optional note for yourself"><Input value={goal} onChange={(event) => setGoal(event.target.value)} /></Field></div>}
    <div className="modal-actions onboarding-actions"><Button onClick={step === 0 ? onClose : () => setStep(step - 1)}>{step === 0 ? "Skip setup" : "Back"}</Button>{step < 2 ? <Button variant="primary" onClick={() => setStep(step + 1)}>Continue<ArrowRight size={15} /></Button> : <Button variant="primary" onClick={finish}>Open my workspace<ArrowRight size={15} /></Button>}</div>
  </Modal>;
}
