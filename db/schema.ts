import {
  sqliteTable,
  text,
  integer,
  primaryKey,
} from "drizzle-orm/sqlite-core";

export const workspaces = sqliteTable("workspaces", {
  scope: text("scope").primaryKey(),
  version: integer("version").notNull(),
  writeId: text("write_id").notNull(),
  preferences: text("preferences").notNull(),
  directory: text("directory"),
});

export const records = sqliteTable(
  "crm_records",
  {
    scope: text("scope")
      .notNull()
      .references(() => workspaces.scope),
    id: text("id").notNull(),
    module: text("module").notNull(),
    data: text("data").notNull(),
  },
  (t) => [primaryKey({ columns: [t.scope, t.id] })],
);

// Password sign-in. Passwords are never stored: only a salted PBKDF2-SHA256 hash.
// user_id names the person's own workspace (the administrator's existing one).
export const authUsers = sqliteTable("auth_users", {
  email: text("email").primaryKey(),
  userId: text("user_id").notNull(),
  name: text("name"),
  role: text("role").notNull(),
  hash: text("hash").notNull(),
  salt: text("salt").notNull(),
  iterations: integer("iterations").notNull(),
  mustChange: integer("must_change").notNull().default(0),
  failed: integer("failed").notNull().default(0),
  lockedUntil: integer("locked_until"),
});

// Only a SHA-256 of each session token is stored, so a database copy cannot sign anyone in.
export const authSessions = sqliteTable("auth_sessions", {
  tokenHash: text("token_hash").primaryKey(),
  email: text("email").notNull(),
  expires: integer("expires").notNull(),
});

// Lead-intake rate limit: submissions per key per minute.
export const intakeRate = sqliteTable(
  "intake_rate",
  {
    keyHash: text("key_hash").notNull(),
    minute: integer("minute").notNull(),
    hits: integer("hits").notNull(),
  },
  (t) => [primaryKey({ columns: [t.keyHash, t.minute] })],
);
