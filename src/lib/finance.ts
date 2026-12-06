import type {
  Account,
  Budget,
  BudgetPeriod,
  DateRange,
  FinanceState,
  FinanceTotals,
  Frequency,
  RecurringBill,
  SavingsGoal,
  Transaction,
} from "./finance-types";

export const EXPENSE_CATEGORIES = [
  "Food", "Groceries", "Transportation", "Shopping", "Housing", "Utilities",
  "Healthcare", "Education", "Entertainment", "Travel", "Insurance",
  "EMI & Debt", "Subscriptions", "Personal Care", "Other",
];
export const INCOME_CATEGORIES = [
  "Salary", "Freelancing", "Business", "Investments", "Gifts", "Interest", "Other",
];
export const PAYMENT_METHODS = ["UPI", "Debit Card", "Credit Card", "Bank Transfer", "Cash", "Auto-debit", "Wallet"];

export const CATEGORY_COLORS: Record<string, string> = {
  Food: "#C6A76A", Groceries: "#18C78B", Transportation: "#6C9EFF", Shopping: "#B28DFF",
  Housing: "#EF6464", Utilities: "#E6B85C", Healthcare: "#F18FB1", Education: "#66C7D9",
  Entertainment: "#C084FC", Travel: "#4DD4AC", Insurance: "#8AA6D9", "EMI & Debt": "#E77979",
  Subscriptions: "#A98BE8", "Personal Care": "#E5A66F", Other: "#9BA3AE", Salary: "#18C78B",
  Freelancing: "#6C9EFF", Business: "#C6A76A", Investments: "#4DD4AC", Gifts: "#F18FB1", Interest: "#8AA6D9",
};

export const money = (value: number, currency = "INR", decimals = 0) => {
  const safe = Number.isFinite(value) ? value : 0;
  return new Intl.NumberFormat(currency === "INR" ? "en-IN" : "en-US", {
    style: "currency", currency, maximumFractionDigits: decimals, minimumFractionDigits: decimals,
  }).format(safe);
};

export const compactMoney = (value: number, currency = "INR") => {
  const abs = Math.abs(value);
  const symbol = currency === "INR" ? "₹" : currency === "USD" ? "$" : currency === "EUR" ? "€" : "£";
  if (currency === "INR" && abs >= 10000000) return `${symbol}${(value / 10000000).toFixed(1)}Cr`;
  if (currency === "INR" && abs >= 100000) return `${symbol}${(value / 100000).toFixed(1)}L`;
  if (abs >= 1000) return `${symbol}${(value / 1000).toFixed(abs >= 100000 ? 0 : 1)}k`;
  return money(value, currency);
};

export const isoDate = (date: Date) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};
export const todayISO = () => isoDate(new Date());
export const parseDate = (value: string) => new Date(`${value}T12:00:00`);
export const addDays = (value: string | Date, days: number) => {
  const date = typeof value === "string" ? parseDate(value) : new Date(value);
  date.setDate(date.getDate() + days);
  return isoDate(date);
};
export const shiftMonth = (value: string | Date, amount: number, day?: number) => {
  const source = typeof value === "string" ? parseDate(value) : value;
  const date = new Date(source.getFullYear(), source.getMonth() + amount, 1, 12);
  const lastDay = new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();
  date.setDate(Math.min(day ?? source.getDate(), lastDay));
  return isoDate(date);
};
export const monthKey = (value: string | Date) => {
  const date = typeof value === "string" ? parseDate(value) : value;
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
};
export const formatDate = (value: string, format = "DD MMM YYYY") => {
  if (!value) return "—";
  const date = parseDate(value);
  if (format === "YYYY-MM-DD") return value;
  if (format === "DD/MM/YYYY") return `${String(date.getDate()).padStart(2, "0")}/${String(date.getMonth() + 1).padStart(2, "0")}/${date.getFullYear()}`;
  return new Intl.DateTimeFormat("en-IN", { day: "2-digit", month: "short", year: "numeric" }).format(date);
};

export function getPeriodRange(
  period: "month" | "quarter" | "year" | "custom",
  anchor = new Date(),
  custom?: { from: string; to: string },
): DateRange {
  if (period === "custom" && custom) return { ...custom, label: `${formatDate(custom.from)} – ${formatDate(custom.to)}` };
  const year = anchor.getFullYear();
  const month = anchor.getMonth();
  const startMonth = period === "year" ? 0 : period === "quarter" ? Math.floor(month / 3) * 3 : month;
  const endMonth = period === "year" ? 11 : period === "quarter" ? startMonth + 2 : startMonth;
  const from = isoDate(new Date(year, startMonth, 1, 12));
  const to = isoDate(new Date(year, endMonth + 1, 0, 12));
  const label = period === "month"
    ? new Intl.DateTimeFormat("en-IN", { month: "long", year: "numeric" }).format(anchor)
    : period === "quarter" ? `Q${Math.floor(month / 3) + 1} ${year}` : `${year}`;
  return { from, to, label };
}

export function previousRange(range: DateRange): DateRange {
  const from = parseDate(range.from);
  const to = parseDate(range.to);
  const previousTo = addDays(from, -1);
  const wholeMonths = (to.getFullYear() - from.getFullYear()) * 12 + to.getMonth() - from.getMonth() + 1;
  const coversWholeMonths = from.getDate() === 1 && to.getDate() === new Date(to.getFullYear(), to.getMonth() + 1, 0).getDate() && [1, 3, 12].includes(wholeMonths);
  if (coversWholeMonths) return { from: shiftMonth(from, -wholeMonths, 1), to: previousTo, label: "Previous period" };
  const days = Math.round((to.getTime() - from.getTime()) / 86400000) + 1;
  return { from: addDays(previousTo, -(days - 1)), to: previousTo, label: "Previous period" };
}

export const roundMoney = (value: number) => Math.round((value + Number.EPSILON) * 100) / 100;
export const sum = (values: number[]) => roundMoney(values.reduce((total, value) => total + (Number.isFinite(value) ? value : 0), 0));

export function filterByRange(transactions: Transaction[], range: DateRange) {
  return transactions.filter((transaction) => transaction.date >= range.from && transaction.date <= range.to);
}

export function calculateTotals(transactions: Transaction[]): FinanceTotals {
  const valid = transactions.filter((transaction) => transaction.amount > 0 && Boolean(transaction.date));
  const income = sum(valid.filter((item) => item.type === "income").map((item) => item.amount));
  const expenses = sum(valid.filter((item) => item.type === "expense").map((item) => item.amount));
  const net = roundMoney(income - expenses);
  return { income, expenses, net, savingsRate: income > 0 ? (net / income) * 100 : 0, count: valid.length };
}

export function accountBalance(account: Account, transactions: Transaction[]) {
  const changes = transactions.flatMap((transaction) => {
    if (transaction.type === "transfer") {
      if (transaction.accountId === account.id) return [-transaction.amount];
      if (transaction.toAccountId === account.id) return [transaction.amount];
      return [];
    }
    if (transaction.accountId !== account.id) return [];
    return [transaction.type === "income" ? transaction.amount : -transaction.amount];
  });
  return roundMoney(account.openingBalance + sum(changes));
}

export function netWorth(state: Pick<FinanceState, "accounts" | "transactions">) {
  return sum(state.accounts.map((account) => accountBalance(account, state.transactions)));
}

export function goalSaved(goal: SavingsGoal) {
  return roundMoney(goal.initialSaved + sum(goal.contributions.map((contribution) => contribution.amount)));
}
export function goalProgress(goal: SavingsGoal) {
  return goal.target > 0 ? Math.max(0, (goalSaved(goal) / goal.target) * 100) : 0;
}
export function goalMonthlyRequirement(goal: SavingsGoal, from = new Date()) {
  const remaining = Math.max(0, goal.target - goalSaved(goal));
  const due = parseDate(goal.dueDate);
  const months = Math.max(1, (due.getFullYear() - from.getFullYear()) * 12 + due.getMonth() - from.getMonth() + (due.getDate() >= from.getDate() ? 1 : 0));
  return remaining / months;
}

export function budgetRange(period: BudgetPeriod, anchor = new Date()) {
  return getPeriodRange(period === "monthly" ? "month" : period === "quarterly" ? "quarter" : "year", anchor);
}

export function budgetSpent(budget: Budget, transactions: Transaction[], anchor = new Date()) {
  const range = budgetRange(budget.period, anchor);
  return sum(filterByRange(transactions, range)
    .filter((item) => item.type === "expense" && item.category === budget.category)
    .map((item) => item.amount));
}

export function budgetAllowance(budget: Budget, transactions: Transaction[], anchor = new Date()) {
  if (!budget.carryForward) return budget.limit;
  const current = budgetRange(budget.period, anchor);
  const previous = previousRange(current);
  const spent = sum(filterByRange(transactions, previous)
    .filter((item) => item.type === "expense" && item.category === budget.category)
    .map((item) => item.amount));
  return roundMoney(budget.limit + Math.max(0, budget.limit - spent));
}

export interface MonthlyPoint {
  key: string;
  month: string;
  income: number;
  expenses: number;
  net: number;
  balance: number;
  savings: number;
  [key: string]: string | number;
}

export function monthlySeries(state: Pick<FinanceState, "accounts" | "transactions">, count = 6, anchor = new Date()): MonthlyPoint[] {
  const opening = sum(state.accounts.map((account) => account.openingBalance));
  let running = opening;
  let retained = 0;
  const earliest = shiftMonth(anchor, -(count - 1), 1);
  running += sum(state.transactions.filter((item) => item.date < earliest).map((item) => item.type === "income" ? item.amount : item.type === "expense" ? -item.amount : 0));
  retained = running - opening;
  return Array.from({ length: count }, (_, index) => {
    const start = shiftMonth(anchor, -(count - 1) + index, 1);
    const end = shiftMonth(start, 1, 1);
    const monthTransactions = state.transactions.filter((item) => item.date >= start && item.date < end);
    const totals = calculateTotals(monthTransactions);
    running = roundMoney(running + totals.net);
    retained = roundMoney(retained + totals.net);
    return {
      key: monthKey(start),
      month: new Intl.DateTimeFormat("en-IN", { month: "short" }).format(parseDate(start)),
      income: totals.income,
      expenses: totals.expenses,
      net: totals.net,
      balance: running,
      savings: retained,
    };
  });
}

export function categoryBreakdown(transactions: Transaction[], range?: DateRange) {
  const source = range ? filterByRange(transactions, range) : transactions;
  const totals = new Map<string, number>();
  source.filter((item) => item.type === "expense").forEach((item) => totals.set(item.category, roundMoney((totals.get(item.category) ?? 0) + item.amount)));
  return [...totals.entries()].map(([name, value]) => ({ name, value, color: CATEGORY_COLORS[name] ?? "#9BA3AE" })).sort((a, b) => b.value - a.value);
}

export function categoryTrends(transactions: Transaction[], categories: string[], count = 6, anchor = new Date()) {
  return monthlySeries({ accounts: [], transactions }, count, anchor).map((point) => {
    const next: MonthlyPoint = { ...point };
    categories.forEach((category) => {
      next[category] = sum(transactions.filter((item) => item.type === "expense" && item.category === category && monthKey(item.date) === point.key).map((item) => item.amount));
    });
    return next;
  });
}

export function nextOccurrence(value: string, frequency: Frequency) {
  const date = parseDate(value);
  if (frequency === "daily") return addDays(date, 1);
  if (frequency === "weekly") return addDays(date, 7);
  if (frequency === "yearly") return isoDate(new Date(date.getFullYear() + 1, date.getMonth(), date.getDate(), 12));
  return shiftMonth(date, 1);
}

export function occurrencesBetween(bill: Pick<RecurringBill, "nextDueDate" | "frequency">, from: string, to: string, limit = 60) {
  const results: string[] = [];
  let cursor = bill.nextDueDate;
  let guard = 0;
  while (cursor < from && guard++ < limit) cursor = nextOccurrence(cursor, bill.frequency);
  while (cursor <= to && results.length < limit) {
    results.push(cursor);
    cursor = nextOccurrence(cursor, bill.frequency);
  }
  return results;
}

export function estimateDebtPayoff(principal: number, annualRate: number, payment: number) {
  if (principal <= 0) return { months: 0, totalInterest: 0, totalPaid: 0, valid: true };
  const monthlyRate = Math.max(0, annualRate) / 1200;
  const firstInterest = principal * monthlyRate;
  if (payment <= firstInterest) return { months: 0, totalInterest: 0, totalPaid: 0, valid: false };
  const months = monthlyRate === 0 ? Math.ceil(principal / payment) : Math.ceil(-Math.log(1 - (monthlyRate * principal) / payment) / Math.log(1 + monthlyRate));
  const totalPaid = payment * months;
  return { months, totalInterest: Math.max(0, totalPaid - principal), totalPaid, valid: Number.isFinite(months) };
}

export function percentChange(current: number, previous: number) {
  if (previous === 0) return current === 0 ? 0 : 100;
  return ((current - previous) / Math.abs(previous)) * 100;
}

export function csvCell(value: string | number) {
  const text = String(value ?? "");
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export function transactionsToCSV(transactions: Transaction[]) {
  const headers = ["Title", "Type", "Amount", "Category", "Date", "Payment Method", "Account ID", "Destination Account ID", "Notes", "Tags", "Receipt", "Recurring Key"];
  const rows = transactions.map((item) => [item.title, item.type, item.amount, item.category, item.date, item.paymentMethod, item.accountId, item.toAccountId ?? "", item.notes, item.tags.join("|"), item.receipt ?? "", item.recurringKey ?? ""]);
  return [headers, ...rows].map((row) => row.map(csvCell).join(",")).join("\n");
}

export function parseCSV(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  for (let index = 0; index < text.length; index += 1) {
    const char = text[index];
    if (char === '"') {
      if (quoted && text[index + 1] === '"') { cell += '"'; index += 1; }
      else quoted = !quoted;
    } else if (char === "," && !quoted) { row.push(cell.trim()); cell = ""; }
    else if ((char === "\n" || char === "\r") && !quoted) {
      if (char === "\r" && text[index + 1] === "\n") index += 1;
      row.push(cell.trim());
      if (row.some(Boolean)) rows.push(row);
      row = []; cell = "";
    } else cell += char;
  }
  row.push(cell.trim());
  if (row.some(Boolean)) rows.push(row);
  return rows;
}

export function downloadFile(name: string, content: string | Blob, type = "text/plain;charset=utf-8") {
  const blob = content instanceof Blob ? content : new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = name;
  anchor.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 500);
}

export function validateImport(value: unknown): value is FinanceState {
  if (!value || typeof value !== "object") return false;
  const candidate = value as Partial<FinanceState>;
  return candidate.version === 3 && Array.isArray(candidate.transactions) && Array.isArray(candidate.accounts) && Array.isArray(candidate.budgets) && Array.isArray(candidate.goals) && Array.isArray(candidate.bills) && Array.isArray(candidate.debts) && Boolean(candidate.preferences);
}
