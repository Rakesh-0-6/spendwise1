import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { transactions, budgets, savingsGoals, recurringPayments, debts, aiMessages } from "@/db/schema";
import { eq, desc } from "drizzle-orm";
import { requireUser } from "@/lib/auth";
import { num, inr, monthKey, forecastNextMonth } from "@/lib/finance";

function summarize(txns: typeof transactions.$inferSelect[]) {
  const now = new Date();
  const ck = monthKey(now);
  const pk = monthKey(new Date(now.getFullYear(), now.getMonth() - 1, 1));
  const cur = txns.filter((t) => monthKey(t.date) === ck && t.kind !== "transfer");
  const prev = txns.filter((t) => monthKey(t.date) === pk && t.kind !== "transfer");
  const sum = (l: typeof cur, k: string) => l.filter((t) => t.kind === k).reduce((a, t) => a + num(t.amount), 0);
  const byCat: Record<string, number> = {};
  for (const t of cur) if (t.kind === "expense") byCat[t.category] = (byCat[t.category] ?? 0) + num(t.amount);
  const top = Object.entries(byCat).sort((a, b) => b[1] - a[1]);
  // all-time fallback so early-month / new users still get answers from real records
  const allCat: Record<string, number> = {};
  for (const t of txns) if (t.kind === "expense") allCat[t.category] = (allCat[t.category] ?? 0) + num(t.amount);
  const allTop = Object.entries(allCat).sort((a, b) => b[1] - a[1]);
  const allInc = txns.filter((t) => t.kind === "income").reduce((a, t) => a + num(t.amount), 0);
  const allExp = txns.filter((t) => t.kind === "expense").reduce((a, t) => a + num(t.amount), 0);
  const lastActive = [...new Set(txns.filter((t) => t.kind === "expense").map((t) => monthKey(t.date)))].sort().slice(-1)[0] ?? ck;
  const hist: number[] = [];
  for (let i = 11; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const k = monthKey(d);
    hist.push(txns.filter((t) => monthKey(t.date) === k && t.kind === "expense").reduce((a, t) => a + num(t.amount), 0));
  }
  return { ck, pk, curInc: sum(cur, "income"), curExp: sum(cur, "expense"), prevInc: sum(prev, "income"), prevExp: sum(prev, "expense"), byCat, top, hist, allCat, allTop, allInc, allExp, lastActive, totalTxns: txns.length };
}

function localAnswer(q: string, s: ReturnType<typeof summarize>, extra: { goals: number; recTotal: number; budgetsOver: string[]; debt: number }): string {
  const t = q.toLowerCase();
  const has = (...ws: string[]) => ws.some((w) => t.includes(w));
  if (has("afford", "buy", "smartphone", "laptop", "phone", "vehicle", "car", "bike")) {
    const m = t.match(/([\d,.]+)\s*(k|thousand|lakh|lac|l)?/);
    let price = 20000;
    if (m) { const base = Number(m[1].replace(/,/g, "")); const unit = m[2]; price = unit?.startsWith("l") ? base * 100000 : unit === "k" || unit === "thousand" ? base * 1000 : base; }
    const surplus = s.curInc - s.curExp;
    const verdict = price <= surplus * 0.6 ? `Yes — ${inr(price)} is within ~60% of this month's surplus (${inr(surplus)}).` : price <= surplus ? `Possible but tight — it would use most of this month's surplus (${inr(surplus)}). Consider splitting across 2 months.` : `Not comfortably this month — surplus is ${inr(surplus)} vs price ${inr(price)}. Save ~${inr(Math.ceil((price - Math.max(0, surplus)) / 3))}/mo for 3 months instead.`;
    return `${verdict}\n\nActuals this month: income ${inr(s.curInc)}, expenses ${inr(s.curExp)}. Top category: ${s.top[0]?.[0] ?? "—"} (${inr(s.top[0]?.[1] ?? 0)}). This is guidance from your records, not a guarantee.`;
  }
  const effTop = s.top.length ? s.top : s.allTop;
  const scope = s.top.length ? "this month" : s.allTop.length ? `across all records (busiest in ${s.lastActive}; nothing logged yet in ${s.ck})` : "";
  if (has("where", "most", "went", "spend") && has("money", "go", "spent", "where")) {
    if (!effTop.length) return "No expenses recorded yet — add transactions and I'll break down exactly where money goes.";
    return `Most of your money ${scope} went to **${effTop[0][0]}** — ${inr(effTop[0][1])}.\nTop 3: ${effTop.slice(0, 3).map(([c, a]) => `${c} (${inr(a)})`).join(", ")}.\nThis month: ${inr(s.curExp)} vs ${inr(s.prevExp)} last month • All-time: ${inr(s.allExp)} across ${s.totalTxns} records.`;
  }
  if (has("category") && has("most", "cost", "highest", "biggest")) {
    if (!effTop.length) return "No category data yet — add transactions first.";
    return `Your costliest category ${scope} is **${effTop[0][0]}** at ${inr(effTop[0][1])}. Runner-up: ${effTop[1]?.[0] ?? "—"} (${inr(effTop[1]?.[1] ?? 0)}). All-time spends: ${inr(s.allExp)}.`;
  }
  if (has("how much") && has("spend", "spent", "expense")) {
    const extra_scope = s.curExp === 0 && s.allExp > 0 ? ` Nothing logged yet in ${s.ck}, so here's the fuller picture — all-time spends ${inr(s.allExp)} (busiest ${s.lastActive}), income ${inr(s.allInc)}.` : "";
    return `You've spent **${inr(s.curExp)}** in ${s.ck} vs ${inr(s.prevExp)} in ${s.pk} (${s.prevExp ? (((s.curExp - s.prevExp) / s.prevExp) * 100).toFixed(1) : "0"}% change). Income: ${inr(s.curInc)} → savings ${inr(s.curInc - s.curExp)}.${extra_scope}`;
  }
  if (has("save", "saved", "saving")) {
    const rate = s.curInc ? ((s.curInc - s.curExp) / s.curInc) * 100 : 0;
    if (has("5000", "5,000", "next month", "how")) return `To save ₹5,000 next month: your avg spend is ~${inr(Math.round(s.hist.slice(-3).reduce((a, b) => a + b, 0) / Math.max(1, s.hist.slice(-3).filter(Boolean).length || 1)))}. Cut ${s.top[0]?.[0] ?? "top category"} by 15% + pause one subscription (~${inr(extra.recTotal * 0.2)}) + auto-transfer ₹5,000 on salary day. Estimates based on your history.`;
    return `You saved **${inr(s.curInc - s.curExp)}** this month (${rate.toFixed(1)}% of income). Goals progress: ${inr(extra.goals)} saved across goals. ${rate >= 20 ? "Excellent — above the 20% benchmark." : rate >= 10 ? "Decent — push toward 20% by trimming the top category 10%." : "Below 10% — try pay-yourself-first automation."}`;
  }
  if (has("compare", "previous", "last month", "vs")) {
    const d = s.curExp - s.prevExp;
    return `**${s.ck} vs ${s.pk}:** income ${inr(s.curInc)} vs ${inr(s.prevInc)} • expenses ${inr(s.curExp)} vs ${inr(s.prevExp)} (${d >= 0 ? "+" : ""}${inr(d)}). ${d > 0 ? "Spending rose — check " + (s.top[0]?.[0] ?? "top categories") + "." : "Spending fell — great control."}`;
  }
  if (has("unnecessary", "waste", "cut", "reduce", "subscription")) {
    return `Likely trims from your data: 1) ${s.top[0]?.[0] ?? "Top category"} (${inr(s.top[0]?.[1] ?? 0)}) — cap it 10% lower. 2) Recurring bills total ${inr(extra.recTotal)}/mo — cancel duplicates. 3) ${extra.budgetsOver.length ? "Over budget: " + extra.budgetsOver.join(", ") + "." : "No budgets breached this month."} 4) Debt EMIs ${inr(extra.debt)}/mo — prepay highest-interest first. All suggestions derived from actuals.`;
  }
  if (has("budget")) return `${extra.budgetsOver.length ? "Over budget now: " + extra.budgetsOver.join(", ") + ". Shift 10% from the lowest-priority one." : "All budgets on track this month."} Total recurring: ${inr(extra.recTotal)}. Keep essentials (rent, food, bills, healthcare) fully funded — never cut those.`;
  if (has("summary", "report", "month")) return `**Monthly summary (${s.ck}):** income ${inr(s.curInc)}, expenses ${inr(s.curExp)}, saved ${inr(s.curInc - s.curExp)}. Top: ${s.top.slice(0, 3).map(([c, a]) => `${c} ${inr(a)}`).join(" • ") || "no spends yet"}. Recurring ${inr(extra.recTotal)}, debt EMIs ${inr(extra.debt)}.`;
  if (has("predict", "forecast", "next month", "future")) {
    const f = forecastNextMonth(s.hist);
    return `Next-month estimate: **~${inr(f.estimate)}** (range ${inr(f.low)}–${inr(f.high)}). Assumption: 3-month moving average of your actuals. Recurring bills add ~${inr(extra.recTotal)}. Estimates only — big one-offs will shift this.`;
  }
  if (has("hello", "hi", "hey", "namaste")) return `Namaste! 🙏 I'm SpendWise AI. Ask me things like "Where did most of my money go?", "Can I afford a ₹20,000 smartphone?", or "Compare this month with last month?" — I answer only from your records.`;
  // default
  if (!s.top.length && effTop.length) return `Here's your picture ${scope}: all-time income ${inr(s.allInc)}, expenses ${inr(s.allExp)}, net ${inr(s.allInc - s.allExp)} across ${s.totalTxns} records. Top category **${effTop[0][0]}** (${inr(effTop[0][1])}). This month (${s.ck}) is still empty — add today's spends and I'll sharpen this.`;
  return `Here's your snapshot: income ${inr(s.curInc)}, expenses ${inr(s.curExp)}, saved ${inr(s.curInc - s.curExp)} in ${s.ck}. Top category **${s.top[0]?.[0] ?? "—"}** (${inr(s.top[0]?.[1] ?? 0)}). Ask me to compare months, judge affordability, or find savings — all from your real data.`;
}

export async function GET(req: NextRequest) {
  const user = await requireUser(req);
  if (!user) return NextResponse.json({ error: "Not authenticated." }, { status: 401 });
  const rows = await db.select().from(aiMessages).where(eq(aiMessages.userId, user.id)).orderBy(desc(aiMessages.createdAt)).limit(60);
  return NextResponse.json({ messages: rows.reverse() });
}

export async function POST(req: NextRequest) {
  const user = await requireUser(req);
  if (!user) return NextResponse.json({ error: "Not authenticated." }, { status: 401 });
  let body: { message?: string } = {};
  try { body = await req.json(); } catch { return NextResponse.json({ error: "Invalid request." }, { status: 400 }); }
  const q = String(body.message ?? "").trim().slice(0, 1000);
  if (!q) return NextResponse.json({ error: "Type a question first." }, { status: 400 });

  const [txns, bds, goals, recs, dbts] = await Promise.all([
    db.select().from(transactions).where(eq(transactions.userId, user.id)).orderBy(desc(transactions.date)).limit(1500),
    db.select().from(budgets).where(eq(budgets.userId, user.id)),
    db.select().from(savingsGoals).where(eq(savingsGoals.userId, user.id)),
    db.select().from(recurringPayments).where(eq(recurringPayments.userId, user.id)),
    db.select().from(debts).where(eq(debts.userId, user.id)),
  ]);
  const s = summarize(txns);
  const ck = s.ck;
  const budgetsOver = bds.filter((b) => {
    const spent = txns.filter((t) => t.kind === "expense" && monthKey(t.date) === ck && ((b.category ?? "Overall") === "Overall" || t.category === b.category)).reduce((a, t) => a + num(t.amount), 0);
    return spent > num(b.amount);
  }).map((b) => b.name);
  const extra = { goals: goals.reduce((a, g) => a + num(g.savedAmount), 0), recTotal: recs.filter((r) => r.isActive).reduce((a, r) => a + num(r.amount), 0), budgetsOver, debt: dbts.reduce((a, d) => a + num(d.emiAmount), 0) };

  await db.insert(aiMessages).values({ userId: user.id, role: "user", content: q });

  // Try real LLM if configured (OpenAI-compatible), server-side only.
  let answer = localAnswer(q, s, extra);
  let usedLLM = false;
  const apiKey = process.env.OPENAI_API_KEY ?? process.env.AI_API_KEY;
  const model = process.env.AI_MODEL ?? "gpt-4o-mini";
  const base = (process.env.AI_BASE_URL ?? "https://api.openai.com/v1").replace(/\/$/, "");
  if (apiKey) {
    try {
      const ctx = `You are SpendWise AI, a careful Indian personal-finance assistant. Currency INR (₹, en-IN formatting, lakhs/crores). Use ONLY this user data — never invent figures. Distinguish actuals from estimates. Never encourage skipping food/healthcare/bills. Be concise with ₹ figures.\nDATA: month=${s.ck} income=${s.curInc} expenses=${s.curExp} prevIncome=${s.prevInc} prevExpenses=${s.prevExp} topCategories=${JSON.stringify(s.top.slice(0, 6))} history12=${JSON.stringify(s.hist)} goalsSaved=${extra.goals} recurring=${extra.recTotal} budgetsOver=${JSON.stringify(extra.budgetsOver)} emi=${extra.debt}`;
      const r = await fetch(`${base}/chat/completions`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
        body: JSON.stringify({ model, messages: [{ role: "system", content: ctx }, { role: "user", content: q }], max_tokens: 500, temperature: 0.4 }),
      });
      if (r.ok) {
        const j = await r.json();
        const txt = j?.choices?.[0]?.message?.content as string | undefined;
        if (txt?.trim()) { answer = txt.trim().slice(0, 2500); usedLLM = true; }
      }
    } catch (e) {
      console.error("LLM failed, using local", e);
    }
  }

  await db.insert(aiMessages).values({ userId: user.id, role: "assistant", content: answer });
  return NextResponse.json({ answer, engine: usedLLM ? `llm:${model}` : "spendwise-local", note: usedLLM ? "AI answer grounded on your actual records." : "Answered from your actual records (on-device engine). Add OPENAI_API_KEY to enable enhanced LLM reasoning — keys stay server-side." });
}

export async function DELETE(req: NextRequest) {
  const user = await requireUser(req);
  if (!user) return NextResponse.json({ error: "Not authenticated." }, { status: 401 });
  const { eq: eqq } = await import("drizzle-orm");
  await db.delete(aiMessages).where(eqq(aiMessages.userId, user.id));
  return NextResponse.json({ ok: true });
}
