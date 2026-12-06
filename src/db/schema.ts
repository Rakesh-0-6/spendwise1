import {
  pgTable,
  uuid,
  text,
  varchar,
  timestamp,
  numeric,
  integer,
  boolean,
  date,
  jsonb,
  index,
} from "drizzle-orm/pg-core";

export const users = pgTable(
  "spendwise_users",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    name: text("name").notNull(),
    email: varchar("email", { length: 255 }).notNull().unique(),
    passwordHash: text("password_hash").notNull(),
    currency: varchar("currency", { length: 8 }).default("INR").notNull(),
    theme: varchar("theme", { length: 16 }).default("system"),
    notificationPrefs: jsonb("notification_prefs").default({
      budgetWarnings: true,
      billReminders: true,
      milestones: true,
      insights: true,
      browser: false,
    }),
    emergencyTarget: numeric("emergency_target", { precision: 14, scale: 2 }).default("0"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => [index("sw_users_email_idx").on(t.email)]
);

export const sessions = pgTable(
  "spendwise_sessions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    token: varchar("token", { length: 128 }).notNull().unique(),
    expiresAt: timestamp("expires_at").notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => [index("sw_sessions_token_idx").on(t.token), index("sw_sessions_user_idx").on(t.userId)]
);

export const accounts = pgTable(
  "spendwise_accounts",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    name: varchar("name", { length: 120 }).notNull(),
    type: varchar("type", { length: 40 }).notNull().default("savings"),
    balance: numeric("balance", { precision: 14, scale: 2 }).default("0").notNull(),
    icon: varchar("icon", { length: 16 }).default("💳"),
    color: varchar("color", { length: 24 }).default("#10b981"),
    isActive: boolean("is_active").default(true),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => [index("sw_accounts_user_idx").on(t.userId)]
);

export const categories = pgTable(
  "spendwise_categories",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id").references(() => users.id, { onDelete: "cascade" }),
    name: varchar("name", { length: 80 }).notNull(),
    kind: varchar("kind", { length: 16 }).notNull().default("expense"),
    icon: varchar("icon", { length: 16 }).default("📦"),
    color: varchar("color", { length: 24 }).default("#6366f1"),
    parentId: uuid("parent_id"),
    isDefault: boolean("is_default").default(false),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => [index("sw_categories_user_idx").on(t.userId)]
);

export const transactions = pgTable(
  "spendwise_transactions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    accountId: uuid("account_id").references(() => accounts.id, { onDelete: "set null" }),
    categoryId: uuid("category_id").references(() => categories.id, { onDelete: "set null" }),
    category: varchar("category", { length: 80 }).notNull().default("Other"),
    kind: varchar("kind", { length: 16 }).notNull().default("expense"),
    amount: numeric("amount", { precision: 14, scale: 2 }).notNull(),
    date: date("date").notNull(),
    description: text("description"),
    notes: text("notes"),
    paymentMethod: varchar("payment_method", { length: 40 }).default("UPI"),
    receiptData: text("receipt_data"),
    receiptName: varchar("receipt_name", { length: 255 }),
    receiptMime: varchar("receipt_mime", { length: 80 }),
    isRecurring: boolean("is_recurring").default(false),
    recurringId: uuid("recurring_id"),
    transferId: uuid("transfer_id"),
    transferPeerId: uuid("transfer_peer_id"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => [
    index("sw_txn_user_idx").on(t.userId),
    index("sw_txn_date_idx").on(t.date),
    index("sw_txn_user_date_idx").on(t.userId, t.date),
  ]
);

export const budgets = pgTable(
  "spendwise_budgets",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    name: varchar("name", { length: 120 }).notNull(),
    category: varchar("category", { length: 80 }).default("Overall"),
    amount: numeric("amount", { precision: 14, scale: 2 }).notNull(),
    period: varchar("period", { length: 24 }).default("monthly"),
    startDate: date("start_date"),
    endDate: date("end_date"),
    rollover: boolean("rollover").default(false),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => [index("sw_budgets_user_idx").on(t.userId)]
);

export const savingsGoals = pgTable(
  "spendwise_goals",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    name: varchar("name", { length: 140 }).notNull(),
    targetAmount: numeric("target_amount", { precision: 14, scale: 2 }).notNull(),
    savedAmount: numeric("saved_amount", { precision: 14, scale: 2 }).default("0").notNull(),
    targetDate: date("target_date"),
    icon: varchar("icon", { length: 16 }).default("🎯"),
    color: varchar("color", { length: 24 }).default("#10b981"),
    notes: text("notes"),
    isCompleted: boolean("is_completed").default(false),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => [index("sw_goals_user_idx").on(t.userId)]
);

export const goalContributions = pgTable(
  "spendwise_goal_contributions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    goalId: uuid("goal_id")
      .notNull()
      .references(() => savingsGoals.id, { onDelete: "cascade" }),
    amount: numeric("amount", { precision: 14, scale: 2 }).notNull(),
    date: date("date").notNull(),
    note: text("note"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => [index("sw_goalc_goal_idx").on(t.goalId)]
);

export const recurringPayments = pgTable(
  "spendwise_recurring",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    name: varchar("name", { length: 140 }).notNull(),
    amount: numeric("amount", { precision: 14, scale: 2 }).notNull(),
    category: varchar("category", { length: 80 }).default("Bills"),
    frequency: varchar("frequency", { length: 24 }).default("monthly"),
    nextDue: date("next_due").notNull(),
    accountId: uuid("account_id").references(() => accounts.id, { onDelete: "set null" }),
    paymentMethod: varchar("payment_method", { length: 40 }).default("UPI"),
    isActive: boolean("is_active").default(true),
    lastGenerated: date("last_generated"),
    notes: text("notes"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => [index("sw_rec_user_idx").on(t.userId)]
);

export const debts = pgTable(
  "spendwise_debts",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    name: varchar("name", { length: 140 }).notNull(),
    totalAmount: numeric("total_amount", { precision: 14, scale: 2 }).notNull(),
    outstanding: numeric("outstanding", { precision: 14, scale: 2 }).notNull(),
    interestRate: numeric("interest_rate", { precision: 6, scale: 2 }).default("0"),
    emiAmount: numeric("emi_amount", { precision: 14, scale: 2 }).default("0"),
    dueDay: integer("due_day").default(5),
    lender: varchar("lender", { length: 120 }),
    startDate: date("start_date"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => [index("sw_debts_user_idx").on(t.userId)]
);

export const debtRepayments = pgTable(
  "spendwise_debt_repayments",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    debtId: uuid("debt_id")
      .notNull()
      .references(() => debts.id, { onDelete: "cascade" }),
    amount: numeric("amount", { precision: 14, scale: 2 }).notNull(),
    date: date("date").notNull(),
    note: text("note"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => [index("sw_debtrepay_debt_idx").on(t.debtId)]
);

export const challenges = pgTable(
  "spendwise_challenges",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    title: varchar("title", { length: 160 }).notNull(),
    kind: varchar("kind", { length: 40 }).default("custom"),
    targetAmount: numeric("target_amount", { precision: 14, scale: 2 }).default("0"),
    savedAmount: numeric("saved_amount", { precision: 14, scale: 2 }).default("0"),
    durationDays: integer("duration_days").default(30),
    startDate: date("start_date").notNull(),
    endDate: date("end_date"),
    status: varchar("status", { length: 24 }).default("active"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => [index("sw_chal_user_idx").on(t.userId)]
);

export const challengeCheckins = pgTable(
  "spendwise_challenge_checkins",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    challengeId: uuid("challenge_id")
      .notNull()
      .references(() => challenges.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    date: date("date").notNull(),
    amount: numeric("amount", { precision: 14, scale: 2 }).default("0"),
    noSpend: boolean("no_spend").default(false),
    note: text("note"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => [index("sw_chkc_chal_idx").on(t.challengeId)]
);

export const billGroups = pgTable(
  "spendwise_bill_groups",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    name: varchar("name", { length: 140 }).notNull(),
    currency: varchar("currency", { length: 8 }).default("INR"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => [index("sw_bg_user_idx").on(t.userId)]
);

export const billMembers = pgTable(
  "spendwise_bill_members",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    groupId: uuid("group_id")
      .notNull()
      .references(() => billGroups.id, { onDelete: "cascade" }),
    name: varchar("name", { length: 120 }).notNull(),
    email: varchar("email", { length: 255 }),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => [index("sw_bm_group_idx").on(t.groupId)]
);

export const sharedExpenses = pgTable(
  "spendwise_shared_expenses",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    groupId: uuid("group_id")
      .notNull()
      .references(() => billGroups.id, { onDelete: "cascade" }),
    description: varchar("description", { length: 200 }).notNull(),
    amount: numeric("amount", { precision: 14, scale: 2 }).notNull(),
    paidBy: varchar("paid_by", { length: 120 }).notNull(),
    splitType: varchar("split_type", { length: 24 }).default("equal"),
    splits: jsonb("splits").default([]),
    date: date("date").notNull(),
    isSettled: boolean("is_settled").default(false),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => [index("sw_se_group_idx").on(t.groupId)]
);

export const emergencyContributions = pgTable(
  "spendwise_emergency",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    amount: numeric("amount", { precision: 14, scale: 2 }).notNull(),
    date: date("date").notNull(),
    note: text("note"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => [index("sw_em_user_idx").on(t.userId)]
);

export const notifications = pgTable(
  "spendwise_notifications",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    title: varchar("title", { length: 200 }).notNull(),
    body: text("body").notNull(),
    type: varchar("type", { length: 40 }).default("info"),
    isRead: boolean("is_read").default(false),
    link: varchar("link", { length: 120 }),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => [index("sw_notif_user_idx").on(t.userId)]
);

export const aiMessages = pgTable(
  "spendwise_ai_messages",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    role: varchar("role", { length: 16 }).notNull(),
    content: text("content").notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => [index("sw_ai_user_idx").on(t.userId)]
);

export const reminders = pgTable(
  "spendwise_reminders",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    title: varchar("title", { length: 180 }).notNull(),
    date: date("date").notNull(),
    amount: numeric("amount", { precision: 14, scale: 2 }).default("0"),
    kind: varchar("kind", { length: 40 }).default("custom"),
    notes: text("notes"),
    isDone: boolean("is_done").default(false),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => [index("sw_rem_user_idx").on(t.userId)]
);

export type User = typeof users.$inferSelect;
