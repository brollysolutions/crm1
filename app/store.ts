// Workspace storage shared by the CRM and lead-intake endpoints.
import { env } from "cloudflare:workers";
import { type Db, type Row } from "./model";

export async function read(
  s: string,
  includeDirectory = false,
): Promise<Db | null> {
  const db = env.DB!;
  const [meta, records] = await db.batch<Record<string, unknown>>([
    db
      .prepare(
        includeDirectory
          ? "SELECT version,preferences,directory FROM workspaces WHERE scope=?"
          : "SELECT version,preferences FROM workspaces WHERE scope=?",
      )
      .bind(s),
    db.prepare("SELECT data FROM crm_records WHERE scope=?").bind(s),
  ]);
  if (!meta.results.length) return null;
  const row = meta.results[0];
  return {
    ...(includeDirectory && row.directory != null
      ? { directory: JSON.parse(String(row.directory)) }
      : {}),
    version: Number(row.version),
    prefs: JSON.parse(String(row.preferences)),
    rows: records.results.map((r) => JSON.parse(String(r.data))),
  };
}
// A workspace version and per-write token guard every statement of this atomic batch.
// Concurrent requests based on stale data never overwrite the winning command.
export async function write(
  s: string,
  state: Db,
  dirty: Row[],
  employeeChange = false,
) {
  const db = env.DB!,
    token = crypto.randomUUID();
  const queries = [
    state.version === 0
      ? db
          .prepare(
            "INSERT OR IGNORE INTO workspaces(scope,version,write_id,preferences) VALUES(?,1,?,?)",
          )
          .bind(s, token, JSON.stringify(state.prefs))
      : db
          .prepare(
            "UPDATE workspaces SET version=version+1,write_id=?,preferences=? WHERE scope=? AND version=?",
          )
          .bind(token, JSON.stringify(state.prefs), s, state.version),
  ];
  if (employeeChange && state.directory)
    queries.push(
      db
        .prepare(
          "UPDATE workspaces SET directory=? WHERE scope=? AND write_id=?",
        )
        .bind(JSON.stringify(state.directory), s, token),
    );
  for (let i = 0; i < dirty.length; i += 40) {
    queries.push(
      db
        .prepare(
          `INSERT INTO crm_records(scope,id,module,data)
 SELECT ?,json_extract(value,'$.id'),json_extract(value,'$.mod'),value FROM json_each(?)
 WHERE EXISTS(SELECT 1 FROM workspaces WHERE scope=? AND write_id=?)
 ON CONFLICT(scope,id) DO UPDATE SET data=excluded.data`,
        )
        .bind(s, JSON.stringify(dirty.slice(i, i + 40)), s, token),
    );
  }
  const changes = await db.batch(queries);
  return changes[0].meta.changes > 0;
}
