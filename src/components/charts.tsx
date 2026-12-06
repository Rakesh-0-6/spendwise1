"use client";
import { inrShort } from "@/lib/finance";

export function BarChart({ data, height = 180 }: { data: Array<{ label: string; income: number; expenses: number }>; height?: number }) {
  const max = Math.max(1, ...data.map((d) => Math.max(d.income, d.expenses)));
  return (
    <div>
      <div className="flex items-end gap-1.5 sm:gap-2.5" style={{ height }}>
        {data.map((d, i) => (
          <div key={i} className="flex flex-1 items-end justify-center gap-1" title={`${d.label}: Income ${d.income}, Expense ${d.expenses}`}>
            <div className="w-full max-w-4 rounded-t-md bg-emerald-500/90 transition-all hover:bg-emerald-400" style={{ height: `${Math.max(3, (d.income / max) * (height - 26))}px` }} />
            <div className="w-full max-w-4 rounded-t-md bg-rose-500/90 transition-all hover:bg-rose-400" style={{ height: `${Math.max(3, (d.expenses / max) * (height - 26))}px` }} />
          </div>
        ))}
      </div>
      <div className="mt-2 flex gap-1.5 sm:gap-2.5">
        {data.map((d, i) => (
          <div key={i} className="flex-1 truncate text-center text-[10px] font-semibold text-slate-500">{d.label}</div>
        ))}
      </div>
      <div className="mt-2 flex items-center gap-4 text-xs font-semibold">
        <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-emerald-500" /> Income</span>
        <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-rose-500" /> Expenses</span>
      </div>
    </div>
  );
}

export function Donut({ slices, size = 190 }: { slices: Array<{ label: string; value: number; color: string }>; size?: number }) {
  const total = slices.reduce((a, s) => a + s.value, 0) || 1;
  let acc = 0;
  const R = 70;
  const C = 2 * Math.PI * R;
  return (
    <div className="flex flex-col items-center gap-4 sm:flex-row">
      <div className="relative shrink-0" style={{ width: size, height: size }}>
        <svg viewBox="0 0 180 180" width={size} height={size} className="-rotate-90">
          <circle cx="90" cy="90" r={R} fill="none" strokeWidth="26" className="stroke-slate-100 dark:stroke-slate-800" />
          {slices.slice(0, 8).map((s, i) => {
            const frac = s.value / total;
            const dash = frac * C;
            const gap = C - dash;
            const off = -acc * C;
            acc += frac;
            return <circle key={i} cx="90" cy="90" r={R} fill="none" stroke={s.color} strokeWidth="26" strokeDasharray={`${dash} ${gap}`} strokeDashoffset={off} strokeLinecap="butt" />;
          })}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <div className="text-xl font-extrabold">{inrShort(total)}</div>
          <div className="text-[11px] font-semibold text-slate-500">total spent</div>
        </div>
      </div>
      <div className="grid w-full flex-1 gap-1.5">
        {slices.slice(0, 8).map((s, i) => (
          <div key={i} className="flex items-center gap-2 text-xs">
            <span className="h-3 w-3 shrink-0 rounded-md" style={{ background: s.color }} />
            <span className="flex-1 truncate font-semibold">{s.label}</span>
            <span className="font-bold">{Math.round((s.value / total) * 100)}%</span>
            <span className="w-16 text-right text-slate-500">{inrShort(s.value)}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function SparkLine({ points, color = "#10b981" }: { points: number[]; color?: string }) {
  const w = 260;
  const h = 64;
  const max = Math.max(1, ...points);
  const min = Math.min(0, ...points);
  const span = Math.max(1, max - min);
  const path = points.map((p, i) => `${(i / Math.max(1, points.length - 1)) * w},${h - 6 - ((p - min) / span) * (h - 14)}`).join(" L ");
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="h-16 w-full" preserveAspectRatio="none" role="img" aria-label="trend">
      <path d={`M 0,${h} L ${path} L ${w},${h} Z`} fill={color + "22"} stroke="none" />
      <path d={`M ${path}`} fill="none" stroke={color} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function Progress({ pct, color = "#10b981" }: { pct: number; color?: string }) {
  const p = Math.max(0, Math.min(100, pct * 100));
  return (
    <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800" role="progressbar" aria-valuenow={Math.round(p)} aria-valuemin={0} aria-valuemax={100}>
      <div className="h-full rounded-full transition-all duration-500" style={{ width: `${p}%`, background: color }} />
    </div>
  );
}

export function ScoreRing({ score, size = 150 }: { score: number; size?: number }) {
  const R = 62;
  const C = 2 * Math.PI * R;
  const color = score >= 75 ? "#10b981" : score >= 55 ? "#f59e0b" : "#ef4444";
  return (
    <div className="relative" style={{ width: size, height: size }}>
      <svg viewBox="0 0 150 150" width={size} height={size} className="-rotate-90">
        <circle cx="75" cy="75" r={R} fill="none" strokeWidth="13" className="stroke-slate-100 dark:stroke-slate-800" />
        <circle cx="75" cy="75" r={R} fill="none" stroke={color} strokeWidth="13" strokeLinecap="round" strokeDasharray={`${(score / 100) * C} ${C}`} style={{ transition: "stroke-dasharray 1s ease" }} />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <div className="text-3xl font-black" style={{ color }}>{score}</div>
        <div className="text-[11px] font-bold text-slate-500">/ 100</div>
      </div>
    </div>
  );
}

export function WeekBars({ values }: { values: number[] }) {
  const days = ["M", "T", "W", "T", "F", "S", "S"];
  const max = Math.max(1, ...values);
  return (
    <div className="flex items-end gap-2" style={{ height: 120 }}>
      {values.map((v, i) => (
        <div key={i} className="flex flex-1 flex-col items-center gap-1.5">
          <div className="text-[10px] font-bold text-slate-500">{v > 0 ? inrShort(v) : ""}</div>
          <div className="w-full rounded-lg bg-gradient-to-t from-emerald-600 to-emerald-400" style={{ height: `${Math.max(4, (v / max) * 80)}px`, opacity: v ? 1 : 0.2 }} />
          <div className="text-[11px] font-bold text-slate-500">{days[i]}</div>
        </div>
      ))}
    </div>
  );
}
