import { notFound } from "next/navigation";
import SpendWiseApp, { type Section } from "@/components/layout/SpendWiseApp";

const sections: Section[] = ["transactions", "budgets", "analytics", "goals", "accounts", "bills", "debt", "emergency", "calendar", "insights", "upcoming", "settings"];

export function generateStaticParams() {
  return sections.map((section) => ({ section }));
}

export const dynamicParams = false;

export default async function FinanceSectionPage({ params }: { params: Promise<{ section: string }> }) {
  const { section } = await params;
  if (!sections.includes(section as Section)) notFound();
  return <SpendWiseApp section={section as Section} />;
}
