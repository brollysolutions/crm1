import { loadRoster } from "../../staff-source";
import { env } from "cloudflare:workers";
import { getChatGPTUser } from "../../chatgpt-auth";
import { currentAccount, passwordLoginEnabled } from "../../auth";
import { initialize } from "../../seed";
import { execute, findMember } from "../../team";
import { projected } from "../../policy";
import { read, write } from "../../store";
import { newIntakeKey, sha256Hex } from "../../intake-keys";

export const dynamic = "force-dynamic";
const out = (data: unknown, status = 200) =>
  Response.json(data, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
async function identify(req: Request) {
  // Once password accounts exist, a CRM session is required for every request.
  // Without them the CRM keeps its hosted (ChatGPT) or local development identity.
  let identity: { userId: string; email: string; fullName?: string | null };
  if (await passwordLoginEnabled()) {
    const account = await currentAccount(req);
    if (!account || account.mustChange) return null;
    identity = {
      userId: account.userId,
      email: account.email,
      fullName: account.name,
    };
  } else {
    const hosted =
      (await getChatGPTUser()) ||
      (process.env.NODE_ENV === "development"
        ? { userId: "development", email: "local@example.test" }
        : null);
    if (!hosted) return null;
    identity = hosted;
  }
  const email = identity.email.toLowerCase().trim();
  const url = new URL(req.url);
  let group = url.searchParams.get("team") || "";
  const matches = await env
    .DB!.prepare(
      `SELECT w.scope, json_extract(w.preferences,'$.teamId') AS teamKey, json_extract(w.preferences,'$.org') AS org, json_extract(m.value,'$.owner') AS owner
 FROM workspaces w, json_each(w.preferences,'$.members') m
 WHERE json_extract(m.value,'$.email')=? AND json_extract(m.value,'$.enabled')=1`,
    )
    .bind(email)
    .all<{ scope: string; teamKey: string; org: string; owner: string }>();
  const teams = matches.results.map((m) => ({
    key: m.teamKey,
    org: m.org,
    owner: m.owner,
    demo: m.scope.endsWith(":demo"),
  }));
  if (
    req.method === "GET" &&
    !group &&
    url.searchParams.get("welcome") === "1"
  ) {
    const live = teams.filter((t) => !t.demo);
    const options = live.length ? live : teams;
    if (options.length === 1) group = options[0].key;
  }
  const allowed = matches.results.find((x) => x.teamKey === group);
  const scope = group
    ? allowed?.scope
    : identity.userId +
      ":" +
      (url.searchParams.get("space") === "live" ? "live" : "demo");
  return {
    scope,
    group,
    email,
    teams,
    displayName:
      "fullName" in identity ? identity.fullName?.trim() || email : "",
  };
}
export async function GET(req: Request) {
  const auth = await identify(req);
  if (!auth) return out({ error: "Sign in required." }, 401);
  const { scope: s, group, email, teams } = auth;
  if (!s) return out({ error: "Workspace unavailable." }, 403);
  const isAdminLive = !group && s.endsWith(":live");
  let data = await read(s, isAdminLive);
  if (!data && !group) {
    const start = initialize(s.endsWith(":demo"));
    // Each signed-in person's separate workspace starts under their own name.
    if (auth.displayName) {
      const name = auth.displayName.slice(0, 200);
      const initial = start.prefs.me;
      const owner = start.prefs.owners.slice(1).includes(name)
        ? email.slice(0, 200)
        : name;
      start.prefs.me = owner;
      start.prefs.owners[0] = owner;
      for (const row of start.rows)
        if (row.owner === initial) row.owner = owner;
    }
    await write(s, start, start.rows);
    data = await read(s, isAdminLive);
  }
  if (!data) return out({ error: "Workspace unavailable." }, 403);
  if (isAdminLive && data.directory === undefined) {
    const people = await loadRoster(env.BROLLY_STAFF_V1, s, email, group);
    if (people) {
      // Compare-and-set protects edits and repeated opens, including concurrent tabs.
      await env
        .DB!.prepare(
          "UPDATE workspaces SET directory=?, version=version+1 WHERE scope=? AND directory IS NULL",
        )
        .bind(JSON.stringify(people), s)
        .run();
      data = await read(s, true);
      if (!data?.directory)
        return out({ error: "Unable to load the employee directory." }, 503);
    } else data.directory = [];
  }
  if (group) {
    const member = findMember(data, email);
    if (!member || data.prefs.teamId !== group)
      return out({ error: "Membership inactive." }, 403);
    data = projected(data, member);
  }
  return out({ ...data, teams, identity: email, workspaceKey: group });
}
export async function POST(req: Request) {
  const auth = await identify(req);
  if (!auth) return out({ error: "Sign in required." }, 401);
  const { scope: s, group, email, teams } = auth;
  if (
    !s ||
    !req.headers.get("content-type")?.startsWith("application/json") ||
    req.headers.get("sec-fetch-site") === "cross-site"
  )
    return out({ error: "Invalid request or membership." }, 403);
  const isAdminLive = !group && s.endsWith(":live");
  const data = await read(s, isAdminLive);
  if (data && isAdminLive && !data.directory) data.directory = [];
  const conflict = () =>
    out(
      {
        error:
          "This workspace changed in another tab. Review the latest records and retry.",
      },
      409,
    );
  const body = (await req.json()) as { version: number; action: unknown };
  // A new lead-capture key is generated here and returned once; the command
  // stores only its SHA-256. A client cannot supply its own hash.
  let secret: string | undefined;
  const act = body.action as {
    type?: string;
    note?: string;
    secretHash?: string;
  } | null;
  if (act && typeof act === "object") {
    delete act.secretHash;
    if (act.type === "intake" && act.note !== "revoke") {
      secret = newIntakeKey();
      act.secretHash = await sha256Hex(secret);
    }
  }
  if (!data || data.version !== body.version) return conflict();
  const member = group ? findMember(data, email) : undefined;
  if (group && (!member || data.prefs.teamId !== group))
    return out({ error: "Membership inactive." }, 403);
  let result;
  try {
    result = execute(data, body.action, email, member);
    if (data.prefs.members?.some((m) => m.email === email) && !member)
      throw Error("The administrator already has full access.");
  } catch (e) {
    return out({ error: (e as Error).message }, 422);
  }
  const employeeChange =
    isAdminLive && (body.action as { type?: string })?.type === "employee";
  if (!(await write(s, data, result.dirty, employeeChange))) return conflict();
  if (member) {
    const safe = projected(data, member);
    return out({
      id: result.id,
      message: result.message,
      snapshot: {
        ...safe,
        workspaceKey: group,
        identity: email,
        teams,
        version: data.version + 1,
      },
    });
  }
  return out({
    ...result,
    ...(secret ? { secret } : {}),
    version: data.version + 1,
    prefs: data.prefs,
    ...(employeeChange ? { directory: data.directory } : {}),
  });
}
