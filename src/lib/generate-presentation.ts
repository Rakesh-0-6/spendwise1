import { jsPDF } from "jspdf";
import QRCode from "qrcode";

const W = 960;
const H = 540;
const C = {
  bg: "#090B0F", panel: "#11151B", raised: "#191F28", border: "#2A323D",
  white: "#F4F5F7", silver: "#9BA3AE", dim: "#6E7783", gold: "#C6A76A",
  emerald: "#18C78B", blue: "#6C9EFF", red: "#EF6464", purple: "#B28DFF",
};

type Style = "normal" | "bold" | "italic";

function label(doc: jsPDF, value: string, x: number, y: number, size = 12, color = C.white, style: Style = "normal", maxWidth?: number, align: "left" | "right" | "center" = "left") {
  doc.setFont("helvetica", style);
  doc.setFontSize(size);
  doc.setTextColor(color);
  if (maxWidth) {
    const lines = doc.splitTextToSize(value, maxWidth) as string[];
    doc.text(lines, x, y, { maxWidth, align, lineHeightFactor: 1.32 });
    return lines.length * size * 1.32;
  }
  doc.text(value, x, y, { align });
  return size;
}

function box(doc: jsPDF, x: number, y: number, width: number, height: number, fill = C.panel, stroke = C.border, radius = 10) {
  doc.setFillColor(fill);
  doc.setDrawColor(stroke);
  doc.setLineWidth(0.7);
  doc.roundedRect(x, y, width, height, radius, radius, "FD");
}

function line(doc: jsPDF, x1: number, y1: number, x2: number, y2: number, color = C.border, width = 0.7) {
  doc.setDrawColor(color);
  doc.setLineWidth(width);
  doc.line(x1, y1, x2, y2);
}

function slideBase(doc: jsPDF, number: number, kicker: string, title: string, subtitle?: string) {
  if (number > 1) doc.addPage();
  doc.setFillColor(C.bg);
  doc.rect(0, 0, W, H, "F");
  doc.setFillColor(C.gold);
  doc.rect(0, 0, W, 3, "F");
  label(doc, "SPENDWISE  /  PROJECT SUPERVISION", 52, 34, 8.5, C.gold, "bold");
  label(doc, String(number).padStart(2, "0"), 906, 34, 9, C.dim, "normal", undefined, "right");
  label(doc, kicker.toUpperCase(), 52, 68, 9, C.gold, "bold");
  label(doc, title, 52, 105, 28, C.white, "bold", 850);
  if (subtitle) label(doc, subtitle, 52, 130, 11, C.silver, "normal", 840);
  line(doc, 52, 504, 908, 504);
  label(doc, "Understand your money. Make smarter decisions.", 52, 522, 8, C.dim);
  label(doc, "LOCAL-FIRST PERSONAL FINANCE", 908, 522, 8, C.dim, "normal", undefined, "right");
}

function bullet(doc: jsPDF, value: string, x: number, y: number, width: number, color = C.silver, dot = C.gold, size = 11) {
  doc.setFillColor(dot);
  doc.circle(x + 3, y - 3, 2, "F");
  return label(doc, value, x + 14, y, size, color, "normal", width - 14);
}

function cardTitle(doc: jsPDF, title: string, body: string, x: number, y: number, width: number, height: number, accent = C.gold, titleSize = 13, bodySize = 10.5) {
  box(doc, x, y, width, height);
  doc.setFillColor(accent);
  doc.roundedRect(x + 16, y + 16, 25, 3, 1.5, 1.5, "F");
  label(doc, title, x + 16, y + 42, titleSize, C.white, "bold", width - 32);
  label(doc, body, x + 16, y + 63, bodySize, C.silver, "normal", width - 32);
}

function metric(doc: jsPDF, value: string, name: string, x: number, y: number, width: number, accent = C.gold) {
  box(doc, x, y, width, 80);
  label(doc, value, x + 16, y + 36, 24, accent, "bold");
  label(doc, name, x + 16, y + 59, 9.5, C.silver, "normal", width - 32);
}

export async function generateSupervisionPresentation(siteUrl: string): Promise<ArrayBuffer> {
  const doc = new jsPDF({ orientation: "landscape", unit: "pt", format: [W, H], compress: true });
  doc.setProperties({
    title: "SpendWise — Project Supervision Presentation",
    subject: "Personal finance product design, engineering, validation and deployment",
    author: "SpendWise Project Team",
    keywords: "SpendWise, FinTech, supervision, Next.js, personal finance",
    creator: "SpendWise supervision resource generator",
  });
  const reviewDate = new Intl.DateTimeFormat("en-IN", { day: "2-digit", month: "long", year: "numeric" }).format(new Date());

  // 01 — Cover
  slideBase(doc, 1, "Product design · Engineering · Validation", "SpendWise", "A premium, local-first personal finance management ecosystem");
  label(doc, "Understand your money.\nMake smarter decisions.", 52, 205, 35, C.white, "bold", 490);
  label(doc, "Prepared for project supervision", 52, 315, 13, C.gold, "bold");
  label(doc, `Review generated ${reviewDate}`, 52, 340, 10.5, C.silver);
  label(doc, "React · TypeScript · Next.js · Recharts · Drizzle", 52, 380, 10, C.dim);
  box(doc, 610, 155, 298, 238, C.panel, C.border, 14);
  label(doc, "FINANCIAL POSITION", 632, 183, 8, C.gold, "bold");
  label(doc, "Income vs. expenses", 632, 212, 16, C.white, "bold");
  const values = [72, 105, 86, 130, 114, 158, 144, 177];
  values.forEach((value, index) => {
    const x = 637 + index * 30;
    doc.setFillColor(index % 2 ? C.gold : C.emerald);
    doc.roundedRect(x, 345 - value * 0.65, 12, value * 0.65, 3, 3, "F");
  });
  line(doc, 632, 348, 884, 348);
  label(doc, "Shared calculation engine", 632, 374, 10, C.silver);
  label(doc, "LIVE WORKSPACE", 884, 374, 8, C.emerald, "bold", undefined, "right");

  // 02 — Executive brief
  slideBase(doc, 2, "Executive brief", "From prototype to financial ecosystem", "A complete product experience backed by shared state, deterministic calculations and honest boundaries.");
  metric(doc, "13", "application views with consistent navigation", 52, 164, 196);
  metric(doc, "70+", "individually authored sample transactions", 262, 164, 196, C.emerald);
  metric(doc, "v3", "versioned browser workspace with migration", 472, 164, 196, C.blue);
  metric(doc, "7+", "real-data chart and reporting perspectives", 682, 164, 226, C.purple);
  cardTitle(doc, "Product objective", "Make everyday financial behaviour understandable without requiring a bank connection, an account login or financial expertise.", 52, 266, 268, 200, C.gold);
  cardTitle(doc, "Engineering objective", "Centralise every dependent figure so a single transaction change immediately updates balances, budgets, charts, insights and reports.", 346, 266, 268, 200, C.emerald);
  cardTitle(doc, "Experience objective", "Combine luxury minimalism, editorial typography, responsive layouts and purposeful motion without sacrificing usability.", 640, 266, 268, 200, C.blue);

  // 03 — Existing prototype audit
  slideBase(doc, 3, "Discovery & audit", "Preserve the identity. Repair the foundation.", "The deployed Vite prototype was inspected before implementation; its useful patterns informed the upgrade.");
  cardTitle(doc, "Retained strengths", "SpendWise branding and sidebar model\nDashboard, transaction and budget concepts\nLocal-first demonstration approach\nLight/dark theme foundation\nSavings goals and settings direction", 52, 166, 400, 288, C.emerald, 15, 12);
  cardTitle(doc, "Issues identified", "Fixed December 2026 date filtering\nHard-coded analytics comparisons\nDecorative or incomplete controls\nLimited transaction and account fields\nDisconnected statistics and calculations\nMissing planning and obligation modules", 478, 166, 430, 288, C.red, 15, 12);
  label(doc, "Upgrade principle", 52, 477, 9, C.gold, "bold");
  label(doc, "Improve the working product rather than replacing it with an unrelated visual mockup.", 158, 477, 11, C.white);

  // 04 — Information architecture
  slideBase(doc, 4, "Information architecture", "A clear mental model for every workflow", "Thirteen views organised around understanding, action and future planning.");
  cardTitle(doc, "01 · Workspace", "Dashboard\nTransactions\nBudget Planner\nAnalytics & Reports", 52, 164, 256, 218, C.gold, 15, 12);
  cardTitle(doc, "02 · Money management", "Savings Goals\nAccounts & Transfers\nBills & Subscriptions\nDebt & EMI\nEmergency Fund\nFinancial Calendar", 330, 164, 256, 286, C.emerald, 15, 12);
  cardTitle(doc, "03 · Understanding", "Financial Insights\nUpcoming Features\nSettings & Data\nGlobal Search\nNotifications\nHelp & Support", 608, 164, 300, 250, C.blue, 15, 12);
  label(doc, "Shared across all views", 52, 420, 10, C.gold, "bold");
  label(doc, "Responsive sidebar · compact top bar · quick transaction composer · global search · theme control · local profile", 52, 446, 11, C.silver, "normal", 830);

  // 05 — Functional coverage
  slideBase(doc, 5, "Functional coverage", "Every core control has a working outcome", "Create, edit, filter, calculate, export and persist through one shared workspace.");
  const left = [
    ["Transactions", "Income, expense and transfer CRUD; duplication, tags, notes, custom categories and receipt references."],
    ["Import & export", "Validated CSV parsing, duplicate skipping, complete ledger export and JSON backup/restore."],
    ["Accounts", "Opening balances, account-specific history and balanced internal transfers."],
    ["Budgets", "Overall/category limits, monthly/quarterly/yearly periods and carry-forward."],
  ];
  const right = [
    ["Analytics", "Actual-record charts, previous-period comparisons and category movement."],
    ["Planning", "Goal contributions, recurring schedules, debt payments and emergency scenarios."],
    ["Calendar", "Month/week views derived from bills, EMIs, salary patterns, goals and budget resets."],
    ["Personalisation", "Themes, INR formatting, date formats, notification rules and profile preferences."],
  ];
  [left, right].forEach((column, columnIndex) => column.forEach(([title, body], index) => {
    const x = columnIndex ? 492 : 52;
    const y = 164 + index * 77;
    box(doc, x, y, 416, 66);
    label(doc, title, x + 14, y + 22, 11.5, columnIndex ? C.blue : C.gold, "bold");
    label(doc, body, x + 14, y + 39, 9, C.silver, "normal", 388);
  }));

  // 06 — Architecture
  slideBase(doc, 6, "System architecture", "One state. One engine. Many financial views.", "UI components remain separate from calculation and persistence responsibilities.");
  const layers = [
    ["PRESENTATION", "Next.js App Router · React · TypeScript\nReusable pages, forms, modals and charts", C.gold],
    ["SHARED WORKSPACE", "Finance Context · validated actions\nNotifications, preference updates and feedback", C.emerald],
    ["FINANCE ENGINE", "Date ranges · totals · balances · budgets\nGoals · recurrence · debt · CSV · formatting", C.blue],
    ["LOCAL REPOSITORY", "Versioned LocalStorage adapter\nSafe initialisation, migration and error handling", C.purple],
  ];
  layers.forEach(([title, body, color], index) => {
    const x = 52 + index * 218;
    box(doc, x, 178, 194, 178, C.panel, color);
    label(doc, `0${index + 1}`, x + 16, 205, 9, color, "bold");
    label(doc, title, x + 16, 235, 10, color, "bold");
    label(doc, body, x + 16, 265, 10.5, C.white, "normal", 162);
    if (index < 3) label(doc, ">", x + 201, 268, 22, C.dim);
  });
  box(doc, 224, 388, 512, 65, C.raised);
  label(doc, "POSTGRESQL + DRIZZLE", 244, 413, 10, C.emerald, "bold");
  label(doc, "Production health verification · future backend-ready boundary · no cloud sync claimed", 244, 435, 10, C.silver);

  // 07 — Data model
  slideBase(doc, 7, "Workspace data model", "Financial entities with explicit relationships", "The versioned workspace contains records, preferences and extensible category collections.");
  const entities = [
    ["ACCOUNT", "id · type · opening balance", 52, 170, C.blue],
    ["TRANSACTION", "type · amount · category · date\naccount > optional destination\nnotes · tags · receipt · recurring key", 340, 158, C.gold],
    ["BUDGET", "category · limit · period\ncarry-forward preference", 664, 170, C.emerald],
    ["GOAL", "target · deadline · initial savings\ncontribution history", 52, 340, C.purple],
    ["BILL / DEBT", "frequency · next due · reminders\nprincipal · rate · EMI · payments", 340, 340, C.red],
    ["PREFERENCES", "profile · currency · formats\nthresholds · planning inputs", 664, 340, C.blue],
  ];
  entities.forEach(([title, body, x, y, color]) => {
    box(doc, Number(x), Number(y), title === "TRANSACTION" ? 280 : 244, title === "TRANSACTION" ? 142 : 108, C.panel, String(color));
    label(doc, String(title), Number(x) + 15, Number(y) + 26, 10, String(color), "bold");
    label(doc, String(body), Number(x) + 15, Number(y) + 51, 10.5, C.white, "normal", title === "TRANSACTION" ? 250 : 214);
  });
  label(doc, "<->", 299, 230, 13, C.dim);
  label(doc, "<->", 631, 230, 13, C.dim);
  label(doc, "All views consume this single workspace; deleted records no longer participate in calculations.", 52, 480, 10.5, C.silver);

  // 08 — Calculation engine
  slideBase(doc, 8, "Financial calculation engine", "Deterministic, reusable and transfer-safe", "Consistent formulas eliminate disconnected or fabricated financial statistics.");
  const formulas = [
    ["TOTAL INCOME", "Sum of valid income transactions", C.emerald],
    ["TOTAL EXPENSES", "Sum of valid expense transactions", C.red],
    ["NET CASH FLOW", "income - expenses", C.blue],
    ["SAVINGS RATE", "(income - expenses) / income x 100\nwhen income > 0", C.gold],
    ["ACCOUNT BALANCE", "opening + income - expenses\n+/- incoming/outgoing transfers", C.purple],
    ["GOAL PROGRESS", "(initial savings + contributions)\n÷ target × 100", C.emerald],
  ];
  formulas.forEach(([title, formula, color], index) => {
    const x = 52 + (index % 3) * 292;
    const y = 164 + Math.floor(index / 3) * 128;
    box(doc, x, y, 268, 105);
    label(doc, title, x + 15, y + 27, 9, color, "bold");
    label(doc, formula, x + 15, y + 56, 13, C.white, "normal", 238);
  });
  box(doc, 52, 432, 856, 43, C.raised, C.gold);
  label(doc, "TRANSFER RULE  ·  source - amount  +  destination + amount  =  combined balance unchanged; income and expenses unchanged", 68, 459, 10.5, C.gold, "bold");

  // 09 — Transactions & accounts
  slideBase(doc, 9, "Core workflow", "Transaction to everywhere—in one action", "Validation and duplicate safeguards protect the ledger while all dependent views update immediately.");
  const steps = [
    ["01", "INPUT", "Type, amount, category, date, method, account, notes, tags and receipt reference."],
    ["02", "VALIDATE", "Positive decimal amount, valid account and distinct transfer destination; duplicate warning."],
    ["03", "PERSIST", "One versioned workspace update through the shared provider and local repository."],
    ["04", "RECALCULATE", "Balances, budgets, analytics, goals context, notifications and exports read new state."],
  ];
  steps.forEach(([number, title, body], index) => {
    const x = 52 + index * 218;
    box(doc, x, 170, 194, 204);
    label(doc, number, x + 15, 199, 18, index === 3 ? C.emerald : C.gold, "bold");
    label(doc, title, x + 15, 230, 10, C.white, "bold");
    label(doc, body, x + 15, 257, 10, C.silver, "normal", 164);
  });
  cardTitle(doc, "Import integrity", "CSV rows are parsed with quoted-cell support. Invalid rows are reported; duplicate fingerprints and recurring keys are skipped.", 52, 400, 416, 76, C.blue, 11, 9.5);
  cardTitle(doc, "Account integrity", "Accounts with ledger history cannot be deleted. At least one account must remain in an active workspace.", 492, 400, 416, 76, C.emerald, 11, 9.5);

  // 10 — Analytics & reports
  slideBase(doc, 10, "Budgets, analytics & reporting", "From raw records to explainable decisions", "Recharts visualisations and exports use the same inclusive date ranges and valid records.");
  const chartData = [38, 67, 48, 92, 74, 110, 86, 126, 101];
  box(doc, 52, 165, 430, 260);
  label(doc, "REAL-DATA CHART FAMILY", 70, 192, 9, C.gold, "bold");
  chartData.forEach((value, index) => {
    doc.setFillColor(index % 3 === 0 ? C.emerald : C.gold);
    doc.roundedRect(76 + index * 40, 384 - value * 1.35, 18, value * 1.35, 3, 3, "F");
  });
  line(doc, 70, 387, 458, 387);
  cardTitle(doc, "Seven analytical perspectives", "Income vs expenses · monthly cash flow · category distribution · spending rhythm · category trends · budget utilisation · balance and savings history", 508, 165, 400, 118, C.blue, 13, 10);
  cardTitle(doc, "Budget intelligence", "50/75/90/100% defaults plus custom checkpoints. Optional previous-period carry-forward uses exact calendar ranges.", 508, 299, 400, 90, C.gold, 13, 10);
  cardTitle(doc, "Portable outputs", "Monthly, yearly and custom-range reports. Real CSV, PDF and print generation—no simulated download.", 508, 405, 400, 70, C.emerald, 12, 9.5);

  // 11 — Planning modules
  slideBase(doc, 11, "Planning & obligations", "A deeper operating system for personal money", "Specialist modules handle different financial behaviours rather than repeating static cards.");
  const modules = [
    ["SAVINGS GOALS", "Targets, deadlines, existing savings, contribution history, weekly/monthly requirements and recent pace.", C.emerald],
    ["RECURRING BILLS", "Daily/weekly/monthly/yearly schedules, reminders, pause/resume and unique occurrence posting.", C.gold],
    ["DEBT & EMI", "Lender-reported fields, payment history and a reducing-balance simulator with extra-payment scenarios.", C.red],
    ["EMERGENCY FUND", "Three-, six- and twelve-month scenarios, adjustable contribution timeline and recorded essential average.", C.blue],
    ["FINANCIAL CALENDAR", "Month/week agenda for bills, EMIs, inferred salary, goal deadlines and monthly budget resets.", C.purple],
    ["FINANCIAL INSIGHTS", "Deterministic comparisons, category drivers, recurring load, goal pace and unusual-spending review prompts.", C.emerald],
  ];
  modules.forEach(([title, body, color], index) => {
    const x = 52 + (index % 2) * 440;
    const y = 160 + Math.floor(index / 2) * 105;
    box(doc, x, y, 416, 91);
    label(doc, title, x + 15, y + 24, 9.5, color, "bold");
    label(doc, body, x + 15, y + 48, 10, C.silver, "normal", 386);
  });

  // 12 — Insight methodology
  slideBase(doc, 12, "Insight methodology", "Transparent observations—not invented intelligence", "The live insight layer is deterministic. AI remains clearly separated in the future expansion hub.");
  cardTitle(doc, "Comparative rules", "Current vs previous calendar month\nIncome and expense percentage change\nDaily spending pace\nRecurring commitments as monthly equivalents", 52, 166, 268, 224, C.blue, 14, 11);
  cardTitle(doc, "Unusual-spending prompt", "Requires at least two earlier category records.\n\nFlags amounts above the category mean by both two standard deviations and 75% of the mean, with amount > INR 1,000.", 346, 166, 268, 254, C.gold, 14, 11);
  cardTitle(doc, "Interpretation boundary", "A review prompt is not fraud detection.\nA high category is not inherently harmful.\nMissing records affect averages.\nUsers inspect context before acting.", 640, 166, 268, 224, C.red, 14, 11);
  box(doc, 52, 442, 856, 34, C.raised, C.blue);
  label(doc, "FUTURE AI RULE  ·  validated functions calculate; AI may explain results but must never invent financial figures or guarantee advice.", 68, 464, 10, C.blue, "bold");

  // 13 — Experience system
  slideBase(doc, 13, "Experience & interface", "Luxury minimalism with operational clarity", "A premium visual system adapts across desktop, tablet and mobile without hiding essential workflows.");
  cardTitle(doc, "Visual language", "Obsidian Black and Deep Charcoal\nChampagne Gold for premium emphasis\nEmerald for positive activity\nMuted Red for negative activity\nManrope · Inter · IBM Plex Mono", 52, 164, 256, 234, C.gold, 14, 11);
  cardTitle(doc, "Motion system", "Masked headline entrances\nScroll-linked dashboard transformation\nLayered account composition\nStaggered financial visual entrance\nReduced-motion alternatives", 330, 164, 256, 234, C.purple, 14, 11);
  cardTitle(doc, "Usability system", "Collapsible navigation and tooltips\nKeyboard-searchable command palette\nFocus-managed accessible modals\nLoading, empty, error and success states\nResponsive tables and mobile forms", 608, 164, 300, 234, C.emerald, 14, 11);
  label(doc, "Design constraint", 52, 434, 9, C.gold, "bold");
  label(doc, "Fine borders, restrained radii, selective glass and subtle grain support the data—never compete with it.", 52, 460, 11, C.silver);

  // 14 — Privacy & boundaries
  slideBase(doc, 14, "Privacy, security & product honesty", "Trust is a feature, not a disclaimer", "The interface explicitly distinguishes working functionality, educational estimates and future possibilities.");
  const safeguards = [
    ["LOCAL DATA", "Financial records remain in browser LocalStorage unless the user exports them. It is demonstration storage, not secure cloud storage."],
    ["NO CREDENTIALS", "No bank login, card PIN or sensitive authentication data is requested. Accounts are manually tracked."],
    ["NO FALSE AUTHORITY", "Debt calculations are hypothetical; emergency targets are educational; manual savings are not bank-verified balances."],
    ["NO SIMULATED SERVICES", "No fake AI, bank integration, cloud synchronisation, professional booking or investment recommendation is presented as operational."],
  ];
  safeguards.forEach(([title, body], index) => {
    const x = index % 2 ? 492 : 52;
    const y = 164 + Math.floor(index / 2) * 146;
    cardTitle(doc, title, body, x, y, 416, 124, index === 3 ? C.gold : C.emerald, 12, 10.5);
  });
  label(doc, "Data portability: full JSON backup/restore · complete CSV ledger · user-confirmed destructive actions", 52, 474, 10.5, C.silver);

  // 15 — Verification & deployment
  slideBase(doc, 15, "Verification & delivery", "Validated for production deployment", "The completed application passed static checks, production compilation and runtime health verification.");
  const validations = [
    ["01", "ROUTE TYPE GENERATION", "next typegen · passed"],
    ["02", "TYPESCRIPT", "tsc --noEmit · passed"],
    ["03", "PRODUCTION BUILD", "next build · all application views generated"],
    ["04", "RUNTIME HEALTH", "production preview + /api/health · passed"],
  ];
  validations.forEach(([number, title, body], index) => {
    const y = 158 + index * 65;
    box(doc, 52, y, 416, 53);
    label(doc, number, 66, y + 32, 13, C.emerald, "bold");
    label(doc, title, 104, y + 23, 9, C.white, "bold");
    label(doc, body, 104, y + 40, 9, C.silver);
  });
  cardTitle(doc, "Render deployment path", "GitHub repository\nRender PostgreSQL · Internal Database URL\nNode Web Service · same region\nBuild: npm ci && npm run build\nStart: npm run start\nHealth check: /api/health", 508, 158, 400, 246, C.blue, 14, 11);
  label(doc, "Runtime environment", 508, 433, 9, C.gold, "bold");
  label(doc, "DATABASE_URL · NODE_VERSION=22.14.0 · optional NEXT_PUBLIC_APP_URL for the final public QR destination", 508, 455, 9.5, C.silver, "normal", 400);

  // 16 — Roadmap & evaluation
  slideBase(doc, 16, "Evaluation & future expansion", "A complete prototype with deliberate boundaries", "Future concepts are documented with scope and safeguards rather than presented as finished features.");
  cardTitle(doc, "Delivered now", "Functional finance workflows\nShared calculation engine\nResponsive premium interface\nReal exports and backups\nWorking local persistence\nProduction deployment foundation", 52, 164, 268, 258, C.emerald, 14, 11);
  cardTitle(doc, "Future intelligence", "Smart Financial Insights\nSmart Savings Coach + What-If\nEducational Investment Coach\nAI Financial Assistant\nAdvanced categorisation and forecasting", 346, 164, 268, 258, C.blue, 14, 11);
  cardTitle(doc, "Future connected services", "Real bank integrations\nSecure cloud synchronisation\nHuman financial professionals\nFamily budgeting · multi-currency\nTax, wealth and literacy expansions", 640, 164, 268, 258, C.purple, 14, 11);
  box(doc, 52, 445, 856, 31, C.raised, C.gold);
  label(doc, "DELIVERY PRINCIPLE  ·  no invented release dates; features move into the working product only when genuinely implemented.", 68, 466, 10, C.gold, "bold");

  // 17 — QR access
  slideBase(doc, 17, "Live product access", "Scan. Open. Explore SpendWise.", "Use the QR code to open the website directly—no URL typing required.");
  label(doc, "SpendWise", 52, 198, 36, C.white, "bold");
  label(doc, "A complete personal finance workspace for transactions, budgets, analytics, planning and reports.", 52, 235, 13, C.silver, "normal", 475);
  bullet(doc, "Open your phone camera or QR scanner.", 52, 302, 450, C.silver, C.gold, 12);
  bullet(doc, "Point it at the code and tap the detected link.", 52, 340, 450, C.silver, C.gold, 12);
  bullet(doc, "Explore the labelled sample workspace or add your own records.", 52, 378, 470, C.silver, C.gold, 12);
  label(doc, siteUrl, 52, 442, 10, C.blue, "normal", 510);
  doc.setFillColor("#FFFFFF");
  doc.roundedRect(650, 150, 228, 268, 14, 14, "F");
  const qr = await QRCode.toDataURL(siteUrl, {
    width: 768,
    margin: 2,
    errorCorrectionLevel: "H",
    color: { dark: C.bg, light: "#FFFFFF" },
  });
  doc.addImage(qr, "PNG", 666, 166, 196, 196);
  label(doc, "SCAN TO OPEN", 764, 390, 10, C.bg, "bold", undefined, "center");
  label(doc, "Direct website access", 764, 406, 8, C.dim, "normal", undefined, "center");
  label(doc, "Thank you  ·  Questions & supervision discussion", 52, 482, 10, C.gold, "bold");

  return doc.output("arraybuffer");
}
