import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { users, sessions, accounts, categories } from "@/db/schema";
import { eq } from "drizzle-orm";
import { hashPassword, verifyPassword, createSession, destroySession, getSessionTokenFromHeader, getUserByToken, sanitizeEmail, validateEmail, rateLimitOk } from "@/lib/auth";
import { DEFAULT_CATEGORIES } from "@/lib/finance";

const DEFAULT_ACCOUNTS = [
  { name: "Cash Wallet", type: "cash", icon: "💵", color: "#22c55e", balance: "0" },
  { name: "Savings Account", type: "savings", icon: "🏦", color: "#0ea5e9", balance: "0" },
  { name: "UPI Wallet", type: "wallet", icon: "📱", color: "#8b5cf6", balance: "0" },
];

async function seedForUser(userId: string) {
  await db.insert(accounts).values(DEFAULT_ACCOUNTS.map((a) => ({ userId, ...a })));
  await db.insert(categories).values(DEFAULT_CATEGORIES.map((c) => ({ userId, name: c.name, kind: c.kind, icon: c.icon, color: c.color, isDefault: true })));
}

export async function GET(req: NextRequest) {
  const token = getSessionTokenFromHeader(req);
  const user = await getUserByToken(token);
  if (!user) return NextResponse.json({ user: null });
  return NextResponse.json({ user });
}

export async function POST(req: NextRequest) {
  const url = new URL(req.url);
  const action = url.searchParams.get("action") ?? "login";
  const ip = req.headers.get("x-forwarded-for") ?? "anon";
  if (!(await rateLimitOk(`auth:${ip}`, 30, 60000))) {
    return NextResponse.json({ error: "Too many attempts. Try again in a minute." }, { status: 429 });
  }
  try {
    const body = await req.json().catch(() => ({}));

    if (action === "logout") {
      await destroySession();
      return NextResponse.json({ ok: true });
    }

    if (action === "register") {
      const name = String(body.name ?? "").trim().slice(0, 80);
      const email = sanitizeEmail(String(body.email ?? ""));
      const password = String(body.password ?? "");
      if (!name) return NextResponse.json({ error: "Please enter your name." }, { status: 400 });
      if (!validateEmail(email)) return NextResponse.json({ error: "Please enter a valid email." }, { status: 400 });
      if (password.length < 6) return NextResponse.json({ error: "Password must be at least 6 characters." }, { status: 400 });
      const existing = await db.select().from(users).where(eq(users.email, email)).limit(1);
      if (existing.length) return NextResponse.json({ error: "An account with this email already exists. Please log in." }, { status: 400 });
      const passwordHash = await hashPassword(password);
      const inserted = await db.insert(users).values({ name, email, passwordHash, currency: "INR" }).returning({ id: users.id, name: users.name, email: users.email });
      const u = inserted[0];
      await seedForUser(u.id);
      await createSession(u.id);
      const user = await getUserByToken(getSessionTokenFromHeader(req) ?? (await req.cookies?.get?.("spendwise_session")?.value as string | undefined));
      // fetch fresh via token cookie set? simpler: build response user
      const res = NextResponse.json({ user: { id: u.id, name: u.name, email: u.email, currency: "INR" } });
      // createSession already set cookie on response? It sets via cookies() — Next handles. Also ensure token cookie readable: sessions created.
      void user;
      return res;
    }

    if (action === "login") {
      const email = sanitizeEmail(String(body.email ?? ""));
      const password = String(body.password ?? "");
      if (!validateEmail(email) || !password) return NextResponse.json({ error: "Enter a valid email and password." }, { status: 400 });
      const rows = await db.select().from(users).where(eq(users.email, email)).limit(1);
      if (!rows.length) return NextResponse.json({ error: "No account found for this email. Please register." }, { status: 400 });
      const ok = await verifyPassword(password, rows[0].passwordHash);
      if (!ok) return NextResponse.json({ error: "Incorrect password. Please try again." }, { status: 400 });
      await createSession(rows[0].id);
      return NextResponse.json({ user: { id: rows[0].id, name: rows[0].name, email: rows[0].email, currency: rows[0].currency ?? "INR" } });
    }

    if (action === "update-profile") {
      const token = getSessionTokenFromHeader(req);
      const me = await getUserByToken(token);
      if (!me) return NextResponse.json({ error: "Not authenticated." }, { status: 401 });
      const name = String(body.name ?? "").trim().slice(0, 80);
      const prefs = body.notificationPrefs as Record<string, boolean> | undefined;
      const emergencyTarget = body.emergencyTarget !== undefined ? String(body.emergencyTarget) : undefined;
      const patch: Record<string, unknown> = {};
      if (name) patch.name = name;
      if (prefs) patch.notificationPrefs = prefs;
      if (emergencyTarget !== undefined && isFinite(Number(emergencyTarget))) patch.emergencyTarget = emergencyTarget;
      if (Object.keys(patch).length) await db.update(users).set(patch).where(eq(users.id, me.id));
      return NextResponse.json({ ok: true });
    }

    return NextResponse.json({ error: "Unknown action." }, { status: 400 });
  } catch (e) {
    console.error("auth error", e);
    return NextResponse.json({ error: "Something went wrong. Please try again." }, { status: 500 });
  }
}

export async function DELETE() {
  await destroySession();
  // cleanup expired sessions opportunistically
  try {
    const { lt } = await import("drizzle-orm");
    await db.delete(sessions).where(lt(sessions.expiresAt, new Date()));
  } catch {}
  return NextResponse.json({ ok: true });
}
