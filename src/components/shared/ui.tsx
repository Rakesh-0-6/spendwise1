"use client";

import { useEffect, useId, useRef, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { AlertTriangle, ArrowDownLeft, ArrowUpRight, ChevronRight, Inbox, LoaderCircle, X } from "lucide-react";
import { CATEGORY_COLORS } from "@/lib/finance";

export function Brand({ compact = false }: { compact?: boolean }) {
  return <span className="brand-lockup">
    <span className="brand-symbol" aria-hidden="true"><i /><i /><i /></span>
    {!compact && <span className="brand-word">SpendWise<span>Understand your money.</span></span>}
  </span>;
}

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "secondary" | "ghost" | "danger" | "gold"; loading?: boolean };
export function Button({ variant = "secondary", loading, children, className = "", disabled, ...props }: ButtonProps) {
  return <button className={`button button-${variant} ${className}`} disabled={disabled || loading} {...props}>
    {loading && <LoaderCircle size={15} className="spin" />}{children}
  </button>;
}

export function IconButton({ label, children, className = "", ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { label: string; children: ReactNode }) {
  return <button className={`icon-button ${className}`} aria-label={label} title={label} {...props}>{children}</button>;
}

export function Panel({ title, subtitle, action, children, className = "", id }: { title?: string; subtitle?: string; action?: ReactNode; children: ReactNode; className?: string; id?: string }) {
  return <section className={`panel ${className}`} id={id}>
    {(title || action) && <header className="panel-header"><div>{title && <h3>{title}</h3>}{subtitle && <p>{subtitle}</p>}</div>{action}</header>}
    {children}
  </section>;
}

export function PageHeader({ eyebrow, title, description, actions }: { eyebrow: string; title: string; description: string; actions?: ReactNode }) {
  return <motion.header className="page-header" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.45 }}>
    <div><span className="eyebrow">{eyebrow}</span><h1>{title}</h1><p>{description}</p></div>
    {actions && <div className="page-actions">{actions}</div>}
  </motion.header>;
}

export function StatCard({ label, value, detail, trend, tone = "neutral", icon, onClick }: { label: string; value: string; detail?: string; trend?: number; tone?: "neutral" | "positive" | "negative" | "gold"; icon?: ReactNode; onClick?: () => void }) {
  const content = <><div className="stat-label"><span>{label}</span>{icon}</div><strong className={`stat-value text-${tone}`}>{value}</strong><div className="stat-detail">{trend !== undefined && <span className={trend >= 0 ? "trend-up" : "trend-down"}>{trend >= 0 ? <ArrowUpRight size={12} /> : <ArrowDownLeft size={12} />}{Math.abs(trend).toFixed(1)}%</span>}{detail}</div></>;
  return onClick ? <button className="stat-card stat-card-button" onClick={onClick}>{content}<ChevronRight size={15} className="stat-arrow" /></button> : <div className="stat-card">{content}</div>;
}

export function ProgressBar({ value, color, danger = false, label }: { value: number; color?: string; danger?: boolean; label?: string }) {
  const safe = Number.isFinite(value) ? Math.max(0, Math.min(100, value)) : 0;
  return <div className={`progress-track ${danger ? "progress-danger" : ""}`} role="progressbar" aria-valuenow={Math.round(safe)} aria-valuemin={0} aria-valuemax={100} aria-label={label}>
    <motion.span initial={{ width: 0 }} animate={{ width: `${safe}%` }} transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }} style={{ background: color }} />
  </div>;
}

export function Field({ label, hint, error, children, className = "" }: { label: string; hint?: string; error?: string; children: ReactNode; className?: string }) {
  return <label className={`field ${className}`}><span className="field-label">{label}{hint && <small>{hint}</small>}</span>{children}{error && <span className="field-error">{error}</span>}</label>;
}

export function Input(props: InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={`input ${props.className ?? ""}`} />;
}
export function Select(props: SelectHTMLAttributes<HTMLSelectElement>) {
  return <select {...props} className={`input select ${props.className ?? ""}`} />;
}

export function Segmented<T extends string>({ value, onChange, options, label }: { value: T; onChange: (value: T) => void; options: { value: T; label: string }[]; label: string }) {
  return <div className="segmented" role="group" aria-label={label}>{options.map((option) => <button type="button" key={option.value} className={value === option.value ? "active" : ""} onClick={() => onChange(option.value)}>{option.label}</button>)}</div>;
}

export function Badge({ children, tone = "neutral" }: { children: ReactNode; tone?: "neutral" | "positive" | "negative" | "gold" | "blue" }) {
  return <span className={`badge badge-${tone}`}>{children}</span>;
}

export function CategoryDot({ category }: { category: string }) {
  return <span className="category-dot" style={{ background: CATEGORY_COLORS[category] ?? "#9BA3AE" }} aria-hidden="true" />;
}

export function EmptyState({ title, description, action, icon }: { title: string; description: string; action?: ReactNode; icon?: ReactNode }) {
  return <div className="empty-state">{icon ?? <Inbox size={25} />}<h3>{title}</h3><p>{description}</p>{action}</div>;
}

export function Modal({ open, onClose, title, description, children, wide = false }: { open: boolean; onClose: () => void; title: string; description?: string; children: ReactNode; wide?: boolean }) {
  const titleId = useId();
  const dialogRef = useRef<HTMLDivElement>(null);
  const reduceMotion = useReducedMotion();
  useEffect(() => {
    if (!open) return;
    const previous = document.activeElement as HTMLElement | null;
    const oldOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const timer = window.setTimeout(() => dialogRef.current?.querySelector<HTMLElement>("input, select, textarea, button")?.focus(), 60);
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
      if (event.key === "Tab" && dialogRef.current) {
        const focusable = [...dialogRef.current.querySelectorAll<HTMLElement>("button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [href]")];
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
        if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
      }
    };
    document.addEventListener("keydown", handleKey);
    return () => { window.clearTimeout(timer); document.body.style.overflow = oldOverflow; document.removeEventListener("keydown", handleKey); previous?.focus(); };
  }, [open, onClose]);
  return <AnimatePresence>{open && <motion.div className="modal-backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
    <motion.div ref={dialogRef} className={`modal ${wide ? "modal-wide" : ""}`} role="dialog" aria-modal="true" aria-labelledby={titleId} initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 24, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 14, scale: 0.98 }} transition={{ duration: 0.22 }}>
      <header className="modal-header"><div><span className="eyebrow">SpendWise workspace</span><h2 id={titleId}>{title}</h2>{description && <p>{description}</p>}</div><IconButton label="Close dialog" onClick={onClose}><X size={18} /></IconButton></header>
      <div className="modal-body">{children}</div>
    </motion.div>
  </motion.div>}</AnimatePresence>;
}

export function ConfirmDialog({ open, onClose, onConfirm, title, description, confirmLabel = "Delete" }: { open: boolean; onClose: () => void; onConfirm: () => void; title: string; description: string; confirmLabel?: string }) {
  return <Modal open={open} onClose={onClose} title={title} description={description}>
    <div className="confirm-icon"><AlertTriangle size={22} /></div>
    <p className="confirm-copy">This change updates your local workspace immediately. Export a backup first if you may need this record later.</p>
    <div className="modal-actions"><Button onClick={onClose}>Cancel</Button><Button variant="danger" onClick={() => { onConfirm(); onClose(); }}>{confirmLabel}</Button></div>
  </Modal>;
}

export function Disclosure({ title, children, defaultOpen = false }: { title: string; children: ReactNode; defaultOpen?: boolean }) {
  return <details className="disclosure" open={defaultOpen}><summary>{title}<ChevronRight size={15} /></summary><div className="disclosure-body">{children}</div></details>;
}
