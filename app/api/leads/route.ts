// Public lead intake for website forms and the walk-in page. Each request
// carries a lead-capture key; the key decides the workspace and the lead
// source. No sign-in cookie is read or set here.
import { env } from "cloudflare:workers";
import { read, write } from "../../store";
import { execute } from "../../team";
import { matchContact } from "../../model";
import { intakeLead, openCourses, Spam } from "../../intake";
import { sha256Hex } from "../../intake-keys";

export const dynamic = "force-dynamic";
const PER_MINUTE = 30;
const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, X-Intake-Key",
  "Cache-Control": "no-store",
};
const reply = (data: unknown, status = 200) =>
  Response.json(data, { status, headers: cors });

async function findKey(key: string) {
  if (!/^bl_[0-9a-f]{48}$/.test(key)) return null;
  const hash = await sha256Hex(key);
  return env
    .DB!.prepare(
      `SELECT w.scope, w.preferences, json_extract(k.value,'$.source') AS source, json_extract(k.value,'$.name') AS name
       FROM workspaces w, json_each(w.preferences,'$.intake') k
       WHERE json_extract(k.value,'$.hash')=? AND json_extract(k.value,'$.enabled')=1`,
    )
    .bind(hash)
    .first<{
      scope: string;
      preferences: string;
      source: string;
      name: string;
    }>()
    .then((row) => row && { ...row, hash });
}

// Counts submissions per key per minute; old windows are pruned as it goes.
async function allowed(hash: string) {
  const minute = Math.floor(Date.now() / 60000);
  const db = env.DB!;
  const [, row] = await db.batch<{ hits: number }>([
    db.prepare("DELETE FROM intake_rate WHERE minute<?").bind(minute - 5),
    db
      .prepare(
        `INSERT INTO intake_rate(key_hash,minute,hits) VALUES(?,?,1)
         ON CONFLICT(key_hash,minute) DO UPDATE SET hits=hits+1 RETURNING hits`,
      )
      .bind(hash, minute),
  ]);
  return (row.results[0]?.hits ?? 0) <= PER_MINUTE;
}

const keyFrom = (req: Request, body?: Record<string, unknown>) =>
  String(
    body?.key ||
      req.headers.get("x-intake-key") ||
      new URL(req.url).searchParams.get("key") ||
      "",
  ).trim();

export function OPTIONS() {
  return new Response(null, { status: 204, headers: cors });
}

// The organisation name and open courses, for building a form.
export async function GET(req: Request) {
  const key = await findKey(keyFrom(req));
  if (!key) return reply({ error: "This form link is not active." }, 401);
  const data = await read(key.scope);
  if (!data) return reply({ error: "This form link is not active." }, 401);
  return reply({
    org: data.prefs.org,
    source: key.source,
    courses: openCourses(data.rows).map((c) => ({ id: c.id, name: c.name })),
  });
}

export async function POST(req: Request) {
  const type = req.headers.get("content-type") || "";
  let body: Record<string, unknown>;
  try {
    body = type.includes("application/json")
      ? await req.json()
      : Object.fromEntries((await req.formData()).entries());
  } catch {
    return reply({ error: "Send the form as JSON or form data." }, 400);
  }
  if (!body || typeof body !== "object")
    return reply({ error: "Send the form as JSON or form data." }, 400);
  // A plain HTML form can name a page to return to after submitting.
  const back = String(body.redirect || "");
  const done = (data: Record<string, unknown>, status = 200) =>
    /^https?:\/\//.test(back) && status === 200
      ? Response.redirect(back, 303)
      : reply(data, status);

  const key = await findKey(keyFrom(req, body));
  if (!key) return reply({ error: "This form link is not active." }, 401);
  if (!(await allowed(key.hash)))
    return reply(
      { error: "Too many submissions. Try again in a minute." },
      429,
    );

  // A stale workspace version means another change landed first: retry on fresh data.
  for (let attempt = 0; attempt < 3; attempt++) {
    const data = await read(key.scope);
    if (!data) return reply({ error: "This form link is not active." }, 401);
    let lead;
    try {
      lead = intakeLead(body, openCourses(data.rows), key.source);
    } catch (e) {
      // Spam is accepted silently so bots learn nothing.
      if (e instanceof Spam) return done({ ok: true });
      return reply({ error: (e as Error).message }, 422);
    }
    // The same person already waiting as a lead: record the new enquiry on it.
    const existing = matchContact(data.rows, lead, "Leads");
    const action = existing
      ? {
          type: "note",
          id: existing.id,
          note: (
            "Repeat enquiry via " +
            key.source +
            (lead.description ? ": " + lead.description : "")
          ).slice(0, 4000),
        }
      : { type: "save", mod: "Leads", data: lead };
    let result;
    try {
      result = execute(data, action, "Lead capture · " + key.name);
    } catch (e) {
      return reply({ error: (e as Error).message }, 422);
    }
    if (await write(key.scope, data, result.dirty))
      return done({
        ok: true,
        message: "Thank you. We will contact you soon.",
      });
  }
  return reply({ error: "Busy right now. Please submit again." }, 503);
}
