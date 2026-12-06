import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { transactions, budgets, savingsGoals } from "@/db/schema";
import { eq, desc } from "drizzle-orm";
import { requireUser } from "@/lib/auth";
import { num, csvEscape } from "@/lib/finance";

export async function GET(req: NextRequest) {
  const user = await requireUser(req);
  if (!user) return NextResponse.json({ error: "Not authenticated." }, { status: 401 });
  const url = new URL(req.url);
  const format = url.searchParams.get("format") ?? "csv";
  const kind = url.searchParams.get("kind") ?? "transactions";
  const from = url.searchParams.get("from") ?? "2000-01-01";
  const to = url.searchParams.get("to") ?? "2100-01-01";

  const txns = await db.select().from(transactions).where(eq(transactions.userId, user.id)).orderBy(desc(transactions.date)).limit(5000);
  const filtered = txns.filter((t) => t.date >= from && t.date <= to && (kind === "all" || kind === "transactions" || t.kind === kind || (kind === "expense-report" && t.kind === "expense") || (kind === "income-report" && t.kind === "income")));

  if (format === "json") {
    const bds = await db.select().from(budgets).where(eq(budgets.userId, user.id));
    const goals = await db.select().from(savingsGoals).where(eq(savingsGoals.userId, user.id));
    const income = filtered.filter((t) => t.kind === "income").reduce((a, t) => a + num(t.amount), 0);
    const expenses = filtered.filter((t) => t.kind === "expense").reduce((a, t) => a + num(t.amount), 0);
    const byCat: Record<string, number> = {};
    for (const t of filtered) if (t.kind === "expense") byCat[t.category] = (byCat[t.category] ?? 0) + num(t.amount);
    return NextResponse.json({ from, to, kind, totals: { income, expenses, savings: income - expenses, count: filtered.length }, byCategory: byCat, budgets: bds, goals, transactions: filtered.slice(0, 1000) });
  }

  // CSV / Excel-compatible
  const head = ["Date", "Type", "Category", "Description", "Payment Method", "Amount (INR)", "Notes", "Account"];
  const lines = [head.map(csvEscape).join(",")];
  for (const t of filtered) {
    lines.push([t.date, t.kind, t.category, t.description ?? "", t.paymentMethod ?? "", String(t.amount), t.notes ?? "", t.accountId ?? ""].map(csvEscape).join(","));
  }
  const income = filtered.filter((t) => t.kind === "income").reduce((a, t) => a + num(t.amount), 0);
  const expenses = filtered.filter((t) => t.kind === "expense").reduce((a, t) => a + num(t.amount), 0);
  lines.push("");
  lines.push(["Report", kind, `From ${from} to ${to}`, "", "", "", "", ""].map(csvEscape).join(","));
  lines.push(["Total Income", String(income), "", "", "", "", "", ""].map(csvEscape).join(","));
  lines.push(["Total Expenses", String(expenses), "", "", "", "", "", ""].map(csvEscape).join(","));
  lines.push(["Net Savings", String(income - expenses), "", "", "", "", "", ""].map(csvEscape).join(","));
  const csv = "\uFEFF" + lines.join("\n");
  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="spendwise-${kind}-${from}-to-${to}.csv"`,
    },
  });
}
