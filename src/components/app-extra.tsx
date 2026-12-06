"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { inr, inrShort, num, PAYMENT_METHODS, estimateTaxNewRegime, fyRange } from "@/lib/finance";
import { api, todayISO, Section, Empty, Modal, useTxnFilters } from "./app-core";
import { Donut, SparkLine, WeekBars, Progress, ScoreRing } from "./charts";

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return <div><label className="lbl">{label}</label>{children}</div>;
}

/* ---------------- TRANSACTIONS ---------------- */
export function TransactionsView({ entity, refresh }: { entity: any; refresh: () => void }) {
  const f = useTxnFilters(entity.transactions);
  const [show, setShow] = useState(false);
  const [edit, setEdit] = useState<any>(null);
  const [receipt, setReceipt] = useState<any>(null);
  async function del(id: string) {
    if (!confirm("Delete this transaction? Account balance will be adjusted.")) return;
    await api("transaction", "DELETE", undefined, id);
    refresh();
  }
  return (
    <div className="grid gap-4">
      <Section title="Transactions" sub={`${f.filtered.length} of ${entity.transactions.length} records • search, filter, sort, edit, delete`} right={<button onClick={() => { setEdit(null); setShow(true); }} className="btn-primary text-sm">+ Add</button>}>
        <div className="mb-3 grid gap-2 md:grid-cols-5">
          <input className="input md:col-span-2" placeholder="🔍 Search description, category, notes…" value={f.q} onChange={(e) => f.setQ(e.target.value)} aria-label="Search transactions" />
          <select className="input" value={f.cat} onChange={(e) => f.setCat(e.target.value)} aria-label="Filter category">{f.cats.map((c) => <option key={c}>{c}</option>)}</select>
          <select className="input" value={f.method} onChange={(e) => f.setMethod(e.target.value)} aria-label="Filter payment method"><option>All</option>{PAYMENT_METHODS.map((m) => <option key={m}>{m}</option>)}</select>
          <div className="flex gap-2">
            <select className="input" value={f.kind} onChange={(e) => f.setKind(e.target.value)} aria-label="Filter type"><option value="All">All types</option><option value="income">Income</option><option value="expense">Expense</option><option value="transfer">Transfer</option></select>
            <select className="input" value={f.sort} onChange={(e) => f.setSort(e.target.value)} aria-label="Sort"><option value="date-desc">Newest</option><option value="date-asc">Oldest</option><option value="amount-desc">₹ High→Low</option><option value="amount-asc">₹ Low→High</option></select>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="tbl w-full min-w-[720px]">
            <thead><tr><th>Date</th><th>Description</th><th>Category</th><th>Method</th><th className="!text-right">Amount</th><th>Actions</th></tr></thead>
            <tbody>
              {f.filtered.slice(0, 120).map((t) => (
                <tr key={t.id}>
                  <td className="whitespace-nowrap font-semibold">{t.date}</td>
                  <td><div className="font-bold">{t.description || "—"}</div><div className="text-xs text-slate-500">{t.notes?.slice(0, 60) ?? ""}{t.receiptName ? ` • 🧾 ${t.receiptName}` : ""}{t.isRecurring ? " • 🔁 auto" : ""}</div></td>
                  <td><span className="chip bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200">{t.category}</span></td>
                  <td className="text-xs font-semibold">{t.paymentMethod}</td>
                  <td className={`text-right font-black ${t.kind === "income" ? "text-emerald-600" : t.kind === "transfer" ? "text-indigo-500" : "text-rose-600"}`}>{t.kind === "income" ? "+" : t.kind === "expense" ? "−" : ""}{inr(num(t.amount))}</td>
                  <td><div className="flex gap-1.5">
                    {t.receiptData && <button onClick={() => setReceipt(t)} className="rounded-lg bg-slate-100 px-2 py-1 text-xs font-bold dark:bg-slate-800" title="View receipt">🧾</button>}
                    <button onClick={() => { setEdit(t); setShow(true); }} className="rounded-lg bg-sky-100 px-2 py-1 text-xs font-bold text-sky-700">Edit</button>
                    <button onClick={() => del(t.id)} className="rounded-lg bg-rose-100 px-2 py-1 text-xs font-bold text-rose-700">Del</button>
                  </div></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!f.filtered.length && <Empty icon="🔍" title="Nothing matches" sub="Try a different search or clear filters." />}
      </Section>
      <Modal open={show} onClose={() => setShow(false)} title={edit ? "Edit transaction" : "Add transaction"}>
        <TxnFormWrap initial={edit} accounts={entity.accounts} categories={entity.categories} onSaved={() => { setShow(false); refresh(); }} onClose={() => setShow(false)} />
      </Modal>
      <Modal open={!!receipt} onClose={() => setReceipt(null)} title="Receipt attachment">
        {receipt && (
          <div className="grid gap-3">
            {receipt.receiptMime?.startsWith("image/") || receipt.receiptData?.startsWith("data:image") ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={receipt.receiptData} alt="receipt" className="max-h-96 w-full rounded-xl object-contain bg-slate-100" />
            ) : <div className="rounded-xl bg-slate-100 p-6 text-center text-sm font-bold">📄 {receipt.receiptName} (preview not available — download to view)</div>}
            <div className="text-sm"><b>{receipt.description}</b> • {inr(num(receipt.amount))} • {receipt.date}</div>
          </div>
        )}
      </Modal>
    </div>
  );
}
import { TxnForm } from "./app-core";
function TxnFormWrap(props: any) { return <TxnForm {...props} />; }

/* ---------------- BUDGETS ---------------- */
export function BudgetsView({ entity, analytics, refresh }: { entity: any; analytics: any; refresh: () => void }) {
  const [show, setShow] = useState(false);
  const [form, setForm] = useState({ name: "", category: "Overall", amount: "", period: "monthly" });
  const [reco, setReco] = useState("");
  async function save() {
    if (!Number(form.amount)) return alert("Enter amount");
    await api("budget", "POST", { ...form, amount: Number(form.amount), name: form.name || `${form.category} budget` });
    setShow(false); setForm({ name: "", category: "Overall", amount: "", period: "monthly" }); refresh();
  }
  function recommend() {
    const txns = entity.transactions.filter((t: any) => t.kind === "expense");
    const avg: Record<string, number> = {};
    const months = new Set(txns.map((t: any) => (t.date as string).slice(0, 7)));
    for (const t of txns) avg[t.category] = (avg[t.category] ?? 0) + num(t.amount);
    const n = Math.max(1, months.size);
    const lines = Object.entries(avg).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([c, v]) => `• ${c}: avg ${inr(Math.round(v / n))}/mo → suggested cap ${inr(Math.round((v / n) * 0.9))} (10% trim)`);
    setReco(lines.length ? `Based on ${n} month(s) of your actuals:\n${lines.join("\n")}` : "Add transactions first — recommendations appear from real history.");
  }
  return (
    <div className="grid gap-4">
      <Section title="Smart budgets" sub="Monthly / weekly / custom • auto-alerts at 50-75-90-100%" right={<div className="flex gap-2"><button onClick={recommend} className="btn-ghost text-sm">✨ Recommend</button><button onClick={() => setShow(true)} className="btn-primary text-sm">+ New budget</button></div>}>
        {reco && <div className="mb-3 whitespace-pre-line rounded-2xl bg-emerald-50 p-4 text-sm font-medium text-emerald-900 dark:bg-emerald-950 dark:text-emerald-200">{reco}</div>}
        <div className="grid gap-3 md:grid-cols-2">
          {(analytics?.budgetUtil ?? []).map((b: any) => (
            <div key={b.id} className="rounded-2xl border border-slate-100 p-4 dark:border-slate-800">
              <div className="flex items-start justify-between gap-2">
                <div><div className="font-extrabold">{b.name}</div><div className="text-xs text-slate-500">{b.category} • {entity.budgets.find((x: any) => x.id === b.id)?.period ?? "monthly"}</div></div>
                <button onClick={async () => { if (confirm("Delete budget?")) { await api("budget", "DELETE", undefined, b.id); refresh(); } }} className="text-xs font-bold text-rose-500">Delete</button>
              </div>
              <div className="mt-2 text-sm font-bold">{inr(b.spent)} <span className="font-medium text-slate-500">of {inr(b.amount)}</span> • <span className={b.pct >= 1 ? "text-rose-600" : "text-emerald-600"}>{Math.round(b.pct * 100)}% used</span></div>
              <div className="mt-2"><Progress pct={b.pct} color={b.pct >= 1 ? "#f43f5e" : b.pct >= 0.9 ? "#f59e0b" : "#10b981"} /></div>
              <div className="mt-2 text-xs font-semibold text-slate-500">Remaining: {inr(Math.max(0, b.amount - b.spent))}{b.pct >= 1 ? " • ⚠️ Over budget — essentials first, pause discretionary." : b.pct >= 0.75 ? " • ⚡ Slow down to stay inside." : " • ✅ On track"}</div>
            </div>
          ))}
        </div>
        {!(analytics?.budgetUtil ?? []).length && <Empty icon="🎯" title="No budgets yet" sub="Create your first monthly cap — e.g. Food ₹8,000." action={<button onClick={() => setShow(true)} className="btn-primary text-sm">Create budget</button>} />}
      </Section>
      <Modal open={show} onClose={() => setShow(false)} title="New budget">
        <div className="grid gap-3">
          <Field label="Name"><input className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. June food cap" /></Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Category"><select className="input" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}><option>Overall</option>{Array.from(new Set(entity.transactions.map((t: any) => t.category))).map((c: any) => <option key={c}>{c}</option>)}</select></Field>
            <Field label="Period"><select className="input" value={form.period} onChange={(e) => setForm({ ...form, period: e.target.value })}><option value="weekly">Weekly</option><option value="monthly">Monthly</option><option value="custom">Custom</option></select></Field>
          </div>
          <Field label="Amount (₹)"><input className="input" type="number" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} placeholder="e.g. 10000" /></Field>
          <button onClick={save} className="btn-primary">Save budget</button>
        </div>
      </Modal>
    </div>
  );
}

/* ---------------- GOALS ---------------- */
export function GoalsView({ entity, refresh }: { entity: any; refresh: () => void }) {
  const [show, setShow] = useState(false);
  const [form, setForm] = useState({ name: "", targetAmount: "", targetDate: "", icon: "🎯", color: "#10b981" });
  const [contrib, setContrib] = useState<any>(null);
  const [amt, setAmt] = useState("");
  const presets = [["📱", "Smartphone"], ["💻", "Laptop"], ["🛵", "Vehicle"], ["🎓", "Education"], ["🏖️", "Vacation"], ["🛟", "Emergency"]];
  async function save() {
    if (!form.name.trim() || !Number(form.targetAmount)) return alert("Name + target required");
    await api("goal", "POST", { ...form, targetAmount: Number(form.targetAmount) });
    setShow(false); setForm({ name: "", targetAmount: "", targetDate: "", icon: "🎯", color: "#10b981" }); refresh();
  }
  async function addContrib() {
    if (!Number(amt)) return alert("Enter amount");
    await api("goal-contribution", "POST", { goalId: contrib.id, amount: Number(amt), date: todayISO() });
    setContrib(null); setAmt(""); refresh();
  }
  return (
    <div className="grid gap-4">
      <Section title="Savings goals" sub="Track progress • required monthly savings auto-computed" right={<button onClick={() => setShow(true)} className="btn-primary text-sm">+ New goal</button>}>
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {entity.goals.map((g: any) => {
            const pct = num(g.targetAmount) ? num(g.savedAmount) / num(g.targetAmount) : 0;
            const monthsLeft = g.targetDate ? Math.max(1, Math.ceil((new Date(g.targetDate).getTime() - Date.now()) / (30 * 86400000))) : 0;
            const need = monthsLeft ? Math.max(0, (num(g.targetAmount) - num(g.savedAmount)) / monthsLeft) : 0;
            return (
              <div key={g.id} className="rounded-2xl border border-slate-100 p-4 dark:border-slate-800">
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-2.5"><span className="grid h-11 w-11 place-items-center rounded-2xl text-xl" style={{ background: g.color + "22" }}>{g.icon}</span>
                    <div><div className="font-extrabold">{g.name}</div><div className="text-xs text-slate-500">{g.targetDate ? `by ${g.targetDate} • ` : ""}{g.isCompleted ? "✅ Completed" : `${monthsLeft ? `~${inr(Math.round(need))}/mo needed` : `${Math.round(pct * 100)}%`}`}</div></div></div>
                  <button onClick={async () => { if (confirm("Delete goal?")) { await api("goal", "DELETE", undefined, g.id); refresh(); } }} className="text-xs font-bold text-rose-500">✕</button>
                </div>
                <div className="mt-3"><Progress pct={pct} color={g.color} /></div>
                <div className="mt-2 flex justify-between text-sm font-bold"><span>{inr(num(g.savedAmount))}</span><span className="text-slate-500">{inr(num(g.targetAmount))}</span></div>
                <button onClick={() => setContrib(g)} className="btn-ghost mt-3 w-full text-sm">+ Add contribution</button>
              </div>
            );
          })}
        </div>
        {!entity.goals.length && <Empty icon="🐖" title="No goals yet" sub="Start with Emergency, Smartphone or Vacation — small steps compound." action={<button onClick={() => setShow(true)} className="btn-primary text-sm">Create goal</button>} />}
      </Section>
      <Modal open={show} onClose={() => setShow(false)} title="New savings goal">
        <div className="grid gap-3">
          <div className="flex flex-wrap gap-2">{presets.map(([ic, n]) => <button key={n} onClick={() => setForm({ ...form, name: n === "Emergency" ? "Emergency savings" : n, icon: ic })} className="rounded-full bg-slate-100 px-3 py-1.5 text-xs font-bold dark:bg-slate-800">{ic} {n}</button>)}</div>
          <Field label="Goal name"><input className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. Buy laptop" /></Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Target (₹)"><input className="input" type="number" value={form.targetAmount} onChange={(e) => setForm({ ...form, targetAmount: e.target.value })} placeholder="60000" /></Field>
            <Field label="Target date"><input className="input" type="date" value={form.targetDate} onChange={(e) => setForm({ ...form, targetDate: e.target.value })} /></Field>
          </div>
          <button onClick={save} className="btn-primary">Create goal</button>
        </div>
      </Modal>
      <Modal open={!!contrib} onClose={() => setContrib(null)} title={`Contribute → ${contrib?.name ?? ""}`}>
        <div className="grid gap-3">
          <Field label="Amount (₹)"><input className="input" type="number" value={amt} onChange={(e) => setAmt(e.target.value)} placeholder="e.g. 2000" /></Field>
          <button onClick={addContrib} className="btn-primary">Record contribution</button>
        </div>
      </Modal>
    </div>
  );
}

/* ---------------- RECURRING ---------------- */
export function RecurringView({ entity, refresh }: { entity: any; refresh: () => void }) {
  const [show, setShow] = useState(false);
  const [form, setForm] = useState({ name: "", amount: "", category: "Bills", frequency: "monthly", nextDue: todayISO(), paymentMethod: "UPI" });
  const total = entity.recurring.filter((r: any) => r.isActive).reduce((a: number, r: any) => a + num(r.amount), 0);
  const yearly = entity.recurring.filter((r: any) => r.isActive).reduce((a: number, r: any) => a + num(r.amount) * (r.frequency === "yearly" ? 1 : r.frequency === "weekly" ? 52 : r.frequency === "quarterly" ? 4 : 12), 0);
  async function save() {
    if (!form.name.trim() || !Number(form.amount)) return alert("Name + amount required");
    await api("recurring", "POST", { ...form, amount: Number(form.amount) });
    setShow(false); refresh();
  }
  return (
    <div className="grid gap-4">
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {[["Active plans", entity.recurring.filter((r: any) => r.isActive).length, "🔁"], ["Monthly burn", inr(total), "📆"], ["Yearly cost", inr(yearly), "📊"], ["Cancelled", entity.recurring.filter((r: any) => !r.isActive).length, "⏸️"]].map(([l, v]) => (
          <div key={l as string} className="card p-4"><div className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">{l}</div><div className="mt-1 text-xl font-black">{v}</div></div>
        ))}
      </div>
      <Section title="Subscriptions & recurring" sub="Auto-generates one transaction per due date — duplicates impossible (idempotent key)" right={<button onClick={() => setShow(true)} className="btn-primary text-sm">+ Add recurring</button>}>
        <div className="grid gap-2">
          {entity.recurring.map((r: any) => (
            <div key={r.id} className={`flex flex-wrap items-center gap-3 rounded-2xl border p-3 ${r.isActive ? "border-slate-100 dark:border-slate-800" : "opacity-60 border-dashed"}`}>
              <div className="grid h-11 w-11 place-items-center rounded-2xl bg-violet-100 text-xl dark:bg-violet-900">🔁</div>
              <div className="min-w-[160px] flex-1"><div className="font-extrabold">{r.name}</div><div className="text-xs text-slate-500">{r.category} • {r.frequency} • next {r.nextDue} • {r.paymentMethod}</div></div>
              <div className="font-black">{inr(num(r.amount))}</div>
              <button onClick={async () => { await api("recurring", "PUT", { isActive: !r.isActive }, r.id); refresh(); }} className="btn-ghost !py-1.5 text-xs">{r.isActive ? "Pause" : "Resume"}</button>
              <button onClick={async () => { if (confirm("Delete? Future auto-transactions stop.")) { await api("recurring", "DELETE", undefined, r.id); refresh(); } }} className="text-xs font-bold text-rose-500">Delete</button>
            </div>
          ))}
        </div>
        {!entity.recurring.length && <Empty icon="🔁" title="No recurring yet" sub="Add rent, electricity, internet, SIP, OTT…" />}
      </Section>
      <Modal open={show} onClose={() => setShow(false)} title="New recurring payment">
        <div className="grid gap-3">
          <Field label="Name"><input className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. Rent, Jio, Netflix, SIP" /></Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Amount (₹)"><input className="input" type="number" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} /></Field>
            <Field label="Frequency"><select className="input" value={form.frequency} onChange={(e) => setForm({ ...form, frequency: e.target.value })}><option value="weekly">Weekly</option><option value="monthly">Monthly</option><option value="quarterly">Quarterly</option><option value="yearly">Yearly</option></select></Field>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Next due"><input className="input" type="date" value={form.nextDue} onChange={(e) => setForm({ ...form, nextDue: e.target.value })} /></Field>
            <Field label="Category"><input className="input" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} /></Field>
          </div>
          <button onClick={save} className="btn-primary">Save recurring</button>
        </div>
      </Modal>
    </div>
  );
}

/* ---------------- INSIGHTS + HEALTH ---------------- */
export function InsightsView({ analytics }: { analytics: any }) {
  const h = analytics?.health;
  return (
    <div className="grid gap-4">
      <div className="grid gap-4 xl:grid-cols-3">
        <div className="card flex items-center gap-5 p-5 xl:col-span-1">
          <ScoreRing score={h?.score ?? 50} />
          <div><h3 className="font-extrabold">Financial health</h3><p className="mt-1 text-sm text-slate-500">{h?.score >= 75 ? "Excellent — keep compounding. 💚" : h?.score >= 55 ? "Getting there — small fixes lift it fast. 💛" : "Needs care — focus on one lever at a time. ❤️"}</p></div>
        </div>
        <div className="card p-5 xl:col-span-2">
          <h3 className="font-extrabold">How the score works (transparent)</h3>
          <p className="mt-1 text-xs text-slate-500">{h?.methodology}</p>
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            {(h?.bands ?? []).map((b: any) => (
              <div key={b.label} className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/60">
                <div className="flex justify-between text-xs font-extrabold"><span>{b.label}</span><span>{b.score}</span></div>
                <div className="mt-1.5"><Progress pct={b.score / 100} color={b.score >= 75 ? "#10b981" : b.score >= 55 ? "#f59e0b" : "#f43f5e"} /></div>
                <div className="mt-1 text-xs text-slate-500">{b.tip}</div>
              </div>
            ))}
          </div>
        </div>
      </div>
      <Section title="Automated insights" sub="Every line is backed by your actual transactions — no invented figures">
        <div className="grid gap-2 md:grid-cols-2">
          {(analytics?.insights ?? []).map((s: string, i: number) => (
            <div key={i} className="rounded-2xl border border-emerald-100 bg-gradient-to-br from-emerald-50/70 to-sky-50/50 p-4 text-sm font-medium leading-relaxed dark:border-emerald-900 dark:from-emerald-950/50">💡 {s}</div>
          ))}
        </div>
      </Section>
      <div className="grid gap-4 xl:grid-cols-2">
        <Section title="Month-over-month" sub={`${analytics?.compare?.prev} → ${analytics?.compare?.cur}`}>
          <div className="grid grid-cols-2 gap-3 text-center">
            {[["Prev income", analytics?.compare?.prevIncome], ["Prev expenses", analytics?.compare?.prevExp], ["Now income", analytics?.compare?.curIncome], ["Now expenses", analytics?.compare?.curExp]].map(([l, v]: any) => (
              <div key={l} className="rounded-2xl bg-slate-50 p-3 dark:bg-slate-800/60"><div className="text-xs font-bold text-slate-500">{l}</div><div className="text-lg font-black">{inr(num(v))}</div></div>
            ))}
          </div>
        </Section>
        <Section title="Savings growth" sub="Cumulative month savings"><SparkLine points={(analytics?.series ?? []).map((s: any) => s.savings)} /><div className="mt-2 text-xs text-slate-500">Green months = saved; red dips = overspent. Consistency beats intensity.</div></Section>
      </div>
    </div>
  );
}

export function ForecastView({ analytics }: { analytics: any }) {
  const f = analytics?.forecast ?? { estimate: 0, low: 0, high: 0, assumption: "" };
  return (
    <div className="grid gap-4">
      <div className="hero-grad rounded-3xl p-6 text-white">
        <div className="text-xs font-bold uppercase tracking-widest text-emerald-300">🔮 Next-month forecast (estimate)</div>
        <div className="mt-2 text-4xl font-black">{inr(f.estimate)}</div>
        <div className="mt-1 text-sm text-slate-300">Likely range {inr(f.low)} – {inr(f.high)} • recurring bills ~{inr(f.recurringBills ?? 0)} • EMIs ~{inr(f.emiTotal ?? 0)}</div>
        <div className="mt-3 rounded-2xl bg-white/10 p-3 text-xs leading-relaxed">⚠️ Estimates only. Assumption: {f.assumption} Projected end-balance ≈ <b>{inr(f.estEndBalance ?? 0)}</b> (current balance + typical income − forecast spend).</div>
      </div>
      <div className="grid gap-4 xl:grid-cols-2">
        <Section title="Predicted vs actual" sub="History grounds the forecast">
          <div className="grid gap-2">{(analytics?.series ?? []).slice(-6).map((s: any) => (
            <div key={s.key} className="flex items-center gap-3 text-sm"><span className="w-10 font-bold">{s.label}</span><div className="h-3 flex-1 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800"><div className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-sky-500" style={{ width: `${Math.min(100, (s.expenses / Math.max(1, f.high)) * 100)}%` }} /></div><span className="w-24 text-right font-bold">{inrShort(s.expenses)}</span></div>
          ))}</div>
        </Section>
        <Section title="Shortage radar" sub="Will you run short?">
          <Shortage analytics={analytics} />
        </Section>
      </div>
    </div>
  );
}
function Shortage({ analytics }: { analytics: any }) {
  const f = analytics?.forecast;
  const bal = num(analytics?.totals?.balance);
  const short = f ? f.high - bal - num(analytics?.compare?.curIncome) : 0;
  if (short <= 0) return <div className="rounded-2xl bg-emerald-50 p-4 text-sm font-semibold text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200">✅ No shortage predicted — buffer covers the high-end estimate. Keep 1 month of expenses liquid.</div>;
  return <div className="rounded-2xl bg-amber-50 p-4 text-sm font-semibold text-amber-800 dark:bg-amber-950 dark:text-amber-200">⚠️ Potential shortfall of ~{inr(Math.round(short))} if spending hits the high end. Move a bill, trim {inr(Math.round(short / 4))}/week, or pull from savings — plan now, not later.</div>;
}

/* ---------------- CHALLENGES ---------------- */
export function ChallengesView({ entity, refresh, go }: { entity: any; refresh: () => void; go: (v: string) => void }) {
  const [show, setShow] = useState(false);
  const [form, setForm] = useState({ title: "", kind: "custom", targetAmount: "", durationDays: "30" });
  const [checkins, setCheckins] = useState<any[]>([]);
  useEffect(() => { fetch("/api/data?entity=challenges").then((r) => r.json()).then((j) => setCheckins(j.checkins ?? [])).catch(() => {}); }, [entity.challenges]);
  const templates = [["7-day no-spend", "nospread", "0", "7"], ["30-day savings", "saving", "10000", "30"], ["Weekly saver", "weekly", "2000", "7"], ["Monthly target", "monthly", "15000", "30"]];
  async function create() {
    if (!form.title.trim()) return alert("Title required");
    await api("challenge", "POST", { title: form.title, kind: form.kind, targetAmount: Number(form.targetAmount || 0), durationDays: Number(form.durationDays || 30), startDate: todayISO() });
    setShow(false); refresh();
  }
  async function checkin(c: any, noSpend: boolean) {
    const amt = noSpend ? "0" : prompt("Amount saved today (₹)?", "100") ?? "0";
    try { await api("challenge-checkin", "POST", { challengeId: c.id, date: todayISO(), amount: Number(amt || 0), noSpend }); refresh(); fetch("/api/data?entity=challenges").then((r) => r.json()).then((j) => setCheckins(j.checkins ?? [])); }
    catch (e: any) { alert(e.message); }
  }
  function badge(c: any) {
    const mine = checkins.filter((x) => x.challengeId === c.id);
    const days = mine.length;
    if (days >= 30) return "🏅 Iron saver";
    if (days >= 14) return "🥈 Streak star";
    if (days >= 7) return "🥉 Week warrior";
    if (days >= 1) return "🌱 Getting started";
    return "—";
  }
  return (
    <div className="grid gap-4">
      <Section title="Savings challenges" sub="Fun streaks — never skip food, healthcare, rent or bills to win" right={<button onClick={() => setShow(true)} className="btn-primary text-sm">+ New challenge</button>}>
        <div className="mb-3 flex flex-wrap gap-2">{templates.map(([t, k, amt, d]) => <button key={t as string} onClick={async () => { await api("challenge", "POST", { title: t, kind: k, targetAmount: Number(amt), durationDays: Number(d), startDate: todayISO() }); refresh(); }} className="rounded-full bg-amber-100 px-3 py-1.5 text-xs font-bold text-amber-800 hover:bg-amber-200">⚡ {t}</button>)}</div>
        <div className="grid gap-3 md:grid-cols-2">
          {entity.challenges.map((c: any) => {
            const mine = checkins.filter((x) => x.challengeId === c.id);
            const pct = c.targetAmount && Number(c.targetAmount) > 0 ? num(c.savedAmount) / Number(c.targetAmount) : Math.min(1, mine.length / Math.max(1, c.durationDays));
            return (
              <div key={c.id} className="rounded-2xl border border-slate-100 p-4 dark:border-slate-800">
                <div className="flex justify-between gap-2"><div className="font-extrabold">🏆 {c.title}</div><button onClick={async () => { if (confirm("Delete challenge?")) { await api("challenge", "DELETE", undefined, c.id); refresh(); } }} className="text-xs font-bold text-rose-500">✕</button></div>
                <div className="text-xs text-slate-500">{c.durationDays} days • {mine.length} check-ins • {badge(c)} • {inr(num(c.savedAmount))}{Number(c.targetAmount) ? ` / ${inr(Number(c.targetAmount))}` : " saved"}</div>
                <div className="mt-2"><Progress pct={pct} color="#f59e0b" /></div>
                <div className="mt-2 flex gap-2">
                  <button onClick={() => checkin(c, false)} className="btn-ghost flex-1 text-xs">✅ Log today</button>
                  <button onClick={() => checkin(c, true)} className="flex-1 rounded-xl bg-emerald-600 px-3 py-2 text-xs font-bold text-white">🚫 No-spend day</button>
                </div>
              </div>
            );
          })}
        </div>
        {!entity.challenges.length && <Empty icon="🏆" title="No challenges" sub="Try the 7-day no-spend: buy only essentials for a week." />}
      </Section>
      <Modal open={show} onClose={() => setShow(false)} title="New challenge">
        <div className="grid gap-3">
          <Field label="Title"><input className="input" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="e.g. 30-day ₹10k challenge" /></Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Target (₹, optional)"><input className="input" type="number" value={form.targetAmount} onChange={(e) => setForm({ ...form, targetAmount: e.target.value })} /></Field>
            <Field label="Days"><input className="input" type="number" value={form.durationDays} onChange={(e) => setForm({ ...form, durationDays: e.target.value })} /></Field>
          </div>
          <button onClick={create} className="btn-primary">Start challenge</button>
        </div>
      </Modal>
    </div>
  );
}

/* ---------------- BILL SPLITTER ---------------- */
export function SplitView({ refresh }: { refresh: () => void }) {
  const [data, setData] = useState<any>({ groups: [], members: [], expenses: [] });
  const [gname, setGname] = useState("");
  const [gmembers, setGmembers] = useState("");
  const [sel, setSel] = useState("");
  const [exp, setExp] = useState({ description: "", amount: "", paidBy: "", splitType: "equal" });
  async function load() { const j = await fetch("/api/data?entity=bills").then((r) => r.json()); setData(j); if (!sel && j.groups?.[0]) setSel(j.groups[0].id); }
  useEffect(() => { load(); }, []);
  async function createGroup() {
    if (!gname.trim()) return alert("Group name?");
    await api("bill-group", "POST", { name: gname, members: gmembers.split(",").map((s) => s.trim()).filter(Boolean) });
    setGname(""); setGmembers(""); load(); refresh();
  }
  async function addExpense() {
    if (!sel || !Number(exp.amount)) return alert("Pick group + amount");
    const members = data.members.filter((m: any) => m.groupId === sel).map((m: any) => m.name);
    const all = Array.from(new Set([exp.paidBy || "You", ...members]));
    const per = Number(exp.amount) / Math.max(1, all.length);
    const splits = all.map((n) => ({ name: n, share: Math.round(per * 100) / 100 }));
    await api("shared-expense", "POST", { groupId: sel, description: exp.description || "Shared expense", amount: Number(exp.amount), paidBy: exp.paidBy || "You", splitType: "equal", splits, date: todayISO() });
    setExp({ description: "", amount: "", paidBy: "", splitType: "equal" }); load();
  }
  function balances(groupId: string) {
    const exps = data.expenses.filter((e: any) => e.groupId === groupId && !e.isSettled);
    const bal: Record<string, number> = {};
    for (const e of exps) {
      const splits = (e.splits as any[]) ?? [];
      for (const s of splits) bal[s.name] = (bal[s.name] ?? 0) - num(s.share);
      bal[e.paidBy] = (bal[e.paidBy] ?? 0) + num(e.amount);
    }
    return bal;
  }
  const g = data.groups.find((x: any) => x.id === sel);
  const bal = sel ? balances(sel) : {};
  return (
    <div className="grid gap-4">
      <div className="grid gap-4 xl:grid-cols-3">
        <Section title="Groups" sub="Trips, flats, dinners">
          <div className="grid gap-2">
            <input className="input" value={gname} onChange={(e) => setGname(e.target.value)} placeholder="e.g. Goa trip, Flat 4B" />
            <input className="input" value={gmembers} onChange={(e) => setGmembers(e.target.value)} placeholder="Members comma-separated: Aarav, Diya, Kabir" />
            <button onClick={createGroup} className="btn-primary text-sm">Create group</button>
            <div className="mt-2 grid gap-1.5">{data.groups.map((x: any) => <button key={x.id} onClick={() => setSel(x.id)} className={`rounded-xl px-3 py-2 text-left text-sm font-bold ${sel === x.id ? "bg-slate-900 text-white dark:bg-emerald-600" : "bg-slate-100 dark:bg-slate-800"}`}>👥 {x.name}</button>)}</div>
          </div>
        </Section>
        <Section title={g ? `Add expense → ${g.name}` : "Add expense"} sub="Equal or custom splits">
          {!g ? <Empty icon="👥" title="Create a group first" sub="Groups keep each trip separate." /> : (
            <div className="grid gap-2.5">
              <Field label="What for?"><input className="input" value={exp.description} onChange={(e) => setExp({ ...exp, description: e.target.value })} placeholder="e.g. Dinner at Barbeque Nation" /></Field>
              <div className="grid grid-cols-2 gap-2.5">
                <Field label="Amount (₹)"><input className="input" type="number" value={exp.amount} onChange={(e) => setExp({ ...exp, amount: e.target.value })} /></Field>
                <Field label="Paid by"><input className="input" value={exp.paidBy} onChange={(e) => setExp({ ...exp, paidBy: e.target.value })} placeholder="You" /></Field>
              </div>
              <button onClick={addExpense} className="btn-primary text-sm">Split equally</button>
              <div className="text-xs text-slate-500">Members: {(data.members.filter((m: any) => m.groupId === sel).map((m: any) => m.name).join(", ") || "just you")}. Settlements mark who owes whom below.</div>
            </div>
          )}
        </Section>
        <Section title="Balances" sub={g ? "Who owes whom" : "—"}>
          {!g ? <Empty icon="⚖️" title="Pick a group" sub="Live settlement math appears here." /> : (
            <div className="grid gap-2">
              {Object.entries(bal).map(([n, v]) => (
                <div key={n} className={`flex justify-between rounded-xl p-2.5 text-sm font-bold ${(v as number) >= 0 ? "bg-emerald-50 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200" : "bg-rose-50 text-rose-700 dark:bg-rose-950 dark:text-rose-200"}`}>
                  <span>{n}</span><span>{(v as number) >= 0 ? `gets ${inr(v as number)}` : `owes ${inr(Math.abs(v as number))}`}</span>
                </div>
              ))}
              {!Object.keys(bal).length && <Empty icon="✅" title="All settled" sub="No outstanding balances." />}
              <div className="grid gap-1.5">{data.expenses.filter((e: any) => e.groupId === sel).slice(0, 6).map((e: any) => (
                <div key={e.id} className="flex items-center gap-2 rounded-xl border border-slate-100 p-2 text-xs dark:border-slate-800">
                  <span className="flex-1 font-bold">{e.description} • {inr(num(e.amount))} • paid by {e.paidBy}</span>
                  {!e.isSettled && <button onClick={async () => { await api("shared-expense", "PUT", { isSettled: true }, e.id); load(); }} className="rounded-lg bg-emerald-100 px-2 py-1 font-bold text-emerald-700">Settle</button>}
                  {e.isSettled && <span className="font-bold text-emerald-600">✓ settled</span>}
                </div>
              ))}</div>
            </div>
          )}
        </Section>
      </div>
    </div>
  );
}

/* ---------------- DEBTS ---------------- */
export function DebtsView({ entity, refresh }: { entity: any; refresh: () => void }) {
  const [show, setShow] = useState(false);
  const [form, setForm] = useState({ name: "", totalAmount: "", outstanding: "", interestRate: "9", emiAmount: "", lender: "" });
  const [repay, setRepay] = useState<any>(null);
  const [ramt, setRamt] = useState("");
  const [hist, setHist] = useState<any[]>([]);
  useEffect(() => { fetch("/api/data?entity=debts").then((r) => r.json()).then((j) => setHist(j.repayments ?? [])).catch(() => {}); }, [entity.debts]);
  async function save() {
    if (!form.name.trim() || !Number(form.totalAmount)) return alert("Name + amount?");
    await api("debt", "POST", { ...form, totalAmount: Number(form.totalAmount), outstanding: Number(form.outstanding || form.totalAmount), interestRate: Number(form.interestRate || 0), emiAmount: Number(form.emiAmount || 0) });
    setShow(false); refresh();
  }
  function payoff(d: any) {
    const r = num(d.interestRate) / 1200;
    const emi = num(d.emiAmount);
    if (!emi) return "Set EMI to estimate payoff.";
    if (!r) { const n = Math.ceil(num(d.outstanding) / emi); return `~${n} months (interest-free math, estimate).`; }
    const n = Math.ceil(-Math.log(1 - (num(d.outstanding) * r) / emi) / Math.log(1 + r));
    if (!isFinite(n) || n <= 0) return "EMI too low to cover interest — raise EMI (estimate).";
    const end = new Date(); end.setMonth(end.getMonth() + n);
    return `~${n} months → ${end.toLocaleString("en-IN", { month: "short", year: "numeric" })} (estimate at ${d.interestRate}% — lender statement prevails).`;
  }
  return (
    <div className="grid gap-4">
      <Section title="Loans & EMIs" sub="Payoff dates are estimates — your lender's statement is final" right={<button onClick={() => setShow(true)} className="btn-primary text-sm">+ Add loan</button>}>
        <div className="grid gap-3 md:grid-cols-2">
          {entity.debts.map((d: any) => {
            const pct = num(d.totalAmount) ? (num(d.totalAmount) - num(d.outstanding)) / num(d.totalAmount) : 0;
            return (
              <div key={d.id} className="rounded-2xl border border-slate-100 p-4 dark:border-slate-800">
                <div className="flex justify-between"><div className="font-extrabold">🏦 {d.name}</div><button onClick={async () => { if (confirm("Delete loan?")) { await api("debt", "DELETE", undefined, d.id); refresh(); } }} className="text-xs font-bold text-rose-500">✕</button></div>
                <div className="text-xs text-slate-500">{d.lender ? `${d.lender} • ` : ""}{d.interestRate}% p.a. • EMI {inr(num(d.emiAmount))}</div>
                <div className="mt-2"><Progress pct={pct} /></div>
                <div className="mt-1.5 flex justify-between text-sm font-bold"><span>Owes {inr(num(d.outstanding))}</span><span className="text-slate-500">of {inr(num(d.totalAmount))}</span></div>
                <div className="mt-1 text-xs font-semibold text-indigo-600">📅 {payoff(d)}</div>
                <div className="mt-2 text-xs text-slate-500">{hist.filter((h) => h.debtId === d.id).slice(0, 3).map((h) => `${h.date}: ${inr(num(h.amount))}`).join(" • ") || "No repayments logged yet."}</div>
                <button onClick={() => setRepay(d)} className="btn-ghost mt-2 w-full text-sm">+ Record repayment</button>
              </div>
            );
          })}
        </div>
        {!entity.debts.length && <Empty icon="🏦" title="No loans tracked" sub="Add home, personal, education loans or credit-card dues." />}
      </Section>
      <Modal open={show} onClose={() => setShow(false)} title="Add loan">
        <div className="grid gap-3">
          <Field label="Loan name"><input className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. HDFC personal loan" /></Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Total (₹)"><input className="input" type="number" value={form.totalAmount} onChange={(e) => setForm({ ...form, totalAmount: e.target.value })} /></Field>
            <Field label="Outstanding (₹)"><input className="input" type="number" value={form.outstanding} onChange={(e) => setForm({ ...form, outstanding: e.target.value })} placeholder="= total if new" /></Field>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <Field label="Interest %"><input className="input" type="number" value={form.interestRate} onChange={(e) => setForm({ ...form, interestRate: e.target.value })} /></Field>
            <Field label="EMI (₹)"><input className="input" type="number" value={form.emiAmount} onChange={(e) => setForm({ ...form, emiAmount: e.target.value })} /></Field>
            <Field label="Lender"><input className="input" value={form.lender} onChange={(e) => setForm({ ...form, lender: e.target.value })} /></Field>
          </div>
          <button onClick={save} className="btn-primary">Save loan</button>
        </div>
      </Modal>
      <Modal open={!!repay} onClose={() => setRepay(null)} title={`Repay → ${repay?.name ?? ""}`}>
        <div className="grid gap-3">
          <Field label="Amount (₹)"><input className="input" type="number" value={ramt} onChange={(e) => setRamt(e.target.value)} /></Field>
          <button onClick={async () => { await api("debt-repayment", "POST", { debtId: repay.id, amount: Number(ramt), date: todayISO() }); setRepay(null); setRamt(""); refresh(); }} className="btn-primary">Record</button>
        </div>
      </Modal>
    </div>
  );
}

/* ---------------- EMERGENCY ---------------- */
export function EmergencyView({ target, refresh }: { target: string; refresh: () => void }) {
  const [rows, setRows] = useState<any[]>([]);
  const [amt, setAmt] = useState("");
  const [goal, setGoal] = useState(target ?? "");
  const [monthly, setMonthly] = useState("5000");
  const total = rows.reduce((a, r) => a + num(r.amount), 0);
  async function load() { const j = await fetch("/api/data?entity=emergency").then((r) => r.json()); setRows(j.contributions ?? []); if (j.target && !goal) setGoal(String(j.target)); }
  useEffect(() => { load(); }, []);
  useEffect(() => { if (target && !goal) setGoal(String(target)); }, [target]);
  const monthsLeft = Number(monthly) > 0 ? Math.max(0, (Number(goal || 0) - total) / Number(monthly)) : 0;
  return (
    <div className="grid gap-4 xl:grid-cols-3">
      <div className="card p-5 text-center xl:col-span-1">
        <div className="text-5xl">🛟</div>
        <h3 className="mt-2 font-extrabold">Emergency fund</h3>
        <div className="mt-2 text-3xl font-black">{inr(total)}</div>
        <div className="text-sm text-slate-500">of {inr(Number(goal || 0))} target ({Number(goal) ? Math.round((total / Number(goal)) * 100) : 0}%)</div>
        <div className="mt-3"><Progress pct={Number(goal) ? total / Number(goal) : 0} color="#0ea5e9" /></div>
        <div className="mt-2 text-xs font-semibold text-slate-500">{monthsLeft ? `~${Math.ceil(monthsLeft)} months to go at ${inr(Number(monthly))}/mo (estimate)` : "Set a target + monthly plan"}</div>
        <div className="mt-3 grid gap-2 text-left">
          <Field label="Fund target (₹)"><input className="input" type="number" value={goal} onChange={(e) => setGoal(e.target.value)} /></Field>
          <Field label="Monthly plan (₹)"><input className="input" type="number" value={monthly} onChange={(e) => setMonthly(e.target.value)} /></Field>
          <button onClick={async () => { await fetch("/api/auth?action=update-profile", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ emergencyTarget: goal || "0" }) }); refresh(); alert("Emergency target saved"); }} className="btn-ghost text-sm">Save target</button>
        </div>
      </div>
      <div className="xl:col-span-2"><Section title="Contributions" sub="Thumb rule: 3–6 months of expenses, kept liquid" right={<div className="flex gap-2"><input className="input !w-36" type="number" placeholder="₹ amount" value={amt} onChange={(e) => setAmt(e.target.value)} /><button onClick={async () => { if (!Number(amt)) return alert("Amount?"); await api("emergency", "POST", { amount: Number(amt), date: todayISO() }); setAmt(""); load(); refresh(); }} className="btn-primary whitespace-nowrap text-sm">+ Add</button></div>}>
        <div className="grid gap-2">{rows.map((r) => <div key={r.id} className="flex justify-between rounded-xl bg-slate-50 p-2.5 text-sm font-bold dark:bg-slate-800/60"><span>{r.date}{r.note ? ` • ${r.note}` : ""}</span><span className="text-sky-600">+{inr(num(r.amount))}</span></div>)}</div>
        {!rows.length && <Empty icon="🛟" title="Start your safety net" sub="Even ₹1,000/month builds calm. Aim for 3 months of rent + bills first." />}
      </Section></div>
    </div>
  );
}

/* ---------------- CALENDAR ---------------- */
export function CalendarView({ refresh }: { refresh: () => void }) {
  const [data, setData] = useState<any>({ recurring: [], reminders: [], goals: [], debts: [] });
  const [mode, setMode] = useState<"month" | "week" | "day">("month");
  const [cursor, setCursor] = useState(() => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-01`; });
  const [show, setShow] = useState(false);
  const [form, setForm] = useState({ title: "", date: todayISO(), amount: "", kind: "custom" });
  useEffect(() => { fetch("/api/data?entity=calendar").then((r) => r.json()).then(setData).catch(() => {}); }, []);
  function eventsFor(dateStr: string) {
    const ev: any[] = [];
    for (const r of data.recurring ?? []) if (r.isActive && r.nextDue === dateStr) ev.push({ t: `🔁 ${r.name}`, amt: num(r.amount), kind: "bill" });
    for (const r of data.reminders ?? []) if (r.date === dateStr && !r.isDone) ev.push({ t: `⏰ ${r.title}`, amt: num(r.amount), kind: "reminder", id: r.id });
    for (const g of data.goals ?? []) if (g.targetDate === dateStr) ev.push({ t: `🎯 Goal: ${g.name}`, amt: num(g.targetAmount), kind: "goal" });
    for (const d of data.debts ?? []) { const dd = `${dateStr.slice(0, 8)}${String(d.dueDay ?? 5).padStart(2, "0")}`; if (dd === dateStr) ev.push({ t: `🏦 EMI: ${d.name}`, amt: num(d.emiAmount), kind: "emi" }); }
    return ev;
  }
  const base = new Date(cursor + "T00:00:00");
  const y = base.getFullYear(), m = base.getMonth();
  const firstDow = (new Date(y, m, 1).getDay() + 6) % 7;
  const daysIn = new Date(y, m + 1, 0).getDate();
  const cells: (string | null)[] = [...Array(firstDow).fill(null)];
  for (let d = 1; d <= daysIn; d++) cells.push(`${y}-${String(m + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`);
  const weekStart = new Date(base); weekStart.setDate(base.getDate() - ((base.getDay() + 6) % 7));
  const weekDays = [...Array(7)].map((_, i) => { const d = new Date(weekStart); d.setDate(weekStart.getDate() + i); return d.toISOString().slice(0, 10); });
  const shownDays = mode === "month" ? cells : mode === "week" ? weekDays : [new Date(cursor + "T00:00:00").toISOString().slice(0, 10)];
  async function addReminder() {
    if (!form.title.trim()) return alert("Title?");
    await api("reminder", "POST", { ...form, amount: Number(form.amount || 0) });
    setShow(false); fetch("/api/data?entity=calendar").then((r) => r.json()).then(setData); refresh();
  }
  return (
    <div className="grid gap-4">
      <Section title="Financial calendar" sub="Bills • EMIs • goals • your reminders" right={<div className="flex gap-2"><div className="flex overflow-hidden rounded-xl border border-slate-200">{(["month", "week", "day"] as const).map((x) => <button key={x} onClick={() => setMode(x)} className={`px-3 py-1.5 text-xs font-bold capitalize ${mode === x ? "bg-slate-900 text-white" : "bg-white"}`}>{x}</button>)}</div><button onClick={() => setShow(true)} className="btn-primary text-sm">+ Reminder</button></div>}>
        <div className="mb-3 flex items-center gap-2">
          <button onClick={() => { const d = new Date(cursor + "T00:00:00"); d.setMonth(d.getMonth() - 1); setCursor(d.toISOString().slice(0, 10)); }} className="btn-ghost !px-3 !py-1.5">←</button>
          <div className="font-extrabold">{new Date(cursor + "T00:00:00").toLocaleString("en-IN", { month: "long", year: "numeric" })}</div>
          <button onClick={() => { const d = new Date(cursor + "T00:00:00"); d.setMonth(d.getMonth() + 1); setCursor(d.toISOString().slice(0, 10)); }} className="btn-ghost !px-3 !py-1.5">→</button>
          <input type="date" className="input !w-auto" value={cursor.slice(0, 10)} onChange={(e) => setCursor(e.target.value)} aria-label="Pick date" />
        </div>
        <div className="grid grid-cols-7 gap-1.5">
          {["M", "T", "W", "T", "F", "S", "S"].map((d, i) => <div key={i} className="pb-1 text-center text-[11px] font-extrabold text-slate-400">{d}</div>)}
          {shownDays.map((ds, i) => {
            if (!ds) return <div key={i} />;
            const ev = eventsFor(ds);
            const isToday = ds === todayISO();
            return (
              <div key={ds + i} className={`min-h-[86px] rounded-2xl border p-1.5 text-left transition hover:shadow ${isToday ? "border-emerald-500 bg-emerald-50/60 dark:bg-emerald-950/40" : "border-slate-100 dark:border-slate-800"}`}>
                <div className={`text-xs font-black ${isToday ? "text-emerald-700" : "text-slate-500"}`}>{Number(ds.slice(8))}</div>
                <div className="mt-1 grid gap-1">{ev.slice(0, 3).map((e, k) => <div key={k} className="truncate rounded-lg bg-slate-900 px-1.5 py-0.5 text-[10px] font-bold text-white dark:bg-slate-700" title={`${e.t} ${e.amt ? inr(e.amt) : ""}`}>{e.t}</div>)}{ev.length > 3 && <div className="text-[10px] font-bold text-slate-500">+{ev.length - 3} more</div>}</div>
              </div>
            );
          })}
        </div>
      </Section>
      <Modal open={show} onClose={() => setShow(false)} title="New reminder">
        <div className="grid gap-3">
          <Field label="Title"><input className="input" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="e.g. Pay LIC premium" /></Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Date"><input className="input" type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} /></Field>
            <Field label="Amount (₹)"><input className="input" type="number" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} /></Field>
          </div>
          <button onClick={addReminder} className="btn-primary">Save reminder</button>
        </div>
      </Modal>
    </div>
  );
}

/* ---------------- SCANNER ---------------- */
export function ScannerView({ accounts, refresh }: { accounts: any[]; refresh: () => void }) {
  const [img, setImg] = useState<string>("");
  const [mime, setMime] = useState("");
  const [name, setName] = useState("");
  const [ocr, setOcr] = useState("idle");
  const [form, setForm] = useState({ merchant: "", amount: "", date: todayISO(), category: "Shopping", paymentMethod: "UPI", notes: "" });
  const fileRef = useRef<HTMLInputElement>(null);
  function onFile(f: File | undefined) {
    if (!f) return;
    if (!/image\/(jpeg|png|jpg)|application\/pdf/.test(f.type) && !/\.(jpg|jpeg|png|pdf)$/i.test(f.name)) { alert("Only JPG, PNG or PDF receipts."); return; }
    if (f.size > 4 * 1024 * 1024) { alert("Keep receipts under 4 MB."); return; }
    const rd = new FileReader();
    rd.onload = () => {
      const data = String(rd.result);
      setImg(data); setMime(f.type); setName(f.name);
      // Heuristic OCR assist: try Tesseract if available, else keep manual with smart guesses from filename
      setOcr("reading");
      const guessAmt = f.name.match(/(\d[\d,]*)/)?.[1]?.replace(/,/g, "");
      if (guessAmt) setForm((p) => ({ ...p, amount: p.amount || guessAmt }));
      (async () => {
        try {
          // Optional on-device OCR: loads Tesseract from CDN only when online; otherwise manual review.
          const w = window as unknown as { Tesseract?: { recognize: (img: string, lang: string) => Promise<{ data: { text: string } }> } };
          if (!w.Tesseract && f.type.startsWith("image/")) {
            await new Promise<void>((resolve) => {
              const s = document.createElement("script");
              s.src = "https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js";
              s.onload = () => resolve();
              s.onerror = () => resolve();
              document.head.appendChild(s);
              setTimeout(resolve, 4000);
            });
          }
          if (w.Tesseract && f.type.startsWith("image/")) {
            const { data: o } = await w.Tesseract.recognize(data, "eng");
            const text: string = o?.text ?? "";
            const amt = text.match(/(?:total|amount|rs\.?|₹)\s*[:\-]?\s*([\d,]+\.?\d*)/i) ?? text.match(/([\d,]+\.\d{2})/);
            const lines = text.split("\n").map((s) => s.trim()).filter(Boolean);
            if (text.trim()) {
              setForm((p) => ({ ...p, merchant: p.merchant || (lines[0]?.slice(0, 60) ?? ""), amount: p.amount || (amt?.[1]?.replace(/,/g, "") ?? ""), notes: `OCR: ${text.slice(0, 300)}` }));
              setOcr("done");
            } else setOcr("manual");
          } else setOcr("manual");
        } catch { setOcr("manual"); }
      })();
    };
    rd.readAsDataURL(f);
  }
  async function save() {
    if (!Number(form.amount)) return alert("Confirm the amount before saving.");
    await api("transaction", "POST", { kind: "expense", amount: Number(form.amount), date: form.date, category: form.category, accountId: accounts[0]?.id ?? null, paymentMethod: form.paymentMethod, description: form.merchant || "Receipt purchase", notes: form.notes, receiptData: img || null, receiptName: name || null, receiptMime: mime || null });
    alert("Receipt saved as expense — review it anytime in Transactions.");
    setImg(""); setForm({ merchant: "", amount: "", date: todayISO(), category: "Shopping", paymentMethod: "UPI", notes: "" }); refresh();
  }
  return (
    <div className="grid gap-4 xl:grid-cols-2">
      <Section title="Receipt scanner" sub="JPG / PNG / PDF • OCR extracts merchant, date, amount — you review before saving">
        <input ref={fileRef} type="file" accept=".jpg,.jpeg,.png,.pdf,image/jpeg,image/png,application/pdf" className="hidden" onChange={(e) => onFile(e.target.files?.[0])} aria-label="Upload receipt" />
        <button onClick={() => fileRef.current?.click()} className="w-full rounded-2xl border-2 border-dashed border-slate-200 p-8 text-center transition hover:border-emerald-400 hover:bg-emerald-50/50">📷<div className="mt-2 font-extrabold">Tap to upload receipt</div><div className="text-xs text-slate-500">Secure validation • max 4 MB • never leaves your account</div></button>
        {img && (mime.startsWith("image/") || img.startsWith("data:image")) && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={img} alt="receipt preview" className="mt-3 max-h-80 w-full rounded-2xl object-contain bg-slate-100" />
        )}
        {img && !img.startsWith("data:image") && <div className="mt-3 rounded-2xl bg-slate-100 p-4 text-sm font-bold">📄 {name} attached (PDF preview in Transactions after save)</div>}
        <div className="mt-2 text-xs font-bold text-slate-500">OCR status: {ocr === "idle" ? "—" : ocr === "reading" ? "⏳ reading receipt…" : ocr === "done" ? "✅ extracted — please verify" : "✍️ manual review mode (OCR unavailable offline)"}</div>
      </Section>
      <Section title="Review & save" sub="Edit anything — nothing is saved until you confirm">
        <div className="grid gap-3">
          <Field label="Merchant"><input className="input" value={form.merchant} onChange={(e) => setForm({ ...form, merchant: e.target.value })} placeholder="e.g. DMart, Swiggy" /></Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Total (₹)"><input className="input" type="number" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} /></Field>
            <Field label="Date"><input className="input" type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} /></Field>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Category"><input className="input" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} /></Field>
            <Field label="Paid via"><select className="input" value={form.paymentMethod} onChange={(e) => setForm({ ...form, paymentMethod: e.target.value })}>{PAYMENT_METHODS.map((m) => <option key={m}>{m}</option>)}</select></Field>
          </div>
          <Field label="Notes / OCR text"><textarea className="input" rows={3} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></Field>
          <button onClick={save} className="btn-primary">✓ Verify & save expense</button>
        </div>
      </Section>
    </div>
  );
}

/* ---------------- INDIA ---------------- */
export function IndiaView({ entity, refresh }: { entity: any; refresh: () => void }) {
  const [income, setIncome] = useState("1200000");
  const tax = estimateTaxNewRegime(Number(income || 0));
  const fy = fyRange();
  const [csvText, setCsvText] = useState("");
  const [msg, setMsg] = useState("");
  function parseCSV(text: string) {
    const lines = text.trim().split("\n");
    if (lines.length < 2) return [];
    const head = lines[0].split(",").map((h) => h.trim().toLowerCase());
    const gi = (n: string[]) => head.findIndex((h) => n.some((x) => h.includes(x)));
    const di = gi(["date", "txn", "value"]), ai = gi(["amount", "debit", "credit", "rs"]), ci = gi(["category", "narration", "type"]), ni = gi(["narration", "description", "remark", "particular"]);
    const rows: any[] = [];
    for (let i = 1; i < lines.length; i++) {
      const cols = lines[i].split(",").map((c) => c.trim().replace(/^"|"$/g, ""));
      if (!cols.length) continue;
      let amt = Number((cols[ai] ?? "0").replace(/[^0-9.\-]/g, ""));
      if (!isFinite(amt) || !amt) {
        const d = Number((cols[head.indexOf("debit")] ?? "0").replace(/[^0-9.\-]/g, ""));
        const c = Number((cols[head.indexOf("credit")] ?? "0").replace(/[^0-9.\-]/g, ""));
        amt = c ? c : d ? -d : 0;
      }
      if (!amt) continue;
      rows.push({ date: (cols[di] ?? todayISO()).slice(0, 10), amount: amt, category: cols[ci] || "Other", description: (cols[ni] || "Bank import").slice(0, 120), paymentMethod: "Bank Transfer" });
    }
    return rows;
  }
  const fyTxns = entity.transactions.filter((t: any) => t.date >= fy.start && t.date <= fy.end);
  const fyInc = fyTxns.filter((t: any) => t.kind === "income").reduce((a: number, t: any) => a + num(t.amount), 0);
  return (
    <div className="grid gap-4">
      <div className="grid gap-4 xl:grid-cols-2">
        <Section title="🇮🇳 Income-tax estimator" sub="New regime FY 2025-26 • estimate only, not tax advice">
          <Field label="Annual taxable income (₹)"><input className="input" type="number" value={income} onChange={(e) => setIncome(e.target.value)} /></Field>
          <div className="mt-3 grid grid-cols-3 gap-2 text-center">
            <div className="rounded-2xl bg-rose-50 p-3 dark:bg-rose-950"><div className="text-xs font-bold text-slate-500">Est. tax</div><div className="text-lg font-black text-rose-600">{inr(tax.tax)}</div></div>
            <div className="rounded-2xl bg-sky-50 p-3 dark:bg-sky-950"><div className="text-xs font-bold text-slate-500">Effective</div><div className="text-lg font-black text-sky-600">{tax.effective.toFixed(2)}%</div></div>
            <div className="rounded-2xl bg-emerald-50 p-3 dark:bg-emerald-950"><div className="text-xs font-bold text-slate-500">In-hand</div><div className="text-lg font-black text-emerald-600">{inrShort(Number(income || 0) - tax.tax)}</div></div>
          </div>
          <div className="mt-2 text-xs text-slate-500">{tax.slab}. {tax.note} We never ask for PAN, OTPs, UPI PINs or passwords.</div>
        </Section>
        <Section title="Financial year" sub={`${fy.label} • 1 Apr → 31 Mar`}>
          <div className="grid grid-cols-3 gap-2 text-center">
            <div className="rounded-2xl bg-emerald-50 p-3 dark:bg-emerald-950"><div className="text-xs font-bold">FY income</div><div className="font-black text-emerald-700">{inrShort(fyInc)}</div></div>
            <div className="rounded-2xl bg-rose-50 p-3 dark:bg-rose-950"><div className="text-xs font-bold">FY spends</div><div className="font-black text-rose-600">{inrShort(fyTxns.filter((t: any) => t.kind === "expense").reduce((a: number, t: any) => a + num(t.amount), 0))}</div></div>
            <div className="rounded-2xl bg-slate-100 p-3 dark:bg-slate-800"><div className="text-xs font-bold">Records</div><div className="font-black">{fyTxns.length}</div></div>
          </div>
          <div className="mt-3 rounded-2xl bg-amber-50 p-3 text-xs font-semibold text-amber-800 dark:bg-amber-950 dark:text-amber-200">💡 Indian formatting everywhere: {inr(1250000)} = {inrShort(1250000)}. UPI • Cash • Cards • Bank Transfer supported. Bank integrations need your explicit consent via authorized providers — we never store UPI PINs/OTPs.</div>
        </Section>
      </div>
      <Section title="Bank statement import" sub="Paste CSV from HDFC / SBI / ICICI / Axis exports (Date, Description, Amount…)">
        <textarea className="input font-mono !text-xs" rows={5} value={csvText} onChange={(e) => setCsvText(e.target.value)} placeholder={"Date,Description,Amount,Category\n2026-11-01,Salary credit,85000,Salary\n2026-11-02,Swiggy,-450,Food & Dining"} />
        <div className="mt-2 flex gap-2">
          <button onClick={async () => { const rows = parseCSV(csvText); if (!rows.length) { setMsg("Couldn't find rows — check Date/Amount columns."); return; } const j = await api("import-csv", "POST", { rows }); setMsg(`✅ Imported ${j.added} transactions.`); setCsvText(""); refresh(); }} className="btn-primary text-sm">Import {csvText ? `(${parseCSV(csvText).length} found)` : ""}</button>
          {msg && <span className="self-center text-sm font-bold">{msg}</span>}
        </div>
      </Section>
    </div>
  );
}

/* ---------------- REPORTS ---------------- */
export function ReportsView() {
  const [kind, setKind] = useState("transactions");
  const [from, setFrom] = useState(() => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-01`; });
  const [to, setTo] = useState(todayISO());
  const [preview, setPreview] = useState<any>(null);
  async function loadPreview() { const j = await fetch(`/api/reports?format=json&kind=${kind}&from=${from}&to=${to}`).then((r) => r.json()); setPreview(j); }
  useEffect(() => { loadPreview(); }, []);
  return (
    <div className="grid gap-4">
      <Section title="Reports & exports" sub="Monthly / yearly / category-wise • PDF via print • CSV opens in Excel" right={<div className="flex flex-wrap gap-2"><button onClick={() => window.print()} className="btn-ghost text-sm">🖨️ Print / PDF</button><a className="btn-primary text-sm" href={`/api/reports?format=csv&kind=${kind}&from=${from}&to=${to}`}>⬇️ CSV / Excel</a></div>}>
        <div className="mb-3 grid gap-2 md:grid-cols-4">
          <select className="input" value={kind} onChange={(e) => setKind(e.target.value)}><option value="transactions">All transactions</option><option value="income">Income report</option><option value="expense">Expense report</option><option value="income-report">Income (detailed)</option><option value="expense-report">Expenses (detailed)</option></select>
          <input className="input" type="date" value={from} onChange={(e) => setFrom(e.target.value)} aria-label="From" />
          <input className="input" type="date" value={to} onChange={(e) => setTo(e.target.value)} aria-label="To" />
          <button onClick={loadPreview} className="btn-ghost text-sm">Refresh preview</button>
        </div>
        {preview && (
          <div>
            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="rounded-2xl bg-emerald-50 p-3 dark:bg-emerald-950"><div className="text-xs font-bold">Income</div><div className="font-black text-emerald-700">{inr(preview.totals.income)}</div></div>
              <div className="rounded-2xl bg-rose-50 p-3 dark:bg-rose-950"><div className="text-xs font-bold">Expenses</div><div className="font-black text-rose-600">{inr(preview.totals.expenses)}</div></div>
              <div className="rounded-2xl bg-sky-50 p-3 dark:bg-sky-950"><div className="text-xs font-bold">Savings</div><div className="font-black text-sky-700">{inr(preview.totals.savings)}</div></div>
            </div>
            <div className="mt-3"><Donut slices={Object.entries(preview.byCategory ?? {}).map(([label, value], i) => ({ label, value: num(value), color: ["#10b981", "#3b82f6", "#f59e0b", "#ec4899", "#8b5cf6", "#ef4444", "#14b8a6"][i % 7] }))} /></div>
            <div className="mt-3 overflow-x-auto"><table className="tbl w-full min-w-[560px]"><thead><tr><th>Date</th><th>Type</th><th>Category</th><th className="!text-right">Amount</th></tr></thead><tbody>{(preview.transactions ?? []).slice(0, 20).map((t: any) => <tr key={t.id}><td>{t.date}</td><td>{t.kind}</td><td>{t.category}</td><td className="!text-right font-bold">{inr(num(t.amount))}</td></tr>)}</tbody></table></div>
          </div>
        )}
      </Section>
    </div>
  );
}

/* ---------------- ACCOUNTS ---------------- */
export function AccountsView({ entity, refresh }: { entity: any; refresh: () => void }) {
  const [show, setShow] = useState(false);
  const [form, setForm] = useState({ name: "", type: "savings", balance: "0", icon: "🏦", color: "#0ea5e9" });
  const [tr, setTr] = useState({ from: "", to: "", amount: "" });
  const total = entity.accounts.reduce((a: number, c: any) => a + num(c.balance), 0);
  return (
    <div className="grid gap-4">
      <div className="hero-grad rounded-3xl p-5 text-white"><div className="text-xs font-bold uppercase tracking-widest text-emerald-300">Combined balance</div><div className="text-3xl font-black">{inr(total)}</div><div className="text-sm text-slate-300">Across {entity.accounts.length} accounts • transfers never inflate income</div></div>
      <div className="grid gap-4 xl:grid-cols-2">
        <Section title="Wallets & accounts" sub="Cash • savings • cards • UPI" right={<button onClick={() => setShow(true)} className="btn-primary text-sm">+ Add account</button>}>
          <div className="grid gap-2 sm:grid-cols-2">
            {entity.accounts.map((a: any) => (
              <div key={a.id} className="rounded-2xl border border-slate-100 p-4 dark:border-slate-800">
                <div className="flex items-center gap-2.5"><span className="grid h-11 w-11 place-items-center rounded-2xl text-xl" style={{ background: (a.color ?? "#10b981") + "22" }}>{a.icon}</span><div><div className="font-extrabold">{a.name}</div><div className="text-xs capitalize text-slate-500">{a.type}</div></div></div>
                <div className="mt-2 text-xl font-black">{inr(num(a.balance))}</div>
                <div className="mt-1 text-xs text-slate-500">{entity.transactions.filter((t: any) => t.accountId === a.id).length} transactions</div>
                <button onClick={async () => { if (entity.accounts.length <= 1) return alert("Keep at least one account."); if (confirm(`Delete ${a.name}? Its transactions stay but unlink.`)) { await api("account", "DELETE", undefined, a.id); refresh(); } }} className="mt-2 text-xs font-bold text-rose-500">Delete</button>
              </div>
            ))}
          </div>
        </Section>
        <Section title="Move money" sub="Instant account-to-account transfer">
          <div className="grid gap-3">
            <div className="grid grid-cols-2 gap-3">
              <Field label="From"><select className="input" value={tr.from} onChange={(e) => setTr({ ...tr, from: e.target.value })}><option value="">—</option>{entity.accounts.map((a: any) => <option key={a.id} value={a.id}>{a.name} ({inr(num(a.balance))})</option>)}</select></Field>
              <Field label="To"><select className="input" value={tr.to} onChange={(e) => setTr({ ...tr, to: e.target.value })}><option value="">—</option>{entity.accounts.map((a: any) => <option key={a.id} value={a.id}>{a.name}</option>)}</select></Field>
            </div>
            <Field label="Amount (₹)"><input className="input" type="number" value={tr.amount} onChange={(e) => setTr({ ...tr, amount: e.target.value })} /></Field>
            <button onClick={async () => { try { await api("transfer", "POST", { fromAccountId: tr.from, toAccountId: tr.to, amount: Number(tr.amount), date: todayISO() }); setTr({ from: "", to: "", amount: "" }); refresh(); alert("Transfer done ✓"); } catch (e: any) { alert(e.message); } }} className="btn-primary">Transfer</button>
          </div>
          <div className="mt-4"><div className="lbl">Account-wise share</div><Donut slices={entity.accounts.map((a: any, i: number) => ({ label: a.name, value: Math.max(0, num(a.balance)), color: ["#10b981", "#0ea5e9", "#8b5cf6", "#f59e0b", "#ec4899"][i % 5] }))} /></div>
        </Section>
      </div>
      <Modal open={show} onClose={() => setShow(false)} title="New account">
        <div className="grid gap-3">
          <Field label="Name"><input className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. HDFC Savings" /></Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Type"><select className="input" value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}><option value="cash">Cash wallet</option><option value="savings">Savings account</option><option value="current">Current account</option><option value="credit">Credit card</option><option value="wallet">Digital wallet</option></select></Field>
            <Field label="Opening balance (₹)"><input className="input" type="number" value={form.balance} onChange={(e) => setForm({ ...form, balance: e.target.value })} /></Field>
          </div>
          <button onClick={async () => { if (!form.name.trim()) return alert("Name?"); await api("account", "POST", { ...form, balance: Number(form.balance || 0) }); setShow(false); refresh(); }} className="btn-primary">Create account</button>
        </div>
      </Modal>
    </div>
  );
}

/* ---------------- AI ---------------- */
export function AIView() {
  const [msgs, setMsgs] = useState<any[]>([]);
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState(false);
  const [engine, setEngine] = useState("");
  const boxRef = useRef<HTMLDivElement>(null);
  async function load() { const j = await fetch("/api/ai").then((r) => r.json()); setMsgs(j.messages ?? []); }
  useEffect(() => { load(); }, []);
  useEffect(() => { boxRef.current?.scrollTo({ top: 999999 }); }, [msgs]);
  async function ask(suggestion?: string) {
    const text = (suggestion ?? q).trim();
    if (!text || busy) return;
    setQ(""); setBusy(true);
    setMsgs((m) => [...m, { role: "user", content: text, id: `t${Date.now()}` }]);
    try {
      const j = await fetch("/api/ai", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ message: text }) }).then((r) => r.json());
      if (j.error) throw new Error(j.error);
      setEngine(j.engine ?? "");
      setMsgs((m) => [...m, { role: "assistant", content: j.answer, id: `a${Date.now()}` }]);
    } catch (e: any) { setMsgs((m) => [...m, { role: "assistant", content: `⚠️ ${e.message}`, id: `e${Date.now()}` }]); }
    finally { setBusy(false); }
  }
  const suggestions = ["Where did most of my money go?", "How much did I spend this month?", "Which category costs me the most?", "How much money did I save?", "Can I afford a ₹20,000 smartphone?", "How can I save ₹5,000 next month?", "Compare this month with last month", "What are my unnecessary expenses?"];
  return (
    <div className="grid gap-4 xl:grid-cols-3">
      <div className="card flex flex-col overflow-hidden xl:col-span-2" style={{ height: 620 }}>
        <div className="flex items-center justify-between bg-gradient-to-r from-slate-900 to-emerald-800 p-4 text-white">
          <div className="flex items-center gap-2.5"><span className="grid h-10 w-10 place-items-center rounded-2xl bg-white/15 text-xl">✨</span><div><div className="font-extrabold">SpendWise AI</div><div className="text-xs text-emerald-200">{engine || "Private • reads only your data"}</div></div></div>
          <button onClick={async () => { if (confirm("Clear chat history?")) { await fetch("/api/ai", { method: "DELETE" }); load(); } }} className="rounded-xl bg-white/10 px-3 py-1.5 text-xs font-bold">Clear</button>
        </div>
        <div ref={boxRef} className="flex-1 space-y-3 overflow-y-auto scroll-thin bg-slate-50 p-4 dark:bg-slate-950">
          {!msgs.length && <div className="rounded-2xl bg-white p-4 text-sm dark:bg-slate-900">👋 Namaste! I'm your money copilot. I answer <b>only from your transactions, budgets & goals</b> — never anyone else's. Try a suggestion below. <br /><span className="text-xs text-slate-500">Estimates are labelled; essentials (food/health/bills) are never flagged as waste.</span></div>}
          {msgs.map((m: any, i: number) => (
            <div key={m.id ?? i} className={`max-w-[85%] whitespace-pre-line rounded-2xl p-3 text-sm leading-relaxed ${m.role === "user" ? "ml-auto bg-slate-900 text-white dark:bg-emerald-600" : "bg-white shadow-sm dark:bg-slate-900 dark:border dark:border-slate-800"}`}>{m.content}</div>
          ))}
          {busy && <div className="w-fit rounded-2xl bg-white p-3 text-sm dark:bg-slate-900">💭 Thinking from your records…</div>}
        </div>
        <div className="border-t border-slate-100 p-3 dark:border-slate-800">
          <div className="mb-2 flex gap-1.5 overflow-x-auto scroll-thin pb-1">{suggestions.map((s) => <button key={s} onClick={() => ask(s)} className="whitespace-nowrap rounded-full bg-slate-100 px-3 py-1.5 text-[11px] font-bold text-slate-700 hover:bg-emerald-100 dark:bg-slate-800 dark:text-slate-200">{s}</button>)}</div>
          <div className="flex gap-2">
            <input className="input" value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => e.key === "Enter" && ask()} placeholder="Ask about your money…" aria-label="Ask AI" />
            <button onClick={() => ask()} disabled={busy} className="btn-primary shrink-0">{busy ? "…" : "➤"}</button>
          </div>
        </div>
      </div>
      <div className="grid content-start gap-4">
        <Section title="What I can do" sub="Grounded in your ledger">
          <ul className="grid gap-2 text-sm font-medium">
            {["📊 Spending analysis by category", "💰 Affordability checks (e.g. ₹20k phone)", "📉 Month-over-month comparisons", "🌱 Savings plans (e.g. save ₹5k)", "✂️ Unnecessary-expense finder", "📑 Monthly summaries"].map((t) => <li key={t} className="rounded-xl bg-slate-50 p-2.5 dark:bg-slate-800/60">{t}</li>)}
          </ul>
        </Section>
        <Section title="Privacy" sub="Your data stays yours"><p className="text-xs leading-relaxed text-slate-500">Scoped to your user id on every query. Optional LLM enhancement uses a server-side key (OPENAI_API_KEY) — never exposed to the browser. Without a key, the built-in engine answers from the same data.</p></Section>
      </div>
    </div>
  );
}

/* ---------------- NOTIFICATIONS ---------------- */
export function NotificationsView({ entity, refresh }: { entity: any; refresh: () => void }) {
  const [prefs, setPrefs] = useState<any>(null);
  useEffect(() => { fetch("/api/auth").then((r) => r.json()).then((j) => setPrefs(j.user?.notificationPrefs ?? null)).catch(() => {}); }, []);
  const pretty = (t: string) => t.startsWith("budget:") ? "🎯 Budget alert" : t;
  return (
    <div className="grid gap-4 xl:grid-cols-3">
      <div className="xl:col-span-2"><Section title="Notification center" sub={`${entity.notifications.filter((n: any) => !n.isRead).length} unread`} right={<button onClick={async () => { await api("notification-read", "POST", {}); refresh(); }} className="btn-ghost text-xs">Mark all read</button>}>
        <div className="grid gap-2">
          {entity.notifications.map((n: any) => (
            <div key={n.id} className={`rounded-2xl border p-3 text-sm ${n.isRead ? "border-slate-100 opacity-70 dark:border-slate-800" : "border-emerald-200 bg-emerald-50/60 dark:border-emerald-900 dark:bg-emerald-950/40"}`}>
              <div className="flex justify-between gap-2"><b>{pretty(n.title)}</b><button onClick={async () => { await api("notification-read", "POST", { id: n.id }); refresh(); }} className="text-xs font-bold text-emerald-700">✓ read</button></div>
              <div className="mt-0.5 text-slate-600 dark:text-slate-300">{n.body}</div>
              <div className="mt-1 text-[11px] text-slate-400">{new Date(n.createdAt).toLocaleString("en-IN")}</div>
            </div>
          ))}
          {!entity.notifications.length && <Empty icon="🔔" title="All quiet" sub="Budget alerts, bill reminders and milestones land here." />}
        </div>
      </Section></div>
      <Section title="Preferences" sub="You control every ping">
        {!prefs ? <div className="text-sm text-slate-500">Loading…</div> : (
          <div className="grid gap-2">
            {[["budgetWarnings", "🎯 Budget warnings"], ["billReminders", "🔁 Bill & subscription reminders"], ["milestones", "🎉 Savings milestones"], ["insights", "💡 Weekly insights"]].map(([k, label]) => (
              <label key={k} className="flex cursor-pointer items-center justify-between rounded-xl bg-slate-50 p-3 text-sm font-bold dark:bg-slate-800/60">
                {label}
                <input type="checkbox" className="h-5 w-5 accent-emerald-600" checked={!!prefs[k]} onChange={async (e) => { const np = { ...prefs, [k]: e.target.checked }; setPrefs(np); await fetch("/api/auth?action=update-profile", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ notificationPrefs: np }) }); }} />
              </label>
            ))}
            <button onClick={() => { if ("Notification" in window) Notification.requestPermission().then((p) => alert(p === "granted" ? "Browser notifications enabled ✓" : "Permission: " + p)); }} className="btn-ghost text-sm">🔔 Enable browser notifications</button>
          </div>
        )}
      </Section>
    </div>
  );
}

/* ---------------- SETTINGS ---------------- */
export function SettingsView({ user, refresh }: { user: any; refresh: () => void }) {
  const [name, setName] = useState(user.name);
  const [theme, setTheme] = useState("system");
  const [cats, setCats] = useState<any[]>([]);
  const [cname, setCname] = useState("");
  const [ckind, setCkind] = useState("expense");
  useEffect(() => { try { setTheme(localStorage.getItem("sw-theme") ?? "system"); } catch {} fetch("/api/data?entity=categories").then((r) => r.json()).then((j) => setCats(j.categories ?? [])); }, []);
  function applyTheme(t: string) {
    setTheme(t);
    try { localStorage.setItem("sw-theme", t); } catch {}
    document.documentElement.classList.toggle("dark", t === "dark" || (t === "system" && matchMedia("(prefers-color-scheme: dark)").matches));
  }
  return (
    <div className="grid gap-4 xl:grid-cols-2">
      <Section title="Profile" sub={user.email}>
        <div className="grid gap-3">
          <Field label="Display name"><input className="input" value={name} onChange={(e) => setName(e.target.value)} /></Field>
          <Field label="Appearance"><div className="flex gap-2">{["light", "dark", "system"].map((t) => <button key={t} onClick={() => applyTheme(t)} className={`rounded-xl px-4 py-2 text-sm font-bold capitalize ${theme === t ? "bg-slate-900 text-white dark:bg-emerald-600" : "bg-slate-100 dark:bg-slate-800"}`}>{t === "light" ? "☀️ Light" : t === "dark" ? "🌙 Dark" : "💻 System"}</button>)}</div></Field>
          <button onClick={async () => { await fetch("/api/auth?action=update-profile", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name }) }); alert("Profile saved ✓"); refresh(); }} className="btn-primary text-sm">Save changes</button>
          <button onClick={async () => { if (confirm("Log out of SpendWise?")) { await fetch("/api/auth?action=logout", { method: "POST" }); location.reload(); } }} className="btn-ghost text-sm">🚪 Log out</button>
        </div>
      </Section>
      <Section title="Custom categories" sub="Plus sub-categories via 'Parent › Child' names">
        <div className="grid gap-2">
          <div className="flex gap-2"><input className="input" value={cname} onChange={(e) => setCname(e.target.value)} placeholder="e.g. Pets › Food" /><select className="input !w-32" value={ckind} onChange={(e) => setCkind(e.target.value)}><option value="expense">Expense</option><option value="income">Income</option></select><button onClick={async () => { if (!cname.trim()) return; await api("category", "POST", { name: cname.trim(), kind: ckind }); setCname(""); fetch("/api/data?entity=categories").then((r) => r.json()).then((j) => setCats(j.categories ?? [])); refresh(); }} className="btn-primary shrink-0 text-sm">Add</button></div>
          <div className="flex max-h-64 flex-wrap gap-1.5 overflow-y-auto scroll-thin">{cats.map((c) => <span key={c.id} className="chip bg-slate-100 dark:bg-slate-800">{c.icon} {c.name} <button onClick={async () => { if (c.isDefault) return alert("Default categories stay for consistency."); if (confirm(`Delete ${c.name}?`)) { await api("category", "DELETE", undefined, c.id); setCats(cats.filter((x) => x.id !== c.id)); refresh(); } }} className="ml-1 font-black text-rose-400">×</button></span>)}</div>
        </div>
        <div className="mt-4 rounded-2xl bg-slate-50 p-3 text-xs leading-relaxed text-slate-500 dark:bg-slate-800/60">🔒 Security: salted scrypt password hashing • httpOnly sessions • per-user data isolation on every query • rate-limited auth • validated uploads (JPG/PNG/PDF ≤ 4 MB) • secrets only in env. Admin analytics never expose private ledgers.</div>
      </Section>
    </div>
  );
}

export function useWeekSpark(_a: any) { return useMemo(() => [], [_a]); }
export { WeekBars, SparkLine };
