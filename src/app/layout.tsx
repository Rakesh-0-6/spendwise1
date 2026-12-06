import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { FinanceProvider } from "@/context/FinanceContext";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "SpendWise — Understand your money", template: "%s · SpendWise" },
  description: "A premium, local-first personal finance workspace for transactions, budgets, analytics, savings goals, accounts, bills, debt, and financial planning.",
  applicationName: "SpendWise",
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#090B0F" };

export default function RootLayout({ children }: { children: ReactNode }) {
  return <html lang="en" data-theme="dark" suppressHydrationWarning><body><FinanceProvider>{children}</FinanceProvider></body></html>;
}
