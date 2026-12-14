import {
  COOKIE,
  currentAccount,
  passwordLoginEnabled,
  sessionCookie,
  signIn,
  signOut,
  changePassword,
} from "../../auth";

export const dynamic = "force-dynamic";
const reply = (data: unknown, status = 200, cookie?: string) =>
  Response.json(data, {
    status,
    headers: {
      "Cache-Control": "private, no-store",
      ...(cookie ? { "Set-Cookie": cookie } : {}),
    },
  });

// Who is signed in, and whether this CRM uses password sign-in at all.
export async function GET(req: Request) {
  const enabled = await passwordLoginEnabled();
  const account = enabled ? await currentAccount(req) : null;
  return reply({
    enabled,
    account: account && {
      email: account.email,
      name: account.name,
      mustChange: account.mustChange,
    },
  });
}

export async function POST(req: Request) {
  if (
    !req.headers.get("content-type")?.startsWith("application/json") ||
    req.headers.get("sec-fetch-site") === "cross-site"
  )
    return reply({ error: "Invalid request." }, 403);
  const body = (await req.json().catch(() => ({}))) as {
    action?: string;
    email?: string;
    password?: string;
    current?: string;
    next?: string;
  };
  try {
    if (body.action === "login") {
      if (!body.email || !body.password)
        return reply({ error: "Enter your email and password." }, 400);
      const s = await signIn(body.email, body.password);
      return reply(
        { mustChange: s.account.mustChange },
        200,
        sessionCookie(req, s.token, s.maxAge),
      );
    }
    if (body.action === "logout") {
      await signOut(req);
      return reply(
        { ok: true },
        200,
        `${COOKIE}=; Path=/; HttpOnly; Max-Age=0`,
      );
    }
    if (body.action === "change") {
      const account = await currentAccount(req);
      if (!account) return reply({ error: "Sign in again." }, 401);
      const s = await changePassword(
        account,
        body.current || "",
        body.next || "",
      );
      return reply({ ok: true }, 200, sessionCookie(req, s.token, s.maxAge));
    }
    return reply({ error: "Unknown action." }, 400);
  } catch (e) {
    return reply({ error: (e as Error).message }, 401);
  }
}
