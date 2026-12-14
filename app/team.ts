import { apply } from "./commands";
import { type Db, type Action, now, lower } from "./model";
import { type Member, canEdit, projected } from "./policy";

export function findMember(db: Db, email: string) {
  return db.prefs.members?.find((m) => m.enabled && m.email === lower(email));
}
// Every field that points at another record. Staff may only link records they can see.
const refKeys = [
  "account",
  "contact",
  "link",
  "product",
  "course",
  "guardian",
] as const;
const deny = (): never => {
  throw Error(
    "Your profile does not allow this action or a linked record is outside your access.",
  );
};
export function execute(db: Db, raw: unknown, actor: string, member?: Member) {
  const a = raw as Action;
  const before = member ? projected(db, member) : undefined;
  const old = new Set(db.rows.map((r) => r.id));
  const beforePrefs = db.prefs;
  if (before && member) {
    if (!["save", "note", "convert", "invoice", "pay"].includes(a.type)) deny();
    const current = before.rows.find((r) => r.id === a.id);
    if (!current && (!a.mod || a.id || a.type !== "save")) deny();
    if (current && !canEdit(before, current.mod)) deny();
    if (!current && a.mod && !canEdit(before, a.mod)) deny();
    if (a.data?.owner && a.data.owner !== (current?.owner || member.owner))
      deny();
    if (!current) a.data = { ...a.data, owner: member.owner };
    if (
      !canEdit(before, "Contacts") ||
      !canEdit(before, "Deals") ||
      (a.data?.company && !canEdit(before, "Accounts"))
    )
      a.autoDeal = false;
    // Staff who cannot edit deals still log demos; the stage just stays.
    if (!canEdit(before, "Deals")) a.autoStage = false;
    for (const key of refKeys)
      if (a.data?.[key] && !before.rows.some((r) => r.id === a.data?.[key]))
        deny();
  }
  const result = apply(db, raw);
  if (before && member) {
    for (const row of result.dirty) {
      if (
        !canEdit(before, row.mod) ||
        (old.has(row.id) && !before.rows.some((r) => r.id === row.id)) ||
        !before.prefs.owners.includes(row.owner)
      )
        deny();
      for (const key of refKeys) {
        if (
          row[key] &&
          old.has(row[key]!) &&
          !before.rows.some((r) => r.id === row[key])
        )
          deny();
      }
    }
  }
  const names: Record<string, string> = {
    prefs: "Setup updated",
    directoryOwner: "Assignment owner added",
    employee: a.id ? "Employee updated" : "Employee added",
    save: a.id ? "Record edited" : "Record created",
    note: "Note added",
    invoice: "Invoice created",
    pay: "Payment recorded",
    refund: "Refund recorded",
    intake:
      a.note === "revoke"
        ? "Lead capture key revoked"
        : "Lead capture key created",
    bulk:
      a.note === "delete"
        ? "Records deleted"
        : a.note === "restore"
          ? "Records restored"
          : "Bulk update",
    convert: "Lead converted",
    import: "Excel / CSV import",
  };
  const summary =
    a.type === "employee" || a.type === "directoryOwner"
      ? "Employee ID · " + (a.id || a.employee?.id || "")
      : a.type === "prefs"
        ? Object.keys(a.prefs || {})
            .filter(
              (k) =>
                JSON.stringify(beforePrefs[k as keyof typeof beforePrefs]) !==
                JSON.stringify(db.prefs[k as keyof typeof beforePrefs]),
            )
            .join(", ") || "Settings saved"
        : a.type === "import"
          ? a.mod + " · " + result.message
          : result.dirty
              .slice(0, 3)
              .map((r) => r.mod + " · " + r.name)
              .join(" / ") +
            (result.dirty.length > 3 ? " +" + (result.dirty.length - 3) : "");
  db.prefs.log = [
    {
      time: now(),
      actor,
      action: names[a.type] || "CRM update",
      info: summary.slice(0, 200),
    },
    ...(db.prefs.log || []),
  ].slice(0, 200);
  return result;
}
