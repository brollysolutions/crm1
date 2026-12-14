import { employeeSchema, upsertEmployee } from "./directory";
import { routeOwner, profilesFor, departments, due } from "./policy";
import { z } from "zod";
import { intakeSources } from "./intake";
import {
  type Db,
  type Mod,
  type Row,
  type EventItem,
  activity,
  modules,
  matchContact,
  status,
  now,
  today,
  plus,
  lower,
  visible,
  active,
  rupee,
  stateLabel,
  enrolledCount,
  stagesFor,
  courseStages,
  pipelines,
  meetingTypes,
} from "./model";
const label = z.string().trim().max(200),
  long = z.string().trim().max(4000),
  money = z.number().min(0).max(999999999999).finite();
const record = z
  .object({
    name: label.min(1, "Name is required"),
    state: label,
    owner: label,
    email: z.union([label.email(), z.literal("")]),
    phone: label,
    company: label,
    source: label,
    account: label,
    contact: label,
    amount: money,
    date: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/)
      .or(z.literal("")),
    time: z
      .string()
      .regex(/^([01]\d|2[0-3]):[0-5]\d$/)
      .or(z.literal("")),
    priority: label,
    duration: z.number().int().positive().max(1440),
    description: long,
    industry: label,
    position: label,
    location: label,
    link: label,
    product: label,
    quantity: z.number().int().positive().max(99999),
    unit: money,
    reason: label,
    course: label,
    guardian: label,
    pipeline: z.enum(pipelines),
    category: z.enum(meetingTypes as [string, ...string[]]),
    trainer: label,
    seats: z.number().int().positive().max(100000),
    end: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/)
      .or(z.literal("")),
    custom: z.record(label),
  })
  .partial();
const prefs = z
  .object({
    org: label.min(1),
    me: label.min(1),
    owners: z.array(label.min(1)).min(1).max(100),
    autoTask: z.boolean(),
    autoDeal: z.boolean(),
    autoAssign: z.boolean(),
    autoOnboard: z.boolean(),
    requireReason: z.boolean(),
    gates: z.record(
      z.array(
        z.enum(["account", "contact", "source", "amount", "description"]),
      ),
    ),
    target: money,
    profiles: z
      .array(
        z.object({
          name: label.min(1),
          rights: z.record(z.enum(modules), z.enum(["Hidden", "View", "Edit"])),
        }),
      )
      .max(30 + departments.length),
    members: z
      .array(
        z.object({
          employeeId: label.min(1).optional(),
          email: label.email().toLowerCase(),
          owner: label.min(1),
          profile: label.min(1),
          enabled: z.boolean(),
          department: z.enum(departments).optional(),
          scope: z.enum(["Assigned", "Team", "All"]),
        }),
      )
      .max(100),
    scoring: z.record(z.number().int().min(-100).max(100)),
    workdays: z.array(z.number().int().min(0).max(6)).min(1).max(7),
    delay: z.number().int().min(0).max(30),
    probabilities: z.array(z.number().int().min(0).max(100)).length(7),
    routes: z
      .array(
        z.object({
          name: label.min(1),
          key: z.enum(["company", "source", "location", "state"]),
          value: label.min(1),
          owners: z.array(label.min(1)).min(1).max(100),
          enabled: z.boolean(),
        }),
      )
      .max(50),
    templates: z
      .array(
        z.object({
          name: label.min(1),
          subject: label.min(1),
          body: long.min(1),
        }),
      )
      .max(30),
    fields: z
      .array(
        z.object({
          mod: z.enum(modules),
          label: label.min(1),
          kind: z.enum(["Text", "Date", "Number", "Picklist"]).optional(),
          options: z.array(label.min(1)).max(100).optional(),
          required: z.boolean().optional(),
        }),
      )
      .max(100),
  })
  .partial();
const schema = z.object({
  employee: employeeSchema.optional(),
  type: label,
  id: label.optional(),
  ids: z.array(label).max(2000).optional(),
  mod: z.enum(modules).optional(),
  data: record.optional(),
  items: z.array(record).max(500).optional(),
  createDeal: z.boolean().optional(),
  autoDeal: z.boolean().optional(),
  autoStage: z.boolean().optional(),
  secretHash: z
    .string()
    .regex(/^[0-9a-f]{64}$/)
    .optional(),
  note: long.optional(),
  amount: money.optional(),
  prefs: prefs.optional(),
});
const must: (ok: unknown, msg: string) => asserts ok = (ok, msg) => {
  if (!ok) throw Error(msg);
};
const cleanMoney = (n: number) => Math.round(n * 100) / 100;

// Commands operate on an isolated request snapshot. A rejected command never reaches storage.
export function apply(db: Db, cmd: unknown) {
  const parsed = schema.safeParse(cmd);
  if (!parsed.success)
    throw Error(
      parsed.error.issues[0].path.join(" ") +
        " • " +
        parsed.error.issues[0].message,
    );
  const a = parsed.data,
    d = a.data || {},
    rows = db.rows,
    dirty = new Set<Row>(),
    stamp = now();
  const get = (id?: string) => rows.find((r) => r.id === id);
  const touch = (r: Row, body: string, extra: Partial<EventItem> = {}) => {
    dirty.add(r);
    r.history.unshift({ time: stamp, body, ...extra });
  };
  const validate = (r: Row) => {
    must(r.name, "Enter a name or subject.");
    for (const field of db.prefs.fields.filter((f) => f.mod === r.mod)) {
      const val = r.custom?.[field.label]?.trim();
      if (field.required && r.mod === "Leads")
        must(val, "Complete the required field " + field.label + ".");
      if (!val) continue;
      if (field.kind === "Picklist")
        must(
          field.options?.includes(val),
          "Choose a listed value for " + field.label + ".",
        );
      if (field.kind === "Number")
        must(
          Number.isFinite(Number(val)),
          "Enter a number for " + field.label + ".",
        );
      if (field.kind === "Date")
        must(
          !isNaN(Date.parse(val)) && plus(0, val) === val,
          "Enter a date for " + field.label + ".",
        );
    }
    must(db.prefs.owners.includes(r.owner), "Choose a listed owner.");
    must(
      (r.mod === "Deals" ? stagesFor(r) : status[r.mod]).includes(r.state),
      "Choose a valid " + stateLabel(r.mod).toLowerCase() + ".",
    );
    if (r.guardian) {
      const g = get(r.guardian);
      must(
        r.mod === "Contacts" &&
          g &&
          g.mod === "Contacts" &&
          g.id !== r.id &&
          g.guardian !== r.id,
        "Choose another contact as the guardian.",
      );
    }
    if (r.mod === "Enrollments" && r.link)
      must(get(r.link)?.mod === "Deals", "Link the enrollment to a deal.");
    if (r.date)
      must(
        !isNaN(Date.parse(r.date)) && plus(0, r.date) === r.date,
        "Enter a valid date.",
      );
    if (
      r.mod === "Deals" ||
      activity(r.mod) ||
      ["Quotes", "Invoices"].includes(r.mod)
    )
      must(r.date, "A date is required.");
    if (r.mod === "Calls" || r.mod === "Meetings")
      must(r.time, "Choose a time.");
    if (r.mod === "Deals" || r.mod === "Products")
      must(r.amount != null, "Enter an amount.");
    if (r.mod === "Courses") {
      must(r.amount != null, "Enter the course fee.");
      if (r.end) {
        must(
          !isNaN(Date.parse(r.end)) && plus(0, r.end) === r.end,
          "Enter a valid batch end date.",
        );
        must(
          !r.date || r.end >= r.date,
          "The batch end date must be on or after the start date.",
        );
      }
      if (r.seats)
        must(
          enrolledCount(rows, r.id) <= r.seats,
          "More students are already enrolled than the new seat count.",
        );
    }
    if (r.mod === "Enrollments") {
      must(r.course, "Choose a course.");
      must(r.amount != null, "Enter the course fee.");
      r.paid = r.paid || 0;
      must(
        r.paid <= r.amount,
        "The course fee cannot be less than the fee already paid.",
      );
      must(
        !enrollDuplicate(r),
        "This student is already enrolled in this course.",
      );
      const batch = get(r.course);
      if (batch?.seats && r.state !== "Dropped")
        must(
          enrolledCount(rows, batch.id) <= batch.seats,
          batch.name + " is full (" + batch.seats + " seats).",
        );
    }
    for (const [field, mod] of [
      ["account", "Accounts"],
      ["contact", "Contacts"],
      ["product", "Products"],
      ["course", "Courses"],
      ["link", ""],
    ] as const) {
      if (r[field]) {
        const related = get(r[field]);
        must(
          related && related.id !== r.id && (!mod || mod === related.mod),
          "Invalid related record.",
        );
      }
    }
    if (r.mod === "Leads" || r.mod === "Contacts")
      must(
        !matchContact(rows, r, r.mod),
        "An existing " +
          r.mod.slice(0, -1).toLowerCase() +
          " has this phone number or email.",
      );
    if (r.mod === "Accounts")
      must(
        !active(rows, "Accounts").some(
          (c) => c.id !== r.id && lower(c.name) === lower(r.name),
        ),
        "An account with this name already exists.",
      );
    if (r.mod === "Deals") {
      const required = db.prefs.gates?.[r.state] || [];
      const missing = required.filter((field) => !r[field as keyof Row]);
      must(
        !missing.length,
        "Blueprint • " +
          r.state +
          " requires " +
          missing.join(", ") +
          ". Open the deal to add these details.",
      );
      if (r.state === "Closed Won")
        must(
          r.amount && r.amount > 0,
          "Enter a positive deal amount before marking it won.",
        );
      if (r.state === "Closed Lost" && db.prefs.requireReason)
        must(r.reason, "Add the reason for losing this deal.");
      if (!r.state.startsWith("Closed")) {
        delete r.closed;
        delete r.reason;
      } else {
        r.closed = r.closed || today();
        if (r.state === "Closed Won") delete r.reason;
      }
    }
    if (["Invoices", "Quotes"].includes(r.mod)) {
      must(
        r.quantity && r.unit && r.link,
        "Set the customer, quantity and unit price.",
      );
      r.unit = cleanMoney(r.unit);
      r.amount = cleanMoney(r.quantity * r.unit);
      must(r.amount > 0 && r.amount <= 999999999999, "Choose a valid total.");
      if (r.mod === "Invoices") {
        r.paid = r.paid || 0;
        must(
          r.paid <= r.amount,
          "The invoice cannot be less than the amount already paid.",
        );
        r.state =
          r.paid === r.amount ? "Paid" : r.paid ? "Partially Paid" : "Unpaid";
      }
    }
    if (r.amount != null) r.amount = cleanMoney(r.amount);
  };
  // Lead conversion: match or create the contact (and company), move the lead's
  // history and activities onto it, and optionally open a deal.
  function convertLead(l: Row, dealData: Partial<Row> | null) {
    const c = matchContact(rows, l);
    const phoneMatch =
      l.phone && matchContact(rows, { phone: l.phone, name: l.name });
    const emailMatch = l.email && matchContact(rows, { email: l.email });
    must(
      !(phoneMatch && emailMatch && phoneMatch.id !== emailMatch.id),
      "The phone and email belong to different contacts. Correct this lead before converting.",
    );
    let account =
      get(c?.account) ||
      active(rows, "Accounts").find((x) => lower(x.name) === lower(l.company));
    if (!account && l.company)
      account = create("Accounts", {
        name: l.company,
        owner: l.owner,
        industry: l.industry,
        location: l.location,
      });
    const fields = {
      name: l.name,
      owner: l.owner,
      email: l.email,
      phone: l.phone,
      source: l.source,
      account: account?.id,
      position: l.position,
      description: l.description,
      location: l.location,
    };
    const contact = c || create("Contacts", fields);
    if (c)
      for (const [key, value] of Object.entries(fields))
        if (value && !c[key as keyof Row]) Object.assign(c, { [key]: value });
    touch(contact, "Converted from lead " + l.name);
    contact.history.push(...l.history);
    l.converted = contact.id;
    touch(l, "Converted to " + contact.name);
    for (const x of rows)
      if (x.link === l.id) {
        x.link = contact.id;
        touch(x, "Linked to " + contact.name + " after lead conversion");
      }
    if (c?.account && l.company && lower(account?.name) !== lower(l.company))
      touch(contact, "Company provided in enquiry: " + l.company, {
        kind: "note",
      });
    const deal = dealData
      ? create("Deals", {
          ...dealData,
          contact: contact.id,
          account: account?.id,
          owner: l.owner,
          source: l.source || dealData.source,
        })
      : undefined;
    return { contact, deal, existing: !!c };
  }
  // A demo moves its course deal forward: booked → Demo Scheduled, attended
  // (Completed) → Demo Attended. A deal never moves backwards, closed deals are
  // left alone, and a stage whose required fields are missing is skipped with
  // a note so the demo itself still saves.
  function demoStage(m: Row) {
    if (a.autoStage === false || m.category !== "Demo") return;
    const target =
      m.state === "Completed"
        ? "Demo Attended"
        : m.state === "Scheduled"
          ? "Demo Scheduled"
          : "";
    if (!target) return;
    const linked = get(m.link);
    const deals =
      linked?.mod === "Deals"
        ? [linked]
        : linked?.mod === "Contacts"
          ? active(rows, "Deals").filter(
              (x) =>
                x.contact === linked.id &&
                x.pipeline === "Course" &&
                !x.state.startsWith("Closed"),
            )
          : [];
    if (deals.length !== 1) return;
    const deal = deals[0];
    if (
      !visible(deal) ||
      deal.pipeline !== "Course" ||
      deal.state.startsWith("Closed") ||
      courseStages.indexOf(target) <= courseStages.indexOf(deal.state)
    )
      return;
    const missing = (db.prefs.gates?.[target] || []).filter(
      (field) => !deal[field as keyof Row],
    );
    if (missing.length) {
      touch(
        deal,
        "Demo " +
          (target === "Demo Attended" ? "attended" : "booked") +
          ", but the stage stays " +
          deal.state +
          ": " +
          target +
          " requires " +
          missing.join(", ") +
          ".",
        { kind: "note" },
      );
      return;
    }
    update(deal, { state: target });
    touch(deal, "Stage moved automatically by demo: " + m.name);
  }
  // A new enquiry becomes a contact plus a course deal at its first stage. A
  // repeat enquiry for a course the person already has an open deal for is
  // added to that deal as a note instead of opening a duplicate.
  function autoDeal(l: Row) {
    const batch = get(l.course);
    const known = matchContact(rows, l);
    const current = known
      ? active(rows, "Deals").find(
          (x) =>
            x.contact === known.id &&
            x.pipeline === "Course" &&
            !x.state.startsWith("Closed") &&
            (x.course || "") === (l.course || ""),
        )
      : undefined;
    const done = convertLead(
      l,
      current
        ? null
        : {
            name: (l.name + " – " + (batch?.name || "course enquiry")).slice(
              0,
              200,
            ),
            pipeline: "Course",
            course: batch?.id,
            amount: batch?.amount ?? 0,
            date: batch?.date && batch.date > today() ? batch.date : plus(14),
          },
    );
    if (current)
      touch(
        current,
        "New enquiry" + (l.source ? " via " + l.source : "") + ": " + l.name,
        { kind: "note" },
      );
    repeat = !done.deal;
    return done.deal || current || done.contact;
  }
  // The same learner already holding a place in the same batch. Siblings often
  // share a guardian's phone or email, so contact details alone never match:
  // the linked contact, or the name plus a contact detail, must be the same.
  function enrollDuplicate(r: Partial<Row>) {
    const phone = r.phone?.replace(/\D/g, "");
    return active(rows, "Enrollments").some(
      (e) =>
        e.id !== r.id &&
        e.course === r.course &&
        e.state !== "Dropped" &&
        ((!!r.contact && e.contact === r.contact) ||
          (lower(e.name) === lower(r.name) &&
            ((!!r.email && lower(e.email) === lower(r.email)) ||
              (!!phone && e.phone?.replace(/\D/g, "") === phone)))),
    );
  }
  function create(mod: Mod, data: Partial<Row>) {
    const p = db.prefs;
    if (mod === "Enrollments") {
      const course = get(data.course);
      must(
        course && course.mod === "Courses" && visible(course),
        "Choose a course.",
      );
      must(
        !["Completed", "Inactive"].includes(course.state),
        course.name + " is " + course.state.toLowerCase() + ".",
      );
      must(
        !course.seats || enrolledCount(rows, course.id) < course.seats,
        course.name + " is full (" + course.seats + " seats).",
      );
      if (data.amount == null) data = { ...data, amount: course.amount };
      if (!data.date) data = { ...data, date: today() };
    }
    const owner = mod === "Leads" ? routeOwner(p, data) : data.owner || p.me;
    const r: Row = {
      ...data,
      mod,
      id: crypto.randomUUID(),
      name: data.name || "",
      owner,
      state:
        data.state || (mod === "Deals" ? stagesFor(data)[0] : status[mod][0]),
      created: stamp,
      history: [],
    };
    validate(r);
    rows.unshift(r);
    touch(r, "Record created");
    if (mod === "Leads" && p.autoTask)
      create("Tasks", {
        name: ("Follow up with " + r.name).slice(0, 200),
        link: r.id,
        owner,
        date: due(p),
        priority: "High",
      });
    if (mod === "Deals" && p.autoOnboard && r.state === "Closed Won")
      onboard(r);
    if (mod === "Leads" && p.autoDeal !== false && a.autoDeal !== false)
      opened = autoDeal(r);
    if (mod === "Meetings") demoStage(r);
    return r;
  }
  function onboard(r: Row) {
    const account = get(r.account);
    if (account && visible(account) && account.state === "Prospect") {
      account.state = "Customer";
      touch(account, "Converted to customer on winning " + r.name);
    }
    const name = ("Onboard " + r.name).slice(0, 200);
    if (
      !rows.some(
        (x) =>
          x.link === r.id && x.mod === "Tasks" && x.name === name && !x.deleted,
      )
    )
      create("Tasks", {
        name,
        owner: r.owner,
        date: plus(1),
        priority: "High",
        link: r.id,
      });
  }
  function update(r: Row, changes: Partial<Row>) {
    const previous = r.state,
      owner = r.owner,
      batch = r.course,
      before = { category: r.category, link: r.link };
    if (r.invoice)
      must(
        !Object.keys(changes).some(
          (k) =>
            ["unit", "quantity", "link", "product", "state"].includes(k) &&
            changes[k as keyof Row] !== r[k as keyof Row],
        ),
        "This quote has already been invoiced.",
      );
    if (r.mod === "Invoices" && r.paid)
      must(
        !["unit", "quantity", "link", "product"].some(
          (k) =>
            changes[k as keyof Row] != null &&
            changes[k as keyof Row] !== r[k as keyof Row],
        ),
        "Customer and pricing are locked after payment.",
      );
    Object.assign(r, changes);
    if (r.mod === "Deals" && r.state !== previous) delete r.closed;
    validate(r);
    if (owner !== r.owner) touch(r, "Assigned to " + r.owner);
    if (r.state !== previous) {
      touch(
        r,
        stateLabel(r.mod) +
          " changed from " +
          previous +
          " to " +
          r.state +
          (r.reason ? " • " + r.reason : ""),
      );
      if (r.mod === "Deals" && r.state === "Closed Won" && db.prefs.autoOnboard)
        onboard(r);
    } else if (owner === r.owner && !(r.course && r.course !== batch))
      touch(r, "Record updated");
    if (
      r.mod === "Meetings" &&
      (r.state !== previous ||
        r.category !== before.category ||
        r.link !== before.link)
    )
      demoStage(r);
    if (r.mod === "Enrollments" && r.course !== batch)
      touch(
        r,
        "Moved from " +
          (get(batch)?.name || "previous batch") +
          " to " +
          (get(r.course)?.name || "new batch"),
      );
  }
  let result: Row | undefined,
    opened: Row | undefined,
    repeat = false,
    message = "Changes saved";
  const one = () => {
    const r = get(a.id);
    must(r && visible(r), "This record is no longer available.");
    return r;
  };
  switch (a.type) {
    case "save": {
      if (a.id) {
        result = one();
        update(result, d);
      } else {
        must(a.mod, "Choose a module.");
        result = create(a.mod, d);
        message = "Record created";
        if (opened) {
          result = opened;
          message = repeat
            ? "Lead saved and added to the existing contact"
            : "Lead saved and course deal opened";
        }
      }
      break;
    }
    case "bulk": {
      must(a.ids?.length, "Select a record.");
      for (const id of new Set(a.ids)) {
        const r = get(id);
        must(r && !r.converted, "Missing record.");
        if (a.note === "delete") {
          r.deleted = true;
          touch(r, "Moved to recycle bin");
        } else if (a.note === "restore") {
          r.deleted = false;
          validate(r);
          touch(r, "Restored from recycle bin");
        } else if (d.owner) update(r, { owner: d.owner });
        else if (d.state) update(r, { state: d.state, reason: d.reason });
        else throw Error("Choose a bulk action.");
      }
      message =
        a.ids.length +
        " record(s) " +
        (a.note === "delete"
          ? "moved to recycle bin"
          : a.note === "restore"
            ? "restored"
            : "updated");
      break;
    }
    case "import": {
      must(a.mod && a.items?.length, "No data rows to import.");
      let added = 0;
      for (const [i, item] of a.items.entries()) {
        if (
          ((a.mod === "Leads" || a.mod === "Contacts") &&
            matchContact(rows, item, a.mod)) ||
          (a.mod === "Enrollments" && enrollDuplicate(item))
        )
          continue;
        try {
          create(a.mod, item);
          added++;
        } catch (e) {
          throw Error("Row " + (i + 2) + " • " + (e as Error).message);
        }
      }
      message =
        added +
        " imported, " +
        (a.items.length - added) +
        " duplicates skipped";
      break;
    }
    case "note": {
      result = one();
      must(a.note, "Enter a note.");
      touch(result, a.note, { kind: "note" });
      message = "Note added";
      break;
    }
    case "convert": {
      const l = one();
      must(l.mod === "Leads", "Select a lead to convert.");
      const done = convertLead(l, a.createDeal ? d : null);
      result = done.deal || done.contact;
      message =
        (done.existing ? "Existing contact updated" : "Contact created") +
        (done.deal ? " and deal opened" : "");
      break;
    }
    case "invoice": {
      const q = one();
      must(
        q.mod === "Quotes" && !q.invoice && q.state !== "Declined",
        "Only a valid, uninvoiced quote can be converted.",
      );
      result = create("Invoices", {
        quote: q.id,
        owner: q.owner,
        name: q.name,
        link: q.link,
        quantity: q.quantity,
        unit: q.unit,
        product: q.product,
        description: q.description,
        date: d.date || plus(14),
      });
      q.invoice = result.id;
      q.state = "Accepted";
      touch(q, "Converted to invoice");
      message = "Invoice created";
      break;
    }
    case "pay": {
      const i = one(),
        payment = cleanMoney(a.amount || 0);
      must(a.note, "Enter a payment reference.");
      must(
        !i.history.some(
          (h) =>
            h.kind === "payment" &&
            lower(h.body.split(" • ").slice(1).join(" • ")) === lower(a.note),
        ),
        "That payment reference has already been recorded.",
      );
      must(
        (i.mod === "Invoices" || i.mod === "Enrollments") &&
          payment > 0 &&
          payment <= cleanMoney((i.amount || 0) - (i.paid || 0)),
        "Payment must be positive and within the outstanding balance.",
      );
      i.paid = cleanMoney((i.paid || 0) + payment);
      validate(i);
      touch(i, rupee(payment) + " recorded" + (a.note ? " • " + a.note : ""), {
        kind: "payment",
        amount: payment,
      });
      result = i;
      message = "Payment recorded";
      break;
    }
    case "refund": {
      const i = one(),
        refund = cleanMoney(a.amount || 0);
      must(a.note, "Enter a refund reference.");
      must(
        !i.history.some(
          (h) =>
            h.kind === "refund" &&
            lower(h.body.split(" • ").slice(1).join(" • ")) === lower(a.note),
        ),
        "That refund reference has already been recorded.",
      );
      must(
        (i.mod === "Invoices" || i.mod === "Enrollments") &&
          refund > 0 &&
          refund <= cleanMoney(i.paid || 0),
        "A refund must be positive and no more than the amount paid.",
      );
      i.paid = cleanMoney((i.paid || 0) - refund);
      validate(i);
      touch(i, rupee(refund) + " refunded • " + a.note, {
        kind: "refund",
        amount: refund,
      });
      result = i;
      message = "Refund recorded";
      break;
    }
    // Lead-capture keys. The key itself is shown once by the API route; only
    // its SHA-256 is stored here.
    case "intake": {
      const keys = db.prefs.intake || [];
      if (a.note === "revoke") {
        must(
          keys.some((k) => k.id === a.id),
          "That key no longer exists.",
        );
        db.prefs = { ...db.prefs, intake: keys.filter((k) => k.id !== a.id) };
        message = "Key revoked. Forms using it stop working.";
      } else {
        must(a.secretHash, "Key could not be created.");
        const name = (d.name || "").trim();
        must(name, "Name the key, for example Main website.");
        must(
          (intakeSources as readonly string[]).includes(d.source || ""),
          "Choose Website or Walk-in.",
        );
        must(keys.length < 20, "Revoke an unused key first (limit 20).");
        db.prefs = {
          ...db.prefs,
          intake: [
            ...keys,
            {
              id: crypto.randomUUID(),
              name,
              source: d.source!,
              hash: a.secretHash,
              created: stamp,
              enabled: true,
            },
          ],
        };
        message = "Key created";
      }
      break;
    }
    case "employee": {
      must(db.directory, "Open the live administrator workspace first.");
      db.directory = upsertEmployee(db.directory, a.employee, a.id);
      message = a.id ? "Employee updated" : "Employee added";
      break;
    }
    case "directoryOwner": {
      const person = db.directory?.find((p) => p.id === a.id);
      must(person, "Choose a directory employee.");
      must(
        !db.prefs.assignmentLinks?.some((link) => link.id === person.id),
        "An owner is already linked to this employee.",
      );
      must(
        !db.prefs.owners.some((o) => lower(o) === lower(person.name)),
        "That owner name is already in use.",
      );
      must(db.prefs.owners.length < 100, "The workspace limit is 100 owners.");
      db.prefs = {
        ...db.prefs,
        owners: [...db.prefs.owners, person.name],
        manualOwners: [...(db.prefs.manualOwners || []), person.name],
        assignmentLinks: [
          ...(db.prefs.assignmentLinks || []),
          { id: person.id, owner: person.name },
        ],
      };
      message = "Owner added for manual assignments";
      break;
    }
    case "prefs": {
      const p = { ...db.prefs, ...a.prefs };
      p.owners = [...new Set([p.me, ...p.owners])];
      must(
        rows.filter(visible).every((r) => p.owners.includes(r.owner)),
        "Reassign active records before removing their owner.",
      );
      const profiles = profilesFor(p);
      if (p.templates)
        must(
          new Set(p.templates.map((t) => lower(t.name))).size ===
            p.templates.length,
          "Give each template a unique name.",
        );
      must(
        new Set(profiles.map((x) => lower(x.name))).size === profiles.length,
        "Profile names must be unique.",
      );
      const members = p.members || [];
      must(
        new Set(members.map((m) => m.email)).size === members.length,
        "Each email can have only one membership.",
      );
      must(
        new Set(members.map((m) => m.owner)).size === members.length,
        "Each member needs a distinct owner name.",
      );
      const links = members.map((m) => m.employeeId).filter(Boolean);
      must(
        new Set(links).size === links.length,
        "One CRM account per employee is allowed.",
      );
      if (p.manualOwners)
        p.manualOwners = p.manualOwners.filter((o) => p.owners.includes(o));
      if (p.assignmentLinks)
        p.assignmentLinks = p.assignmentLinks.filter((x) =>
          p.owners.includes(x.owner),
        );
      for (const m of members) {
        if (m.employeeId) {
          must(
            db.directory?.some((person) => person.id === m.employeeId),
            "Select an employee in this workspace.",
          );
          const linked = p.assignmentLinks?.find(
            (x) => x.id === m.employeeId || x.owner === m.owner,
          );
          must(
            !linked || (linked.id === m.employeeId && linked.owner === m.owner),
            "Choose the record owner linked to this employee.",
          );
        }
        must(
          m.scope !== "Team" || m.department,
          "Choose a department for team access.",
        );
        must(
          m.owner !== p.me && p.owners.includes(m.owner),
          "Choose an owner other than the administrator.",
        );
        must(
          profiles.some((x) => x.name === m.profile),
          "Choose a valid permission profile.",
        );
      }
      if (members.length && !p.teamId) p.teamId = crypto.randomUUID();
      if (p.probabilities) {
        p.probabilities[5] = 100;
        p.probabilities[6] = 0;
      }
      for (const route of p.routes || [])
        must(
          route.owners.every((o) => p.owners.includes(o)),
          "Update assignment rules before removing an owner.",
        );
      if (
        a.prefs?.routes &&
        JSON.stringify(p.routes) !== JSON.stringify(db.prefs.routes)
      )
        p.counters = {};
      for (const f of p.fields) {
        must(
          !["__proto__", "constructor", "prototype"].includes(f.label),
          "Choose another field label.",
        );
        if (f.kind === "Picklist")
          must(f.options?.length, "Enter at least one picklist option.");
        must(
          !f.required || f.mod === "Leads",
          "Only lead fields may be required.",
        );
      }
      must(
        new Set(p.fields.map((f) => f.mod + "|" + lower(f.label))).size ===
          p.fields.length,
        "Each field needs a unique label in its module.",
      );
      must(
        JSON.stringify(p).length < 350000,
        "Workspace settings are too large. Shorten the entries.",
      );
      db.prefs = p;
      message = "Settings saved";
      break;
    }
    default:
      throw Error("Unknown action.");
  }
  for (const r of dirty)
    must(JSON.stringify(r).length < 160000, "The record history is too large.");
  return { dirty: [...dirty], id: result?.id, message };
}
