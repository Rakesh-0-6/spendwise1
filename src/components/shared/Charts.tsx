"use client";

import {
  Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, ComposedChart, Line, LineChart,
  Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from "recharts";
import { compactMoney, money, type MonthlyPoint } from "@/lib/finance";

const tooltipStyle = { background: "var(--panel-raised)", border: "1px solid var(--border-strong)", borderRadius: "8px", color: "var(--text)", fontSize: "12px", boxShadow: "var(--shadow-lg)" };

export function CashFlowChart({ data, currency, height = 290 }: { data: MonthlyPoint[]; currency: string; height?: number }) {
  return <div className="chart-wrap" style={{ height }}><ResponsiveContainer width="100%" height="100%"><ComposedChart data={data} margin={{ top: 10, right: 8, bottom: 0, left: -14 }}>
    <defs><linearGradient id="incomeFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#18C78B" stopOpacity={0.25} /><stop offset="100%" stopColor="#18C78B" stopOpacity={0} /></linearGradient><linearGradient id="expenseFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#C6A76A" stopOpacity={0.15} /><stop offset="100%" stopColor="#C6A76A" stopOpacity={0} /></linearGradient></defs>
    <CartesianGrid stroke="var(--chart-grid)" vertical={false} /><XAxis dataKey="month" tick={{ fill: "var(--muted)", fontSize: 11 }} axisLine={false} tickLine={false} /><YAxis tickFormatter={(value) => compactMoney(Number(value), currency)} tick={{ fill: "var(--muted)", fontSize: 10 }} axisLine={false} tickLine={false} />
    <Tooltip contentStyle={tooltipStyle} formatter={(value, name) => [money(Number(value), currency), name === "income" ? "Income" : name === "expenses" ? "Expenses" : "Net cash flow"]} labelStyle={{ color: "var(--text)", marginBottom: 6 }} />
    <Area type="monotone" dataKey="income" stroke="#18C78B" fill="url(#incomeFill)" strokeWidth={2} /><Area type="monotone" dataKey="expenses" stroke="#C6A76A" fill="url(#expenseFill)" strokeWidth={2} /><Line type="monotone" dataKey="net" stroke="#6C9EFF" strokeWidth={1.5} dot={{ r: 3, fill: "#6C9EFF", strokeWidth: 0 }} />
  </ComposedChart></ResponsiveContainer></div>;
}

export function IncomeExpenseBars({ data, currency, height = 280 }: { data: MonthlyPoint[]; currency: string; height?: number }) {
  return <div className="chart-wrap" style={{ height }}><ResponsiveContainer width="100%" height="100%"><BarChart data={data} margin={{ top: 10, right: 8, bottom: 0, left: -14 }} barGap={4}>
    <CartesianGrid stroke="var(--chart-grid)" vertical={false} /><XAxis dataKey="month" tick={{ fill: "var(--muted)", fontSize: 11 }} axisLine={false} tickLine={false} /><YAxis tickFormatter={(value) => compactMoney(Number(value), currency)} tick={{ fill: "var(--muted)", fontSize: 10 }} axisLine={false} tickLine={false} />
    <Tooltip contentStyle={tooltipStyle} formatter={(value, name) => [money(Number(value), currency), name === "income" ? "Income" : "Expenses"]} cursor={{ fill: "var(--hover)" }} />
    <Bar dataKey="income" fill="#18C78B" radius={[3, 3, 0, 0]} maxBarSize={24} /><Bar dataKey="expenses" fill="#C6A76A" radius={[3, 3, 0, 0]} maxBarSize={24} />
  </BarChart></ResponsiveContainer></div>;
}

export function CategoryDonut({ data, currency, height = 260 }: { data: { name: string; value: number; color: string }[]; currency: string; height?: number }) {
  return <div className="donut-layout"><div className="chart-wrap donut-chart" style={{ height }}><ResponsiveContainer width="100%" height="100%"><PieChart><Pie data={data} dataKey="value" nameKey="name" innerRadius="66%" outerRadius="88%" paddingAngle={3} stroke="none">{data.map((entry) => <Cell key={entry.name} fill={entry.color} />)}</Pie><Tooltip contentStyle={tooltipStyle} formatter={(value, name) => [money(Number(value), currency), name]} /></PieChart></ResponsiveContainer><div className="donut-centre"><span>Spent</span><strong>{compactMoney(data.reduce((sum, item) => sum + item.value, 0), currency)}</strong></div></div><div className="donut-legend">{data.slice(0, 6).map((item) => <div key={item.name}><span><i style={{ background: item.color }} />{item.name}</span><strong>{money(item.value, currency)}</strong></div>)}</div></div>;
}

export function BalanceLineChart({ data, currency, mode = "balance", height = 280 }: { data: MonthlyPoint[]; currency: string; mode?: "balance" | "savings"; height?: number }) {
  const color = mode === "balance" ? "#6C9EFF" : "#18C78B";
  return <div className="chart-wrap" style={{ height }}><ResponsiveContainer width="100%" height="100%"><AreaChart data={data} margin={{ top: 12, right: 8, bottom: 0, left: -12 }}>
    <defs><linearGradient id={`${mode}Gradient`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={color} stopOpacity={0.3} /><stop offset="1" stopColor={color} stopOpacity={0} /></linearGradient></defs>
    <CartesianGrid stroke="var(--chart-grid)" vertical={false} /><XAxis dataKey="month" tick={{ fill: "var(--muted)", fontSize: 11 }} axisLine={false} tickLine={false} /><YAxis tickFormatter={(value) => compactMoney(Number(value), currency)} tick={{ fill: "var(--muted)", fontSize: 10 }} axisLine={false} tickLine={false} domain={["auto", "auto"]} />
    <Tooltip contentStyle={tooltipStyle} formatter={(value) => [money(Number(value), currency), mode === "balance" ? "Net balance" : "Retained cash flow"]} /><Area type="monotone" dataKey={mode} stroke={color} strokeWidth={2.2} fill={`url(#${mode}Gradient)`} dot={{ r: 3, fill: color, strokeWidth: 0 }} />
  </AreaChart></ResponsiveContainer></div>;
}

export function CategoryTrendChart({ data, categories, currency, height = 290 }: { data: MonthlyPoint[]; categories: string[]; currency: string; height?: number }) {
  const colors = ["#C6A76A", "#6C9EFF", "#18C78B", "#B28DFF", "#EF6464"];
  return <div className="chart-wrap" style={{ height }}><ResponsiveContainer width="100%" height="100%"><LineChart data={data} margin={{ top: 12, right: 12, bottom: 0, left: -12 }}><CartesianGrid stroke="var(--chart-grid)" vertical={false} /><XAxis dataKey="month" tick={{ fill: "var(--muted)", fontSize: 11 }} axisLine={false} tickLine={false} /><YAxis tickFormatter={(value) => compactMoney(Number(value), currency)} tick={{ fill: "var(--muted)", fontSize: 10 }} axisLine={false} tickLine={false} /><Tooltip contentStyle={tooltipStyle} formatter={(value, name) => [money(Number(value), currency), name]} />{categories.map((category, index) => <Line key={category} type="monotone" dataKey={category} stroke={colors[index % colors.length]} strokeWidth={2} dot={false} />)}</LineChart></ResponsiveContainer></div>;
}

export function BudgetUtilisationChart({ data, currency, height = 280 }: { data: { name: string; spent: number; limit: number }[]; currency: string; height?: number }) {
  return <div className="chart-wrap" style={{ height }}><ResponsiveContainer width="100%" height="100%"><BarChart data={data} margin={{ top: 10, right: 8, bottom: 0, left: -12 }}><CartesianGrid stroke="var(--chart-grid)" vertical={false} /><XAxis dataKey="name" tick={{ fill: "var(--muted)", fontSize: 10 }} axisLine={false} tickLine={false} /><YAxis tickFormatter={(value) => compactMoney(Number(value), currency)} tick={{ fill: "var(--muted)", fontSize: 10 }} axisLine={false} tickLine={false} /><Tooltip contentStyle={tooltipStyle} formatter={(value, name) => [money(Number(value), currency), name === "spent" ? "Spent" : "Allowance"]} cursor={{ fill: "var(--hover)" }} /><Bar dataKey="limit" fill="var(--chart-limit)" radius={[3, 3, 0, 0]} maxBarSize={25} /><Bar dataKey="spent" fill="#C6A76A" radius={[3, 3, 0, 0]} maxBarSize={25} /></BarChart></ResponsiveContainer></div>;
}

export function SpendingTrendBars({ data, currency, height = 260 }: { data: { label: string; amount: number }[]; currency: string; height?: number }) {
  return <div className="chart-wrap" style={{ height }}><ResponsiveContainer width="100%" height="100%"><BarChart data={data} layout="vertical" margin={{ top: 0, right: 12, bottom: 0, left: 12 }}><CartesianGrid stroke="var(--chart-grid)" horizontal={false} /><XAxis type="number" tickFormatter={(value) => compactMoney(Number(value), currency)} tick={{ fill: "var(--muted)", fontSize: 10 }} axisLine={false} tickLine={false} /><YAxis type="category" dataKey="label" width={70} tick={{ fill: "var(--muted)", fontSize: 11 }} axisLine={false} tickLine={false} /><Tooltip contentStyle={tooltipStyle} formatter={(value) => [money(Number(value), currency), "Spending"]} cursor={{ fill: "var(--hover)" }} /><Bar dataKey="amount" fill="#C6A76A" radius={[0, 3, 3, 0]} maxBarSize={18} /></BarChart></ResponsiveContainer></div>;
}
