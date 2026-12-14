import assert from "node:assert/strict";
import { test } from "node:test";
import { apply } from "../app/commands";
import { initialize as seed } from "../app/seed";

// Most tests cover the manual lead workflow, so they run with automatic course
// deals switched off; the tests at the end of the file switch it on.
const initialize = (demo: boolean) => {
  const db = seed(demo);
  db.prefs.autoDeal = false;
  return db;
};
import {
  type Mod,
  type Row,
  type Db,
  active,
  plus,
  today,
  total,
  overdue,
} from "../app/model";

function add(db: Db, mod: Mod, data: Partial<Row>) {
  const id = apply(db, { type: "save", mod, data }).id;
  return db.rows.find((r) => r.id === id)!;
}
test("empty workspace and demo are separate", () => {
  const db = initialize(false),
    demo = initialize(true);
  assert.equal(db.rows.length, 0);
  assert.equal(active(demo.rows, "Deals").length, 76);
  assert.equal(new Set(demo.rows.map((r) => r.id)).size, demo.rows.length);
  assert.equal(active(demo.rows, "Leads").length, 149);
  assert.equal(db.prefs.owners.length, 1);
});
test("assignment rotates, creates owner follow-up, rejects duplicate", () => {
  const db = initialize(false);
  apply(db, {
    type: "prefs",
    prefs: { autoAssign: true, owners: ["Ravi Varma", "Owner Two"] },
  });
  const first = add(db, "Leads", { name: "Test", email: "Case@example.org" });
  assert.equal(first.owner, "Ravi Varma");
  const second = add(db, "Leads", { name: "Other" });
  assert.equal(
    active(db.rows, "Tasks").find((r) => r.link === second.id)?.owner,
    "Owner Two",
  );
  assert.throws(
    () => add(db, "Leads", { name: "Test", email: " case@example.org " }),
    /existing/,
  );
});
test("convert once and preserve open activities and notes with no company", () => {
  const db = initialize(false);
  const l = add(db, "Leads", { name: "Student" });
  apply(db, { type: "note", id: l.id, note: "Needs weekend classes" });
  const action = { type: "convert", id: l.id };
  const c = apply(db, action).id;
  assert.throws(() => apply(db, action), /available/);
  assert.equal(active(db.rows, "Accounts").length, 0);
  assert.equal(active(db.rows, "Leads").length, 0);
  assert.equal(active(db.rows, "Tasks")[0].link, c);
  assert.ok(
    active(db.rows, "Contacts")[0].history.some((e) => e.kind === "note"),
  );
});
test("merge contact and organization by email and name without overwriting details", () => {
  const db = initialize(false);
  const a = add(db, "Accounts", { name: "Studio" });
  const c = add(db, "Contacts", {
    name: "Original",
    email: "test@example.org",
  });
  const l = add(db, "Leads", {
    name: "Duplicate",
    email: "Test@example.org",
    company: "STUDIO",
  });
  apply(db, {
    type: "convert",
    id: l.id,
    createDeal: true,
    data: { name: "License", amount: 2000, date: plus(2) },
  });
  const deal = active(db.rows, "Deals")[0];
  assert.equal(deal.account, a.id);
  assert.equal(deal.contact, c.id);
  assert.equal(active(db.rows, "Contacts").length, 1);
  assert.equal(c.name, "Original");
  assert.equal(total([deal], true), 200);
});
test("conflicting identity signals must be resolved", () => {
  const db = initialize(false);
  add(db, "Contacts", { name: "A", email: "test@example.org" });
  add(db, "Contacts", { name: "Conflict", phone: "12345" });
  const lead = add(db, "Leads", {
    name: "Conflict",
    email: "test@example.org",
    phone: "12345",
  });
  assert.throws(
    () => apply(db, { type: "convert", id: lead.id }),
    /different contacts/,
  );
});
test("won, reopen, won produces one onboarding task and a customer", () => {
  const db = initialize(false),
    a = add(db, "Accounts", { name: "Account" });
  const d = add(db, "Deals", {
    account: a.id,
    name: "Service",
    amount: 50000,
    date: plus(4),
  });
  for (const state of ["Closed Won", "Proposal", "Closed Won"])
    apply(db, { type: "save", id: d.id, data: { state } });
  assert.equal(active(db.rows, "Tasks").length, 1);
  assert.equal(a.state, "Customer");
  assert.equal(d.closed, today());
  assert.equal(total([d], true), 50000);
  assert.throws(
    () =>
      apply(structuredClone(db), {
        type: "save",
        id: d.id,
        data: { state: "Closed Lost" },
      }),
    /reason/,
  );
});
test("Blueprint checks both batch changes and single-record edits", () => {
  const db = initialize(false);
  const d = add(db, "Deals", { name: "Proposal", amount: 1000, date: plus(7) });
  apply(db, { type: "prefs", prefs: { gates: { Proposal: ["description"] } } });
  for (const base of [
    { type: "save", id: d.id },
    { type: "bulk", ids: [d.id] },
  ])
    assert.throws(
      () =>
        apply(structuredClone(db), { ...base, data: { state: "Proposal" } }),
      /Blueprint/,
    );
  apply(db, {
    type: "save",
    id: d.id,
    data: { state: "Proposal", description: "Scope approved" },
  });
  assert.equal(total([d], true), 500);
});
test("quote snapshot, single invoicing, unique partial payments and hard overpayment limit", () => {
  const db = initialize(false);
  const c = add(db, "Contacts", { name: "Customer" });
  const product = add(db, "Products", { name: "Course", amount: 400 });
  const q = add(db, "Quotes", {
    name: "Two courses",
    unit: 400,
    quantity: 2,
    link: c.id,
    product: product.id,
    date: plus(3),
  });
  const id = apply(db, { type: "invoice", id: q.id }).id;
  apply(db, { type: "save", id: product.id, data: { amount: 500 } });
  assert.throws(() => apply(db, { type: "invoice", id: q.id }), /uninvoiced/);
  const inv = active(db.rows, "Invoices")[0];
  assert.equal(inv.amount, 800);
  const pay = (amount: number, note: string) =>
    apply(db, { type: "pay", id, amount, note });
  pay(120.5, "receipt1");
  assert.equal(inv.state, "Partially Paid");
  assert.throws(() => pay(100, "receipt1"), /already/);
  assert.throws(() => pay(680, "receipt2"), /balance/);
  pay(679.5, "receipt2");
  assert.equal(inv.state, "Paid");
});
test("task completion, soft deletion and recovery", () => {
  const db = initialize(false);
  const t = add(db, "Tasks", { name: "Follow up", date: plus(-1) });
  assert.ok(overdue(t));
  apply(db, { type: "save", id: t.id, data: { state: "Completed" } });
  assert.equal(overdue(t), false);
  for (const note of ["delete", "restore"]) {
    apply(db, { type: "bulk", ids: [t.id], note });
    assert.equal(active(db.rows, "Tasks").length, note === "delete" ? 0 : 1);
  }
});
test("CSV rows skip repeat people, keep siblings sharing a phone, preserve valid dates", () => {
  const db = initialize(false);
  apply(db, {
    type: "import",
    mod: "Leads",
    items: [
      { name: "A", phone: "123 45" },
      { name: "a ", phone: "12345" },
      { name: "B", phone: "12345" },
    ],
  });
  assert.deepEqual(
    active(db.rows, "Leads")
      .map((r) => r.name)
      .sort(),
    ["A", "B"],
  );
  assert.throws(
    () =>
      add(db, "Meetings", { name: "Test", date: "2026-02-30", time: "23:45" }),
    /valid date/,
  );
  const meet = add(db, "Meetings", {
    name: "Meeting",
    date: "2026-12-31",
    time: "23:45",
  });
  apply(db, {
    type: "save",
    id: meet.id,
    data: { date: "2027-01-01", time: "00:10" },
  });
  assert.equal(meet.time, "00:10");
});

import { execute, findMember } from "../app/team";
import {
  standardProfiles,
  profilesFor,
  projected,
  type Member,
  fillTemplate,
  canEdit,
  canRead,
} from "../app/policy";
import { score, defaultPrefs } from "../app/model";
function fixture() {
  const db = initialize(false);
  const rep: Member = {
    owner: "Agent",
    profile: "Sales",
    email: "employee@example.org",
    scope: "Assigned",
    enabled: true,
  };
  execute(
    db,
    {
      type: "prefs",
      prefs: {
        owners: ["Agent", "Owner Two"],
        members: [rep],
        profiles: standardProfiles(),
      },
    },
    "admin@example.test",
  );
  const lead = add(db, "Leads", {
    owner: "Agent",
    name: "Assigned",
    email: "lead@example.org",
  });
  const other = add(db, "Leads", { owner: "Owner Two", name: "Private lead" });
  const hidden = add(db, "Cases", { owner: "Agent", name: "Private case" });
  return { db, rep, lead, other, hidden };
}
test("only an enabled member can enter a shared space with a matching email", () => {
  const { db, rep } = fixture();
  assert.ok(db.prefs.teamId);
  assert.equal(findMember(db, "nobody@example.org"), undefined);
  assert.equal(findMember(db, "Employee@example.org")?.owner, rep.owner);
  db.prefs.members![0].enabled = false;
  assert.equal(findMember(db, rep.email), undefined);
});
test("permission profile and record scope jointly limit team reads", () => {
  const { db, rep, other, hidden, lead } = fixture();
  const filtered = projected(db, rep);
  assert.equal(canRead(filtered, "Cases"), false);
  assert.equal(canRead(filtered, "Products"), true);
  assert.equal(canEdit(filtered, "Products"), false);
  assert.equal(filtered.prefs.log, undefined);
  assert.equal(filtered.prefs.members, undefined);
  assert.ok(filtered.rows.find((r) => r.id === lead.id));
  assert.ok(!filtered.rows.find((r) => [other.id, hidden.id].includes(r.id)));
  const expanded = projected(db, { ...rep, scope: "All" });
  assert.ok(expanded.rows.some((r) => r.id === other.id));
  assert.ok(!expanded.rows.some((r) => r.id === hidden.id));
});
test("staff cannot edit profiles or other owners, delete, transfer or write hidden modules", () => {
  const { db, rep, other, lead, hidden } = fixture();
  for (const cmd of [
    { type: "prefs", prefs: { members: [] } },
    { type: "bulk", ids: [lead.id], note: "delete" },
    { type: "save", id: other.id, data: { phone: "12345" } },
    { type: "save", id: lead.id, data: { owner: "Owner Two" } },
    {
      type: "save",
      mod: "Tasks",
      data: { name: "Cross record link", date: today(), link: hidden.id },
    },
    { type: "save", mod: "Products", data: { name: "Read only", amount: 22 } },
    { type: "save", id: hidden.id, data: { name: "Test" } },
    { type: "note", id: other.id, note: "note" },
  ])
    assert.throws(
      () => execute(structuredClone(db), cmd, rep.email, rep),
      /profile/,
    );
  execute(
    db,
    { type: "save", id: lead.id, data: { state: "Qualified" } },
    rep.email,
    rep,
  );
  assert.equal(lead.state, "Qualified");
  assert.equal(db.prefs.log?.[0].actor, rep.email);
});
test("a conversion cannot indirectly overwrite a protected contact", () => {
  const { db, rep, lead } = fixture();
  add(db, "Contacts", {
    name: "Sensitive contact",
    email: lead.email,
    owner: "Owner Two",
  });
  assert.throws(
    () =>
      execute(
        structuredClone(db),
        { type: "convert", id: lead.id },
        rep.email,
        rep,
      ),
    /profile/,
  );
  assert.equal(lead.converted, undefined);
});
test("assignment rule uses first match, rotates its own pool and respects explicit ownership", () => {
  const db = initialize(false);
  apply(db, {
    type: "prefs",
    prefs: {
      owners: ["West", "North", "East"],
      autoAssign: true,
      routes: [
        {
          name: "Source",
          key: "source",
          value: "Google Ads",
          owners: ["West", "East"],
          enabled: true,
        },
        {
          name: "City",
          key: "location",
          value: "Hyderabad",
          owners: ["North"],
          enabled: true,
        },
      ],
    },
  });
  const newLead = (source: string, owner?: string) =>
    add(db, "Leads", { name: "Sample", location: "hyderabad", source, owner })
      .owner;
  assert.deepEqual(
    [
      newLead("Google Ads"),
      newLead("Other"),
      newLead("Google Ads"),
      newLead("Google Ads", "North"),
    ],
    ["West", "North", "East", "North"],
  );
  const f = add(db, "Leads", { name: "Fallback" });
  assert.equal(f.owner, defaultPrefs.me);
});
test("admin changes drive the scoring, forecast calculation, template and business calendar", () => {
  const db = initialize(false);
  const twoDays = new Date(plus(2) + "T12:00Z").getUTCDay();
  apply(db, {
    type: "prefs",
    prefs: {
      scoring: { Qualified: 25, Referral: -5 },
      workdays: [twoDays],
      delay: 1,
      probabilities: [10, 25, 62, 75, 90, 100, 0],
    },
  });
  const l = add(db, "Leads", {
    name: "Riya",
    state: "Qualified",
    source: "Referral",
  });
  assert.equal(score(l, db.prefs), 20);
  assert.equal(active(db.rows, "Tasks")[0].date, plus(2));
  assert.equal(
    fillTemplate("Hello {{name}} from {{owner}}", l),
    "Hello Riya from Ravi Varma",
  );
  const d = add(db, "Deals", {
    name: "Sample",
    date: today(),
    amount: 10000,
    state: "Proposal",
  });
  assert.equal(total([d], true, db.prefs.probabilities), 6200);
});
test("required picklists validate both forms and CSV imports", () => {
  const db = initialize(false);
  apply(db, {
    type: "prefs",
    prefs: {
      fields: [
        {
          mod: "Leads",
          label: "Course",
          kind: "Picklist",
          options: ["Python", "AI"],
          required: true,
        },
      ],
    },
  });
  assert.throws(() => add(db, "Leads", { name: "Empty" }), /Course/);
  assert.throws(
    () =>
      apply(db, {
        type: "import",
        mod: "Leads",
        items: [{ name: "Wrong", custom: { Course: "Other" } }],
      }),
    /Course/,
  );
  const lead = add(db, "Leads", {
    name: "Enquiry",
    custom: { Course: "Python" },
  });
  assert.equal(lead.custom?.Course, "Python");
});

function departmentFixture() {
  const db = initialize(false);
  const member = (
    owner: string,
    department: Member["department"],
    profile: string,
    enabled = true,
  ): Member => ({
    owner,
    ...(department ? { department } : {}),
    profile,
    enabled,
    email: owner.toLowerCase() + "@example.test",
    scope: "Assigned",
  });
  const manager: Member = {
    ...member("Manager", "Sales", "Sales"),
    scope: "Team",
  };
  const rep = member("Salesperson", "Sales", "Sales");
  const inactive = member("Former", "Sales", "Sales", false);
  const engineer = member("Engineer", "AI Development", "AI Development");
  const marketer = member("Marketer", "Digital Marketing", "Digital Marketing");
  const legacy = member("Legacy", undefined, "Sales");
  const members = [manager, rep, inactive, engineer, marketer, legacy];
  apply(db, {
    type: "prefs",
    prefs: {
      owners: members.map((m) => m.owner),
      members,
      // Simulate the pre-departments profile list on a saved workspace.
      profiles: standardProfiles().slice(0, 4),
    },
  });
  return { db, manager, rep, inactive, engineer, marketer, legacy, members };
}

test("team access follows enabled department members and profile permissions", () => {
  const { db, manager, rep, inactive, engineer, marketer, legacy } =
    departmentFixture();
  for (const owner of db.prefs.owners)
    add(db, "Leads", { owner, name: owner + " lead" });
  const blocked = add(db, "Cases", { owner: rep.owner, name: "Private case" });
  const hidden = add(db, "Tasks", {
    owner: rep.owner,
    date: today(),
    name: "Restricted link",
    link: blocked.id,
  });
  const snapshot = projected(db, manager);
  assert.equal(snapshot.member?.department, "Sales");
  assert.deepEqual(snapshot.prefs.owners, [manager.owner, rep.owner]);
  assert.deepEqual(
    active(snapshot.rows, "Leads")
      .map((r) => r.owner)
      .sort(),
    [manager.owner, rep.owner],
  );
  assert.equal(snapshot.rows.find((r) => r.id === hidden.id)?.link, undefined);
  assert.ok(!snapshot.rows.some((r) => r.mod === "Cases"));
  assert.equal(snapshot.prefs.members, undefined);
  assert.deepEqual(projected(db, rep).prefs.owners, [rep.owner]);
  assert.deepEqual(projected(db, legacy).prefs.owners, [legacy.owner]);
  assert.throws(() => projected(db, inactive), /inactive/);
  const dev = projected(db, engineer);
  assert.ok(
    !canRead(dev, "Leads") &&
      canEdit(dev, "Cases") &&
      canRead(dev, "Deals") &&
      !canEdit(dev, "Deals"),
  );
  const marketing = projected(db, marketer);
  assert.ok(
    canEdit(marketing, "Leads") &&
      canEdit(marketing, "Contacts") &&
      !canEdit(marketing, "Deals") &&
      !canRead(marketing, "Invoices"),
  );
  apply(db, {
    type: "prefs",
    prefs: {
      members: db.prefs.members!.map((m) =>
        m.owner === rep.owner ? { ...m, department: "Digital Marketing" } : m,
      ),
    },
  });
  assert.deepEqual(projected(db, manager).prefs.owners, [manager.owner]);
});

test("team edits allow peers' records while preventing transfers and cross-department changes", () => {
  const { db, manager, rep, marketer, inactive } = departmentFixture();
  const shared = add(db, "Leads", {
    owner: rep.owner,
    name: "Team lead",
    email: "shared@example.test",
  });
  const other = add(db, "Contacts", {
    owner: marketer.owner,
    name: "Other contact",
    email: shared.email,
  });
  const paused = add(db, "Leads", {
    owner: inactive.owner,
    name: "Inactive lead",
  });
  execute(
    db,
    { type: "save", id: shared.id, data: { state: "Contacted" } },
    manager.email,
    manager,
  );
  assert.equal(shared.state, "Contacted");
  for (const cmd of [
    { type: "save", id: other.id, data: { name: "Edited" } },
    { type: "note", id: paused.id, note: "Edited" },
    { type: "save", id: shared.id, data: { owner: manager.owner } },
    {
      type: "save",
      mod: "Tasks",
      data: { name: "Cross-team task", date: today(), link: other.id },
    },
    { type: "convert", id: shared.id },
  ])
    assert.throws(
      () => execute(structuredClone(db), cmd, manager.email, manager),
      /profile/,
    );
});

test("team settings require a recognized department, unique email and unique ownership", () => {
  const { db, manager, rep, legacy } = departmentFixture();
  const save = (members: unknown[]) =>
    apply(db, { type: "prefs", prefs: { members } });
  assert.throws(() => save([{ ...legacy, scope: "Team" }]), /department/);
  assert.throws(
    () => save([{ ...manager, department: "Other" }]),
    /department/,
  );
  assert.throws(
    () => save([manager, { ...rep, email: manager.email.toUpperCase() }]),
    /email/,
  );
  assert.throws(
    () => save([manager, { ...rep, owner: manager.owner }]),
    /distinct/,
  );
  assert.throws(
    () => save([{ ...manager, owner: db.prefs.me }]),
    /administrator/,
  );
  assert.throws(() => save([{ ...manager, owner: "Unknown" }]), /owner/);
  const original = structuredClone(db.prefs.members);
  apply(db, { type: "prefs", prefs: JSON.parse(JSON.stringify(db.prefs)) });
  assert.deepEqual(db.prefs.members, original);
});

test("department profile defaults keep old customized rights", () => {
  const { db, engineer } = departmentFixture();
  const profiles = profilesFor(db.prefs);
  assert.equal(profiles.length, 8);
  apply(db, {
    type: "prefs",
    prefs: {
      profiles: [
        ...db.prefs.profiles!,
        { name: "AI Development", rights: { Tasks: "View" } },
      ],
    },
  });
  assert.equal(profilesFor(db.prefs).length, 8);
  const dev = projected(db, engineer);
  assert.ok(
    canRead(dev, "Tasks") && !canEdit(dev, "Tasks") && !canRead(dev, "Cases"),
  );
});

test("automatic lead routing skips deactivated staff and profiles without lead editing", () => {
  const { db, engineer, inactive, rep, marketer, manager, legacy } =
    departmentFixture();
  const excluded = [inactive.owner, engineer.owner];
  apply(db, {
    type: "prefs",
    prefs: {
      autoAssign: true,
      routes: [
        {
          key: "source",
          name: "Ads",
          value: "Facebook Ads",
          enabled: true,
          owners: [...excluded, rep.owner, marketer.owner],
        },
        {
          key: "source",
          name: "Fallback",
          value: "Referral",
          enabled: true,
          owners: excluded,
        },
      ],
    },
  });
  const newLead = (source: string) =>
    add(db, "Leads", { name: "Lead", source }).owner;
  assert.deepEqual(
    Array.from({ length: 4 }, () => newLead("Facebook Ads")),
    [rep.owner, marketer.owner, rep.owner, marketer.owner],
  );
  assert.equal(newLead("Referral"), db.prefs.me);
  assert.deepEqual(
    Array.from({ length: 6 }, () => newLead("Website")),
    [
      db.prefs.me,
      manager.owner,
      rep.owner,
      marketer.owner,
      legacy.owner,
      db.prefs.me,
    ],
  );
});

import { gzipSync } from "node:zlib";
import { loadRoster } from "../app/staff-source";
import {
  type Employee,
  validateDirectory,
  memberIndex,
  upsertEmployee,
  reports,
} from "../app/directory";
const leadEmployee: Employee = {
  id: "D-001",
  name: "Test Manager",
  email: "manager@example.test",
  username: "Manager",
  department: "",
  team: "Agency",
  managerId: "",
  role: "Manager",
};
const analyst: Employee = {
  ...leadEmployee,
  id: "D-002",
  name: "Test Analyst",
  username: "Analyst",
  email: "analyst@example.test",
  managerId: leadEmployee.id,
  role: "Employee",
};
const testRoster = [leadEmployee, analyst];
test("directory import is tied to a single live workspace and confirmed owner identity", async () => {
  const packet = Buffer.from(
    gzipSync(
      JSON.stringify({
        scope: "owner:live",
        email: "owner@example.test",
        people: testRoster,
      }),
    ),
  ).toString("base64");
  const load = (scope: string, email = "owner@example.test", group = "") =>
    loadRoster(packet, scope, email, group);
  assert.deepEqual(await load("owner:live"), testRoster);
  assert.equal(await load("owner:demo"), undefined);
  assert.equal(await load("somebody:live"), undefined);
  assert.equal(await load("owner:live", "staff@example.test"), undefined);
  assert.equal(await load("owner:live", undefined, "group"), undefined);
  assert.deepEqual(reports(testRoster, "D-001"), [analyst]);
});
test("employee updates block duplicate IDs, duplicate addresses, unknown fields, missing managers and loops", () => {
  assert.throws(() => upsertEmployee(testRoster, analyst), /unique ID/);
  assert.throws(
    () =>
      upsertEmployee(
        testRoster,
        { ...analyst, email: leadEmployee.email.toUpperCase() },
        analyst.id,
      ),
    /unique email/,
  );
  assert.throws(
    () => validateDirectory([{ ...leadEmployee, password: "sample" }]),
    /fields/,
  );
  assert.throws(() => validateDirectory([analyst]), /manager/);
  assert.throws(
    () =>
      upsertEmployee(
        testRoster,
        { ...leadEmployee, managerId: analyst.id },
        leadEmployee.id,
      ),
    /loop/,
  );
  const adjusted = upsertEmployee(
    testRoster,
    { ...analyst, department: "Operations" },
    analyst.id,
  );
  assert.equal(adjusted.length, 2);
  assert.equal(adjusted[1].department, "Operations");
});
test("directory changes never create accounts or route leads to unlinked manual owners", () => {
  const db = initialize(false);
  db.directory = [];
  const actor = "admin@example.test";
  for (const employee of testRoster)
    execute(db, { type: "employee", employee }, actor);
  assert.equal(db.prefs.members, undefined);
  assert.deepEqual(db.prefs.owners, [db.prefs.me]);
  assert.equal(findMember(db, analyst.email), undefined);
  execute(db, { type: "directoryOwner", id: analyst.id }, actor);
  assert.ok(db.prefs.owners.includes(analyst.name));
  execute(db, { type: "prefs", prefs: { autoAssign: true } }, actor);
  for (let i = 0; i < 4; i++)
    assert.equal(add(db, "Leads", { name: "Lead " + i }).owner, db.prefs.me);
  assert.equal(
    add(db, "Tasks", {
      name: "Prepare a sample",
      owner: analyst.name,
      date: today(),
    }).owner,
    analyst.name,
  );
  assert.throws(
    () => execute(db, { type: "directoryOwner", id: analyst.id }, actor),
    /already/,
  );
});
test("member projections and commands exclude the private directory even with All access", () => {
  const { db, manager } = departmentFixture();
  db.directory = testRoster;
  const viewer: Member = { ...manager, scope: "All" };
  const snap = projected(db, viewer);
  assert.equal(snap.directory, undefined);
  assert.ok(!JSON.stringify(snap).includes(analyst.username));
  for (const type of ["directoryOwner", "employee"])
    assert.throws(
      () =>
        execute(
          db,
          { type, id: analyst.id, employee: analyst },
          manager.email,
          viewer,
        ),
      /profile/,
    );
});
test("membership links use stable employee IDs and restrict duplicate or invalid IDs", () => {
  const db = initialize(false);
  db.directory = testRoster;
  const member: Member = {
    employeeId: analyst.id,
    owner: analyst.name,
    department: "Agency",
    scope: "Assigned",
    profile: "Agency",
    email: "sign-in@example.test",
    enabled: true,
  };
  const link = (members: Member[]) =>
    apply(db, {
      type: "prefs",
      prefs: { members, owners: [analyst.name, leadEmployee.name] },
    });
  link([member]);
  assert.equal(memberIndex(analyst, db.prefs.members!), 0);
  assert.throws(
    () =>
      link([
        member,
        { ...member, owner: leadEmployee.name, email: leadEmployee.email },
      ]),
    /One CRM/,
  );
  assert.throws(
    () => link([{ ...member, employeeId: "unknown" }]),
    /workspace/,
  );
  assert.ok(!canRead(projected(db, member), "Invoices"));
  assert.ok(!canRead(projected(db, { ...member, profile: "HR" }), "Leads"));
});
test("course enrollments default the fee, enforce seats and block duplicates", () => {
  const db = initialize(false);
  const course = add(db, "Courses", {
    name: "SEO Batch",
    amount: 15000,
    seats: 2,
    date: today(),
    end: plus(30),
  });
  assert.throws(
    () =>
      add(db, "Courses", {
        name: "Bad",
        amount: 1,
        date: today(),
        end: plus(-1),
      }),
    /end date/,
  );
  assert.throws(() => add(db, "Enrollments", { name: "No course" }), /course/i);
  const a = add(db, "Enrollments", {
    name: "Student A",
    course: course.id,
    email: "a@example.com",
  });
  assert.equal(a.amount, 15000);
  assert.equal(a.paid, 0);
  assert.equal(a.date, today());
  assert.throws(
    () =>
      add(db, "Enrollments", {
        name: "student a",
        course: course.id,
        email: "A@example.com",
      }),
    /already enrolled/,
  );
  add(db, "Enrollments", {
    name: "Student B",
    course: course.id,
    phone: "999",
  });
  assert.throws(
    () => add(db, "Enrollments", { name: "Student C", course: course.id }),
    /full/,
  );
  // Dropping a student frees the seat.
  apply(db, { type: "save", id: a.id, data: { state: "Dropped" } });
  add(db, "Enrollments", { name: "Student C", course: course.id });
});
test("enrollment fee payments track balance and import skips duplicates", () => {
  const db = initialize(false);
  const course = add(db, "Courses", { name: "AI Course", amount: 20000 });
  const e = add(db, "Enrollments", {
    name: "Student",
    course: course.id,
    email: "s@example.com",
  });
  apply(db, { type: "pay", id: e.id, amount: 5000, note: "UPI-1" });
  assert.equal(e.paid, 5000);
  assert.throws(
    () => apply(db, { type: "pay", id: e.id, amount: 15001, note: "UPI-2" }),
    /outstanding/,
  );
  assert.throws(
    () => apply(db, { type: "pay", id: e.id, amount: 100, note: "upi-1" }),
    /already been recorded/,
  );
  const result = apply(db, {
    type: "import",
    mod: "Enrollments",
    items: [
      { name: "Student", course: course.id, email: "s@example.com" },
      { name: "New", course: course.id, email: "n@example.com" },
    ],
  });
  assert.match(result.message, /1 imported, 1 duplicates skipped/);
  assert.equal(active(db.rows, "Enrollments").length, 2);
});
test("demo workspace includes courses and enrollments", () => {
  const demo = initialize(true);
  assert.equal(active(demo.rows, "Courses").length, 3);
  assert.equal(active(demo.rows, "Enrollments").length, 5);
});

// Audit acceptance scenarios (fictional families and batches).
function family() {
  const db = initialize(false);
  const python = add(db, "Courses", { name: "Python Jan", amount: 8000 });
  const speaking = add(db, "Courses", { name: "Speaking Jan", amount: 6000 });
  const telugu = add(db, "Courses", { name: "Telugu Jan", amount: 5000 });
  const guardian = add(db, "Contacts", {
    name: "Guardian",
    phone: "+91 90000 00001",
  });
  const learner = (name: string) =>
    add(db, "Contacts", {
      name,
      phone: "+91 90000 00001",
      guardian: guardian.id,
    });
  return { db, python, speaking, telugu, guardian, learner };
}
test("one guardian, two learners and three interests stay separate", () => {
  const { db, python, speaking, telugu, guardian, learner } = family();
  const a = learner("Child A"),
    b = learner("Child B");
  assert.equal(active(db.rows, "Contacts").length, 3);
  assert.throws(() => learner("child a"), /existing contact/);
  assert.throws(
    () =>
      apply(db, { type: "save", id: guardian.id, data: { guardian: a.id } }),
    /guardian/,
  );
  const interest = (contact: Row, course: Row) =>
    add(db, "Deals", {
      name: contact.name + " – " + course.name,
      pipeline: "Course",
      contact: contact.id,
      course: course.id,
      amount: course.amount,
      date: plus(7),
    });
  const deals = [
    interest(a, python),
    interest(a, speaking),
    interest(b, telugu),
  ];
  assert.equal(deals[0].state, "New");
  assert.throws(
    () =>
      apply(db, { type: "save", id: deals[0].id, data: { state: "Proposal" } }),
    /valid stage/,
  );
  apply(db, { type: "save", id: deals[0].id, data: { state: "Closed Won" } });
  add(db, "Enrollments", {
    name: a.name,
    contact: a.id,
    course: python.id,
    link: deals[0].id,
  });
  assert.equal(
    active(db.rows, "Deals").filter((d) => !d.state.startsWith("Closed"))
      .length,
    2,
  );
  assert.equal(total([deals[1]], true), 600);
});
test("siblings share a phone without merging; a repeat enquiry does not duplicate", () => {
  const db = initialize(false);
  const lead = add(db, "Leads", {
    name: "Child A",
    phone: "+91 90000 00001",
    source: "Website",
  });
  assert.throws(
    () =>
      add(db, "Leads", {
        name: "Child A",
        phone: "+91 90000 00001",
        source: "WhatsApp",
      }),
    /existing lead/,
  );
  apply(db, { type: "note", id: lead.id, note: "Followed up on WhatsApp" });
  const sibling = add(db, "Leads", {
    name: "Child B",
    phone: "+91 90000 00001",
    source: "WhatsApp",
  });
  apply(db, { type: "convert", id: lead.id });
  apply(db, { type: "convert", id: sibling.id });
  const contacts = active(db.rows, "Contacts");
  assert.deepEqual(contacts.map((c) => c.name).sort(), ["Child A", "Child B"]);
  const a = contacts.find((c) => c.name === "Child A")!;
  assert.ok(a.history.some((h) => h.body.includes("WhatsApp")));
});
test("missed demo, reschedule and next batch keep one opportunity and one enrollment", () => {
  const { db, python, learner } = family();
  const jan = python,
    feb = add(db, "Courses", { name: "Python Feb", amount: 8000, seats: 1 });
  const a = learner("Child A");
  const deal = add(db, "Deals", {
    name: "Python",
    pipeline: "Course",
    contact: a.id,
    course: jan.id,
    amount: 8000,
    date: plus(7),
  });
  const demo = add(db, "Meetings", {
    name: "Python demo",
    category: "Demo",
    link: deal.id,
    date: plus(1),
    time: "17:00",
    duration: 45,
  });
  apply(db, { type: "save", id: demo.id, data: { state: "No-show" } });
  const again = add(db, "Meetings", {
    name: "Python demo",
    category: "Demo",
    link: deal.id,
    date: plus(3),
    time: "17:00",
    duration: 45,
  });
  apply(db, { type: "save", id: again.id, data: { state: "Completed" } });
  apply(db, { type: "save", id: deal.id, data: { state: "Closed Won" } });
  const e = add(db, "Enrollments", {
    name: a.name,
    contact: a.id,
    course: jan.id,
    link: deal.id,
  });
  apply(db, { type: "save", id: e.id, data: { course: feb.id } });
  assert.match(e.history[0].body, /Moved from Python Jan to Python Feb/);
  assert.deepEqual(
    active(db.rows, "Meetings")
      .filter((m) => m.link === deal.id)
      .map((m) => m.state)
      .sort(),
    ["Completed", "No-show"],
  );
  assert.equal(active(db.rows, "Deals").length, 1);
  assert.equal(active(db.rows, "Enrollments").length, 1);
  const other = add(db, "Enrollments", { name: "Other", course: jan.id });
  assert.throws(
    () => apply(db, { type: "save", id: other.id, data: { course: feb.id } }),
    /full/,
  );
});
test("siblings join one batch; the same learner cannot enroll twice", () => {
  const { db, python, learner } = family();
  const a = learner("Child A"),
    b = learner("Child B");
  for (const c of [a, b])
    add(db, "Enrollments", {
      name: c.name,
      contact: c.id,
      phone: c.phone,
      course: python.id,
    });
  assert.throws(
    () =>
      add(db, "Enrollments", {
        name: "Child A",
        phone: a.phone,
        course: python.id,
      }),
    /already enrolled/,
  );
});
test("refunds reduce the amount paid, need a unique reference and stay admin-only", () => {
  const { db, python } = family();
  const e = add(db, "Enrollments", { name: "Learner", course: python.id });
  apply(db, { type: "pay", id: e.id, amount: 8000, note: "UPI-9" });
  assert.throws(
    () => apply(db, { type: "refund", id: e.id, amount: 8001, note: "R-1" }),
    /no more than/,
  );
  apply(db, { type: "refund", id: e.id, amount: 3000, note: "R-1" });
  assert.equal(e.paid, 5000);
  assert.equal(e.history[0].kind, "refund");
  assert.throws(
    () => apply(db, { type: "refund", id: e.id, amount: 1, note: "r-1" }),
    /already been recorded/,
  );
  const contact = add(db, "Contacts", { name: "Buyer" });
  const inv = add(db, "Invoices", {
    name: "App",
    link: contact.id,
    quantity: 1,
    unit: 999,
    date: plus(1),
  });
  apply(db, { type: "pay", id: inv.id, amount: 999, note: "P-1" });
  assert.equal(inv.state, "Paid");
  apply(db, { type: "refund", id: inv.id, amount: 999, note: "R-2" });
  assert.equal(inv.state, "Unpaid");
});
test("staff see the whole catalogue but cannot link records outside their access", () => {
  const db = initialize(false);
  apply(db, {
    type: "prefs",
    prefs: {
      owners: [db.prefs.me, "Counsellor"],
      profiles: [
        {
          name: "Counselling",
          rights: { Leads: "Edit", Contacts: "Edit", Enrollments: "Edit" },
        },
      ],
      members: [
        {
          email: "counsellor@example.test",
          owner: "Counsellor",
          profile: "Sales",
          enabled: true,
          scope: "Assigned",
          department: "Sales",
        },
      ],
    },
  });
  const course = add(db, "Courses", { name: "Public Speaking", amount: 6000 });
  const product = add(db, "Products", {
    name: "Mental Maths app",
    amount: 499,
  });
  const hidden = add(db, "Contacts", { name: "Admin's contact" });
  const member = db.prefs.members![0];
  const view = projected(db, member);
  assert.ok(view.rows.some((r) => r.id === course.id));
  assert.ok(view.rows.some((r) => r.id === product.id));
  assert.ok(!view.rows.some((r) => r.id === hidden.id));
  execute(
    db,
    {
      type: "save",
      mod: "Enrollments",
      data: { name: "Kid", course: course.id },
    },
    member.email,
    member,
  );
  for (const cmd of [
    {
      type: "save",
      mod: "Contacts",
      data: { name: "Learner", guardian: hidden.id },
    },
    { type: "refund", id: course.id, amount: 1, note: "x" },
  ])
    assert.throws(
      () => execute(structuredClone(db), cmd, member.email, member),
      /profile/,
    );
  const limited = { ...member, profile: "Counselling" };
  assert.ok(!projected(db, limited).rows.some((r) => r.id === course.id));
  assert.throws(
    () =>
      execute(
        structuredClone(db),
        {
          type: "save",
          mod: "Enrollments",
          data: { name: "Kid 2", course: course.id },
        },
        member.email,
        limited,
      ),
    /profile/,
  );
});
test("agency deals keep their original stages and need no pipeline value", () => {
  const db = initialize(false);
  const d = add(db, "Deals", { name: "Retainer", amount: 1000, date: plus(9) });
  assert.equal(d.pipeline, undefined);
  assert.equal(d.state, "Qualification");
  assert.throws(
    () =>
      apply(db, { type: "save", id: d.id, data: { state: "Demo Attended" } }),
    /valid stage/,
  );
});

import { dailyReport, groupOf, metricKeys } from "../app/report";
test("daily report counts each record once and groups reconcile to the total", () => {
  const db = initialize(false);
  apply(db, {
    type: "prefs",
    prefs: {
      owners: [db.prefs.me, "Counsellor"],
      fields: [
        {
          mod: "Courses",
          label: "Brand",
          kind: "Picklist",
          options: ["Academy", "Juniors"],
        },
        {
          mod: "Leads",
          label: "Brand",
          kind: "Picklist",
          options: ["Academy", "Juniors"],
        },
      ],
    },
  });
  const python = add(db, "Courses", {
    name: "Python",
    amount: 8000,
    date: plus(30),
    custom: { Brand: "Juniors" },
  });
  add(db, "Leads", {
    name: "Kid",
    phone: "1",
    source: "WhatsApp",
    custom: { Brand: "Juniors" },
  });
  add(db, "Leads", {
    name: "Adult",
    phone: "2",
    source: "Website",
    owner: "Counsellor",
    custom: { Brand: "Academy" },
  });
  add(db, "Leads", { name: "Walk-in", phone: "3", source: "Walk-in" });
  const deal = add(db, "Deals", {
    name: "Kid – Python",
    pipeline: "Course",
    course: python.id,
    amount: 8000,
    date: plus(5),
  });
  apply(db, { type: "save", id: deal.id, data: { state: "Follow-up" } });
  for (const state of ["Completed", "No-show"]) {
    const m = add(db, "Meetings", {
      name: "Demo",
      category: "Demo",
      link: deal.id,
      date: today(),
      time: "10:00",
      duration: 30,
    });
    apply(db, { type: "save", id: m.id, data: { state } });
  }
  const e = add(db, "Enrollments", { name: "Kid", course: python.id });
  apply(db, { type: "pay", id: e.id, amount: 5000, note: "P1" });
  apply(db, { type: "refund", id: e.id, amount: 1000, note: "R1" });
  const byId = new Map(db.rows.map((r) => [r.id, r]));
  assert.equal(groupOf(e, "Brand", byId), "Juniors");
  assert.equal(groupOf(deal, "Brand", byId), "Juniors");
  for (const by of ["owner", "source", "Brand"]) {
    const { groups, totals } = dailyReport(db.rows, by, today(), today());
    for (const k of metricKeys)
      assert.equal(
        groups.reduce((n, [, c]) => n + c[k], 0),
        totals[k],
        by + " " + k,
      );
    assert.equal(totals.leads, 3);
    assert.equal(totals.interests, 1);
    assert.equal(totals.demosBooked, 2);
    assert.equal(totals.demosAttended, 1);
    assert.equal(totals.noShows, 1);
    assert.equal(totals.enrollments, 1);
    assert.equal(totals.nextBatch, 1);
    assert.equal(totals.gross, 5000);
    assert.equal(totals.refunds, 1000);
    assert.equal(totals.net, 4000);
  }
  const brands = dailyReport(db.rows, "Brand", today(), today()).groups;
  assert.deepEqual(
    brands.map(([g]) => g),
    ["Academy", "Juniors", "Unassigned"],
  );
  const tomorrow = dailyReport(db.rows, "owner", plus(1), plus(1)).totals;
  assert.equal(tomorrow.leads + tomorrow.gross + tomorrow.demosBooked, 0);
});

test("converted leads stay traceable for their owner and keep their history on the contact", () => {
  const db = initialize(false);
  apply(db, {
    type: "prefs",
    prefs: {
      owners: [db.prefs.me, "Counsellor"],
      members: [
        {
          email: "c@example.test",
          owner: "Counsellor",
          profile: "Sales",
          enabled: true,
          scope: "Assigned",
          department: "Sales",
        },
      ],
    },
  });
  const lead = add(db, "Leads", { name: "Learner", owner: "Counsellor" });
  apply(db, { type: "note", id: lead.id, note: "Asked about weekend batch" });
  const contact = apply(db, { type: "convert", id: lead.id }).id;
  const view = projected(db, db.prefs.members![0]);
  const seen = view.rows.find((r) => r.id === lead.id);
  assert.equal(seen?.converted, contact);
  const person = view.rows.find((r) => r.id === contact)!;
  assert.ok(person.history.some((h) => h.body.includes("weekend batch")));
});

test("a new lead opens a course deal automatically; a repeat enquiry adds a note instead", () => {
  const db = seed(false);
  const batch = add(db, "Courses", {
    name: "Python Jan",
    amount: 8000,
    date: plus(20),
  });
  const r = apply(db, {
    type: "save",
    mod: "Leads",
    data: {
      name: "Child A",
      phone: "+91 90000 00001",
      source: "Website",
      course: batch.id,
    },
  });
  assert.equal(r.message, "Lead saved and course deal opened");
  const deal = db.rows.find((x) => x.id === r.id)!;
  assert.equal(deal.mod, "Deals");
  assert.equal(deal.pipeline, "Course");
  assert.equal(deal.state, "New");
  assert.equal(deal.course, batch.id);
  assert.equal(deal.amount, 8000);
  assert.equal(deal.date, batch.date);
  const lead = db.rows.find((x) => x.mod === "Leads")!;
  assert.equal(lead.converted, deal.contact);
  const task = active(db.rows, "Tasks")[0];
  assert.equal(task.link, deal.contact);
  // Same person, same course, now via WhatsApp: no second deal.
  const again = apply(db, {
    type: "save",
    mod: "Leads",
    data: {
      name: "Child A",
      phone: "+91 90000 00001",
      source: "WhatsApp",
      course: batch.id,
    },
  });
  assert.equal(again.message, "Lead saved and added to the existing contact");
  assert.equal(active(db.rows, "Deals").length, 1);
  assert.ok(deal.history.some((h) => h.body.includes("via WhatsApp")));
  // A sibling on the same phone gets their own contact and deal.
  add(db, "Leads", { name: "Child B", phone: "+91 90000 00001" });
  assert.equal(active(db.rows, "Contacts").length, 2);
  assert.equal(active(db.rows, "Deals").length, 2);
  // Imports follow the same rule.
  apply(db, {
    type: "import",
    mod: "Leads",
    items: [{ name: "Imported", email: "imp@example.test" }],
  });
  assert.equal(active(db.rows, "Deals").length, 3);
  // The switch turns it off.
  apply(db, { type: "prefs", prefs: { autoDeal: false } });
  add(db, "Leads", { name: "Manual", email: "manual@example.test" });
  assert.equal(active(db.rows, "Leads").length, 1);
});
test("staff whose profile cannot create deals keep a plain lead", () => {
  const db = seed(false);
  apply(db, {
    type: "prefs",
    prefs: {
      owners: [db.prefs.me, "Marketer", "Counsellor"],
      members: [
        {
          email: "dm@example.test",
          owner: "Marketer",
          profile: "Digital Marketing",
          enabled: true,
          scope: "Assigned",
          department: "Digital Marketing",
        },
        {
          email: "c@example.test",
          owner: "Counsellor",
          profile: "Sales",
          enabled: true,
          scope: "Assigned",
          department: "Sales",
        },
      ],
    },
  });
  const [marketer, counsellor] = db.prefs.members!;
  const lead = { type: "save", mod: "Leads", data: { name: "Enquiry" } };
  execute(db, structuredClone(lead), marketer.email, marketer);
  assert.equal(active(db.rows, "Leads").length, 1);
  assert.equal(active(db.rows, "Deals").length, 0);
  execute(
    db,
    { type: "save", mod: "Leads", data: { name: "Second", company: "Acme" } },
    counsellor.email,
    counsellor,
  );
  const deal = active(db.rows, "Deals")[0];
  assert.equal(deal.owner, "Counsellor");
});

import { intakeLead, openCourses, Spam } from "../app/intake";
test("intake validates form fields, maps courses and tags the source", () => {
  const db = seed(false);
  const batch = add(db, "Courses", { name: "Python Jan", amount: 8000 });
  add(db, "Courses", { name: "Old batch", amount: 1, state: "Completed" });
  const courses = openCourses(db.rows);
  assert.deepEqual(
    courses.map((c) => c.name),
    ["Python Jan"],
  );
  const lead = intakeLead(
    {
      name: "  Riya   Rao ",
      phone: "+91 90000 12345",
      email: "RIYA@Example.test",
      course: "python jan",
      message: "Weekend batch?",
      utm_campaign: "diwali",
      heard: "Instagram",
    },
    courses,
    "Website",
  );
  assert.equal(lead.name, "Riya Rao");
  assert.equal(lead.email, "riya@example.test");
  assert.equal(lead.source, "Website");
  assert.equal(lead.course, batch.id);
  assert.match(lead.description!, /Weekend batch\?/);
  assert.match(lead.description!, /UTM campaign: diwali/);
  assert.match(lead.description!, /Heard about us via: Instagram/);
  const unknown = intakeLead(
    { name: "A", email: "a@example.test", course: "Robotics" },
    courses,
    "Walk-in",
  );
  assert.equal(unknown.course, undefined);
  assert.match(unknown.description!, /Course asked about: Robotics/);
  for (const [body, msg] of [
    [{ phone: "123456789" }, /name/],
    [{ name: "A" }, /phone number or email/],
    [{ name: "A", phone: "12ab" }, /valid phone/],
    [{ name: "A", email: "nope" }, /valid email/],
  ] as const)
    assert.throws(() => intakeLead(body, courses, "Website"), msg);
  assert.throws(
    () =>
      intakeLead(
        { name: "Bot", email: "b@example.test", company_website: "x" },
        courses,
        "Website",
      ),
    Spam,
  );
  // The lead goes through the normal rules: here an automatic course deal.
  const r = apply(db, { type: "save", mod: "Leads", data: lead });
  assert.equal(db.rows.find((x) => x.id === r.id)?.course, batch.id);
});
test("lead capture keys store only a hash, are admin-only and revocable", () => {
  const db = seed(false);
  const hash = "a".repeat(64);
  assert.throws(
    () =>
      apply(db, { type: "intake", data: { name: "Site", source: "Website" } }),
    /could not be created/,
  );
  assert.throws(
    () =>
      apply(db, {
        type: "intake",
        secretHash: hash,
        data: { name: "Site", source: "Email" },
      }),
    /Website or Walk-in/,
  );
  apply(db, {
    type: "intake",
    secretHash: hash,
    data: { name: "Site", source: "Website" },
  });
  const [k] = db.prefs.intake!;
  assert.equal(k.hash, hash);
  assert.ok(!JSON.stringify(db.prefs).includes("bl_"));
  apply(db, {
    type: "prefs",
    prefs: { org: "Renamed", me: db.prefs.me, owners: db.prefs.owners },
  });
  assert.equal(db.prefs.intake!.length, 1);
  apply(db, {
    type: "prefs",
    prefs: {
      owners: [db.prefs.me, "Staff"],
      members: [
        {
          email: "s@example.test",
          owner: "Staff",
          profile: "Sales",
          enabled: true,
          scope: "All",
          department: "Sales",
        },
      ],
    },
  });
  const member = db.prefs.members![0];
  assert.equal(projected(db, member).prefs.intake, undefined);
  assert.throws(
    () =>
      execute(
        structuredClone(db),
        { type: "intake", id: k.id, note: "revoke" },
        member.email,
        member,
      ),
    /profile/,
  );
  apply(db, { type: "intake", id: k.id, note: "revoke" });
  assert.equal(db.prefs.intake!.length, 0);
});

test("demos move their course deal forward automatically, never backwards", () => {
  const db = seed(false);
  const contact = add(db, "Contacts", { name: "Learner" });
  const deal = add(db, "Deals", {
    name: "Python",
    pipeline: "Course",
    contact: contact.id,
    amount: 8000,
    date: plus(7),
  });
  const demo = (link: string, category = "Demo") =>
    add(db, "Meetings", {
      name: "Demo",
      category,
      link,
      date: plus(1),
      time: "17:00",
      duration: 30,
    });
  demo(deal.id, "Meeting");
  assert.equal(deal.state, "New");
  const first = demo(deal.id);
  assert.equal(deal.state, "Demo Scheduled");
  apply(db, { type: "save", id: first.id, data: { state: "No-show" } });
  assert.equal(deal.state, "Demo Scheduled");
  const second = demo(contact.id);
  apply(db, { type: "save", id: second.id, data: { state: "Completed" } });
  assert.equal(deal.state, "Demo Attended");
  assert.ok(deal.history.some((h) => h.body.includes("automatically")));
  apply(db, { type: "save", id: deal.id, data: { state: "Follow-up" } });
  demo(deal.id);
  assert.equal(deal.state, "Follow-up");
  // Agency deals and blueprint requirements are respected.
  const agency = add(db, "Deals", { name: "B2B", amount: 1, date: plus(3) });
  demo(agency.id);
  assert.equal(agency.state, "Qualification");
  apply(db, {
    type: "prefs",
    prefs: { gates: { "Demo Scheduled": ["description"] } },
  });
  const gated = add(db, "Deals", {
    name: "Gated",
    pipeline: "Course",
    amount: 1,
    date: plus(3),
  });
  const m = demo(gated.id);
  assert.equal(m.category, "Demo");
  assert.equal(gated.state, "New");
  assert.match(gated.history[0].body, /requires description/);
});
test("staff without deal rights can log demos; the stage stays", () => {
  const db = seed(false);
  apply(db, {
    type: "prefs",
    prefs: {
      owners: [db.prefs.me, "Marketer"],
      members: [
        {
          email: "dm@example.test",
          owner: "Marketer",
          profile: "Digital Marketing",
          enabled: true,
          scope: "All",
          department: "Digital Marketing",
        },
      ],
    },
  });
  const deal = add(db, "Deals", {
    name: "Python",
    pipeline: "Course",
    owner: "Marketer",
    amount: 1,
    date: plus(3),
  });
  const member = db.prefs.members![0];
  execute(
    db,
    {
      type: "save",
      mod: "Meetings",
      data: {
        name: "Demo",
        category: "Demo",
        link: deal.id,
        date: plus(1),
        time: "10:00",
        duration: 30,
      },
    },
    member.email,
    member,
  );
  assert.equal(active(db.rows, "Meetings").length, 1);
  assert.equal(deal.state, "New");
});
