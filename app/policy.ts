import {
  type Row,
  type Mod,
  type Prefs,
  type Db,
  modules,
  lower,
  plus,
} from "./model";
export type Level = "Hidden" | "View" | "Edit";
export type Profile = { name: string; rights: Partial<Record<Mod, Level>> };
export const departments = [
  "Sales",
  "AI Development",
  "Digital Marketing",
  "Agency",
  "HR",
] as const;
export type Member = {
  employeeId?: string;
  email: string;
  owner: string;
  department?: (typeof departments)[number];
  scope: "Assigned" | "Team" | "All";
  profile: string;
  enabled: boolean;
};
export type Field = {
  mod: Mod;
  label: string;
  kind?: "Text" | "Number" | "Date" | "Picklist";
  options?: string[];
  required?: boolean;
};
export type RouteRule = {
  key: "source" | "location" | "company" | "state";
  value: string;
  owners: string[];
  enabled: boolean;
  name: string;
};
export type Audit = {
  time: string;
  actor: string;
  action: string;
  info: string;
};
export type AdminPrefs = {
  manualOwners?: string[];
  assignmentLinks?: { id: string; owner: string }[];
  teamId?: string;
  members?: Member[];
  profiles?: Profile[];
  routes?: RouteRule[];
  counters?: Record<string, number>;
  scoring?: Record<string, number>;
  probabilities?: number[];
  workdays?: number[];
  delay?: number;
  log?: Audit[];
  templates?: { name: string; subject: string; body: string }[];
  intake?: import("./intake").IntakeKey[];
};
export type Session = {
  workspaceKey?: string;
  member?: {
    owner: string;
    profile: string;
    department?: Member["department"];
    scope: Member["scope"];
    rights: Profile["rights"];
  };
  teams?: { key: string; org: string; demo: boolean; owner: string }[];
  identity?: string;
};
export const standardProfiles = (): Profile[] => [
  {
    name: "Sales",
    rights: {
      Leads: "Edit",
      Accounts: "Edit",
      Contacts: "Edit",
      Deals: "Edit",
      Tasks: "Edit",
      Calls: "Edit",
      Meetings: "Edit",
      Products: "View",
      Quotes: "Edit",
      Courses: "View",
      Enrollments: "Edit",
    },
  },
  {
    name: "Finance",
    rights: {
      Accounts: "View",
      Contacts: "View",
      Deals: "View",
      Quotes: "Edit",
      Invoices: "Edit",
      Products: "View",
      Tasks: "Edit",
      Courses: "View",
      Enrollments: "Edit",
    },
  },
  {
    name: "Support",
    rights: {
      Accounts: "View",
      Contacts: "View",
      Products: "View",
      Tasks: "Edit",
      Calls: "Edit",
      Meetings: "Edit",
      Cases: "Edit",
    },
  },
  {
    name: "Read only",
    rights: Object.fromEntries(modules.map((m) => [m, "View"])),
  },
  {
    name: "AI Development",
    rights: {
      Contacts: "View",
      Accounts: "View",
      Deals: "View",
      Tasks: "Edit",
      Calls: "Edit",
      Meetings: "Edit",
      Cases: "Edit",
    },
  },
  {
    name: "Digital Marketing",
    rights: {
      Leads: "Edit",
      Contacts: "Edit",
      Accounts: "View",
      Deals: "View",
      Tasks: "Edit",
      Calls: "Edit",
      Meetings: "Edit",
    },
  },
  {
    name: "Agency",
    rights: {
      Accounts: "View",
      Contacts: "View",
      Deals: "View",
      Tasks: "Edit",
      Calls: "Edit",
      Meetings: "Edit",
      Cases: "Edit",
    },
  },
  { name: "HR", rights: { Tasks: "Edit", Meetings: "Edit" } },
];
// Existing workspaces may already have customized profiles. In those
// workspaces, supply only the missing department defaults.
export function profilesFor(p: Prefs): Profile[] {
  const defaults = standardProfiles();
  const saved = p.profiles;
  if (!saved) return defaults;
  const names = new Set(saved.map((pr) => lower(pr.name)));
  return [
    ...saved,
    ...defaults.filter(
      (pr) =>
        departments.some((d) => d === pr.name) && !names.has(lower(pr.name)),
    ),
  ];
}
export const catalogue: Mod[] = ["Products", "Courses"];
export const canRead = (db: Db, m: Mod) =>
  !db.member || ["View", "Edit"].includes(db.member.rights[m] || "Hidden");
export const canEdit = (db: Db, m: Mod) =>
  !db.member || db.member.rights[m] === "Edit";
export const days = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];
export function due(p: Prefs) {
  let d = plus(p.delay || 0);
  for (
    let i = 0;
    i < 7 &&
    p.workdays?.length &&
    !p.workdays.includes(new Date(d + "T12:00Z").getUTCDay());
    i++
  )
    d = plus(1, d);
  return d;
}
export function routeOwner(p: Prefs, lead: Partial<Row>) {
  if (lead.owner) return lead.owner;
  if (!p.autoAssign) return p.me;
  const profiles = profilesFor(p);
  const ineligible = new Set(
    p.members
      ?.filter(
        (m) =>
          !m.enabled ||
          profiles.find((pr) => pr.name === m.profile)?.rights.Leads !== "Edit",
      )
      .map((m) => m.owner),
  );
  const rule = p.routes?.find(
    (r) => r.enabled && lower(lead[r.key]) === lower(r.value),
  );
  const eligible = (rule?.owners ?? p.owners).filter(
    (o) =>
      !ineligible.has(o) &&
      (!p.manualOwners?.includes(o) ||
        !!p.members?.some((m) => m.owner === o && m.enabled)),
  );
  if (!eligible.length) return p.me;
  if (!rule) return eligible[p.sequence++ % eligible.length];
  const key = JSON.stringify([rule.key, lower(rule.value), rule.owners]);
  const n = p.counters?.[key] || 0;
  p.counters = { ...p.counters, [key]: n + 1 };
  return eligible[n % eligible.length];
}
export function rightsFor(p: Prefs, person: Member) {
  const profile = profilesFor(p).find((pr) => pr.name === person.profile);
  if (!person.enabled || !profile || !p.owners.includes(person.owner))
    throw Error("This membership is inactive.");
  if (person.scope === "Team" && !person.department)
    throw Error("Choose a department for team access.");
  return {
    owner: person.owner,
    department: person.department,
    scope: person.scope,
    profile: person.profile,
    rights: profile.rights,
  };
}
export function projected(db: Db, person: Member): Db {
  const member = rightsFor(db.prefs, person);
  const owners = new Set(
    member.scope === "All" ? db.prefs.owners : [member.owner],
  );
  if (member.scope === "Team") {
    for (const colleague of db.prefs.members || []) {
      if (colleague.enabled && colleague.department === member.department)
        owners.add(colleague.owner);
    }
  }
  // The catalogue (courses and products) is shared: anyone whose profile can
  // read the module sees every item, whoever created it.
  const rows = db.rows.filter(
    (r) =>
      // Converted leads stay readable so their owner can trace them.
      !r.deleted &&
      canRead({ ...db, member }, r.mod) &&
      (owners.has(r.owner) || catalogue.includes(r.mod)),
  );
  const refs = new Set(rows.map((r) => r.id));
  const allowed = rows.map((r) => {
    const out = { ...r };
    for (const key of [
      "account",
      "contact",
      "link",
      "product",
      "invoice",
      "quote",
      "course",
      "guardian",
    ] as const)
      if (r[key] && !refs.has(r[key])) delete out[key];
    return out;
  });
  const p = db.prefs;
  return {
    version: db.version,
    rows: allowed,
    member,
    prefs: {
      org: p.org,
      me: person.owner,
      owners: [...owners],
      autoAssign: false,
      autoTask: p.autoTask,
      autoDeal: p.autoDeal,
      autoOnboard: p.autoOnboard,
      sequence: 0,
      scoring: p.scoring,
      probabilities: p.probabilities,
      gates: p.gates,
      requireReason: p.requireReason,
      target: p.target,
      fields: p.fields.filter((f) => canRead({ ...db, member }, f.mod)),
      templates: p.templates,
    },
  };
}
export const defaultScores: Record<string, number> = {
  "Email supplied": 10,
  "Phone supplied": 10,
  "Company supplied": 10,
  Referral: 15,
  New: 0,
  Contacted: 20,
  "Follow-up": 35,
  Qualified: 55,
  Unqualified: 0,
};
export function points(r: Partial<Row>, p?: Prefs) {
  const weights = { ...defaultScores, ...p?.scoring };
  const criteria = [
    r.email && "Email supplied",
    r.phone && "Phone supplied",
    r.company && "Company supplied",
    r.source === "Referral" && "Referral",
    r.state,
  ].filter((v): v is string => !!v && typeof weights[v] === "number");
  return criteria.map((label) => ({ label, value: weights[label] }));
}
export function fillTemplate(text: string, r: Row) {
  const vars: Record<string, string> = {
    name: r.name,
    company: r.company || "",
    owner: r.owner,
    email: r.email || "",
    phone: r.phone || "",
  };
  return text.replace(
    /\{\{(name|company|owner|email|phone)\}\}/g,
    (_, name: string) => vars[name],
  );
}
