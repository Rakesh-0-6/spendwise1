"use client";
import { useMemo, useState } from "react";
import { inr, inrShort, num, PAYMENT_METHODS } from "@/lib/finance";
import { BarChart, Donut, SparkLine, Progress, WeekBars, ScoreRing } from "./charts";

export type User = { id: string; name: string; email: string; currency?: string };
export type Entity = {
  accounts: any[]; transactions: any[]; budgets: any[]; goals: any[]; recurring: any[];
  categories: any[]; debts: any[]; challenges: any[]; notifications: any[];
};
export type Analytics = any;

export const NAV = [
  { id: "dashboard", label: "Dashboard", icon: "📊" },
  { id: "transactions", label: "Transactions", icon: "💸" },
  { id: "budgets", label: "Budgets", icon: "🎯" },
  { id: "goals", label: "Savings Goals", icon: "🐖" },
  { id: "recurring", label: "Bills & Subs", icon: "🔁" },
  { id: "insights", label: "Insights & Health", icon: "💡" },
  { id: "forecast", label: "Forecast", icon: "🔮" },
  { id: "challenges", label: "Challenges", icon: "🏆" },
  { id: "split", label: "Bill Splitter", icon: "🧾" },
  { id: "debts", label: "Debts & EMI", icon: "🏦" },
  { id: "emergency", label: "Emergency Fund", icon: "🛟" },
  { id: "calendar", label: "Calendar", icon: "📅" },
  { id: "scanner", label: "Receipt Scanner", icon: "📷" },
  { id: "india", label: "India Tools", icon: "🇮🇳" },
  { id: "reports", label: "Reports", icon: "📑" },
  { id: "accounts", label: "Accounts", icon: "👛" },
  { id: "ai", label: "Ask AI", icon: "✨" },
  { id: "notifications", label: "Alerts", icon: "🔔" },
  { id: "settings", label: "Settings", icon: "⚙️" },
];

export async function api(entity: string, method: string, body?: any, id?: string) {
  const q = id ? `/api/data/${id}?entity=${entity}` : `/api/data?entity=${entity}`;
  const r = await fetch(q, { method, headers: { "Content-Type": "application/json" }, body: body ? JSON.stringify(body) : undefined });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || "Request failed");
  return j;
}

export function todayISO() { return new Date().toISOString().slice(0, 10); }

export function Stat({ label, value, sub, icon, tone = "slate", spark }: { label: string; value: string; sub?: string; icon: string; tone?: string; spark?: number[] }) {
  const tones: Record<string, string> = {
    slate: "from-slate-900 to-slate-700", emerald: "from-emerald-700 to-emerald-500",
    rose: "from-rose-700 to-rose-500", amber: "from-amber-600 to-orange-500",
    indigo: "from-indigo-700 to-violet-500", cyan: "from-cyan-700 to-sky-500",
  };
  return (
    <div className="card anim-in p-4 sm:p-5">
      <div className="flex items-start justify-between gap-2">
        <div>
          <div className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">{label}</div>
          <div className="mt-1 text-xl font-black tracking-tight sm:text-2xl">{value}</div>
          {sub && <div className="mt-1 text-xs font-semibold text-slate-500">{sub}</div>}
        </div>
        <div className={`grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-gradient-to-br text-xl text-white shadow ${tones[tone]}`}>{icon}</div>
      </div>
      {spark && spark.length > 1 && <div className="mt-2"><SparkLine points={spark} color={tone === "rose" ? "#f43f5e" : "#10b981"} /></div>}
    </div>
  );
}

export function Section({ title, sub, right, children }: { title: string; sub?: string; right?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="card p-4 sm:p-6">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-base font-extrabold tracking-tight sm:text-lg">{title}</h3>
          {sub && <p className="mt-0.5 text-xs text-slate-500 sm:text-sm">{sub}</p>}
        </div>
        {right}
      </div>
      {children}
    </div>
  );
}

export function Empty({ icon, title, sub, action }: { icon: string; title: string; sub: string; action?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-2 rounded-2xl border border-dashed border-slate-200 bg-slate-50/60 px-6 py-10 text-center dark:border-slate-700 dark:bg-slate-900/40">
      <div className="text-4xl">{icon}</div>
      <div className="font-extrabold">{title}</div>
      <div className="max-w-sm text-sm text-slate-500">{sub}</div>
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}

export function Modal({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: React.ReactNode }) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-slate-950/60 p-4 backdrop-blur-sm" onClick={onClose} role="dialog" aria-modal="true" aria-label={title}>
      <div className="anim-in max-h-[92vh] w-full max-w-lg overflow-y-auto scroll-thin card p-5 sm:p-6" onClick={(e) => e.stopPropagation()}>
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-lg font-extrabold">{title}</h3>
          <button onClick={onClose} className="btn-ghost !px-3 !py-1.5" aria-label="Close">✕</button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function TxnForm({ initial, accounts, categories, onSaved, onClose }: { initial?: any; accounts: any[]; categories: any[]; onSaved: () => void; onClose: () => void }) {
  const [kind, setKind] = useState(initial?.kind ?? "expense");
  const [amount, setAmount] = useState(initial?.amount ?? "");
  const [date, setDate] = useState((initial?.date ?? todayISO()).slice(0, 10));
  const [category, setCategory] = useState(initial?.category ?? "Food & Dining");
  const [accountId, setAccountId] = useState(initial?.accountId ?? accounts[0]?.id ?? "");
  const [paymentMethod, setPaymentMethod] = useState(initial?.paymentMethod ?? "UPI");
  const [description, setDescription] = useState(initial?.description ?? "");
  const [notes, setNotes] = useState(initial?.notes ?? "");
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState("");
  const cats = categories.filter((c) => !kind || c.kind === kind || kind === "transfer");
  async function save() {
    setErr("");
    if (!Number(amount) || Number(amount) <= 0) { setErr("Enter a valid amount."); return; }
    setSaving(true);
    try {
      if (initial?.id) await api("transaction", "PUT", { kind, amount: Number(amount), date, category, accountId: accountId || null, paymentMethod, description, notes }, initial.id);
      else await api("transaction", "POST", { kind, amount: Number(amount), date, category, accountId: accountId || null, paymentMethod, description, notes });
      onSaved();
    } catch (e: any) { setErr(e.message); } finally { setSaving(false); }
  }
  return (
    <div className="grid gap-3">
      <div className="grid grid-cols-3 gap-2" role="tablist" aria-label="Transaction type">
        {(["expense", "income", "transfer"] as const).map((k) => (
          <button key={k} onClick={() => setKind(k)} className={`rounded-xl px-3 py-2 text-sm font-bold capitalize transition ${kind === k ? (k === "income" ? "bg-emerald-600 text-white" : k === "expense" ? "bg-rose-600 text-white" : "bg-indigo-600 text-white") : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300"}`}>{k}</button>
        ))}
      </div>
      {kind === "transfer" && <p className="rounded-xl bg-indigo-50 p-3 text-xs font-semibold text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300">Transfers move money between your accounts and never count as income or expenses. Use the Accounts tab for quick transfers.</p>}
      <div className="grid grid-cols-2 gap-3">
        <div><label className="lbl">Amount (₹)</label><input className="input" inputMode="decimal" type="number" min="1" step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="e.g. 450" /></div>
        <div><label className="lbl">Date</label><input className="input" type="date" value={date} max={todayISO()} onChange={(e) => setDate(e.target.value)} /></div>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div><label className="lbl">Category</label><select className="input" value={category} onChange={(e) => setCategory(e.target.value)}>{cats.map((c) => <option key={c.id} value={c.name}>{c.icon} {c.name}</option>)}<option value="Other">📦 Other</option></select></div>
        <div><label className="lbl">Account</label><select className="input" value={accountId} onChange={(e) => setAccountId(e.target.value)}>{accounts.map((a) => <option key={a.id} value={a.id}>{a.icon} {a.name}</option>)}</select></div>
      </div>
      <div><label className="lbl">Payment method</label><div className="flex flex-wrap gap-2">{PAYMENT_METHODS.map((p) => <button key={p} onClick={() => setPaymentMethod(p)} className={`rounded-full px-3 py-1.5 text-xs font-bold ${paymentMethod === p ? "bg-slate-900 text-white dark:bg-emerald-600" : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300"}`}>{p}</button>)}</div></div>
      <div><label className="lbl">Description</label><input className="input" value={description} onChange={(e) => setDescription(e.target.value)} placeholder="e.g. Swiggy dinner, Salary credit…" maxLength={300} /></div>
      <div><label className="lbl">Notes (optional)</label><textarea className="input" rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Anything to remember…" maxLength={1000} /></div>
      {err && <div className="rounded-xl bg-rose-50 p-3 text-sm font-semibold text-rose-700 dark:bg-rose-950 dark:text-rose-300" role="alert">{err}</div>}
      <div className="flex gap-2">
        <button onClick={onClose} className="btn-ghost flex-1">Cancel</button>
        <button onClick={save} disabled={saving} className="btn-primary flex-1">{saving ? "Saving…" : initial?.id ? "Save changes" : "Add transaction"}</button>
      </div>
    </div>
  );
}

export function DashboardView({ a, entity, onAdd, go }: { a: Analytics; entity: Entity; onAdd: () => void; go: (v: string) => void }) {
  const [range, setRange] = useState("thisMonth");
  void range; void setRange;
  const t = a?.totals ?? { income: 0, expenses: 0, savings: 0, balance: 0, netWorth: 0, debtOutstanding: 0 };
  const ranges = [["today", "Today"], ["week", "Week"], ["thisMonth", "Month"], ["last3", "3 Mo"], ["year", "Year"], ["fy", "FY"]] as const;
  return (
    <div className="grid gap-4">
      <div className="hero-grad rounded-3xl p-5 text-white shadow-xl sm:p-7">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-emerald-300"><span className="live-dot inline-block h-2 w-2 rounded-full bg-emerald-400" /> Live from your records</div>
            <h2 className="mt-2 text-2xl font-black tracking-tight sm:text-3xl">Namaste! Here's your money. 🙏</h2>
            <p className="mt-1 text-sm text-slate-300">Net worth <b className="text-white">{inr(t.netWorth)}</b> • {entity.transactions.length} transactions tracked</p>
          </div>
          <div className="flex flex-wrap gap-2">
            {ranges.map(([id, label]) => (
              <button key={id} onClick={() => go(`range:${id}`)} className="rounded-full bg-white/10 px-3.5 py-1.5 text-xs font-bold backdrop-blur transition hover:bg-white/25">{label}</button>
            ))}
            <button onClick={onAdd} className="rounded-full bg-emerald-500 px-4 py-1.5 text-xs font-black shadow-lg transition hover:bg-emerald-400">+ Add money movement</button>
          </div>
        </div>
        <div className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
          {[
            ["Total balance", inr(t.balance), "👛"], ["Net worth", inr(t.netWorth), "💎"],
            ["Month's savings", inr(t.monthlySavings ?? t.savings), "🐖"], ["Debt owed", inr(t.debtOutstanding), "🏦"],
          ].map(([l, v, ic]) => (
            <div key={l as string} className="rounded-2xl bg-white/10 p-3.5 backdrop-blur">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-300">{l}</div>
              <div className="mt-1 text-lg font-black sm:text-xl">{v}</div>
              <div className="text-lg">{ic}</div>
            </div>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <Stat label="Income (period)" value={inr(t.income)} sub="Actual credits" icon="💰" tone="emerald" spark={a?.series?.map((s: any) => s.income)} />
        <Stat label="Expenses (period)" value={inr(t.expenses)} sub="Actual debits" icon="🧾" tone="rose" spark={a?.series?.map((s: any) => s.expenses)} />
        <Stat label="Savings (period)" value={inr(t.savings)} sub={num(t.income) ? `${Math.round((num(t.savings) / Math.max(1, num(t.income))) * 100)}% of income` : "Add income"} icon="🌱" tone="cyan" spark={a?.series?.map((s: any) => s.savings)} />
        <Stat label="Health score" value={`${a?.health?.score ?? 50}/100`} sub="Transparent scoring" icon="❤️‍🩹" tone="amber" />
      </div>

      <div className="grid gap-4 xl:grid-cols-5">
        <div className="xl:col-span-3"><Section title="Income vs expenses" sub="Last 12 months — actuals only" right={<span className="chip bg-emerald-100 text-emerald-800 dark:bg-emerald-900 dark:text-emerald-200">● Live</span>}><BarChart data={a?.series ?? []} /></Section></div>
        <div className="xl:col-span-2"><Section title="Where money went" sub="This period by category" right={<button onClick={() => go("transactions")} className="text-xs font-bold text-emerald-700 hover:underline">View all →</button>}><Donut slices={Object.entries(a?.byCat ?? {}).map(([label, value], i) => ({ label, value: num(value), color: ["#10b981", "#3b82f6", "#f59e0b", "#ec4899", "#8b5cf6", "#ef4444", "#14b8a6", "#eab308"][i % 8] }))} /></Section></div>
      </div>

      <div className="grid gap-4 xl:grid-cols-3">
        <Section title="Weekly rhythm" sub="Mon–Sun spending"><WeekBars values={a?.weekly ?? [0, 0, 0, 0, 0, 0, 0]} /></Section>
        <Section title="Budget pulse" sub="This month utilization" right={<button onClick={() => go("budgets")} className="text-xs font-bold text-emerald-700 hover:underline">Manage →</button>}>
          <div className="grid gap-3">
            {(a?.budgetUtil ?? []).slice(0, 4).map((b: any) => (
              <div key={b.id}>
                <div className="mb-1 flex justify-between text-xs font-bold"><span className="truncate">{b.name}</span><span className={b.pct >= 1 ? "text-rose-600" : b.pct >= 0.75 ? "text-amber-600" : "text-emerald-600"}>{inrShort(b.spent)} / {inrShort(b.amount)} • {Math.round(b.pct * 100)}%</span></div>
                <Progress pct={b.pct} color={b.pct >= 1 ? "#f43f5e" : b.pct >= 0.75 ? "#f59e0b" : "#10b981"} />
              </div>
            ))}
            {!(a?.budgetUtil ?? []).length && <Empty icon="🎯" title="No budgets yet" sub="Set a monthly cap and we'll warn you at 50/75/90/100%." action={<button onClick={() => go("budgets")} className="btn-primary text-sm">Create budget</button>} />}
          </div>
        </Section>
        <Section title="Upcoming bills" sub="Never miss a due date" right={<button onClick={() => go("recurring")} className="text-xs font-bold text-emerald-700 hover:underline">All →</button>}>
          <div className="grid gap-2">
            {(a?.upcomingBills ?? []).slice(0, 5).map((r: any) => {
              const days = Math.ceil((new Date(r.nextDue).getTime() - Date.now()) / 86400000);
              return (
                <div key={r.id} className="flex items-center gap-3 rounded-xl bg-slate-50 p-2.5 dark:bg-slate-800/60">
                  <div className="grid h-10 w-10 place-items-center rounded-xl bg-white text-lg shadow-sm dark:bg-slate-900">🔁</div>
                  <div className="min-w-0 flex-1"><div className="truncate text-sm font-bold">{r.name}</div><div className="text-xs text-slate-500">Due {r.nextDue} • {r.frequency}</div></div>
                  <div className="text-right"><div className="text-sm font-black">{inr(num(r.amount))}</div><div className={`text-[11px] font-bold ${days <= 3 ? "text-rose-600" : days <= 7 ? "text-amber-600" : "text-slate-500"}`}>{days < 0 ? `${Math.abs(days)}d overdue` : days === 0 ? "Due today" : `${days}d left`}</div></div>
                </div>
              );
            })}
            {!(a?.upcomingBills ?? []).length && <Empty icon="🔁" title="No recurring bills" sub="Add rent, EMI, OTT, electricity… we'll auto-generate them." />}
          </div>
        </Section>
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        <Section title="Recent transactions" sub="Latest across all accounts" right={<button onClick={() => go("transactions")} className="text-xs font-bold text-emerald-700 hover:underline">See all →</button>}>
          <div className="grid gap-2">
            {(a?.recent ?? []).map((t: any) => (
              <div key={t.id} className="flex items-center gap-3 rounded-xl border border-slate-100 p-2.5 dark:border-slate-800">
                <div className={`grid h-10 w-10 place-items-center rounded-xl text-lg ${t.kind === "income" ? "bg-emerald-100 dark:bg-emerald-900" : t.kind === "transfer" ? "bg-indigo-100 dark:bg-indigo-900" : "bg-rose-100 dark:bg-rose-900"}`}>{t.kind === "income" ? "📥" : t.kind === "transfer" ? "🔀" : "📤"}</div>
                <div className="min-w-0 flex-1"><div className="truncate text-sm font-bold">{t.description || t.category}</div><div className="text-xs text-slate-500">{t.date} • {t.category} • {t.paymentMethod}</div></div>
                <div className={`text-sm font-black ${t.kind === "income" ? "text-emerald-600" : t.kind === "transfer" ? "text-indigo-500" : "text-rose-600"}`}>{t.kind === "income" ? "+" : t.kind === "expense" ? "−" : "⇄"}{inr(num(t.amount))}</div>
              </div>
            ))}
            {!(a?.recent ?? []).length && <Empty icon="💸" title="No transactions yet" sub="Add your first income or expense to light up the dashboard." action={<button onClick={onAdd} className="btn-primary text-sm">Add transaction</button>} />}
          </div>
        </Section>
        <Section title="Smart nudges" sub="Generated from your actuals" right={<button onClick={() => go("insights")} className="text-xs font-bold text-emerald-700 hover:underline">All insights →</button>}>
          <div className="grid gap-2">
            {(a?.insights ?? []).slice(0, 5).map((s: string, i: number) => (
              <div key={i} className="rounded-xl bg-gradient-to-r from-emerald-50 to-sky-50 p-3 text-sm font-medium leading-relaxed dark:from-emerald-950/60 dark:to-sky-950/40">💡 {s}</div>
            ))}
          </div>
          <div className="mt-4 flex items-center gap-4 rounded-2xl bg-slate-900 p-4 text-white dark:bg-black">
            <ScoreRing score={a?.health?.score ?? 50} size={92} />
            <div className="text-sm"><b>Financial health {a?.health?.score ?? 50}/100.</b><br /><span className="text-slate-300">{(a?.health?.bands ?? [])[0]?.tip ?? "Add data to sharpen scoring."}</span><br /><button onClick={() => go("insights")} className="mt-2 text-xs font-bold text-emerald-300 hover:underline">How is this scored? →</button></div>
          </div>
        </Section>
      </div>
    </div>
  );
}

export function useTxnFilters(txns: any[]) {
  const [q, setQ] = useState("");
  const [cat, setCat] = useState("All");
  const [method, setMethod] = useState("All");
  const [kind, setKind] = useState("All");
  const [sort, setSort] = useState("date-desc");
  const cats = useMemo(() => ["All", ...Array.from(new Set(txns.map((t) => t.category)))], [txns]);
  const filtered = useMemo(() => {
    let list = txns.filter((t) =>
      (!q || `${t.description ?? ""} ${t.category} ${t.notes ?? ""}`.toLowerCase().includes(q.toLowerCase())) &&
      (cat === "All" || t.category === cat) && (method === "All" || t.paymentMethod === method) && (kind === "All" || t.kind === kind)
    );
    list = [...list].sort((a, b) => sort === "amount-desc" ? num(b.amount) - num(a.amount) : sort === "amount-asc" ? num(a.amount) - num(b.amount) : sort === "date-asc" ? String(a.date).localeCompare(String(b.date)) : String(b.date).localeCompare(String(a.date)));
    return list;
  }, [txns, q, cat, method, kind, sort]);
  return { q, setQ, cat, setCat, method, setMethod, kind, setKind, sort, setSort, cats, filtered };
}
