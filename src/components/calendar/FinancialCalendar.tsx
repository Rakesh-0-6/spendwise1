"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowLeftRight, ArrowUpRight, CalendarDays, ChevronLeft, ChevronRight, Landmark, RotateCcw, Target } from "lucide-react";
import { useFinance } from "@/context/FinanceContext";
import { addDays, formatDate, isoDate, money, nextOccurrence, occurrencesBetween, parseDate, shiftMonth, todayISO } from "@/lib/finance";
import { Badge, Button, EmptyState, Modal, PageHeader, Segmented } from "../shared/ui";

type EventKind = "bill" | "debt" | "income" | "goal" | "budget";
type CalendarEvent = { id: string; date: string; title: string; amount?: number; kind: EventKind; detail: string; href: string };

export default function FinancialCalendar() {
  const { state } = useFinance();
  const [view, setView] = useState<"month" | "week">("month");
  const [anchor, setAnchor] = useState(() => new Date());
  const [selected, setSelected] = useState<CalendarEvent | null>(null);
  const [filters, setFilters] = useState<EventKind[]>(["bill", "debt", "income", "goal", "budget"]);
  const startOfWeek = (date: Date) => { const copy = new Date(date); copy.setDate(copy.getDate() - copy.getDay()); return copy; };
  const range = view === "month" ? { from: isoDate(new Date(anchor.getFullYear(), anchor.getMonth(), 1, 12)), to: isoDate(new Date(anchor.getFullYear(), anchor.getMonth() + 1, 0, 12)) } : { from: isoDate(startOfWeek(anchor)), to: addDays(startOfWeek(anchor), 6) };
  const events = useMemo(() => {
    const items: CalendarEvent[] = [];
    state.bills.filter((bill) => bill.active).forEach((bill) => occurrencesBetween(bill, addDays(range.from, -370), range.to).filter((date) => date >= range.from && date <= range.to).forEach((date) => items.push({ id: `${bill.id}-${date}`, date, title: bill.name, amount: bill.amount, kind: "bill", detail: `${bill.frequency} ${bill.category} · manually scheduled`, href: "/bills" })));
    state.debts.filter((debt) => debt.outstanding > 0).forEach((debt) => occurrencesBetween({ nextDueDate: debt.nextDueDate, frequency: debt.frequency }, addDays(range.from, -370), range.to).filter((date) => date >= range.from && date <= range.to).forEach((date) => items.push({ id: `${debt.id}-${date}`, date, title: `${debt.name} EMI`, amount: debt.emi, kind: "debt", detail: `${debt.interestRate}% recorded rate · lender dates may differ`, href: "/debt" })));
    const salary = state.transactions.filter((item) => item.type === "income" && item.category === "Salary").sort((a, b) => b.date.localeCompare(a.date));
    if (salary.length >= 2) {
      let inferred = nextOccurrence(salary[0].date, "monthly");
      let guard = 0;
      while (inferred < range.from && guard++ < 24) inferred = nextOccurrence(inferred, "monthly");
      if (inferred <= range.to) items.push({ id: `salary-${inferred}`, date: inferred, title: salary[0].title, amount: salary[0].amount, kind: "income", detail: "Expected date inferred from repeated salary records; not a guaranteed payment.", href: "/transactions?type=income" });
    }
    state.goals.forEach((goal) => { if (goal.dueDate >= range.from && goal.dueDate <= range.to) items.push({ id: `goal-${goal.id}`, date: goal.dueDate, title: `${goal.name} milestone`, amount: goal.target, kind: "goal", detail: "Target deadline for this manually tracked savings goal.", href: "/goals" }); });
    let reset = isoDate(new Date(anchor.getFullYear(), anchor.getMonth(), 1, 12));
    if (view === "week" && reset < range.from) reset = shiftMonth(reset, 1, 1);
    if (reset >= range.from && reset <= range.to) items.push({ id: `budget-${reset}`, date: reset, title: "Monthly budget reset", kind: "budget", detail: "A new calendar month begins. Carry-forward rules are applied where enabled.", href: "/budgets" });
    return items;
  }, [state.bills, state.debts, state.transactions, state.goals, range.from, range.to, anchor, view]);
  const days = view === "month" ? Array.from({ length: 42 }, (_, index) => { const first = new Date(anchor.getFullYear(), anchor.getMonth(), 1, 12); first.setDate(first.getDate() - first.getDay() + index); return isoDate(first); }) : Array.from({ length: 7 }, (_, index) => addDays(range.from, index));
  const visibleEvents = events.filter((event) => filters.includes(event.kind));
  const move = (direction: number) => setAnchor((value) => view === "month" ? parseDate(shiftMonth(value, direction, 1)) : parseDate(addDays(value, direction * 7)));
  const iconFor = (kind: EventKind) => kind === "bill" ? <CalendarDays size={13} /> : kind === "debt" ? <Landmark size={13} /> : kind === "income" ? <ArrowUpRight size={13} /> : kind === "goal" ? <Target size={13} /> : <RotateCcw size={13} />;

  return <div className="page-container inner-page calendar-page">
    <PageHeader eyebrow="Your money, on a timeline" title="Financial Calendar" description="Bills, EMIs, subscription renewals, recurring income estimates, savings milestones, and budget resets—in one view." actions={<Button onClick={() => setAnchor(new Date())}><CalendarDays size={15} />Today</Button>} />
    <section className="panel calendar-panel"><div className="calendar-toolbar"><div className="calendar-title"><button onClick={() => move(-1)} aria-label="Previous calendar period"><ChevronLeft size={17} /></button><div><h2>{view === "month" ? new Intl.DateTimeFormat("en-IN", { month: "long", year: "numeric" }).format(anchor) : `${formatDate(range.from)} – ${formatDate(range.to)}`}</h2><p>{visibleEvents.length} scheduled items in this view</p></div><button onClick={() => move(1)} aria-label="Next calendar period"><ChevronRight size={17} /></button></div><Segmented value={view} onChange={setView} label="Calendar view" options={[{ value: "month", label: "Month" }, { value: "week", label: "Week" }]} /></div><div className="calendar-filters">{([["bill", "Bills"], ["debt", "EMIs"], ["income", "Income"], ["goal", "Milestones"], ["budget", "Budget reset"]] as const).map(([kind, label]) => <label className={`filter-${kind}`} key={kind}><input type="checkbox" checked={filters.includes(kind)} onChange={() => setFilters((current) => current.includes(kind) ? current.filter((item) => item !== kind) : [...current, kind])} /><span>{iconFor(kind)}{label}</span></label>)}</div><div className="calendar-weekdays">{["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((day) => <span key={day}>{day}</span>)}</div><div className={`calendar-grid ${view === "week" ? "week-view" : ""}`}>{days.map((day) => { const dayEvents = visibleEvents.filter((event) => event.date === day); const outside = view === "month" && parseDate(day).getMonth() !== anchor.getMonth(); return <div className={`calendar-day ${outside ? "outside" : ""} ${day === todayISO() ? "today" : ""}`} key={day}><span className="day-number">{parseDate(day).getDate()}</span><div className="day-events">{dayEvents.slice(0, view === "week" ? 8 : 3).map((event) => <button className={`calendar-event event-${event.kind}`} key={event.id} onClick={() => setSelected(event)}>{iconFor(event.kind)}<span>{event.title}</span>{event.amount !== undefined && <strong>{money(event.amount, state.preferences.currency)}</strong>}</button>)}{dayEvents.length > (view === "week" ? 8 : 3) && <small>+{dayEvents.length - (view === "week" ? 8 : 3)} more</small>}</div></div>; })}</div></section>
    <div className="calendar-bottom"><section className="panel agenda-panel"><header className="panel-header"><div><h3>Period agenda</h3><p>Everything scheduled between {formatDate(range.from)} and {formatDate(range.to)}.</p></div></header>{visibleEvents.length ? <div className="agenda-list">{[...visibleEvents].sort((a, b) => a.date.localeCompare(b.date)).map((event) => <button key={event.id} onClick={() => setSelected(event)}><span className={`agenda-icon event-${event.kind}`}>{iconFor(event.kind)}</span><time>{formatDate(event.date, state.preferences.dateFormat)}</time><span><strong>{event.title}</strong><small>{event.detail}</small></span><b>{event.amount !== undefined ? money(event.amount, state.preferences.currency) : "—"}</b></button>)}</div> : <EmptyState title="No items in this view" description="Enable more event types or move to another period." />}</section><aside className="panel calendar-notes"><span className="eyebrow">A useful distinction</span><h3>Scheduled is not settled.</h3><p>Calendar items come from your schedules and goals. They do not change balances until you post a real transaction.</p><ul><li><ArrowLeftRight size={14} />Bill and EMI occurrences are planning entries.</li><li><ArrowUpRight size={14} />Recurring income is inferred only when at least two salary records exist.</li><li><Target size={14} />Goal milestones are deadlines, not balance changes.</li></ul></aside></div>
    <Modal open={Boolean(selected)} onClose={() => setSelected(null)} title={selected?.title ?? "Calendar item"} description={selected ? formatDate(selected.date, state.preferences.dateFormat) : undefined}>{selected && <div className="calendar-event-detail"><Badge tone={selected.kind === "income" || selected.kind === "goal" ? "positive" : selected.kind === "debt" ? "negative" : "gold"}>{selected.kind}</Badge>{selected.amount !== undefined && <strong className="detail-amount">{money(selected.amount, state.preferences.currency)}</strong>}<p>{selected.detail}</p><div className="form-note">This event is derived from your workspace. It has not been posted as a new transaction.</div><div className="modal-actions"><Button onClick={() => setSelected(null)}>Close</Button><Link className="button button-primary" href={selected.href}>Open related section</Link></div></div>}</Modal>
  </div>;
}
