// Password sign-in for the CRM. Passwords are hashed with PBKDF2-SHA256 and a
// random salt; sessions are random tokens of which only a SHA-256 is stored.
import { env } from "cloudflare:workers";

export const COOKIE = "brolly_session";
export const ITERATIONS = 100_000; // the Workers runtime limit for PBKDF2
const SESSION_DAYS = 7;
const MAX_FAILURES = 5;
const LOCK_MINUTES = 15;

export type Account = {
  email: string;
  userId: string;
  name: string | null;
  role: string;
  mustChange: boolean;
};

const b64 = (bytes: ArrayBuffer | Uint8Array) =>
  btoa(String.fromCharCode(...new Uint8Array(bytes)));
const unb64 = (text: string) =>
  Uint8Array.from(atob(text), (c) => c.charCodeAt(0));

export async function hashPassword(
  password: string,
  salt: Uint8Array<ArrayBuffer>,
  iterations = ITERATIONS,
) {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(password),
    "PBKDF2",
    false,
    ["deriveBits"],
  );
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", hash: "SHA-256", salt, iterations },
    key,
    256,
  );
  return b64(bits);
}

// Compares in constant time so response timing reveals nothing about the hash.
function same(a: string, b: string) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

async function sha256(text: string) {
  return b64(
    await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text)),
  );
}

type UserRow = {
  email: string;
  user_id: string;
  name: string | null;
  role: string;
  hash: string;
  salt: string;
  iterations: number;
  must_change: number;
  failed: number;
  locked_until: number | null;
};
const toAccount = (u: UserRow): Account => ({
  email: u.email,
  userId: u.user_id,
  name: u.name,
  role: u.role,
  mustChange: !!u.must_change,
});

// True once any password account exists; from then on every request needs a session.
export async function passwordLoginEnabled() {
  const row = await env
    .DB!.prepare("SELECT 1 AS one FROM auth_users LIMIT 1")
    .first<{ one: number }>()
    .catch(() => null);
  return !!row;
}

export async function signIn(email: string, password: string) {
  const db = env.DB!;
  const address = email.trim().toLowerCase();
  const user = await db
    .prepare("SELECT * FROM auth_users WHERE email=?")
    .bind(address)
    .first<UserRow>();
  const now = Date.now();
  if (user?.locked_until && user.locked_until > now)
    throw Error(
      "Too many attempts. Try again in " +
        Math.ceil((user.locked_until - now) / 60000) +
        " minutes.",
    );
  // Hash even for an unknown email, so both cases take the same time.
  const salt = user ? unb64(user.salt) : new Uint8Array(16);
  const attempt = await hashPassword(
    password,
    salt,
    user?.iterations ?? ITERATIONS,
  );
  if (!user || !same(attempt, user.hash)) {
    if (user) {
      const failed = user.failed + 1;
      await db
        .prepare("UPDATE auth_users SET failed=?, locked_until=? WHERE email=?")
        .bind(
          failed >= MAX_FAILURES ? 0 : failed,
          failed >= MAX_FAILURES ? now + LOCK_MINUTES * 60000 : null,
          address,
        )
        .run();
    }
    throw Error("Email or password is incorrect.");
  }
  const token = b64(crypto.getRandomValues(new Uint8Array(32)));
  const expires = now + SESSION_DAYS * 86400000;
  await db.batch([
    db
      .prepare(
        "UPDATE auth_users SET failed=0, locked_until=NULL WHERE email=?",
      )
      .bind(address),
    db.prepare("DELETE FROM auth_sessions WHERE expires<?").bind(now),
    db
      .prepare(
        "INSERT INTO auth_sessions (token_hash, email, expires) VALUES (?,?,?)",
      )
      .bind(await sha256(token), address, expires),
  ]);
  return { token, account: toAccount(user), maxAge: SESSION_DAYS * 86400 };
}

export function readToken(req: Request) {
  const cookie = req.headers.get("cookie") || "";
  for (const part of cookie.split(";")) {
    const [name, ...value] = part.trim().split("=");
    if (name === COOKIE) return decodeURIComponent(value.join("="));
  }
  return "";
}

export async function currentAccount(req: Request) {
  const token = readToken(req);
  if (!token) return null;
  const user = await env
    .DB!.prepare(
      `SELECT u.* FROM auth_sessions s JOIN auth_users u ON u.email = s.email
       WHERE s.token_hash=? AND s.expires>?`,
    )
    .bind(await sha256(token), Date.now())
    .first<UserRow>();
  return user ? toAccount(user) : null;
}

export async function signOut(req: Request) {
  const token = readToken(req);
  if (token)
    await env
      .DB!.prepare("DELETE FROM auth_sessions WHERE token_hash=?")
      .bind(await sha256(token))
      .run();
}

export async function changePassword(
  account: Account,
  current: string,
  next: string,
) {
  if (next.length < 8) throw Error("Use at least 8 characters.");
  if (next.length > 200) throw Error("Use at most 200 characters.");
  if (next.toLowerCase() === account.email)
    throw Error("Choose a password that is not your email.");
  if (next === current)
    throw Error("Choose a password different from the current one.");
  await signIn(account.email, current).catch(() => {
    throw Error("Your current password is incorrect.");
  });
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const db = env.DB!;
  await db.batch([
    db
      .prepare(
        "UPDATE auth_users SET hash=?, salt=?, iterations=?, must_change=0 WHERE email=?",
      )
      .bind(
        await hashPassword(next, salt),
        b64(salt),
        ITERATIONS,
        account.email,
      ),
    // Every other device signs in again with the new password.
    db.prepare("DELETE FROM auth_sessions WHERE email=?").bind(account.email),
  ]);
  return signIn(account.email, next);
}

export function sessionCookie(req: Request, token: string, maxAge: number) {
  const secure = new URL(req.url).protocol === "https:" ? "; Secure" : "";
  return `${COOKIE}=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${secure}`;
}
