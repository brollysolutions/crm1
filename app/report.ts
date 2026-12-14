// Daily manager report. Every metric is counted per record, each record lands
// in exactly one group, so group rows always add up to the total row.
import { type Row, type Prefs, lower, open, pipelineOf, today } from "./model";

export const metricKeys = [
  "leads",
  "interests",
  "demosBooked",
  "demosAttended",
  "noShows",
  "enrollments",
  "nextBatch",
  "overdue",
  "orders",
  "gross",
  "refunds",
  "net",
] as const;
export type Metric = (typeof metricKeys)[number];
export type Counts = Record<Metric, number>;

export const metricInfo: Record<
  Metric,
  { label: string; money?: boolean; counts: string; date: string }
> = {
  leads: {
    label: "Unique leads",
    counts: "Leads created, one per person (same name plus phone or email)",
    date: "Created",
  },
  interests: {
    label: "Course interests",
    counts: "Course-pipeline deals opened",
    date: "Created",
  },
  demosBooked: {
    label: "Demos booked",
    counts: "Meetings of type Demo scheduled in the period, any status",
    date: "Meeting date",
  },
  demosAttended: {
    label: "Demos attended",
    counts: "Demo meetings marked Completed",
    date: "Meeting date",
  },
  noShows: {
    label: "No-shows",
    counts: "Demo meetings marked No-show",
    date: "Meeting date",
  },
  enrollments: {
    label: "Enrollments",
    counts: "Enrollments not Dropped, one per learner per batch",
    date: "Enrollment date",
  },
  nextBatch: {
    label: "Expected joins",
    counts:
      "Open course deals at Follow-up whose batch starts after the period",
    date: "As of the period end",
  },
  overdue: {
    label: "Overdue follow-ups",
    counts: "Open tasks due before today",
    date: "As of today",
  },
  orders: {
    label: "Product orders",
    counts: "Invoices for a catalogue product",
    date: "Created",
  },
  gross: {
    label: "Collections (gross)",
    money: true,
    counts: "Payments recorded on enrollments and invoices",
    date: "Payment time",
  },
  refunds: {
    label: "Refunds",
    money: true,
    counts: "Refunds recorded on enrollments and invoices",
    date: "Refund time",
  },
  net: {
    label: "Collections (net)",
    money: true,
    counts: "Gross collections minus refunds",
    date: "Payment time",
  },
};

export const empty = (): Counts =>
  Object.fromEntries(metricKeys.map((k) => [k, 0])) as Counts;

const refs = ["link", "course", "product", "contact", "account"] as const;
const inRange = (d: string | undefined, start: string, end: string) =>
  !!d && d.slice(0, 10) >= start && d.slice(0, 10) <= end;

// Group a record by "owner", "source" or a custom field label (such as Brand).
// A value missing on the record is looked up on the records it links to:
// an enrollment takes its course's brand, a payment its enrollment's owner.
export function groupOf(r: Row, by: string, byId: Map<string, Row>) {
  const read = (x: Row) =>
    by === "owner"
      ? x.owner
      : by === "source"
        ? x.source
        : x.custom?.[by]?.trim();
  if (by === "owner") return r.owner;
  let level: Row[] = [r];
  const seen = new Set<string>();
  for (let depth = 0; depth < 3 && level.length; depth++) {
    for (const x of level) {
      const v = read(x);
      if (v) return v;
      seen.add(x.id);
    }
    level = level
      .flatMap((x) => refs.map((k) => byId.get(x[k] || "")))
      .filter((x): x is Row => !!x && !seen.has(x.id));
  }
  return "Unassigned";
}

export function dailyReport(
  rows: Row[],
  by: string,
  start: string,
  end: string,
  now = today(),
) {
  const live = rows.filter((r) => !r.deleted);
  const byId = new Map(rows.map((x) => [x.id, x]));
  const groups = new Map<string, Counts>();
  const add = (r: Row, key: Metric, n = 1) => {
    const g = groupOf(r, by, byId);
    if (!groups.has(g)) groups.set(g, empty());
    groups.get(g)![key] += n;
  };
  const seen = new Set<string>();
  for (const r of live
    .filter((r) => r.mod === "Leads" && inRange(r.created, start, end))
    .sort((a, b) => a.created.localeCompare(b.created))) {
    const id =
      lower(r.name) + "|" + (r.phone?.replace(/\D/g, "") || lower(r.email));
    if (seen.has(id)) continue;
    seen.add(id);
    add(r, "leads");
  }
  for (const r of live) {
    if (
      r.mod === "Deals" &&
      pipelineOf(r) === "Course" &&
      inRange(r.created, start, end)
    )
      add(r, "interests");
    if (
      r.mod === "Meetings" &&
      r.category === "Demo" &&
      inRange(r.date, start, end)
    ) {
      add(r, "demosBooked");
      if (r.state === "Completed") add(r, "demosAttended");
      if (r.state === "No-show") add(r, "noShows");
    }
    if (
      r.mod === "Enrollments" &&
      r.state !== "Dropped" &&
      inRange(r.date, start, end)
    )
      add(r, "enrollments");
    if (
      r.mod === "Deals" &&
      pipelineOf(r) === "Course" &&
      r.state === "Follow-up"
    ) {
      const batch = byId.get(r.course || "");
      if (batch?.date && batch.date > end) add(r, "nextBatch");
    }
    if (r.mod === "Tasks" && open(r) && !!r.date && r.date < now)
      add(r, "overdue");
    if (r.mod === "Invoices" && r.product && inRange(r.created, start, end))
      add(r, "orders");
    if (r.mod === "Invoices" || r.mod === "Enrollments")
      for (const h of r.history) {
        if (!inRange(h.time, start, end) || !h.amount) continue;
        if (h.kind === "payment") {
          add(r, "gross", h.amount);
          add(r, "net", h.amount);
        }
        if (h.kind === "refund") {
          add(r, "refunds", h.amount);
          add(r, "net", -h.amount);
        }
      }
  }
  const sorted = [...groups.entries()].sort(
    (a, b) =>
      (a[0] === "Unassigned" ? 1 : 0) - (b[0] === "Unassigned" ? 1 : 0) ||
      a[0].localeCompare(b[0]),
  );
  const totals = empty();
  for (const [, c] of sorted) for (const k of metricKeys) totals[k] += c[k];
  for (const k of ["gross", "refunds", "net"] as const)
    totals[k] = Math.round(totals[k] * 100) / 100;
  return { groups: sorted, totals };
}

// Grouping choices: counsellor, source, and any picklist field the admin added
// (for example Brand or Offering).
export function groupChoices(prefs: Prefs) {
  const custom = [
    ...new Set(
      prefs.fields.filter((f) => f.kind === "Picklist").map((f) => f.label),
    ),
  ];
  return [
    { value: "owner", label: "Counsellor (record owner)" },
    { value: "source", label: "Lead source" },
    ...custom.map((label) => ({ value: label, label })),
  ];
}
