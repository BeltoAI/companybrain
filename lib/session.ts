import { cookies } from "next/headers";
import crypto from "crypto";

const COOKIE = "belto_session";
const MAX_AGE = 60 * 60 * 24 * 30; // 30 days

function secret() {
  const s = process.env.AUTH_SECRET;
  if (!s) throw new Error("AUTH_SECRET is not set");
  return s;
}

function sign(value: string) {
  return crypto.createHmac("sha256", secret()).update(value).digest("hex");
}

export function createSessionCookie(userId: string) {
  const payload = `${userId}.${Date.now()}`;
  const sig = sign(payload);
  const token = `${payload}.${sig}`;
  cookies().set(COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: MAX_AGE,
  });
}

export function destroySessionCookie() {
  cookies().set(COOKIE, "", { path: "/", maxAge: 0 });
}

export function readSessionUserId(): string | null {
  const c = cookies().get(COOKIE)?.value;
  if (!c) return null;
  const parts = c.split(".");
  if (parts.length !== 3) return null;
  const [userId, ts, sig] = parts;
  const expected = sign(`${userId}.${ts}`);
  if (sig !== expected) return null;
  return userId;
}
