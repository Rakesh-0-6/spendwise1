import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import {
  accounts, categories, transactions, budgets, savingsGoals, goalContributions,
  recurringPayments, debts, debtRepayments, challenges, challengeCheckins,
  billGroups, billMembers, sharedExpenses, emergencyContributions, notifications, reminders,
} from "@/db/schema";
import { eq, and, desc, sql } from "drizzle-orm";
import { requireUser } from "@/lib/auth";
import { nextDueDate } from "@/lib/finance";

function todayISO(): string {
  return new Date().toISOString().slice(0, 10);
}

async function autoGenerateRecurring(userId: string) {
  try {
    const recs = await db.select().from(recurringPayments).where(and(eq(recurringPayments.userId, userId), eq(recurringPayments.isActive, true)));
    const today = todayISO();
    for (const r of recs) {
      if (!r.nextDue || r.nextDue > today) continue;
      // never duplicate: check transaction with recurringId + date == nextDue
      const dup = await db
        .select({ id: transactions.id })
        .from(transactions)
        .where(and(eq(transactions.userId, userId), eq(transactions.recurringId, r.id), eq(transactions.date, r.nextDue)))
        .limit(1);
      if (dup.length) {
        await db.update(recurringPayments).set({ nextDue: nextDueDate(r.nextDue, r.frequency ?? "monthly"), lastGenerated: r.nextDue }).where(eq(recurringPayments.id, r.id));
        continue;
      }
      await db.insert(transactions).values({
        userId,
        accountId: r.accountId,
        category: r.category ?? "Bills",
        kind: "expense",
        amount: String(r.amount),
        date: r.nextDue,
        description: `${r.name} (auto)`,
        paymentMethod: r.paymentMethod ?? "UPI",
        isRecurring: true,
        recurringId: r.id,
      });
      await db.insert(notifications).values({ userId, title: `Recurring paid: ${r.name}`, body: `₹${Number(r.amount).toLocaleString("en-IN")} auto-recorded for ${r.nextDue}.`, type: "recurring" });
      await db.update(recurringPayments).set({ nextDue: nextDueDate(r.nextDue, r.frequency ?? "monthly"), lastGenerated: r.nextDue }).where(eq(recurringPayments.id, r.id));
    }
  } catch (e) {
    console.error("auto recurring failed", e);
  }
}

async function checkBudgets(userId: string) {
  try {
    const now = new Date();
    const mStart = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-01`;
    const mEnd = new Date(now.getFullYear(), now.getMonth() + 1, 0).toISOString().slice(0, 10);
    const bs = await db.select().from(budgets).where(eq(budgets.userId, userId));
    if (!bs.length) return;
    const txns = await db.select().from(transactions).where(and(eq(transactions.userId, userId), eq(transactions.kind, "expense"), sql`${transactions.date} >= ${mStart}`, sql`${transactions.date} <= ${mEnd}`));
    for (const b of bs) {
      const spent = txns.filter((t) => (b.category ?? "Overall") === "Overall" || t.category === b.category).reduce((a, t) => a + Number(t.amount), 0);
      const pct = Number(b.amount) > 0 ? spent / Number(b.amount) : 0;
      for (const th of [0.5, 0.75, 0.9, 1]) {
        if (pct >= th) {
          const key = `budget:${b.id}:${now.getFullYear()}-${now.getMonth()}:${th}`;
          const exists = await db.select({ id: notifications.id }).from(notifications).where(and(eq(notifications.userId, userId), eq(notifications.title, key))).limit(1);
          if (!exists.length) {
            await db.insert(notifications).values({
              userId,
              title: key,
              body: `You've used ${Math.round(pct * 100)}% of "${b.name}" budget (${th * 100}% alert). Spent ₹${spent.toLocaleString("en-IN")} of ₹${Number(b.amount).toLocaleString("en-IN")}.`,
              type: pct >= 1 ? "danger" : "warning",
              link: "budgets",
            });
          }
          break;
        }
      }
    }
  } catch (e) {
    console.error("budget check failed", e);
  }
}

export async function GET(req: NextRequest) {
  const user = await requireUser(req);
  if (!user) return NextResponse.json({ error: "Not authenticated." }, { status: 401 });
  const url = new URL(req.url);
  const entity = url.searchParams.get("entity") ?? "overview";
  const t0 = Date.now();

  await autoGenerateRecurring(user.id);
  await checkBudgets(user.id);

  const uid = user.id;
  try {
    switch (entity) {
      case "overview": {
        const [accs, txns, bds, goals, recs, dbts, notifs] = await Promise.all([
          db.select().from(accounts).where(eq(accounts.userId, uid)),
          db.select().from(transactions).where(eq(transactions.userId, uid)).orderBy(desc(transactions.date)).limit(500),
          db.select().from(budgets).where(eq(budgets.userId, uid)),
          db.select().from(savingsGoals).where(eq(savingsGoals.userId, uid)),
          db.select().from(recurringPayments).where(eq(recurringPayments.userId, uid)),
          db.select().from(debts).where(eq(debts.userId, uid)),
          db.select().from(notifications).where(eq(notifications.userId, uid)).orderBy(desc(notifications.createdAt)).limit(30),
        ]);
        return NextResponse.json({ accounts: accs, transactions: txns, budgets: bds, goals, recurring: recs, debts: dbts, notifications: notifs, ms: Date.now() - t0 });
      }
      case "transactions": {
        const limit = Math.min(Number(url.searchParams.get("limit") ?? 300), 1000);
        const rows = await db.select().from(transactions).where(eq(transactions.userId, uid)).orderBy(desc(transactions.date), desc(transactions.createdAt)).limit(limit);
        const cats = await db.select().from(categories).where(eq(categories.userId, uid));
        const accs = await db.select().from(accounts).where(eq(accounts.userId, uid));
        return NextResponse.json({ transactions: rows, categories: cats, accounts: accs });
      }
      case "accounts": {
        const rows = await db.select().from(accounts).where(eq(accounts.userId, uid));
        return NextResponse.json({ accounts: rows });
      }
      case "categories": {
        const rows = await db.select().from(categories).where(eq(categories.userId, uid));
        return NextResponse.json({ categories: rows });
      }
      case "budgets": {
        const rows = await db.select().from(budgets).where(eq(budgets.userId, uid));
        const txns = await db.select().from(transactions).where(and(eq(transactions.userId, uid), eq(transactions.kind, "expense"))).orderBy(desc(transactions.date)).limit(1000);
        return NextResponse.json({ budgets: rows, transactions: txns });
      }
      case "goals": {
        const goals = await db.select().from(savingsGoals).where(eq(savingsGoals.userId, uid)).orderBy(desc(savingsGoals.createdAt));
        const contribs = await db.select().from(goalContributions).where(eq(goalContributions.userId, uid)).orderBy(desc(goalContributions.date)).limit(300);
        return NextResponse.json({ goals, contributions: contribs });
      }
      case "recurring": {
        const rows = await db.select().from(recurringPayments).where(eq(recurringPayments.userId, uid)).orderBy(desc(recurringPayments.createdAt));
        return NextResponse.json({ recurring: rows });
      }
      case "debts": {
        const all = await db.select().from(debts).where(eq(debts.userId, uid));
        const reps = await db.select().from(debtRepayments).where(eq(debtRepayments.userId, uid)).orderBy(desc(debtRepayments.date)).limit(300);
        return NextResponse.json({ debts: all, repayments: reps });
      }
      case "challenges": {
        const ch = await db.select().from(challenges).where(eq(challenges.userId, uid)).orderBy(desc(challenges.createdAt));
        const ci = await db.select().from(challengeCheckins).where(eq(challengeCheckins.userId, uid)).orderBy(desc(challengeCheckins.date)).limit(500);
        return NextResponse.json({ challenges: ch, checkins: ci });
      }
      case "bills": {
        const groups = await db.select().from(billGroups).where(eq(billGroups.userId, uid));
        const members = groups.length ? await db.select().from(billMembers) : [];
        const expenses = groups.length ? await db.select().from(sharedExpenses).where(eq(sharedExpenses.userId, uid)).orderBy(desc(sharedExpenses.date)).limit(300) : [];
        return NextResponse.json({ groups, members, expenses });
      }
      case "emergency": {
        const contribs = await db.select().from(emergencyContributions).where(eq(emergencyContributions.userId, uid)).orderBy(desc(emergencyContributions.date));
        return NextResponse.json({ contributions: contribs, target: user.emergencyTarget });
      }
      case "notifications": {
        const rows = await db.select().from(notifications).where(eq(notifications.userId, uid)).orderBy(desc(notifications.createdAt)).limit(100);
        return NextResponse.json({ notifications: rows });
      }
      case "calendar": {
        const recs = await db.select().from(recurringPayments).where(eq(recurringPayments.userId, uid));
        const rems = await db.select().from(reminders).where(eq(reminders.userId, uid)).orderBy(desc(reminders.date)).limit(200);
        const goals = await db.select().from(savingsGoals).where(eq(savingsGoals.userId, uid));
        const dbts = await db.select().from(debts).where(eq(debts.userId, uid));
        return NextResponse.json({ recurring: recs, reminders: rems, goals, debts: dbts });
      }
      case "all": {
        const [accs, txns, bds, goals, recs, cats, dbts, ch, notifs] = await Promise.all([
          db.select().from(accounts).where(eq(accounts.userId, uid)),
          db.select().from(transactions).where(eq(transactions.userId, uid)).orderBy(desc(transactions.date)).limit(2000),
          db.select().from(budgets).where(eq(budgets.userId, uid)),
          db.select().from(savingsGoals).where(eq(savingsGoals.userId, uid)),
          db.select().from(recurringPayments).where(eq(recurringPayments.userId, uid)),
          db.select().from(categories).where(eq(categories.userId, uid)),
          db.select().from(debts).where(eq(debts.userId, uid)),
          db.select().from(challenges).where(eq(challenges.userId, uid)),
          db.select().from(notifications).where(eq(notifications.userId, uid)).orderBy(desc(notifications.createdAt)).limit(50),
        ]);
        return NextResponse.json({ accounts: accs, transactions: txns, budgets: bds, goals, recurring: recs, categories: cats, debts: dbts, challenges: ch, notifications: notifs });
      }
      default:
        return NextResponse.json({ error: "Unknown entity." }, { status: 400 });
    }
  } catch (e) {
    console.error("data GET error", e);
    return NextResponse.json({ error: "Failed to load data." }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const user = await requireUser(req);
  if (!user) return NextResponse.json({ error: "Not authenticated." }, { status: 401 });
  const url = new URL(req.url);
  const entity = url.searchParams.get("entity") ?? "";
  let body: Record<string, unknown> = {};
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON." }, { status: 400 });
  }
  const uid = user.id;
  const s = (v: unknown) => (v === undefined || v === null ? null : String(v));
  const n = (v: unknown) => String(Number(v ?? 0));
  try {
    switch (entity) {
      case "transaction": {
        const amount = Number(body.amount);
        if (!isFinite(amount) || amount <= 0) return NextResponse.json({ error: "Enter a valid amount greater than zero." }, { status: 400 });
        const kind = body.kind === "income" ? "income" : body.kind === "transfer" ? "transfer" : "expense";
        const date = String(body.date ?? todayISO()).slice(0, 10);
        if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return NextResponse.json({ error: "Invalid date." }, { status: 400 });
        const row = await db.insert(transactions).values({
          userId: uid,
          accountId: (body.accountId as string) || null,
          categoryId: (body.categoryId as string) || null,
          category: String(body.category ?? "Other").slice(0, 80),
          kind,
          amount: String(amount),
          date,
          description: s(body.description)?.slice(0, 300) ?? null,
          notes: s(body.notes)?.slice(0, 1000) ?? null,
          paymentMethod: String(body.paymentMethod ?? "UPI").slice(0, 40),
          receiptData: body.receiptData ? String(body.receiptData).slice(0, 1500000) : null,
          receiptName: s(body.receiptName)?.slice(0, 255) ?? null,
          receiptMime: s(body.receiptMime)?.slice(0, 80) ?? null,
        }).returning();
        if (body.accountId) {
          const acc = await db.select().from(accounts).where(and(eq(accounts.id, String(body.accountId)), eq(accounts.userId, uid))).limit(1);
          if (acc.length) {
            const delta = kind === "income" ? amount : kind === "expense" ? -amount : 0;
            await db.update(accounts).set({ balance: String(Number(acc[0].balance) + delta) }).where(eq(accounts.id, acc[0].id));
          }
        }
        return NextResponse.json({ transaction: row[0] });
      }
      case "transfer": {
        const amount = Number(body.amount);
        const fromId = String(body.fromAccountId ?? "");
        const toId = String(body.toAccountId ?? "");
        if (!fromId || !toId || fromId === toId) return NextResponse.json({ error: "Choose two different accounts." }, { status: 400 });
        if (!isFinite(amount) || amount <= 0) return NextResponse.json({ error: "Enter a valid amount." }, { status: 400 });
        const date = String(body.date ?? todayISO()).slice(0, 10);
        const tid = `trf_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
        const out = await db.insert(transactions).values({ userId: uid, accountId: fromId, category: "Transfer", kind: "transfer", amount: String(amount), date, description: `Transfer out → ${s(body.toName) ?? ""}`, transferId: tid }).returning();
        await db.insert(transactions).values({ userId: uid, accountId: toId, category: "Transfer", kind: "transfer", amount: String(amount), date, description: `Transfer in ← ${s(body.fromName) ?? ""}`, transferId: tid, transferPeerId: out[0].id });
        await db.update(transactions).set({ transferPeerId: out[0].id }).where(eq(transactions.id, out[0].id));
        const fa = await db.select().from(accounts).where(and(eq(accounts.id, fromId), eq(accounts.userId, uid))).limit(1);
        const ta = await db.select().from(accounts).where(and(eq(accounts.id, toId), eq(accounts.userId, uid))).limit(1);
        if (fa.length) await db.update(accounts).set({ balance: String(Number(fa[0].balance) - amount) }).where(eq(accounts.id, fromId));
        if (ta.length) await db.update(accounts).set({ balance: String(Number(ta[0].balance) + amount) }).where(eq(accounts.id, toId));
        return NextResponse.json({ ok: true });
      }
      case "account": {
        const name = String(body.name ?? "").trim().slice(0, 120);
        if (!name) return NextResponse.json({ error: "Account name required." }, { status: 400 });
        const row = await db.insert(accounts).values({ userId: uid, name, type: String(body.type ?? "savings").slice(0, 40), balance: n(body.balance ?? 0), icon: String(body.icon ?? "💳").slice(0, 16), color: String(body.color ?? "#10b981").slice(0, 24) }).returning();
        return NextResponse.json({ account: row[0] });
      }
      case "category": {
        const name = String(body.name ?? "").trim().slice(0, 80);
        if (!name) return NextResponse.json({ error: "Category name required." }, { status: 400 });
        const row = await db.insert(categories).values({ userId: uid, name, kind: body.kind === "income" ? "income" : "expense", icon: String(body.icon ?? "📦").slice(0, 16), color: String(body.color ?? "#6366f1").slice(0, 24) }).returning();
        return NextResponse.json({ category: row[0] });
      }
      case "budget": {
        const amount = Number(body.amount);
        if (!isFinite(amount) || amount <= 0) return NextResponse.json({ error: "Enter a valid budget amount." }, { status: 400 });
        const row = await db.insert(budgets).values({ userId: uid, name: String(body.name ?? body.category ?? "Budget").slice(0, 120), category: String(body.category ?? "Overall").slice(0, 80), amount: String(amount), period: String(body.period ?? "monthly").slice(0, 24), startDate: s(body.startDate) ?? null, endDate: s(body.endDate) ?? null, rollover: Boolean(body.rollover) }).returning();
        return NextResponse.json({ budget: row[0] });
      }
      case "goal": {
        const target = Number(body.targetAmount);
        if (!String(body.name ?? "").trim() || !isFinite(target) || target <= 0) return NextResponse.json({ error: "Goal needs a name and valid target." }, { status: 400 });
        const row = await db.insert(savingsGoals).values({ userId: uid, name: String(body.name).slice(0, 140), targetAmount: String(target), savedAmount: n(body.savedAmount ?? 0), targetDate: s(body.targetDate) ?? null, icon: String(body.icon ?? "🎯").slice(0, 16), color: String(body.color ?? "#10b981").slice(0, 24), notes: s(body.notes) ?? null }).returning();
        return NextResponse.json({ goal: row[0] });
      }
      case "goal-contribution": {
        const amount = Number(body.amount);
        if (!isFinite(amount) || amount <= 0) return NextResponse.json({ error: "Enter a valid contribution." }, { status: 400 });
        const goalId = String(body.goalId ?? "");
        const g = await db.select().from(savingsGoals).where(and(eq(savingsGoals.id, goalId), eq(savingsGoals.userId, uid))).limit(1);
        if (!g.length) return NextResponse.json({ error: "Goal not found." }, { status: 404 });
        await db.insert(goalContributions).values({ userId: uid, goalId, amount: String(amount), date: String(body.date ?? todayISO()).slice(0, 10), note: s(body.note) ?? null });
        const newSaved = Number(g[0].savedAmount) + amount;
        await db.update(savingsGoals).set({ savedAmount: String(newSaved), isCompleted: newSaved >= Number(g[0].targetAmount) }).where(eq(savingsGoals.id, goalId));
        if (newSaved >= Number(g[0].targetAmount)) await db.insert(notifications).values({ userId: uid, title: "🎉 Savings goal reached!", body: `"${g[0].name}" hit ${Number(g[0].targetAmount).toLocaleString("en-IN")}. Amazing discipline!`, type: "success", link: "goals" });
        return NextResponse.json({ ok: true, saved: newSaved });
      }
      case "recurring": {
        const amount = Number(body.amount);
        if (!String(body.name ?? "").trim() || !isFinite(amount) || amount <= 0) return NextResponse.json({ error: "Recurring needs a name and amount." }, { status: 400 });
        const row = await db.insert(recurringPayments).values({ userId: uid, name: String(body.name).slice(0, 140), amount: String(amount), category: String(body.category ?? "Bills").slice(0, 80), frequency: String(body.frequency ?? "monthly").slice(0, 24), nextDue: String(body.nextDue ?? todayISO()).slice(0, 10), accountId: (body.accountId as string) || null, paymentMethod: String(body.paymentMethod ?? "UPI").slice(0, 40), isActive: body.isActive !== false, notes: s(body.notes) ?? null }).returning();
        return NextResponse.json({ recurring: row[0] });
      }
      case "debt": {
        const total = Number(body.totalAmount);
        const out = Number(body.outstanding ?? body.totalAmount);
        if (!String(body.name ?? "").trim() || !isFinite(total) || total <= 0) return NextResponse.json({ error: "Loan needs a name and amount." }, { status: 400 });
        const row = await db.insert(debts).values({ userId: uid, name: String(body.name).slice(0, 140), totalAmount: String(total), outstanding: String(out), interestRate: String(Number(body.interestRate ?? 0)), emiAmount: String(Number(body.emiAmount ?? 0)), dueDay: Number(body.dueDay ?? 5), lender: s(body.lender)?.slice(0, 120) ?? null, startDate: s(body.startDate) ?? null }).returning();
        return NextResponse.json({ debt: row[0] });
      }
      case "debt-repayment": {
        const amount = Number(body.amount);
        if (!isFinite(amount) || amount <= 0) return NextResponse.json({ error: "Enter a valid repayment." }, { status: 400 });
        const debtId = String(body.debtId ?? "");
        const d = await db.select().from(debts).where(and(eq(debts.id, debtId), eq(debts.userId, uid))).limit(1);
        if (!d.length) return NextResponse.json({ error: "Loan not found." }, { status: 404 });
        await db.insert(debtRepayments).values({ userId: uid, debtId, amount: String(amount), date: String(body.date ?? todayISO()).slice(0, 10), note: s(body.note) ?? null });
        await db.update(debts).set({ outstanding: String(Math.max(0, Number(d[0].outstanding) - amount)) }).where(eq(debts.id, debtId));
        return NextResponse.json({ ok: true });
      }
      case "challenge": {
        const title = String(body.title ?? "").trim();
        if (!title) return NextResponse.json({ error: "Challenge title required." }, { status: 400 });
        const start = String(body.startDate ?? todayISO()).slice(0, 10);
        const dur = Number(body.durationDays ?? 30);
        const end = new Date(start + "T00:00:00"); end.setDate(end.getDate() + dur);
        const row = await db.insert(challenges).values({ userId: uid, title: title.slice(0, 160), kind: String(body.kind ?? "custom").slice(0, 40), targetAmount: n(body.targetAmount ?? 0), durationDays: dur, startDate: start, endDate: end.toISOString().slice(0, 10), status: "active" }).returning();
        return NextResponse.json({ challenge: row[0] });
      }
      case "challenge-checkin": {
        const cid = String(body.challengeId ?? "");
        const ch = await db.select().from(challenges).where(and(eq(challenges.id, cid), eq(challenges.userId, uid))).limit(1);
        if (!ch.length) return NextResponse.json({ error: "Challenge not found." }, { status: 404 });
        const date = String(body.date ?? todayISO()).slice(0, 10);
        const dup = await db.select().from(challengeCheckins).where(and(eq(challengeCheckins.challengeId, cid), eq(challengeCheckins.date, date))).limit(1);
        if (dup.length) return NextResponse.json({ error: "Already checked in for this date." }, { status: 400 });
        await db.insert(challengeCheckins).values({ challengeId: cid, userId: uid, date, amount: n(body.amount ?? 0), noSpend: Boolean(body.noSpend), note: s(body.note) ?? null });
        await db.update(challenges).set({ savedAmount: String(Number(ch[0].savedAmount) + Number(body.amount ?? 0)) }).where(eq(challenges.id, cid));
        return NextResponse.json({ ok: true });
      }
      case "bill-group": {
        const name = String(body.name ?? "").trim();
        if (!name) return NextResponse.json({ error: "Group name required." }, { status: 400 });
        const g = await db.insert(billGroups).values({ userId: uid, name: name.slice(0, 140), currency: String(body.currency ?? "INR").slice(0, 8) }).returning();
        const members: string[] = Array.isArray(body.members) ? body.members : [];
        for (const m of members.slice(0, 20)) {
          if (String(m).trim()) await db.insert(billMembers).values({ groupId: g[0].id, name: String(m).trim().slice(0, 120) });
        }
        return NextResponse.json({ group: g[0] });
      }
      case "bill-member": {
        const row = await db.insert(billMembers).values({ groupId: String(body.groupId), name: String(body.name ?? "").slice(0, 120), email: s(body.email)?.slice(0, 255) ?? null }).returning();
        return NextResponse.json({ member: row[0] });
      }
      case "shared-expense": {
        const amount = Number(body.amount);
        if (!isFinite(amount) || amount <= 0) return NextResponse.json({ error: "Enter a valid amount." }, { status: 400 });
        const row = await db.insert(sharedExpenses).values({ userId: uid, groupId: String(body.groupId), description: String(body.description ?? "Shared expense").slice(0, 200), amount: String(amount), paidBy: String(body.paidBy ?? "You").slice(0, 120), splitType: String(body.splitType ?? "equal").slice(0, 24), splits: (body.splits as unknown[]) ?? [], date: String(body.date ?? todayISO()).slice(0, 10) }).returning();
        return NextResponse.json({ expense: row[0] });
      }
      case "emergency": {
        const amount = Number(body.amount);
        if (!isFinite(amount) || amount <= 0) return NextResponse.json({ error: "Enter a valid amount." }, { status: 400 });
        await db.insert(emergencyContributions).values({ userId: uid, amount: String(amount), date: String(body.date ?? todayISO()).slice(0, 10), note: s(body.note) ?? null });
        return NextResponse.json({ ok: true });
      }
      case "reminder": {
        const title = String(body.title ?? "").trim();
        if (!title) return NextResponse.json({ error: "Reminder title required." }, { status: 400 });
        const row = await db.insert(reminders).values({ userId: uid, title: title.slice(0, 180), date: String(body.date ?? todayISO()).slice(0, 10), amount: n(body.amount ?? 0), kind: String(body.kind ?? "custom").slice(0, 40), notes: s(body.notes) ?? null }).returning();
        return NextResponse.json({ reminder: row[0] });
      }
      case "notification-read": {
        if (body.id) await db.update(notifications).set({ isRead: true }).where(and(eq(notifications.id, String(body.id)), eq(notifications.userId, uid)));
        else await db.update(notifications).set({ isRead: true }).where(eq(notifications.userId, uid));
        return NextResponse.json({ ok: true });
      }
      case "import-csv": {
        const rows = Array.isArray(body.rows) ? body.rows : [];
        let added = 0;
        for (const r of rows.slice(0, 500)) {
          const amt = Number((r as Record<string, unknown>).amount);
          if (!isFinite(amt) || amt === 0) continue;
          await db.insert(transactions).values({
            userId: uid,
            category: String((r as Record<string, unknown>).category ?? "Other").slice(0, 80),
            kind: amt < 0 ? "expense" : "income",
            amount: String(Math.abs(amt)),
            date: String((r as Record<string, unknown>).date ?? todayISO()).slice(0, 10),
            description: String((r as Record<string, unknown>).description ?? "Imported").slice(0, 300),
            paymentMethod: String((r as Record<string, unknown>).paymentMethod ?? "Bank Transfer").slice(0, 40),
          });
          added++;
        }
        return NextResponse.json({ ok: true, added });
      }
      default:
        return NextResponse.json({ error: "Unknown entity." }, { status: 400 });
    }
  } catch (e) {
    console.error("data POST error", e);
    return NextResponse.json({ error: "Failed to save. Please try again." }, { status: 500 });
  }
}
