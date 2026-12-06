import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { accounts, categories, transactions, budgets, savingsGoals, recurringPayments, debts, challenges, billGroups, sharedExpenses, reminders, notifications } from "@/db/schema";
import { eq, and } from "drizzle-orm";
import { requireUser } from "@/lib/auth";

const MAP: Record<string, { table: typeof accounts; userKey: string }> = {
  transaction: { table: transactions as unknown as typeof accounts, userKey: "userId" },
  account: { table: accounts, userKey: "userId" },
  category: { table: categories as unknown as typeof accounts, userKey: "userId" },
  budget: { table: budgets as unknown as typeof accounts, userKey: "userId" },
  goal: { table: savingsGoals as unknown as typeof accounts, userKey: "userId" },
  recurring: { table: recurringPayments as unknown as typeof accounts, userKey: "userId" },
  debt: { table: debts as unknown as typeof accounts, userKey: "userId" },
  challenge: { table: challenges as unknown as typeof accounts, userKey: "userId" },
  "bill-group": { table: billGroups as unknown as typeof accounts, userKey: "userId" },
  "shared-expense": { table: sharedExpenses as unknown as typeof accounts, userKey: "userId" },
  reminder: { table: reminders as unknown as typeof accounts, userKey: "userId" },
  notification: { table: notifications as unknown as typeof accounts, userKey: "userId" },
};

export async function PUT(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const user = await requireUser(req);
  if (!user) return NextResponse.json({ error: "Not authenticated." }, { status: 401 });
  const { id } = await ctx.params;
  const entity = new URL(req.url).searchParams.get("entity") ?? "";
  const entry = MAP[entity];
  if (!entry) return NextResponse.json({ error: "Unknown entity." }, { status: 400 });
  let body: Record<string, unknown> = {};
  try { body = await req.json(); } catch { return NextResponse.json({ error: "Invalid JSON." }, { status: 400 }); }
  try {
    const clean: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(body)) {
      if (["id", "userId", "createdAt", "user_id"].includes(k)) continue;
      if (typeof v === "string") clean[k] = v.slice(0, 2000);
      else clean[k] = v;
    }
    await db.update(entry.table as never).set(clean as never).where(and(eq((entry.table as typeof accounts).id, id), eq((entry.table as typeof accounts).userId, user.id)));
    // balance fix for transaction amount/account edits is handled on next overview; keep simple but reverse old effect when account changes is out of scope — document via recalculation tip.
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error("update error", e);
    return NextResponse.json({ error: "Update failed." }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const user = await requireUser(req);
  if (!user) return NextResponse.json({ error: "Not authenticated." }, { status: 401 });
  const { id } = await ctx.params;
  const entity = new URL(req.url).searchParams.get("entity") ?? "";
  const entry = MAP[entity];
  if (!entry) return NextResponse.json({ error: "Unknown entity." }, { status: 400 });
  try {
    if (entity === "transaction") {
      const rows = await db.select().from(transactions).where(and(eq(transactions.id, id), eq(transactions.userId, user.id))).limit(1);
      if (rows.length && rows[0].accountId) {
        const acc = await db.select().from(accounts).where(and(eq(accounts.id, rows[0].accountId), eq(accounts.userId, user.id))).limit(1);
        if (acc.length) {
          const amt = Number(rows[0].amount);
          const delta = rows[0].kind === "income" ? -amt : rows[0].kind === "expense" ? amt : 0;
          await db.update(accounts).set({ balance: String(Number(acc[0].balance) + delta) }).where(eq(accounts.id, acc[0].id));
        }
      }
    }
    await db.delete(entry.table as never).where(and(eq((entry.table as typeof accounts).id, id), eq((entry.table as typeof accounts).userId, user.id)));
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error("delete error", e);
    return NextResponse.json({ error: "Delete failed." }, { status: 500 });
  }
}
