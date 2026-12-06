"use client";

import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  ArrowRight, Bell, CalendarDays, ChartNoAxesCombined, Check, ChevronDown, ChevronRight,
  CircleHelp, CircleUserRound, CreditCard, Download, Goal, Landmark, LayoutDashboard, Lightbulb,
  Menu, Moon, PanelLeftClose, PanelLeftOpen, Plus, ReceiptText, Search, Settings, ShieldCheck,
  Sparkles, Sun, Target, Umbrella, WalletCards, X,
} from "lucide-react";
import { useFinance } from "@/context/FinanceContext";
import { downloadFile, formatDate, money } from "@/lib/finance";
import type { Transaction } from "@/lib/finance-types";
import Dashboard from "../dashboard/Dashboard";
import Transactions from "../transactions/Transactions";
import BudgetPlanner from "../budgets/BudgetPlanner";
import Analytics from "../analytics/Analytics";
import SavingsGoals from "../savings/SavingsGoals";
import Accounts from "../accounts/Accounts";
import Bills from "../bills/Bills";
import DebtManager from "../debt/DebtManager";
import EmergencyFund from "../emergency/EmergencyFund";
import FinancialCalendar from "../calendar/FinancialCalendar";
import FinancialInsights from "../insights/FinancialInsights";
import UpcomingFeatures from "../roadmap/UpcomingFeatures";
import SettingsPage from "../settings/Settings";
import { Onboarding, TransactionForm } from "../shared/EntityForms";
import { Brand, Button, Disclosure, IconButton, Input, Modal } from "../shared/ui";

export type Section = "dashboard" | "transactions" | "budgets" | "analytics" | "goals" | "accounts" | "bills" | "debt" | "emergency" | "calendar" | "insights" | "upcoming" | "settings";

type NavItem = { id: Section; label: string; href: string; icon: React.ReactNode; description: string; future?: boolean };
const navigation: { label: string; items: NavItem[] }[] = [
  { label: "Workspace", items: [
    { id: "dashboard", label: "Dashboard", href: "/", icon: <LayoutDashboard size={17} />, description: "Your complete financial position" },
    { id: "transactions", label: "Transactions", href: "/transactions", icon: <ReceiptText size={17} />, description: "Income, expenses and transfers" },
    { id: "budgets", label: "Budget Planner", href: "/budgets", icon: <ChartNoAxesCombined size={17} />, description: "Limits, utilisation and alerts" },
    { id: "analytics", label: "Analytics", href: "/analytics", icon: <ChartNoAxesCombined size={17} />, description: "Charts, comparisons and reports" },
  ] },
  { label: "Money management", items: [
    { id: "goals", label: "Savings Goals", href: "/goals", icon: <Target size={17} />, description: "Targets and contributions" },
    { id: "accounts", label: "Accounts", href: "/accounts", icon: <WalletCards size={17} />, description: "Manual balances and transfers" },
    { id: "bills", label: "Bills & Subscriptions", href: "/bills", icon: <CalendarDays size={17} />, description: "Recurring payment schedules" },
    { id: "debt", label: "Debt & EMI", href: "/debt", icon: <Landmark size={17} />, description: "Loans and repayment planning" },
    { id: "emergency", label: "Emergency Fund", href: "/emergency", icon: <Umbrella size={17} />, description: "Coverage scenario planner" },
    { id: "calendar", label: "Financial Calendar", href: "/calendar", icon: <CalendarDays size={17} />, description: "Your money on a timeline" },
  ] },
  { label: "Understanding", items: [
    { id: "insights", label: "Financial Insights", href: "/insights", icon: <Lightbulb size={17} />, description: "Deterministic financial observations" },
    { id: "upcoming", label: "Upcoming Features", href: "/upcoming", icon: <Sparkles size={17} />, description: "Separate future expansion hub", future: true },
  ] },
];
const flatNavigation = navigation.flatMap((group) => group.items);
const settingsItem: NavItem = { id: "settings", label: "Settings", href: "/settings", icon: <Settings size={17} />, description: "Preferences, data and backup" };

export default function SpendWiseApp({ section }: { section: Section }) {
  const { state, ready, storageStatus, notifications, unreadCount, updatePreferences, markNotification, markAllNotifications, notify } = useFinance();
  const router = useRouter();
  const reduceMotion = useReducedMotion();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [transactionEditor, setTransactionEditor] = useState<Transaction | "new" | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const openTransaction = useCallback((transaction?: Transaction) => setTransactionEditor(transaction ?? "new"), []);
  const activeItem = [...flatNavigation, settingsItem].find((item) => item.id === section) ?? flatNavigation[0];

  useEffect(() => { setCollapsed(window.localStorage.getItem("spendwise.ui.sidebar") === "collapsed"); }, []);
  useEffect(() => { window.scrollTo({ top: 0, behavior: "instant" }); setMobileOpen(false); setNotificationsOpen(false); setProfileOpen(false); }, [section]);
  useEffect(() => {
    const handler = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement;
      const typing = ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName) || target.isContentEditable;
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") { event.preventDefault(); setSearchOpen(true); }
      if (event.key === "/" && !typing) { event.preventDefault(); setSearchOpen(true); }
      if (event.key.toLowerCase() === "n" && !typing && !event.metaKey && !event.ctrlKey && !event.altKey) { event.preventDefault(); openTransaction(); }
    };
    document.addEventListener("keydown", handler);
    return () => document.removeEventListener("keydown", handler);
  }, [openTransaction]);

  const searchResults = useMemo(() => {
    const query = search.trim().toLowerCase();
    const pages = [...flatNavigation, settingsItem].filter((item) => !query || `${item.label} ${item.description}`.toLowerCase().includes(query)).slice(0, query ? 5 : 4);
    const transactions = query ? state.transactions.filter((item) => `${item.title} ${item.category} ${item.notes} ${item.tags.join(" ")}`.toLowerCase().includes(query)).slice(0, 6) : [];
    const accounts = query ? state.accounts.filter((item) => `${item.name} ${item.type}`.toLowerCase().includes(query)).slice(0, 3) : [];
    const goals = query ? state.goals.filter((item) => item.name.toLowerCase().includes(query)).slice(0, 3) : [];
    return { pages, transactions, accounts, goals };
  }, [search, state.transactions, state.accounts, state.goals]);

  const toggleTheme = () => updatePreferences({ theme: state.preferences.theme === "dark" ? "light" : "dark" });
  const toggleSidebar = () => setCollapsed((value) => { window.localStorage.setItem("spendwise.ui.sidebar", value ? "expanded" : "collapsed"); return !value; });
  const exportBackup = () => { downloadFile(`spendwise-backup-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(state, null, 2), "application/json"); notify("Workspace backup downloaded."); };
  const initials = state.preferences.displayName.split(" ").map((part) => part[0]).join("").slice(0, 2).toUpperCase() || "SW";

  if (!ready) return <div className="app-loading"><Brand /><div className="loading-line"><span /></div><p>Opening your local financial workspace…</p></div>;

  const page = (() => {
    switch (section) {
      case "transactions": return <Transactions openTransaction={openTransaction} />;
      case "budgets": return <BudgetPlanner />;
      case "analytics": return <Analytics />;
      case "goals": return <SavingsGoals />;
      case "accounts": return <Accounts />;
      case "bills": return <Bills />;
      case "debt": return <DebtManager />;
      case "emergency": return <EmergencyFund />;
      case "calendar": return <FinancialCalendar />;
      case "insights": return <FinancialInsights />;
      case "upcoming": return <UpcomingFeatures />;
      case "settings": return <SettingsPage />;
      default: return <Dashboard openTransaction={openTransaction} />;
    }
  })();

  return <div className={`app-shell ${collapsed ? "sidebar-is-collapsed" : ""}`}>
    <AnimatePresence>{mobileOpen && <motion.button className="mobile-scrim" aria-label="Close navigation" onClick={() => setMobileOpen(false)} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} />}</AnimatePresence>
    <aside className={`sidebar ${mobileOpen ? "mobile-open" : ""}`}>
      <div className="sidebar-brand"><Link href="/" aria-label="SpendWise dashboard"><Brand compact={collapsed} /></Link><IconButton label="Close navigation" className="sidebar-mobile-close" onClick={() => setMobileOpen(false)}><X size={17} /></IconButton></div>
      <div className="workspace-pill"><span>{initials}</span><div><strong>Personal workspace</strong><small>{state.preferences.sampleData ? "Labelled sample data" : "Your local records"}</small></div><ChevronDown size={13} /></div>
      <nav className="sidebar-nav" aria-label="Main navigation">{navigation.map((group) => <div className="nav-group" key={group.label}><span className="nav-group-label">{group.label}</span>{group.items.map((item) => <Link href={item.href} key={item.id} className={`nav-item ${section === item.id ? "active" : ""} ${item.future ? "future-nav" : ""}`} aria-current={section === item.id ? "page" : undefined} data-tooltip={item.label} onClick={() => setMobileOpen(false)}><span className="nav-icon">{item.icon}</span><span className="nav-label">{item.label}</span>{item.future && <i>FUTURE</i>}{section === item.id && <motion.span layoutId="nav-active" className="nav-active-line" />}</Link>)}</div>)}<div className="nav-group nav-group-last"><Link href="/settings" className={`nav-item ${section === "settings" ? "active" : ""}`} data-tooltip="Settings"><span className="nav-icon"><Settings size={17} /></span><span className="nav-label">Settings</span>{section === "settings" && <motion.span layoutId="nav-active" className="nav-active-line" />}</Link></div></nav>
      <div className="sidebar-bottom"><button className="sidebar-utility" onClick={() => setHelpOpen(true)} data-tooltip="Help & support"><CircleHelp size={17} /><span>Help & support</span></button><button className="sidebar-utility" onClick={toggleTheme} data-tooltip={state.preferences.theme === "dark" ? "Use light theme" : "Use dark theme"}>{state.preferences.theme === "dark" ? <Sun size={17} /> : <Moon size={17} />}<span>{state.preferences.theme === "dark" ? "Light theme" : "Dark theme"}</span></button><button className="sidebar-collapse" onClick={toggleSidebar}>{collapsed ? <PanelLeftOpen size={16} /> : <PanelLeftClose size={16} />}<span>{collapsed ? "Expand" : "Collapse sidebar"}</span></button><Link href="/settings" className="sidebar-profile" data-tooltip="Profile settings"><span className="avatar">{initials}</span><span><strong>{state.preferences.displayName}</strong><small>Local profile</small></span><ChevronRight size={14} /></Link></div>
    </aside>

    <div className="app-main">
      <header className="topbar"><div className="topbar-title"><IconButton label="Open navigation" className="mobile-menu" onClick={() => setMobileOpen(true)}><Menu size={19} /></IconButton><div><div className="breadcrumbs"><span>SpendWise</span><ChevronRight size={11} /><span>{activeItem.label}</span></div><strong>{activeItem.label}</strong></div></div><div className="topbar-actions"><button className="global-search" onClick={() => setSearchOpen(true)}><Search size={15} /><span>Search anything…</span><kbd>⌘ K</kbd></button><div className="popover-anchor"><IconButton label={`Notifications${unreadCount ? `, ${unreadCount} unread` : ""}`} className="notification-button" onClick={() => { setNotificationsOpen(!notificationsOpen); setProfileOpen(false); }}><Bell size={17} />{unreadCount > 0 && <i>{Math.min(9, unreadCount)}</i>}</IconButton><AnimatePresence>{notificationsOpen && <><button className="popover-dismiss" aria-label="Close notifications" onClick={() => setNotificationsOpen(false)} /><motion.div className="popover notification-popover" initial={{ opacity: 0, y: -8, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -6 }}><header><div><strong>Notifications</strong><span>{unreadCount} unread · derived locally</span></div><button onClick={markAllNotifications}>Mark all read</button></header><div className="notification-list">{notifications.length ? notifications.slice(0, 12).map((item) => <Link href={item.href} key={item.id} onClick={() => { markNotification(item.id); setNotificationsOpen(false); }} className={state.readNotifications.includes(item.id) ? "read" : ""}><i className={`notification-tone ${item.tone}`} /><span><strong>{item.title}</strong><small>{item.detail}</small><time>{formatDate(item.date, state.preferences.dateFormat)}</time></span>{!state.readNotifications.includes(item.id) && <b />}</Link>) : <div className="popover-empty"><Check size={20} /><strong>You are all caught up</strong><span>Budget and bill notifications will appear here.</span></div>}</div></motion.div></>}</AnimatePresence></div><Button variant="primary" className="quick-add" onClick={() => openTransaction()}><Plus size={15} /><span>Quick add</span></Button><IconButton label={state.preferences.theme === "dark" ? "Switch to light theme" : "Switch to dark theme"} className="top-theme" onClick={toggleTheme}>{state.preferences.theme === "dark" ? <Sun size={17} /> : <Moon size={17} />}</IconButton><div className="popover-anchor"><button className="top-profile" onClick={() => { setProfileOpen(!profileOpen); setNotificationsOpen(false); }}><span className="avatar">{initials}</span><ChevronDown size={13} /></button><AnimatePresence>{profileOpen && <><button className="popover-dismiss" aria-label="Close profile menu" onClick={() => setProfileOpen(false)} /><motion.div className="popover profile-popover" initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }}><div className="profile-popover-head"><span className="avatar">{initials}</span><div><strong>{state.preferences.displayName}</strong><small>{state.preferences.email || "Local profile"}</small></div></div><Link href="/settings" onClick={() => setProfileOpen(false)}><CircleUserRound size={15} />Profile & preferences</Link><button onClick={() => { exportBackup(); setProfileOpen(false); }}><Download size={15} />Download backup</button><button onClick={() => { setHelpOpen(true); setProfileOpen(false); }}><CircleHelp size={15} />Help & support</button><div className="local-session"><ShieldCheck size={14} /><span>Local session · authentication not enabled</span></div></motion.div></>}</AnimatePresence></div></div></header>
      {storageStatus === "error" && <div className="storage-error">Local storage is unavailable. Changes may not survive a reload—download a JSON backup from Settings.</div>}
      <main className="main-content"><AnimatePresence mode="wait" initial={false}><motion.div key={section} initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: -5 }} transition={{ duration: 0.2 }}><Suspense fallback={<div className="page-loading"><span />Loading your financial view…</div>}>{page}</Suspense></motion.div></AnimatePresence></main>
    </div>

    <nav className="mobile-bottom-nav" aria-label="Mobile navigation"><Link href="/" className={section === "dashboard" ? "active" : ""}><LayoutDashboard size={19} /><span>Home</span></Link><Link href="/transactions" className={section === "transactions" ? "active" : ""}><ReceiptText size={19} /><span>Activity</span></Link><button className="mobile-add" onClick={() => openTransaction()} aria-label="Add transaction"><Plus size={21} /></button><Link href="/budgets" className={section === "budgets" ? "active" : ""}><ChartNoAxesCombined size={19} /><span>Budget</span></Link><button className={mobileOpen ? "active" : ""} onClick={() => setMobileOpen(true)}><Menu size={19} /><span>More</span></button></nav>

    <Modal open={transactionEditor !== null} onClose={() => setTransactionEditor(null)} title={transactionEditor === "new" ? "Add a transaction" : "Edit transaction"} description="Your balances, budgets, charts, and reports update from this one record." wide><TransactionForm transaction={transactionEditor === "new" || transactionEditor === null ? undefined : transactionEditor} onClose={() => setTransactionEditor(null)} /></Modal>
    <Onboarding open={!state.preferences.onboarded} onClose={() => updatePreferences({ onboarded: true })} />
    <Modal open={searchOpen} onClose={() => { setSearchOpen(false); setSearch(""); }} title="Search SpendWise" description="Jump to a page or find a transaction, account, or savings goal." wide><div className="command-search"><Search size={19} /><Input autoFocus value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Try “rent”, “budget”, or “Emergency Fund”…" /></div><div className="command-results">{searchResults.pages.length > 0 && <div className="command-group"><span>Pages</span>{searchResults.pages.map((item) => <button key={item.id} onClick={() => { router.push(item.href); setSearchOpen(false); setSearch(""); }}><i>{item.icon}</i><span><strong>{item.label}</strong><small>{item.description}</small></span><ArrowRight size={14} /></button>)}</div>}{searchResults.transactions.length > 0 && <div className="command-group"><span>Transactions</span>{searchResults.transactions.map((item) => <button key={item.id} onClick={() => { openTransaction(item); setSearchOpen(false); setSearch(""); }}><i><CreditCard size={16} /></i><span><strong>{item.title}</strong><small>{item.category} · {formatDate(item.date, state.preferences.dateFormat)}</small></span><b className={item.type === "income" ? "positive" : ""}>{money(item.amount, state.preferences.currency)}</b></button>)}</div>}{searchResults.accounts.length > 0 && <div className="command-group"><span>Accounts</span>{searchResults.accounts.map((item) => <button key={item.id} onClick={() => { router.push("/accounts"); setSearchOpen(false); }}><i><WalletCards size={16} /></i><span><strong>{item.name}</strong><small>{item.type}</small></span><ArrowRight size={14} /></button>)}</div>}{searchResults.goals.length > 0 && <div className="command-group"><span>Savings goals</span>{searchResults.goals.map((item) => <button key={item.id} onClick={() => { router.push("/goals"); setSearchOpen(false); }}><i><Goal size={16} /></i><span><strong>{item.name}</strong><small>Target {money(item.target, state.preferences.currency)}</small></span><ArrowRight size={14} /></button>)}</div>}{search && !searchResults.pages.length && !searchResults.transactions.length && !searchResults.accounts.length && !searchResults.goals.length && <div className="popover-empty"><Search size={22} /><strong>No results for “{search}”</strong><span>Try a transaction title, category, account, goal, or page name.</span></div>}</div><footer className="command-footer"><span><kbd>↵</kbd> open</span><span><kbd>esc</kbd> close</span><span><kbd>N</kbd> new transaction anywhere</span></footer></Modal>
    <Modal open={helpOpen} onClose={() => setHelpOpen(false)} title="Help & support" description="A practical guide to your local SpendWise workspace."><div className="help-guide"><div className="help-shortcuts"><span><kbd>⌘ / Ctrl K</kbd>Global search</span><span><kbd>/</kbd>Global search</span><span><kbd>N</kbd>Quick add</span><span><kbd>Esc</kbd>Close dialog</span></div><Disclosure title="How are balances calculated?" defaultOpen><p>Each account starts with its opening balance. Income adds to its selected account and expenses subtract. A transfer subtracts from its source and adds to its destination, so it never changes income, expenses, or combined balance.</p></Disclosure><Disclosure title="Is my data stored in the cloud?"><p>No. This prototype uses versioned LocalStorage in this browser. Download a JSON backup from Settings before clearing browser data or moving devices. LocalStorage is not secure storage for bank credentials.</p></Disclosure><Disclosure title="Why has a recurring bill not changed my balance?"><p>Schedules are planning entries. Open Bills & Subscriptions and select “Post transaction” for a specific occurrence. Its recurring key prevents posting that occurrence twice.</p></Disclosure><Disclosure title="Are insights and projections financial advice?"><p>No. Insights use transparent calculations and review rules. Debt and emergency-fund scenarios are educational estimates. Future AI and professional-guidance concepts are not operational.</p></Disclosure><div className="help-links"><Link href="/settings" onClick={() => setHelpOpen(false)}>Backup & data controls<ArrowRight size={14} /></Link><Link href="/upcoming" onClick={() => setHelpOpen(false)}>Product scope & roadmap<ArrowRight size={14} /></Link></div></div></Modal>
  </div>;
}
