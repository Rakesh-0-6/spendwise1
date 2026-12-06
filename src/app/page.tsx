"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import { NAV, DashboardView, Modal, TxnForm } from "@/components/app-core";
import {
  TransactionsView, BudgetsView, GoalsView, RecurringView, InsightsView, ForecastView,
  ChallengesView, SplitView, DebtsView, EmergencyView, CalendarView, ScannerView,
  IndiaView, ReportsView, AccountsView, AIView, NotificationsView, SettingsView,
} from "@/components/app-extra";

type User = { id: string; name: string; email: string; currency?: string; emergencyTarget?: string };

function useTheme() {
  useEffect(() => {
    try {
      const t = localStorage.getItem("sw-theme") ?? "system";
      document.documentElement.classList.toggle("dark", t === "dark" || (t === "system" && matchMedia("(prefers-color-scheme: dark)").matches));
    } catch {}
  }, []);
  function toggle() {
    const isDark = document.documentElement.classList.contains("dark");
    document.documentElement.classList.toggle("dark", !isDark);
    try { localStorage.setItem("sw-theme", !isDark ? "dark" : "light"); } catch {}
  }
  return { toggle };
}

export default function Page() {
  const [user, setUser] = useState<User | null>(null);
  const [boot, setBoot] = useState(true);
  const [view, setView] = useState("dashboard");
  const [range, setRange] = useState("thisMonth");
  const [entity, setEntity] = useState<any>({ accounts: [], transactions: [], budgets: [], goals: [], recurring: [], categories: [], debts: [], challenges: [], notifications: [] });
  const [analytics, setAnalytics] = useState<any>(null);
  const [showTxn, setShowTxn] = useState(false);
  const [sidebar, setSidebar] = useState(false);
  const [q, setQ] = useState("");
  const { toggle } = useTheme();

  const loadAuth = useCallback(async () => {
    try {
      const j = await fetch("/api/auth", { cache: "no-store" }).then((r) => r.json());
      setUser(j.user ?? null);
    } catch { setUser(null); }
    finally { setBoot(false); }
  }, []);
  useEffect(() => { loadAuth(); }, [loadAuth]);

  const refresh = useCallback(async () => {
    if (!user) return;
    try {
      const [e, a] = await Promise.all([
        fetch("/api/data?entity=all", { cache: "no-store" }).then((r) => r.json()),
        fetch(`/api/analytics?range=${range}`, { cache: "no-store" }).then((r) => r.json()),
      ]);
      if (!e.error) setEntity(e);
      if (!a.error) setAnalytics(a);
    } catch {}
  }, [user, range]);

  useEffect(() => { if (user) refresh(); }, [user, refresh]);

  function go(v: string) {
    if (v.startsWith("range:")) { setRange(v.slice(6)); setView("dashboard"); window.scrollTo({ top: 0 }); return; }
    setView(v); setSidebar(false); window.scrollTo({ top: 0 });
  }

  const unread = entity.notifications?.filter((n: any) => !n.isRead).length ?? 0;

  const filteredNav = useMemo(() => NAV, []);

  if (boot) {
    return (
      <main className="grid min-h-screen place-items-center bg-[#0b1f3a] px-6">
        <div className="text-center text-white">
          <div className="mx-auto grid h-16 w-16 animate-pulse place-items-center rounded-3xl bg-emerald-500 text-3xl shadow-2xl">₹</div>
          <h1 className="mt-4 text-2xl font-black tracking-tight">SpendWise</h1>
          <p className="mt-1 text-sm text-slate-300">Loading your money…</p>
        </div>
      </main>
    );
  }

  if (!user) return <Landing onAuth={loadAuth} />;

  return (
    <div className="min-h-screen bg-slate-100 dark:bg-slate-950">
      {/* topbar */}
      <header className="sticky top-0 z-40 border-b border-slate-200/70 bg-white/85 backdrop-blur-xl dark:border-slate-800 dark:bg-slate-950/85">
        <div className="mx-auto flex max-w-[1400px] items-center gap-2.5 px-3 py-2.5 sm:px-5">
          <button onClick={() => setSidebar(true)} className="btn-ghost !px-3 !py-2 lg:hidden" aria-label="Open menu">☰</button>
          <button onClick={() => go("dashboard")} className="flex items-center gap-2.5">
            <span className="grid h-10 w-10 place-items-center rounded-2xl bg-gradient-to-br from-[#0b1f3a] to-emerald-600 text-xl font-black text-white shadow-lg">₹</span>
            <span className="hidden text-left sm:block"><span className="block text-[15px] font-black leading-none tracking-tight">SpendWise</span><span className="text-[11px] font-semibold text-slate-500">Smart finance • India</span></span>
          </button>
          <div className="mx-2 hidden max-w-md flex-1 md:block">
            <input value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") go("transactions"); }} placeholder="🔍 Search transactions, bills, goals… (Enter)" className="input !rounded-full !bg-slate-100 !border-transparent dark:!bg-slate-900" aria-label="Global search" />
          </div>
          <div className="ml-auto flex items-center gap-1.5 sm:gap-2">
            <div className="hidden items-center gap-1 rounded-full bg-slate-100 p-1 text-[11px] font-bold dark:bg-slate-900 xl:flex">
              {[["today", "Today"], ["week", "Week"], ["thisMonth", "Month"], ["year", "Year"]].map(([id, l]) => (
                <button key={id} onClick={() => setRange(id)} className={`rounded-full px-2.5 py-1 ${range === id ? "bg-slate-900 text-white dark:bg-emerald-600" : "text-slate-500"}`}>{l}</button>
              ))}
            </div>
            <button onClick={toggle} className="btn-ghost !px-3 !py-2" aria-label="Toggle theme">🌓</button>
            <button onClick={() => go("notifications")} className="relative btn-ghost !px-3 !py-2" aria-label="Notifications">🔔{unread > 0 && <span className="absolute -right-1 -top-1 grid h-5 min-w-5 place-items-center rounded-full bg-rose-600 px-1 text-[10px] font-black text-white">{unread > 9 ? "9+" : unread}</span>}</button>
            <button onClick={() => setShowTxn(true)} className="btn-primary hidden !py-2 text-sm sm:block">+ Add</button>
            <button onClick={() => go("settings")} className="grid h-10 w-10 place-items-center rounded-full bg-gradient-to-br from-emerald-500 to-sky-600 font-black text-white" title={user.name}>{user.name.slice(0, 1).toUpperCase()}</button>
          </div>
        </div>
        <div className="px-3 pb-2 md:hidden"><input value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") go("transactions"); }} placeholder="🔍 Search… (Enter → Transactions)" className="input !rounded-full" aria-label="Search" /></div>
      </header>

      <div className="mx-auto flex max-w-[1400px] gap-5 px-3 py-4 sm:px-5">
        {/* desktop sidebar */}
        <aside className="sidebar-desktop sticky top-[76px] hidden h-[calc(100vh-96px)] w-60 shrink-0 overflow-y-auto scroll-thin rounded-3xl card p-3 lg:block">
          <nav className="grid gap-0.5" aria-label="Primary">
            {filteredNav.map((n) => (
              <button key={n.id} onClick={() => go(n.id)} className={`navbtn ${view === n.id ? "active" : ""}`}>
                <span className="text-lg">{n.icon}</span>{n.label}
                {n.id === "notifications" && unread > 0 && <span className="ml-auto rounded-full bg-rose-600 px-2 py-0.5 text-[10px] font-black text-white">{unread}</span>}
              </button>
            ))}
          </nav>
          <div className="mt-3 rounded-2xl bg-gradient-to-br from-[#0b1f3a] to-emerald-700 p-4 text-white">
            <div className="text-sm font-extrabold">✨ Ask SpendWise AI</div>
            <div className="mt-1 text-xs text-emerald-100">“Can I afford a ₹20k phone?” — answered from your data.</div>
            <button onClick={() => go("ai")} className="mt-2.5 w-full rounded-xl bg-white/15 py-2 text-xs font-black backdrop-blur hover:bg-white/25">Chat now →</button>
          </div>
        </aside>

        {/* mobile drawer */}
        {sidebar && (
          <div className="fixed inset-0 z-50 lg:hidden">
            <div className="absolute inset-0 bg-slate-950/60" onClick={() => setSidebar(false)} />
            <div className="absolute left-0 top-0 h-full w-72 overflow-y-auto scroll-thin bg-white p-3 dark:bg-slate-950">
              <div className="mb-2 flex items-center justify-between p-1"><b>SpendWise</b><button onClick={() => setSidebar(false)} className="btn-ghost !px-3 !py-1.5">✕</button></div>
              {filteredNav.map((n) => <button key={n.id} onClick={() => go(n.id)} className={`navbtn ${view === n.id ? "active" : ""}`}><span className="text-lg">{n.icon}</span>{n.label}</button>)}
            </div>
          </div>
        )}

        {/* main */}
        <main className="min-w-0 flex-1 pb-24 lg:pb-10">
          <div key={view + range} className="anim-in">
            {view === "dashboard" && <DashboardView a={analytics} entity={entity} onAdd={() => setShowTxn(true)} go={go} />}
            {view === "transactions" && <TransactionsView entity={entity} refresh={refresh} />}
            {view === "budgets" && <BudgetsView entity={entity} analytics={analytics} refresh={refresh} />}
            {view === "goals" && <GoalsView entity={entity} refresh={refresh} />}
            {view === "recurring" && <RecurringView entity={entity} refresh={refresh} />}
            {view === "insights" && <InsightsView analytics={analytics} />}
            {view === "forecast" && <ForecastView analytics={analytics} />}
            {view === "challenges" && <ChallengesView entity={entity} refresh={refresh} go={go} />}
            {view === "split" && <SplitView refresh={refresh} />}
            {view === "debts" && <DebtsView entity={entity} refresh={refresh} />}
            {view === "emergency" && <EmergencyView target={entity?.emergencyTarget ?? (user as unknown as { emergencyTarget?: string })?.emergencyTarget ?? "0"} refresh={refresh} />}
            {view === "calendar" && <CalendarView refresh={refresh} />}
            {view === "scanner" && <ScannerView accounts={entity.accounts} refresh={refresh} />}
            {view === "india" && <IndiaView entity={entity} refresh={refresh} />}
            {view === "reports" && <ReportsView />}
            {view === "accounts" && <AccountsView entity={entity} refresh={refresh} />}
            {view === "ai" && <AIView />}
            {view === "notifications" && <NotificationsView entity={entity} refresh={refresh} />}
            {view === "settings" && <SettingsView user={user} refresh={refresh} />}
          </div>
          <footer className="mt-6 text-center text-[11px] font-semibold text-slate-400">
            SpendWise • your data stays in your account • forecasts & AI are estimates, not financial advice • never share OTPs/PINs
          </footer>
        </main>
      </div>

      {/* mobile bottom nav */}
      <nav className="bottomnav-mobile fixed bottom-0 left-0 right-0 z-40 border-t border-slate-200 bg-white/95 backdrop-blur-xl dark:border-slate-800 dark:bg-slate-950/95" aria-label="Mobile">
        <div className="grid grid-cols-6 gap-0.5 px-2 py-2">
          {[["dashboard", "📊", "Home"], ["transactions", "💸", "Money"], ["budgets", "🎯", "Budget"], ["ai", "✨", "AI"], ["calendar", "📅", "Cal"], ["notifications", "🔔", "Alerts"]].map(([id, ic, l]) => (
            <button key={id} onClick={() => go(id)} className={`flex flex-col items-center gap-0.5 rounded-xl py-1.5 text-[10px] font-bold ${view === id ? "text-emerald-600" : "text-slate-400"}`}><span className="text-xl">{ic}</span>{l}</button>
          ))}
        </div>
        <button onClick={() => setShowTxn(true)} className="absolute -top-6 left-1/2 grid h-13 w-13 -translate-x-1/2 place-items-center rounded-full bg-gradient-to-br from-[#0b1f3a] to-emerald-600 text-2xl text-white shadow-2xl" style={{ height: 52, width: 52 }} aria-label="Add transaction">+</button>
      </nav>

      <Modal open={showTxn} onClose={() => setShowTxn(false)} title="Add transaction">
        <TxnForm accounts={entity.accounts} categories={entity.categories} onSaved={() => { setShowTxn(false); refresh(); }} onClose={() => setShowTxn(false)} />
      </Modal>
    </div>
  );
}

/* ---------------- LANDING ---------------- */
function Landing({ onAuth }: { onAuth: () => void }) {
  const [mode, setMode] = useState<"login" | "register">("register");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit(e?: React.FormEvent) {
    e?.preventDefault();
    setErr(""); setBusy(true);
    try {
      const r = await fetch(`/api/auth?action=${mode}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name, email, password }) });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || "Failed");
      onAuth();
    } catch (e: unknown) { setErr(e instanceof Error ? e.message : "Failed"); }
    finally { setBusy(false); }
  }
  const feats = [
    ["📊", "Live dashboard", "Balance, net worth, health score & 6 chart types from real data."],
    ["💸", "Transactions+", "Receipts, UPI/cash/cards, custom categories, CSV import."],
    ["🎯", "Smart budgets", "50/75/90/100% alerts + recommendations from history."],
    ["✨", "SpendWise AI", "Affordability, comparisons & savings plans — private to you."],
    ["🔮", "Forecast & health", "Next-month estimates + transparent 0–100 scoring."],
    ["🇮🇳", "Built for India", "₹ • lakhs/crores • FY Apr–Mar • tax estimator."],
  ];
  return (
    <main className="min-h-screen bg-[#0b1f3a] text-white">
      <div className="hero-grad">
        <header className="mx-auto flex max-w-6xl items-center gap-2 px-5 py-5">
          <span className="grid h-10 w-10 place-items-center rounded-2xl bg-emerald-500 text-xl font-black shadow-lg">₹</span>
          <b className="text-lg tracking-tight">SpendWise</b>
          <span className="chip ml-1 bg-emerald-500/20 text-emerald-300">India-first • INR</span>
          <button onClick={() => { setMode("login"); document.getElementById("auth")?.scrollIntoView({ behavior: "smooth" }); }} className="ml-auto rounded-full bg-white/10 px-4 py-2 text-sm font-bold hover:bg-white/20">Log in</button>
        </header>
        <div className="mx-auto grid max-w-6xl items-center gap-10 px-5 pb-14 pt-6 lg:grid-cols-2">
          <div>
            <div className="chip bg-amber-400/15 text-amber-300">⭐ Trusted money copilot • budgets • goals • AI</div>
            <h1 className="mt-4 text-4xl font-black leading-[1.05] tracking-tight sm:text-5xl">Every rupee,<br /><span className="bg-gradient-to-r from-emerald-300 to-sky-300 bg-clip-text text-transparent">beautifully accounted.</span></h1>
            <p className="mt-4 max-w-lg text-[15px] leading-relaxed text-slate-300">Track UPI, cash & cards • tame subscriptions • crush savings goals • ask AI “can I afford it?” — all in ₹ with Indian FY support. No fake demos: your data powers every chart.</p>
            <div className="mt-5 flex flex-wrap gap-2 text-xs font-bold text-slate-300">
              {["✓ Free to start", "✓ Works on Android + laptop", "✓ Dark mode", "✓ No card needed"].map((t) => <span key={t} className="rounded-full bg-white/10 px-3 py-1.5">{t}</span>)}
            </div>
            <div className="mt-6 grid grid-cols-3 gap-2.5 text-center">
              {[["₹", "INR native"], ["6+", "chart types"], ["19", "power modules"]].map(([a, b]) => (
                <div key={b} className="rounded-2xl bg-white/10 p-3 backdrop-blur"><div className="text-xl font-black">{a}</div><div className="text-[11px] font-bold text-slate-300">{b}</div></div>
              ))}
            </div>
          </div>
          <div id="auth" className="rounded-3xl bg-white p-6 text-slate-900 shadow-2xl sm:p-8">
            <div className="grid grid-cols-2 gap-2 rounded-2xl bg-slate-100 p-1.5">
              {(["register", "login"] as const).map((m) => <button key={m} onClick={() => setMode(m)} className={`rounded-xl py-2.5 text-sm font-extrabold capitalize ${mode === m ? "bg-slate-900 text-white shadow" : "text-slate-500"}`}>{m === "register" ? "Create account" : "Log in"}</button>)}
            </div>
            <h2 className="mt-4 text-xl font-black">{mode === "register" ? "Start free in 20 seconds" : "Welcome back 👋"}</h2>
            <p className="text-sm text-slate-500">Seeded with Cash + Savings + UPI wallets & 16 Indian categories.</p>
            <form onSubmit={submit} className="mt-4 grid gap-3">
              {mode === "register" && <div><label className="lbl">Your name</label><input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Aarav Sharma" autoComplete="name" /></div>}
              <div><label className="lbl">Email</label><input className="input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" autoComplete="email" required /></div>
              <div><label className="lbl">Password</label><input className="input" type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Min. 6 characters" autoComplete={mode === "register" ? "new-password" : "current-password"} required /></div>
              {err && <div className="rounded-xl bg-rose-50 p-3 text-sm font-bold text-rose-700" role="alert">{err}</div>}
              <button disabled={busy} className="btn-primary w-full py-3">{busy ? "Please wait…" : mode === "register" ? "Create my SpendWise →" : "Log in →"}</button>
              <p className="text-center text-[11px] text-slate-400">Scrypt-hashed passwords • httpOnly sessions • your ledger is isolated per account.</p>
            </form>
          </div>
        </div>
      </div>
      <div className="mx-auto grid max-w-6xl gap-3 px-5 py-12 sm:grid-cols-2 lg:grid-cols-3">
        {feats.map(([ic, t, d]) => (
          <div key={t} className="rounded-3xl border border-white/10 bg-white/5 p-5 backdrop-blur">
            <div className="text-3xl">{ic}</div>
            <div className="mt-2 font-extrabold">{t}</div>
            <div className="mt-1 text-sm text-slate-300">{d}</div>
          </div>
        ))}
      </div>
      <div className="mx-auto max-w-6xl px-5 pb-6">
        <div className="rounded-3xl bg-gradient-to-r from-emerald-600 to-sky-600 p-6 sm:p-8">
          <h3 className="text-xl font-black sm:text-2xl">Budgets • EMIs • bill splits • challenges • calendar • reports — one login.</h3>
          <p className="mt-1 text-sm text-emerald-50">Plus receipt scanner, emergency fund, tax estimator & notification center. Forecasts are labelled estimates; advice never touches essentials.</p>
        </div>
        <p className="mt-4 pb-6 text-center text-xs text-slate-400">SpendWise • Made for India • Forecasts & AI are estimates, not financial advice. We never ask for UPI PINs, OTPs or bank passwords.</p>
      </div>
    </main>
  );
}
