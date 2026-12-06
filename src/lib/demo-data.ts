import type { FinanceState, Transaction, TransactionType } from "./finance-types";
import { addDays, isoDate, shiftMonth, todayISO } from "./finance";

type Seed = [day: number, title: string, type: TransactionType, category: string, amount: number, account?: string, note?: string, tags?: string[]];

const monthlySeeds: Seed[][] = [
  [
    [1, "Aster Labs · monthly salary", "income", "Salary", 92000, "hdfc", "Monthly payroll", ["salary"]],
    [2, "Apartment rent", "expense", "Housing", 24000, "hdfc", "Koramangala apartment", ["home"]],
    [3, "BigBasket groceries", "expense", "Groceries", 4280, "hdfc", "Monthly staples", ["home"]],
    [5, "Bangalore Metro card", "expense", "Transportation", 1200, "paytm", "Commute top-up", ["commute"]],
    [7, "Airtel fibre", "expense", "Utilities", 1199, "hdfc", "Home internet", ["utilities"]],
    [9, "Product design retainer", "income", "Freelancing", 18500, "hdfc", "Northstar Studio", ["client"]],
    [11, "Dinner at Nasi and Mee", "expense", "Food", 1640, "hdfc", "Dinner with friends", ["social"]],
    [13, "Cult.fit membership", "expense", "Personal Care", 2499, "hdfc", "Monthly membership", ["health"]],
    [16, "Amazon household order", "expense", "Shopping", 2875, "hdfc", "Kitchen and storage", ["home"]],
    [18, "Apollo pharmacy", "expense", "Healthcare", 860, "paytm", "Prescription", ["health"]],
    [20, "Weekend in Coorg", "expense", "Travel", 9600, "hdfc", "Stay and local transport", ["travel"]],
    [23, "BookMyShow", "expense", "Entertainment", 980, "paytm", "Two cinema tickets", ["leisure"]],
    [26, "Urban Company", "expense", "Other", 1450, "hdfc", "Apartment deep cleaning", ["home"]],
  ],
  [
    [1, "Aster Labs · monthly salary", "income", "Salary", 92000, "hdfc", "Monthly payroll", ["salary"]],
    [2, "Apartment rent", "expense", "Housing", 24000, "hdfc", "Koramangala apartment", ["home"]],
    [4, "Blinkit weekly groceries", "expense", "Groceries", 3120, "paytm", "Fresh produce", ["home"]],
    [6, "Uber commute", "expense", "Transportation", 1860, "paytm", "Airport and office rides", ["commute"]],
    [8, "Electricity bill", "expense", "Utilities", 2140, "hdfc", "BESCOM", ["utilities"]],
    [10, "UX audit · Fable", "income", "Freelancing", 24000, "hdfc", "Independent consulting", ["client"]],
    [12, "Third Wave Coffee", "expense", "Food", 740, "paytm", "Work session", ["cafe"]],
    [14, "Netflix and Spotify", "expense", "Subscriptions", 948, "hdfc", "Monthly subscriptions", ["subscriptions"]],
    [17, "Uniqlo essentials", "expense", "Shopping", 4590, "hdfc", "Wardrobe basics", ["clothing"]],
    [19, "Dentist consultation", "expense", "Healthcare", 1500, "cash", "Routine consultation", ["health"]],
    [22, "Swiggy dinner", "expense", "Food", 1120, "paytm", "Late work dinner", ["food"]],
    [25, "Mutual fund dividend", "income", "Investments", 3260, "icici", "Quarterly distribution", ["investing"]],
    [28, "Fuel refill", "expense", "Transportation", 2200, "hdfc", "Petrol", ["commute"]],
  ],
  [
    [1, "Aster Labs · monthly salary", "income", "Salary", 92000, "hdfc", "Monthly payroll", ["salary"]],
    [2, "Apartment rent", "expense", "Housing", 24000, "hdfc", "Koramangala apartment", ["home"]],
    [3, "Organic mandi", "expense", "Groceries", 3860, "cash", "Vegetables and fruit", ["home"]],
    [5, "Metro and bus fares", "expense", "Transportation", 980, "paytm", "Daily commute", ["commute"]],
    [7, "Mobile and internet", "expense", "Utilities", 1748, "hdfc", "Airtel services", ["utilities"]],
    [8, "Brand workshop · Oli", "income", "Freelancing", 15500, "hdfc", "One-day workshop", ["client"]],
    [10, "Toit birthday dinner", "expense", "Food", 2860, "hdfc", "Celebration", ["social"]],
    [12, "Kindle and design books", "expense", "Education", 2240, "hdfc", "Professional learning", ["learning"]],
    [15, "Home insurance", "expense", "Insurance", 4800, "icici", "Annual premium", ["insurance"]],
    [18, "Nykaa personal care", "expense", "Personal Care", 1680, "paytm", "Toiletries", ["care"]],
    [21, "Museum and lunch", "expense", "Entertainment", 1250, "cash", "Sunday outing", ["leisure"]],
    [24, "Decathlon running shoes", "expense", "Shopping", 3999, "hdfc", "Running gear", ["fitness"]],
    [27, "Savings account interest", "income", "Interest", 1825, "icici", "Quarterly interest", ["interest"]],
  ],
  [
    [1, "Aster Labs · monthly salary", "income", "Salary", 92000, "hdfc", "Monthly payroll", ["salary"]],
    [2, "Apartment rent", "expense", "Housing", 24000, "hdfc", "Koramangala apartment", ["home"]],
    [4, "BigBasket stock-up", "expense", "Groceries", 5120, "hdfc", "Pantry and produce", ["home"]],
    [6, "Ola to client office", "expense", "Transportation", 760, "paytm", "Client visit", ["work"]],
    [8, "Electricity and water", "expense", "Utilities", 2640, "hdfc", "Monthly utilities", ["utilities"]],
    [11, "Website sprint · Anya", "income", "Freelancing", 32000, "hdfc", "Final project milestone", ["client"]],
    [13, "The Permit Room", "expense", "Food", 2180, "hdfc", "Team dinner", ["social"]],
    [16, "Adobe Creative Cloud", "expense", "Subscriptions", 1675, "hdfc", "Design tools", ["work"]],
    [18, "Flight to Mumbai", "expense", "Travel", 6840, "hdfc", "Family visit", ["travel"]],
    [20, "Pharmeasy order", "expense", "Healthcare", 1320, "paytm", "Health supplies", ["health"]],
    [23, "Muji desk organisers", "expense", "Shopping", 1980, "hdfc", "Workspace", ["home"]],
    [26, "Weekend farmer's market", "expense", "Groceries", 1460, "cash", "Local produce", ["home"]],
  ],
  [
    [1, "Aster Labs · monthly salary", "income", "Salary", 92000, "hdfc", "Monthly payroll", ["salary"]],
    [2, "Apartment rent", "expense", "Housing", 24000, "hdfc", "Koramangala apartment", ["home"]],
    [3, "Groceries and fresh produce", "expense", "Groceries", 4390, "hdfc", "Weekly groceries", ["home"]],
    [5, "Metro card recharge", "expense", "Transportation", 1500, "paytm", "Commute", ["commute"]],
    [7, "Airtel and electricity", "expense", "Utilities", 2890, "hdfc", "Monthly utilities", ["utilities"]],
    [9, "Design system consultation", "income", "Freelancing", 21000, "hdfc", "Remote consultation", ["client"]],
    [12, "Truffles team lunch", "expense", "Food", 1360, "hdfc", "Team lunch", ["work"]],
    [14, "Gym and yoga studio", "expense", "Personal Care", 2999, "hdfc", "Fitness memberships", ["health"]],
    [17, "Course · Data visualisation", "expense", "Education", 3499, "hdfc", "Online course", ["learning"]],
    [19, "Zara seasonal purchase", "expense", "Shopping", 5480, "hdfc", "Clothing", ["clothing"]],
    [22, "Concert at Phoenix Marketcity", "expense", "Entertainment", 2800, "paytm", "Live music", ["leisure"]],
    [24, "Cash withdrawal", "transfer", "Other", 5000, "hdfc", "Moved to cash wallet", ["cash"]],
    [27, "Dividend income", "income", "Investments", 2140, "icici", "Investment distribution", ["investing"]],
  ],
  [
    [1, "Aster Labs · monthly salary", "income", "Salary", 92000, "hdfc", "Monthly payroll", ["salary"]],
    [2, "Apartment rent", "expense", "Housing", 24000, "hdfc", "Koramangala apartment", ["home"]],
    [3, "BigBasket groceries", "expense", "Groceries", 4720, "hdfc", "Weekly groceries", ["home"]],
    [4, "Namma Metro recharge", "expense", "Transportation", 1000, "paytm", "Commute top-up", ["commute"]],
    [5, "Airtel fibre", "expense", "Utilities", 1199, "hdfc", "Home internet", ["utilities"]],
    [6, "Editorial design · Paperboat", "income", "Freelancing", 16000, "hdfc", "Project advance", ["client"]],
    [7, "Breakfast at Koshy's", "expense", "Food", 920, "cash", "Weekend breakfast", ["food"]],
    [8, "Netflix subscription", "expense", "Subscriptions", 649, "hdfc", "Monthly renewal", ["subscriptions"]],
    [10, "Amazon home essentials", "expense", "Shopping", 2190, "hdfc", "Home essentials", ["home"]],
    [12, "Cash for daily expenses", "transfer", "Other", 3000, "hdfc", "Moved to cash wallet", ["cash"]],
    [14, "Whole Foods market", "expense", "Groceries", 1860, "cash", "Fresh produce", ["home"]],
    [16, "Uber to Indiranagar", "expense", "Transportation", 460, "paytm", "Evening ride", ["commute"]],
    [18, "Cult.fit membership", "expense", "Personal Care", 2499, "hdfc", "Monthly membership", ["health"]],
    [20, "Friend's birthday gift", "expense", "Shopping", 1800, "paytm", "Gift", ["gifting"]],
  ],
];

export function createDemoData(): FinanceState {
  const now = new Date();
  const accounts = [
    { id: "hdfc", name: "HDFC Everyday", type: "Savings Account" as const, openingBalance: 118000, color: "#6C9EFF" },
    { id: "icici", name: "ICICI Reserve", type: "Savings Account" as const, openingBalance: 215000, color: "#C6A76A" },
    { id: "paytm", name: "Paytm Wallet", type: "Wallet" as const, openingBalance: 4200, color: "#18C78B" },
    { id: "cash", name: "Cash on hand", type: "Cash" as const, openingBalance: 6800, color: "#B28DFF" },
  ];
  const transactions: Transaction[] = monthlySeeds.flatMap((seeds, seedIndex) => {
    const offset = seedIndex - (monthlySeeds.length - 1);
    return seeds.map((seed, index): Transaction => {
      const [day, title, type, category, amount, accountId = "hdfc", notes = "", tags = []] = seed;
      return {
        id: `demo-${offset}-${index}`,
        title, type, category, amount, accountId, notes, tags,
        date: shiftMonth(now, offset, day),
        paymentMethod: accountId === "cash" ? "Cash" : accountId === "paytm" ? "Wallet" : type === "income" ? "Bank Transfer" : "UPI",
        toAccountId: type === "transfer" ? "cash" : undefined,
        createdAt: `${shiftMonth(now, offset, day)}T10:00:00.000Z`,
      };
    });
  });
  const today = todayISO();
  return {
    version: 3,
    accounts,
    transactions,
    budgets: [
      { id: "budget-food", category: "Food", limit: 8500, period: "monthly", carryForward: false },
      { id: "budget-groceries", category: "Groceries", limit: 10000, period: "monthly", carryForward: true },
      { id: "budget-transport", category: "Transportation", limit: 5500, period: "monthly", carryForward: true },
      { id: "budget-shopping", category: "Shopping", limit: 9000, period: "monthly", carryForward: false },
      { id: "budget-entertainment", category: "Entertainment", limit: 4500, period: "monthly", carryForward: false },
      { id: "budget-personal", category: "Personal Care", limit: 4500, period: "monthly", carryForward: false },
    ],
    goals: [
      { id: "goal-emergency", name: "Emergency Fund", target: 300000, initialSaved: 92000, dueDate: shiftMonth(now, 12, 28), color: "#18C78B", contributions: [{ id: "gc-1", amount: 15000, date: shiftMonth(now, -1, 24), note: "Monthly allocation" }, { id: "gc-2", amount: 12000, date: isoDate(now), note: "Freelance surplus" }] },
      { id: "goal-laptop", name: "New Laptop", target: 180000, initialSaved: 68000, dueDate: shiftMonth(now, 7, 15), color: "#6C9EFF", contributions: [{ id: "gc-3", amount: 18000, date: shiftMonth(now, -2, 18), note: "Project bonus" }] },
      { id: "goal-japan", name: "Japan Vacation", target: 250000, initialSaved: 44000, dueDate: shiftMonth(now, 15, 1), color: "#C6A76A", contributions: [{ id: "gc-4", amount: 8000, date: shiftMonth(now, -1, 10), note: "Travel fund" }] },
      { id: "goal-education", name: "Design Leadership Course", target: 120000, initialSaved: 26500, dueDate: shiftMonth(now, 9, 1), color: "#B28DFF", contributions: [] },
    ],
    bills: [
      { id: "bill-rent", name: "Apartment Rent", amount: 24000, frequency: "monthly", nextDueDate: addDays(today, 6), category: "Housing", accountId: "hdfc", reminderDays: 4, autoGenerate: false, active: true },
      { id: "bill-internet", name: "Airtel Fibre", amount: 1199, frequency: "monthly", nextDueDate: addDays(today, 3), category: "Utilities", accountId: "hdfc", reminderDays: 3, autoGenerate: false, active: true },
      { id: "bill-netflix", name: "Netflix Premium", amount: 649, frequency: "monthly", nextDueDate: addDays(today, 10), category: "Subscriptions", accountId: "hdfc", reminderDays: 2, autoGenerate: true, active: true },
      { id: "bill-gym", name: "Cult.fit Membership", amount: 2499, frequency: "monthly", nextDueDate: addDays(today, 14), category: "Personal Care", accountId: "hdfc", reminderDays: 3, autoGenerate: false, active: true },
      { id: "bill-insurance", name: "Health Insurance", amount: 18400, frequency: "yearly", nextDueDate: addDays(today, 38), category: "Insurance", accountId: "icici", reminderDays: 14, autoGenerate: false, active: true },
      { id: "bill-mobile", name: "Mobile Recharge", amount: 719, frequency: "monthly", nextDueDate: addDays(today, 21), category: "Utilities", accountId: "paytm", reminderDays: 2, autoGenerate: false, active: true },
    ],
    debts: [
      { id: "debt-car", name: "Car Loan · HDFC", principal: 650000, outstanding: 318400, interestRate: 9.25, emi: 13570, frequency: "monthly", startDate: shiftMonth(now, -26, 5), endDate: shiftMonth(now, 34, 5), nextDueDate: addDays(today, 8), payments: [{ id: "dp-1", amount: 13570, date: shiftMonth(now, -1, 5), note: "EMI paid via auto-debit" }, { id: "dp-2", amount: 13570, date: shiftMonth(now, -2, 5), note: "EMI paid via auto-debit" }] },
      { id: "debt-education", name: "Education Loan · ICICI", principal: 400000, outstanding: 96500, interestRate: 10.5, emi: 8600, frequency: "monthly", startDate: shiftMonth(now, -42, 12), endDate: shiftMonth(now, 18, 12), nextDueDate: addDays(today, 18), payments: [{ id: "dp-3", amount: 8600, date: shiftMonth(now, -1, 12), note: "Regular EMI" }] },
    ],
    customExpenseCategories: [],
    customIncomeCategories: [],
    preferences: {
      displayName: "Aarav Mehta", email: "aarav@example.com", currency: "INR", dateFormat: "DD MMM YYYY",
      monthlyBudget: 68000, monthlyIncome: 100000, financialIntention: "Build a resilient emergency fund", carryForward: false, theme: "dark", budgetAlerts: true, billReminders: true,
      thresholds: [50, 75, 90, 100], essentialExpenses: 48000, emergencySavings: 104000, emergencyMonths: 6,
      onboarded: true, sampleData: true,
    },
    readNotifications: [],
  };
}

export function createEmptyData(name = "My Workspace"): FinanceState {
  const demo = createDemoData();
  return {
    ...demo,
    accounts: [{ id: "primary", name: "Primary Account", type: "Savings Account", openingBalance: 0, color: "#C6A76A" }],
    transactions: [], budgets: [], goals: [], bills: [], debts: [], readNotifications: [],
    preferences: { ...demo.preferences, displayName: name, monthlyBudget: 0, monthlyIncome: 0, essentialExpenses: 0, emergencySavings: 0, onboarded: false, sampleData: false },
  };
}
