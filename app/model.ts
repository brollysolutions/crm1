import type { Employee } from "./directory";
import { points, type AdminPrefs, type Session, type Field } from "./policy";
export const modules = [
  "Leads",
  "Contacts",
  "Accounts",
  "Deals",
  "Tasks",
  "Meetings",
  "Calls",
  "Products",
  "Quotes",
  "Invoices",
  "Cases",
  "Courses",
  "Enrollments",
] as const;
export type Mod = (typeof modules)[number];
export type Page =
  | Mod
  | "Home"
  | "Reports"
  | "Daily Report"
  | "Forecasts"
  | "Calendar"
  | "Setup"
  | "Teams"
  | "Recycle Bin";
export const singular: Record<Mod, string> = {
  Leads: "Lead",
  Contacts: "Contact",
  Accounts: "Account",
  Deals: "Deal",
  Tasks: "Task",
  Meetings: "Meeting",
  Calls: "Call",
  Products: "Product",
  Quotes: "Quote",
  Invoices: "Invoice",
  Cases: "Case",
  Courses: "Course",
  Enrollments: "Enrollment",
};
export const stages = [
  "Qualification",
  "Needs Analysis",
  "Proposal",
  "Negotiation",
  "Contract Sent",
  "Closed Won",
  "Closed Lost",
];
export const chances = [10, 25, 50, 75, 90, 100, 0];
// Course enquiries run on their own pipeline. Deals without a pipeline are
// Agency (B2B) deals and keep the original stages.
export const pipelines = ["Course", "Agency"] as const;
export const courseStages = [
  "New",
  "Contacted",
  "Demo Scheduled",
  "Demo Attended",
  "Follow-up",
  "Closed Won",
  "Closed Lost",
];
export const courseChances = [10, 20, 40, 60, 75, 100, 0];
export const pipelineOf = (r: Partial<Row>) =>
  r.pipeline === "Course" ? "Course" : "Agency";
export const stagesFor = (r: Partial<Row>) =>
  pipelineOf(r) === "Course" ? courseStages : stages;
export const meetingTypes = ["Meeting", "Demo"];
export const sources = [
  "Website",
  "Referral",
  "Facebook Ads",
  "Google Ads",
  "Walk-in",
  "Email",
  "Phone",
  "LinkedIn",
  "Partner",
  "WhatsApp",
  "Instagram",
  "Meta Lead Form",
  "YouTube",
  "Missed Call",
];
export const status: Record<Mod, string[]> = {
  Leads: ["New", "Contacted", "Qualified", "Follow-up", "Unqualified"],
  Contacts: ["Active", "Inactive"],
  Accounts: ["Prospect", "Customer", "Partner", "Inactive"],
  Deals: stages,
  Tasks: ["Not Started", "In Progress", "Deferred", "Completed"],
  Meetings: ["Scheduled", "Completed", "No-show", "Rescheduled", "Cancelled"],
  Calls: ["Scheduled", "Completed", "No Answer", "Cancelled"],
  Products: ["Active", "Inactive"],
  Quotes: ["Draft", "Sent", "Accepted", "Declined"],
  Invoices: ["Unpaid", "Partially Paid", "Paid"],
  Cases: ["Open", "In Progress", "Waiting on Customer", "Closed"],
  Courses: ["Open for Enrollment", "Ongoing", "Completed", "Inactive"],
  Enrollments: ["Enrolled", "In Progress", "Completed", "Dropped"],
};
export type EventItem = {
  time: string;
  body: string;
  kind?: "note" | "payment" | "refund";
  amount?: number;
};
export type Row = {
  id: string;
  mod: Mod;
  name: string;
  owner: string;
  state: string;
  created: string;
  history: EventItem[];
  email?: string;
  phone?: string;
  company?: string;
  source?: string;
  account?: string;
  contact?: string;
  amount?: number;
  date?: string;
  time?: string;
  priority?: string;
  duration?: number;
  description?: string;
  industry?: string;
  position?: string;
  location?: string;
  link?: string;
  product?: string;
  quantity?: number;
  unit?: number;
  paid?: number;
  converted?: string;
  closed?: string;
  deleted?: boolean;
  invoice?: string;
  quote?: string;
  reason?: string;
  course?: string;
  trainer?: string;
  seats?: number;
  end?: string;
  guardian?: string;
  pipeline?: "Course" | "Agency";
  category?: string;
  custom?: Record<string, string>;
};
export type Prefs = AdminPrefs & {
  org: string;
  me: string;
  owners: string[];
  autoTask: boolean;
  autoDeal?: boolean;
  autoAssign: boolean;
  autoOnboard: boolean;
  requireReason: boolean;
  gates?: Record<string, string[]>;
  sequence: number;
  target: number;
  fields: Field[];
};
export type Db = Session & {
  directory?: Employee[];
  rows: Row[];
  prefs: Prefs;
  version: number;
};
export type Action = {
  employee?: Employee;
  type: string;
  id?: string;
  ids?: string[];
  data?: Partial<Row>;
  mod?: Mod;
  items?: Partial<Row>[];
  createDeal?: boolean;
  autoDeal?: boolean;
  autoStage?: boolean;
  secretHash?: string;
  amount?: number;
  note?: string;
  prefs?: Partial<Prefs>;
};
export const activity = (m: Mod) => ["Calls", "Meetings", "Tasks"].includes(m);
export const open = (r: Row) =>
  ![
    "Closed Won",
    "Closed Lost",
    "Closed",
    "Completed",
    "Cancelled",
    "No Answer",
    "Unqualified",
    "Dropped",
    "Inactive",
    "No-show",
    "Rescheduled",
  ].includes(r.state);
export const visible = (r: Row) => !r.deleted && !r.converted;
export const active = (a: Row[], m: Mod) =>
  a.filter((r) => r.mod === m && visible(r));
export const now = () =>
  new Date(Date.now() + 19800000).toISOString().slice(0, 19);
export const today = () => now().slice(0, 10);
export function plus(d: number, date = today()) {
  return new Date(new Date(date + "T12:00:00Z").getTime() + d * 86400000)
    .toISOString()
    .slice(0, 10);
}
export function fmtDay(d?: string, year = false) {
  if (!d) return "—";
  return new Date(d.slice(0, 10) + "T12:00Z").toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: year ? "numeric" : undefined,
    timeZone: "UTC",
  });
}
export const relative = (d?: string) =>
  d === today()
    ? "Today"
    : d === plus(1)
      ? "Tomorrow"
      : d === plus(-1)
        ? "Yesterday"
        : fmtDay(d, d?.slice(0, 4) !== today().slice(0, 4));
export const clock = (t?: string) =>
  t
    ? ((Number(t.slice(0, 2)) + 11) % 12) +
      1 +
      t.slice(2, 5) +
      (Number(t.slice(0, 2)) < 12 ? " AM" : " PM")
    : "";
export const rupee = (n = 0) =>
  "₹" + n.toLocaleString("en-IN", { maximumFractionDigits: 2 });
export const short = (n: number) =>
  n >= 10000000
    ? "₹" + Number((n / 10000000).toFixed(2)) + "Cr"
    : n >= 100000
      ? "₹" + Number((n / 100000).toFixed(2)) + "L"
      : n >= 1000
        ? "₹" + Number((n / 1000).toFixed(1)) + "k"
        : rupee(n);
export function total(rows: Row[], weighted = false, weights = chances) {
  return rows.reduce(
    (t, r) =>
      t +
      (r.amount || 0) *
        (weighted
          ? (pipelineOf(r) === "Course"
              ? courseChances[courseStages.indexOf(r.state)] || 0
              : weights[stages.indexOf(r.state)] || 0) / 100
          : 1),
    0,
  );
}
export const lower = (s?: string) => s?.toLowerCase().trim() || "";
export function matchContact(
  rows: Row[],
  lead: Partial<Row>,
  mod: Mod = "Contacts",
) {
  // An email identifies one person. A phone is often shared by a family, so a
  // phone match only counts when the name matches too (siblings stay separate).
  const phone = lead.phone?.replace(/\D/g, "");
  return active(rows, mod).find(
    (c) =>
      c.id !== lead.id &&
      ((lead.email && lower(c.email) === lower(lead.email)) ||
        (phone &&
          c.phone?.replace(/\D/g, "") === phone &&
          (!lead.name || lower(c.name) === lower(lead.name)))),
  );
}
// Students holding a seat in a course batch (dropped students free their seat).
export const enrolledCount = (rows: Row[], course: string) =>
  rows.filter(
    (r) =>
      r.mod === "Enrollments" &&
      r.course === course &&
      visible(r) &&
      r.state !== "Dropped",
  ).length;
export const overdue = (r: Row) =>
  !["Courses", "Enrollments"].includes(r.mod) &&
  !!r.date &&
  r.date < today() &&
  open(r) &&
  r.state !== "Paid";
export function info(r: Row, rows: Row[]) {
  return (
    rows.find((x) => x.id === (r.link || r.account || r.contact))?.name ||
    r.company ||
    r.position ||
    r.location ||
    r.industry ||
    r.email ||
    r.source ||
    r.owner
  );
}
export const score = (r: Row, p?: Prefs) =>
  Math.max(
    0,
    Math.min(
      100,
      points(r, p).reduce((n, x) => n + x.value, 0),
    ),
  );
export const dueSort = (a: Row, b: Row) =>
  ((a.date || "z") + (a.time || "")).localeCompare(
    (b.date || "z") + (b.time || ""),
  );
export const defaultPrefs: Prefs = {
  org: "Brolly Group",
  me: "Ravi Varma",
  owners: ["Ravi Varma"],
  autoTask: true,
  autoAssign: false,
  autoOnboard: true,
  requireReason: true,
  gates: {},
  sequence: 0,
  target: 2000000,
  fields: [],
};
export const dateLabel = (m: Mod) =>
  (
    ({
      Deals: "Closing Date",
      Tasks: "Due Date",
      Calls: "Call Date",
      Meetings: "Meeting Date",
      Invoices: "Due Date",
      Quotes: "Valid Until",
      Cases: "Due Date",
      Courses: "Batch Start",
      Enrollments: "Enrollment Date",
    }) as Partial<Record<Mod, string>>
  )[m] || "Date";
export const nameLabel = (m: Mod) =>
  activity(m) || ["Cases", "Quotes", "Invoices"].includes(m)
    ? "Subject"
    : m === "Enrollments"
      ? "Student Name"
      : singular[m] + " Name";
export const stateLabel = (m: Mod) =>
  m === "Deals" ? "Stage" : m === "Leads" ? "Lead Status" : "Status";
export const options = (m: Mod) =>
  m === "Leads" ? sources : ["High", "Medium", "Low"];
