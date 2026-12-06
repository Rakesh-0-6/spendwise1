import { cookies } from "next/headers";
import { scrypt, randomBytes, timingSafeEqual } from "crypto";
import { promisify } from "util";
import { db } from "@/db";
import { sessions, users } from "@/db/schema";
import { eq, and, gt } from "drizzle-orm";

const scryptAsync = promisify(scrypt);
const SESSION_COOKIE = "spendwise_session";
const SESSION_DAYS = 30;

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16).toString("hex");
  const buf = (await scryptAsync(password, salt, 64)) as Buffer;
  return `${salt}:${buf.toString("hex")}`;
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  try {
    const [salt, hash] = stored.split(":");
    if (!salt || !hash) return false;
    const buf = (await scryptAsync(password, salt, 64)) as Buffer;
    const hashBuf = Buffer.from(hash, "hex");
    if (buf.length !== hashBuf.length) return false;
    return timingSafeEqual(buf, hashBuf);
  } catch {
    return false;
  }
}

export function newToken(): string {
  return randomBytes(32).toString("hex");
}

export async function createSession(userId: string): Promise<string> {
  const token = newToken();
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 24 * 3600 * 1000);
  await db.insert(sessions).values({ userId, token, expiresAt });
  const jar = await cookies();
  jar.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires: expiresAt,
  });
  return token;
}

export async function destroySession(): Promise<void> {
  try {
    const jar = await cookies();
    const token = jar.get(SESSION_COOKIE)?.value;
    if (token) await db.delete(sessions).where(eq(sessions.token, token));
    jar.set(SESSION_COOKIE, "", { path: "/", maxAge: 0 });
  } catch {
    /* noop */
  }
}

export function getSessionTokenFromHeader(req: Request): string | null {
  const cookie = req.headers.get("cookie") ?? "";
  const m = cookie.match(/spendwise_session=([^;]+)/);
  return m ? decodeURIComponent(m[1]) : null;
}

export async function getUserByToken(token: string | null | undefined) {
  if (!token) return null;
  const rows = await db
    .select({ user: users, expiresAt: sessions.expiresAt, sessionId: sessions.id })
    .from(sessions)
    .innerJoin(users, eq(users.id, sessions.userId))
    .where(and(eq(sessions.token, token), gt(sessions.expiresAt, new Date())));
  if (!rows.length) return null;
  const { user } = rows[0];
  return { id: user.id, name: user.name, email: user.email, currency: user.currency ?? "INR", theme: user.theme ?? "system", notificationPrefs: user.notificationPrefs as Record<string, boolean>, emergencyTarget: user.emergencyTarget ?? "0", createdAt: user.createdAt };
}

export async function requireUser(req: Request) {
  const token = getSessionTokenFromHeader(req);
  const user = await getUserByToken(token);
  return user;
}

export function sanitizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function validateEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

export async function rateLimitOk(key: string, limit = 30, windowMs = 60000): Promise<boolean> {
  const g = globalThis as unknown as { __sw_rl?: Map<string, number[]> };
  if (!g.__sw_rl) g.__sw_rl = new Map();
  const now = Date.now();
  const arr = (g.__sw_rl.get(key) ?? []).filter((t) => now - t < windowMs);
  if (arr.length >= limit) return false;
  arr.push(now);
  g.__sw_rl.set(key, arr);
  return true;
}
