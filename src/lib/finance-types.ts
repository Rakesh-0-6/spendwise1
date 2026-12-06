export type Theme = "dark" | "light";
export type Currency = "INR" | "USD" | "EUR" | "GBP";
export type TransactionType = "income" | "expense" | "transfer";
export type Frequency = "daily" | "weekly" | "monthly" | "yearly";
export type BudgetPeriod = "monthly" | "quarterly" | "yearly";

export interface Account {
  id: string;
  name: string;
  type: "Cash" | "Savings Account" | "Current Account" | "Wallet" | "Other";
  openingBalance: number;
  color: string;
}

export interface Transaction {
  id: string;
  title: string;
  amount: number;
  type: TransactionType;
  category: string;
  date: string;
  paymentMethod: string;
  accountId: string;
  toAccountId?: string;
  notes: string;
  tags: string[];
  receipt?: string;
  recurringKey?: string;
  createdAt: string;
}

export interface Budget {
  id: string;
  category: string;
  limit: number;
  period: BudgetPeriod;
  carryForward: boolean;
}

export interface GoalContribution {
  id: string;
  amount: number;
  date: string;
  note: string;
}

export interface SavingsGoal {
  id: string;
  name: string;
  target: number;
  initialSaved: number;
  dueDate: string;
  color: string;
  contributions: GoalContribution[];
}

export interface RecurringBill {
  id: string;
  name: string;
  amount: number;
  frequency: Frequency;
  nextDueDate: string;
  category: string;
  accountId: string;
  reminderDays: number;
  autoGenerate: boolean;
  active: boolean;
}

export interface DebtPayment {
  id: string;
  amount: number;
  date: string;
  note: string;
}

export interface Debt {
  id: string;
  name: string;
  principal: number;
  outstanding: number;
  interestRate: number;
  emi: number;
  frequency: Frequency;
  startDate: string;
  endDate: string;
  nextDueDate: string;
  payments: DebtPayment[];
}

export interface Preferences {
  displayName: string;
  email: string;
  currency: Currency;
  dateFormat: "DD MMM YYYY" | "DD/MM/YYYY" | "YYYY-MM-DD";
  monthlyBudget: number;
  monthlyIncome: number;
  financialIntention: string;
  carryForward: boolean;
  theme: Theme;
  budgetAlerts: boolean;
  billReminders: boolean;
  thresholds: number[];
  essentialExpenses: number;
  emergencySavings: number;
  emergencyMonths: 3 | 6 | 12;
  onboarded: boolean;
  sampleData: boolean;
}

export interface FinanceState {
  version: 3;
  accounts: Account[];
  transactions: Transaction[];
  budgets: Budget[];
  goals: SavingsGoal[];
  bills: RecurringBill[];
  debts: Debt[];
  customExpenseCategories: string[];
  customIncomeCategories: string[];
  preferences: Preferences;
  readNotifications: string[];
}

export interface DateRange {
  from: string;
  to: string;
  label: string;
}

export interface FinanceTotals {
  income: number;
  expenses: number;
  net: number;
  savingsRate: number;
  count: number;
}

export type TransactionDraft = Omit<Transaction, "id" | "createdAt">;
export type AccountDraft = Omit<Account, "id">;
export type BudgetDraft = Omit<Budget, "id">;
export type GoalDraft = Omit<SavingsGoal, "id" | "contributions">;
export type BillDraft = Omit<RecurringBill, "id">;
export type DebtDraft = Omit<Debt, "id" | "payments">;
