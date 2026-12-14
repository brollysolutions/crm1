"use client";
import { canEdit, points, fillTemplate } from "./policy";
import React, { useState } from "react";
import {
  X,
  SquarePen,
  Trash2,
  Phone,
  Mail,
  Plus,
  Printer,
  ChevronRight,
  Download,
} from "lucide-react";
import {
  type Mod,
  type Row,
  type Action,
  active,
  activity,
  status,
  sources,
  dateLabel,
  stateLabel,
  nameLabel,
  matchContact,
  lower,
  plus,
  score,
  fmtDay,
  rupee,
  relative,
  singular,
  clock,
  info,
  total,
  today,
  enrolledCount,
  stagesFor,
  pipelineOf,
  pipelines,
  meetingTypes,
  visible,
  open,
} from "./model";
import {
  useCRM,
  type Dialog,
  Modal,
  Badge,
  Avatar,
  IconButton,
  Empty,
  icons,
  exportCSV,
  parseCSV,
  palette,
} from "./ui";
import { columns, labels, cell } from "./records";
import { parseXLSX } from "./xlsx";

export function Drawer({ r }: { r: Row }) {
  const { go, detail, edit, show, run, list, db, busy } = useCRM();
  const [tab, setTab] = useState("Overview"),
    [note, write] = useState("");
  const m = r.mod,
    Icon = icons[m],
    isBill = m === "Invoices" || m === "Quotes";
  const related = list.filter((c) =>
    [
      c.account,
      c.contact,
      c.link,
      c.product,
      c.converted,
      c.quote,
      c.invoice,
      c.course,
      c.guardian,
    ].includes(r.id),
  );
  const links = [
    ...new Set(
      [
        r.account,
        r.link,
        r.contact,
        r.product,
        r.invoice,
        r.quote,
        r.course,
        r.guardian,
      ].filter(Boolean),
    ),
  ]
    .map((id) => db.rows.find((x) => x.id === id))
    .filter((x): x is Row => !!x);
  const items = [...links, ...related.filter((x) => !links.includes(x))];
  const add = (mod: Mod) =>
    edit(
      mod,
      mod === "Deals"
        ? {
            account: m === "Accounts" ? r.id : r.account,
            contact: m === "Contacts" ? r.id : undefined,
            owner: r.owner,
            pipeline: m === "Accounts" ? "Agency" : "Course",
          }
        : mod === "Contacts"
          ? { account: r.id, owner: r.owner }
          : mod === "Enrollments"
            ? m === "Courses"
              ? { course: r.id, amount: r.amount, owner: r.owner }
              : {
                  contact: m === "Contacts" ? r.id : undefined,
                  name: r.name,
                  email: r.email,
                  phone: r.phone,
                  owner: r.owner,
                }
            : { link: r.id, owner: r.owner },
    );
  const showTabs = ["Overview", "Related (" + items.length + ")", "Timeline"];
  const actions: Mod[] =
    m === "Accounts"
      ? ["Contacts", "Deals", "Quotes"]
      : m === "Contacts"
        ? ["Deals", "Quotes", "Cases", "Enrollments"]
        : m === "Deals"
          ? ["Quotes", "Invoices"]
          : m === "Courses"
            ? ["Enrollments"]
            : [];
  const canNote = note.trim().length > 0;
  const writable = canEdit(db, m);
  const [template, choose] = useState("");
  const tmpl = db.prefs.templates?.find((t) => t.name === template);
  return (
    <div
      className="overlay drawerbg"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) detail();
      }}
    >
      <section
        className="drawer"
        role="dialog"
        aria-label={r.name}
        aria-modal="true"
      >
        <div className="drawerbar">
          <div className="inline muted">
            <Icon size={19} />
            {singular[m]} details
          </div>
          <div className="tools">
            {isBill && (
              <IconButton
                label="Print / Save PDF"
                onClick={() => {
                  setTab("Overview");
                  setTimeout(() => window.print(), 100);
                }}
              >
                <Printer />
              </IconButton>
            )}
            {writable && (
              <button className="btn" onClick={() => edit(m, r, r.id)}>
                <SquarePen />
                Edit
              </button>
            )}
            {!db.member && (
              <IconButton
                label="Delete record"
                onClick={() => show({ kind: "delete", ids: [r.id] })}
              >
                <Trash2 />
              </IconButton>
            )}
            <IconButton label="Close record" onClick={() => detail()}>
              <X />
            </IconButton>
          </div>
        </div>
        <div className="summary">
          <div className="inline">
            <Avatar name={r.name} size={50} />
            <div>
              <h1>{r.name}</h1>
              <p>
                {singular[m]} · {r.owner}
              </p>
            </div>
          </div>
          <div className="inline wrap">
            <Badge value={r.state} />
            {m === "Leads" && (
              <>
                <small
                  title={points(r, db.prefs)
                    .map((x) => x.label + " " + x.value)
                    .join(" · ")}
                >
                  Score {score(r, db.prefs)}/100
                </small>
                {writable && canEdit(db, "Contacts") && (
                  <button
                    className="btn primary push"
                    onClick={() => show({ kind: "convert", id: r.id })}
                  >
                    Convert Lead
                  </button>
                )}
              </>
            )}
            {m === "Deals" && <strong>{rupee(r.amount)}</strong>}
            {writable && activity(m) && (
              <button
                className="btn primary push"
                onClick={() =>
                  run({
                    type: "save",
                    id: r.id,
                    data: {
                      state:
                        r.state === "Completed" ? status[m][0] : "Completed",
                    },
                  })
                }
              >
                {r.state === "Completed" ? "Reopen" : "Mark Complete"}
              </button>
            )}
            {writable &&
              canEdit(db, "Invoices") &&
              m === "Quotes" &&
              (!r.invoice ? (
                <button
                  className="btn primary push"
                  disabled={r.state === "Declined"}
                  onClick={() => show({ kind: "invoice", id: r.id })}
                >
                  Convert to Invoice
                </button>
              ) : (
                <button
                  className="btn push"
                  onClick={() =>
                    list.some((i) => i.id === r.invoice)
                      ? detail(r.invoice)
                      : go("Recycle Bin")
                  }
                >
                  View Invoice
                </button>
              ))}
            {m === "Courses" && <strong>{rupee(r.amount)}</strong>}
            {m === "Courses" &&
              canEdit(db, "Enrollments") &&
              !["Completed", "Inactive"].includes(r.state) && (
                <button
                  className="btn primary push"
                  onClick={() => add("Enrollments")}
                >
                  <Plus />
                  Enroll Student
                </button>
              )}
            {m === "Deals" &&
              pipelineOf(r) === "Course" &&
              canEdit(db, "Enrollments") &&
              !list.some(
                (e) => e.mod === "Enrollments" && e.link === r.id && visible(e),
              ) && (
                <button
                  className="btn primary push"
                  onClick={() => {
                    const learner = db.rows.find((x) => x.id === r.contact);
                    const batch = db.rows.find((x) => x.id === r.course);
                    edit("Enrollments", {
                      link: r.id,
                      course: r.course,
                      contact: learner?.id,
                      name: learner?.name || r.name,
                      email: learner?.email,
                      phone: learner?.phone,
                      amount: r.amount ?? batch?.amount,
                      owner: r.owner,
                    });
                  }}
                >
                  <Plus />
                  Enroll Student
                </button>
              )}
            {m === "Contacts" && writable && (
              <button
                className="btn push"
                onClick={() =>
                  edit("Contacts", {
                    guardian: r.id,
                    phone: r.phone,
                    email: r.email,
                    source: r.source,
                    owner: r.owner,
                  })
                }
              >
                <Plus />
                Add Learner
              </button>
            )}
            {m === "Meetings" && writable && open(r) && (
              <button
                className="btn push"
                onClick={async () => {
                  const done = await run({
                    type: "save",
                    id: r.id,
                    data: { state: "Rescheduled" },
                  });
                  if (done)
                    edit("Meetings", {
                      name: r.name,
                      link: r.link,
                      category: r.category,
                      duration: r.duration,
                      location: r.location,
                      owner: r.owner,
                    });
                }}
              >
                Reschedule
              </button>
            )}
            {!db.member &&
              (m === "Invoices" || m === "Enrollments") &&
              (r.paid || 0) > 0 && (
                <button
                  className="btn push"
                  onClick={() => show({ kind: "refund", id: r.id })}
                >
                  Record Refund
                </button>
              )}
            {writable &&
              m === "Enrollments" &&
              (r.amount || 0) > (r.paid || 0) && (
                <button
                  className="btn primary push"
                  onClick={() => show({ kind: "pay", id: r.id })}
                >
                  Record Fee Payment
                </button>
              )}
            {writable && m === "Invoices" && r.state !== "Paid" && (
              <button
                className="btn primary push"
                onClick={() => show({ kind: "pay", id: r.id })}
              >
                Record Payment
              </button>
            )}
          </div>
        </div>
        <div className="tabs">
          {showTabs.map((t) => (
            <button
              key={t}
              onClick={() => setTab(t.split(" ")[0])}
              className={t.startsWith(tab) ? "selected" : ""}
            >
              {t}
            </button>
          ))}
        </div>
        <div className="drawerbody">
          {tab === "Overview" && (
            <>
              {m === "Deals" && (
                <div className="stagebar">
                  {stagesFor(r).map((s, i) => (
                    <button
                      key={s}
                      title={s}
                      className={s === r.state ? "selected" : ""}
                      style={{ borderTopColor: palette[i] }}
                      onClick={() => {
                        if (s !== r.state)
                          edit("Deals", { ...r, state: s }, r.id);
                      }}
                    >
                      {s}
                    </button>
                  ))}
                </div>
              )}
              {isBill && (
                <div className="bill">
                  <div className="rowbetween">
                    <h2>{db.prefs.org}</h2>
                    <b>
                      {singular[m]} #{r.id.slice(0, 8).toUpperCase()}
                    </b>
                  </div>
                  <p>{r.name}</p>
                  <div className="rowbetween">
                    <span>Bill to</span>
                    <strong>{info(r, db.rows)}</strong>
                  </div>
                  <div className="rowbetween">
                    <span>{dateLabel(m)}</span>
                    {fmtDay(r.date, true)}
                  </div>
                  <hr />
                  <div className="rowbetween">
                    <span>
                      {links.find((x) => x.mod === "Products")?.name ||
                        "Service"}{" "}
                      · {r.quantity} × {rupee(r.unit)}
                    </span>
                    <strong>{rupee(r.amount)}</strong>
                  </div>
                  {m === "Invoices" && (
                    <>
                      <div className="rowbetween">
                        <span>Recorded payments</span>
                        {rupee(r.paid)}
                      </div>
                      <div className="rowbetween">
                        <b>Balance due</b>
                        <b>{rupee((r.amount || 0) - (r.paid || 0))}</b>
                      </div>
                    </>
                  )}
                </div>
              )}
              {m === "Enrollments" && (
                <div className="bill">
                  <div className="rowbetween">
                    <span>Course fee</span>
                    <strong>{rupee(r.amount)}</strong>
                  </div>
                  <div className="rowbetween">
                    <span>Fee paid</span>
                    {rupee(r.paid)}
                  </div>
                  <div className="rowbetween">
                    <b>Balance due</b>
                    <b>{rupee((r.amount || 0) - (r.paid || 0))}</b>
                  </div>
                </div>
              )}
              <div className="rowbetween">
                <h3>{singular[m]} Information</h3>
              </div>
              <dl>
                {columns[m]
                  .filter(
                    (k) => !["name", "owner", "score", "balance"].includes(k),
                  )
                  .map((k) => {
                    const v = cell(r, k, db.rows);
                    return (
                      <div key={k}>
                        <dt>{labels(k, m)}</dt>
                        <dd>
                          {k === "email" && r.email ? (
                            <a href={"mailto:" + r.email}>{v}</a>
                          ) : k === "phone" && r.phone ? (
                            <a href={"tel:" + r.phone}>{v}</a>
                          ) : k === "date" || k === "created" || k === "end" ? (
                            fmtDay(String(v), true)
                          ) : k === "time" ? (
                            clock(r.time)
                          ) : k === "state" &&
                            m !== "Invoices" &&
                            !r.invoice &&
                            writable ? (
                            <select
                              aria-label="Update status"
                              value={r.state}
                              onChange={(e) => {
                                const state = e.target.value;
                                if (
                                  (state === "Closed Lost" &&
                                    db.prefs.requireReason) ||
                                  (state === "Closed Won" && !r.amount) ||
                                  db.prefs.gates?.[state]?.length
                                )
                                  edit(m, { ...r, state }, r.id);
                                else
                                  run({
                                    type: "save",
                                    id: r.id,
                                    data: { state },
                                  });
                              }}
                            >
                              {(m === "Deals" ? stagesFor(r) : status[m]).map(
                                (s) => (
                                  <option key={s}>{s}</option>
                                ),
                              )}
                            </select>
                          ) : k === "seats" && m === "Courses" ? (
                            enrolledCount(db.rows, r.id) +
                            " of " +
                            v +
                            " filled"
                          ) : k === "amount" || k === "paid" ? (
                            rupee(+v)
                          ) : (
                            v || "—"
                          )}
                        </dd>
                      </div>
                    );
                  })}
                {m === "Deals" && (
                  <div>
                    <dt>Expected Revenue</dt>
                    <dd>{rupee(total([r], true, db.prefs.probabilities))}</dd>
                  </div>
                )}
                {r.reason && (
                  <div>
                    <dt>Loss Reason</dt>
                    <dd>{r.reason}</dd>
                  </div>
                )}
                {Object.entries(r.custom || {}).map(([key, v]) => (
                  <div key={key}>
                    <dt>{key}</dt>
                    <dd>{v || "—"}</dd>
                  </div>
                ))}
              </dl>
              {r.description && (
                <div>
                  <small>Description</small>
                  <p className="prose">{r.description}</p>
                </div>
              )}
              <div className="inline wrap">
                {r.email && (
                  <a className="btn" href={"mailto:" + r.email}>
                    <Mail />
                    Email
                  </a>
                )}
                {r.phone && (
                  <a className="btn" href={"tel:" + r.phone}>
                    <Phone />
                    Call
                  </a>
                )}
                {!activity(m) &&
                  (["Tasks", "Calls", "Meetings"] as Mod[])
                    .filter((x) => canEdit(db, x))
                    .map((mod) => (
                      <button
                        key={mod}
                        className="btn"
                        onClick={() => add(mod)}
                      >
                        <Plus />
                        {singular[mod]}
                      </button>
                    ))}
              </div>
              {r.email && !!db.prefs.templates?.length && (
                <div className="stack adminCard">
                  <label>
                    Email template
                    <select
                      value={template}
                      onChange={(e) => choose(e.target.value)}
                    >
                      <option value="">Select a template</option>
                      {db.prefs.templates.map((t) => (
                        <option key={t.name}>{t.name}</option>
                      ))}
                    </select>
                  </label>
                  {tmpl && (
                    <>
                      <b>{fillTemplate(tmpl.subject, r)}</b>
                      <p className="prose">{fillTemplate(tmpl.body, r)}</p>
                      <a
                        className="btn"
                        href={
                          "mailto:" +
                          encodeURIComponent(r.email) +
                          "?subject=" +
                          encodeURIComponent(fillTemplate(tmpl.subject, r)) +
                          "&body=" +
                          encodeURIComponent(fillTemplate(tmpl.body, r))
                        }
                      >
                        Open email draft
                      </a>
                    </>
                  )}
                </div>
              )}
              {items.length > 0 && (
                <div className="stack">
                  <h3>Related Records</h3>
                  {items.slice(0, 4).map((x) => (
                    <Linked r={x} key={x.id} />
                  ))}
                </div>
              )}
              <form
                className="stack"
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (canNote && (await run({ type: "note", id: r.id, note })))
                    write("");
                }}
              >
                <h3>Notes</h3>
                {writable && (
                  <>
                    <textarea
                      aria-label="Note"
                      placeholder="Write a note about this record…"
                      value={note}
                      maxLength={4000}
                      onChange={(e) => write(e.target.value)}
                    />
                    <div className="inline">
                      <button
                        disabled={!canNote || busy}
                        className="btn primary"
                      >
                        Save Note
                      </button>
                    </div>
                  </>
                )}
                {r.history
                  .filter((e) => e.kind === "note")
                  .map((e, i) => (
                    <div className="notecard" key={i}>
                      <p className="prose">{e.body}</p>
                      <small>
                        {relative(e.time.slice(0, 10))} ·{" "}
                        {clock(e.time.slice(11))}
                      </small>
                    </div>
                  ))}
              </form>
            </>
          )}
          {tab === "Related" && (
            <>
              <div className="inline wrap">
                {actions
                  .filter((x) => canEdit(db, x))
                  .map((mod) => (
                    <button className="btn" key={mod} onClick={() => add(mod)}>
                      <Plus />
                      {singular[mod]}
                    </button>
                  ))}
              </div>
              {items.map((x) => (
                <Linked r={x} key={x.id} />
              ))}
              {!items.length && <Empty text="No related records yet" />}
            </>
          )}
          {tab === "Timeline" && (
            <div>
              {[...r.history]
                .sort((a, b) => b.time.localeCompare(a.time))
                .map((e, i) => (
                  <div className="timeline" key={i}>
                    <i />
                    <div>
                      <strong>
                        {e.kind === "note"
                          ? "Note added"
                          : e.kind === "payment"
                            ? "Payment"
                            : "Activity"}
                      </strong>
                      <p className="prose">{e.body}</p>
                      <small>
                        {fmtDay(e.time, true)} · {clock(e.time.slice(11))} IST
                      </small>
                    </div>
                  </div>
                ))}
            </div>
          )}
        </div>
        <div className="printonly">{r.description}</div>
      </section>
    </div>
  );
}
function Linked({ r }: { r: Row }) {
  const { detail, go } = useCRM(),
    Icon = icons[r.mod];
  return (
    <button
      className="linked"
      onClick={() => (r.deleted ? go("Recycle Bin") : detail(r.id))}
    >
      <Icon size={17} />
      <div>
        <strong>{r.name}</strong>
        <small>
          {r.deleted
            ? "In recycle bin"
            : singular[r.mod] +
              " · " +
              r.state +
              (r.date ? " · " + relative(r.date) : "")}
        </small>
      </div>
      <ChevronRight size={16} />
    </button>
  );
}

const titles: Record<string, string> = {
  convert: "Convert Lead",
  assign: "Change Owner",
  delete: "Delete records",
  pay: "Record Payment",
  refund: "Record Refund",
  invoice: "Convert to Invoice",
  state: "Update Status",
  help: "Getting started",
  import: "Import records",
};
export function Forms({ modal: a }: { modal: Dialog }) {
  const { list, db, busy, run, show, detail, go } = useCRM();
  const r = list.find((x) => x.id === a.id),
    kind = a.kind;
  const m = a.mod || r?.mod || "Leads";
  const [data, set] = useState<Partial<Row>>(() =>
    kind === "convert"
      ? {
          name: (r?.company || r?.name) + " – New deal",
          pipeline: "Course",
          state: stagesFor({ pipeline: "Course" })[0],
          date: plus(14),
        }
      : kind === "invoice"
        ? { date: plus(14) }
        : kind === "edit"
          ? {
              owner: m === "Leads" && db.prefs.autoAssign ? "" : db.prefs.me,
              state:
                m === "Deals"
                  ? stagesFor({
                      pipeline: a.id
                        ? a.data?.pipeline
                        : (a.data?.pipeline ?? "Course"),
                    })[0]
                  : status[m][0],
              ...(m === "Deals" && !a.id
                ? { pipeline: "Course" as const }
                : {}),
              ...(m === "Meetings" && !a.id ? { category: "Meeting" } : {}),
              ...(activity(m)
                ? { date: today(), time: "10:00", duration: 30 }
                : {}),
              ...(["Deals", "Invoices", "Quotes"].includes(m)
                ? { date: plus(14) }
                : {}),
              ...(["Invoices", "Quotes"].includes(m) ? { quantity: 1 } : {}),
              ...(["Tasks", "Cases"].includes(m) ? { priority: "Medium" } : {}),
              ...(m === "Enrollments" ? { date: today() } : {}),
              ...a.data,
              ...(db.member && !a.id ? { owner: db.member.owner } : {}),
            }
          : { owner: db.prefs.me, state: status[m][0] },
  );
  const [withDeal, makeDeal] = useState(true),
    [note, write] = useState(""),
    [amount, pay] = useState(""),
    [items, saveItems] = useState<Partial<Row>[]>([]),
    [error, setError] = useState("");
  const title =
    kind === "edit"
      ? (r ? "Edit " : "Create ") + singular[m]
      : kind === "import"
        ? "Import " + m
        : titles[kind];
  const close = () => show(undefined);
  const setField = (key: string, value: unknown) =>
    set((d) => ({ ...d, [key]: value }));
  const input = (
    key: keyof Row,
    label: string,
    required = false,
    type = "text",
    opts?: string[],
    locked = false,
  ) => (
    <label>
      {label}
      {required && <em> *</em>}
      {opts ? (
        <select
          required={required}
          disabled={locked}
          value={String(data[key] ?? "")}
          onChange={(e) => setField(key, e.target.value)}
        >
          {!required && <option value="">None</option>}
          {opts.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
      ) : (
        <input
          type={type}
          required={required}
          disabled={locked}
          value={String(data[key] ?? "")}
          maxLength={200}
          min={
            type === "number"
              ? key === "quantity" || key === "duration" || key === "seats"
                ? 1
                : 0
              : undefined
          }
          step={
            type === "number"
              ? key === "duration" || key === "quantity" || key === "seats"
                ? 1
                : ".01"
              : undefined
          }
          onChange={(e) =>
            setField(
              key,
              type === "number"
                ? e.target.value === ""
                  ? undefined
                  : Number(e.target.value)
                : e.target.value,
            )
          }
        />
      )}
    </label>
  );
  // Picking a student fills in their details and, when they have a course
  // deal, its batch, fee and link (a won deal first, then the newest open one).
  const studentDetails = (person: Row): Partial<Row> => {
    const taken = new Set(
      active(list, "Enrollments")
        .filter((e) => e.id !== r?.id)
        .map((e) => e.link),
    );
    const deals = active(list, "Deals")
      .filter(
        (d) =>
          d.contact === person.id &&
          pipelineOf(d) === "Course" &&
          d.state !== "Closed Lost" &&
          !taken.has(d.id) &&
          // A batch already chosen (e.g. from the course page) is kept.
          (!data.course || !d.course || d.course === data.course),
      )
      .sort(
        (a, b) =>
          Number(b.state === "Closed Won") - Number(a.state === "Closed Won") ||
          b.created.localeCompare(a.created),
      );
    const deal = deals[0];
    const batch = list.find((x) => x.id === deal?.course);
    return {
      name: person.name,
      email: person.email || data.email,
      phone: person.phone || data.phone,
      ...(deal && !r
        ? {
            link: deal.id,
            ...(deal.course ? { course: deal.course } : {}),
            amount: deal.amount ?? batch?.amount ?? data.amount,
          }
        : {}),
    };
  };
  const reference = (
    key: "link" | "account" | "contact" | "product" | "course" | "guardian",
    label: string,
    mods: Mod[],
    required = false,
    locked = false,
  ) => (
    <label>
      {label}
      {required && <em> *</em>}
      <select
        aria-label={label}
        disabled={locked}
        required={required}
        value={data[key] || ""}
        onChange={(e) => {
          const id = e.target.value,
            target = list.find((x) => x.id === id);
          set({
            ...data,
            [key]: id,
            ...(key === "product" && target ? { unit: target.amount } : {}),
            ...(key === "contact" && target?.account
              ? { account: target.account }
              : {}),
            ...(key === "course" && target && !r
              ? { amount: target.amount }
              : {}),
            ...(key === "contact" && target && m === "Enrollments"
              ? studentDetails(target)
              : {}),
          });
        }}
      >
        <option value="">None</option>
        {mods.map((mod) => (
          <optgroup key={mod} label={mod}>
            {active(list, mod)
              .filter((x) => x.id !== r?.id)
              .sort((a, b) => a.name.localeCompare(b.name))
              .map((x) => (
                <option key={x.id} value={x.id}>
                  {x.name}
                </option>
              ))}
          </optgroup>
        ))}
      </select>
    </label>
  );
  const owner = (
    <label>
      Record Owner
      <select
        disabled={!!db.member}
        value={data.owner}
        onChange={(e) => setField("owner", e.target.value)}
      >
        {m === "Leads" && !r && kind === "edit" && db.prefs.autoAssign && (
          <option value="">Apply assignment rules</option>
        )}
        {db.prefs.owners.map((o) => (
          <option key={o}>{o}</option>
        ))}
      </select>
    </label>
  );
  // Deals use the stages of their own pipeline (for a bulk update, the first selected deal's).
  const dealStages = stagesFor(
    kind === "state" ? list.find((x) => x.id === a.ids?.[0]) || {} : data,
  );
  const state = (mod: Mod) =>
    input(
      "state",
      stateLabel(mod),
      true,
      "text",
      mod === "Deals" ? dealStages : status[mod],
      !!r?.invoice,
    );
  const pipelineField = (
    <label>
      Pipeline
      <select
        value={pipelineOf(data)}
        onChange={(e) => {
          const pipeline = e.target.value as Row["pipeline"];
          set((d) => ({ ...d, pipeline, state: stagesFor({ pipeline })[0] }));
        }}
      >
        {pipelines.map((p) => (
          <option key={p} value={p}>
            {p === "Course" ? "Course enquiry" : "Agency (B2B)"}
          </option>
        ))}
      </select>
    </label>
  );
  const reason =
    data.state === "Closed Lost" &&
    input("reason", "Reason for loss", db.prefs.requireReason);
  const gates = db.prefs.gates?.[data.state || ""] || [];
  const deal = (
    <>
      {input("amount", "Amount (₹)", true, "number")}
      {input("date", "Closing Date", true, "date")}
      {reason}
      {!!gates.length && (
        <p className="bluehint">
          Blueprint · {data.state} requires {gates.join(", ")}.
        </p>
      )}
    </>
  );
  const locked = !!(r?.invoice || r?.paid);
  // Mirrors the server: staff who cannot create contacts and deals keep a plain lead.
  const autoDealOn =
    db.prefs.autoDeal !== false &&
    canEdit(db, "Contacts") &&
    canEdit(db, "Deals");
  const bill = m === "Invoices" || m === "Quotes";
  const match = r && matchContact(list, r);
  const customer = active(list, "Accounts").find(
    (c) => lower(c.name) === lower(r?.company),
  );
  const fields = columns[m].filter(
    (k) => !["score", "created", "paid", "balance", "enrolled"].includes(k),
  );
  const customFields = db.prefs.fields.filter((f) => f.mod === m);
  const onFile = async (file?: File) => {
    setError("");
    saveItems([]);
    if (!file) return;
    try {
      const excel = /\.xlsx$/i.test(file.name);
      if (/\.xls$/i.test(file.name))
        throw Error(
          "Save the workbook as .xlsx (Excel Workbook) or CSV first.",
        );
      const [headers = [], ...rows] = excel
        ? await parseXLSX(file)
        : parseCSV(await file.text());
      if (!rows.length)
        throw Error("The file has no data rows below the headings.");
      const mapped = headers.map((h) =>
        [...fields, "description" as const].find(
          (f) => lower(labels(f, m)) === lower(h) || f === lower(h),
        ),
      );
      if (!mapped.includes("name"))
        throw Error("A " + nameLabel(m) + " column is required.");
      const result = rows.map((line, i) => {
        const item: Partial<Row> = {};
        mapped.forEach((k, j) => {
          if (!k || !line[j]) return;
          let v = line[j].replace(/^'(?=[+@=-])/, "");
          if (k === "account") {
            const account = active(list, "Accounts").find(
              (a) => lower(a.name) === lower(v),
            );
            if (!account) throw Error("Account not found on row " + (i + 2));
            v = account.id;
          }
          if (k === "course") {
            const course = active(list, "Courses").find(
              (c) => lower(c.name) === lower(v),
            );
            if (!course)
              throw Error(
                'Course "' +
                  v +
                  '" not found on row ' +
                  (i + 2) +
                  ". Create it under Courses first.",
              );
            v = course.id;
          }
          Object.assign(item, {
            [k]: k === "amount" || k === "seats" ? Number(v) : v,
          });
        });
        for (const f of customFields) {
          const idx = headers.findIndex((h) => lower(h) === lower(f.label));
          if (idx >= 0 && line[idx])
            item.custom = { ...item.custom, [f.label]: line[idx] };
        }
        if (!item.name) throw Error("Missing name on row " + (i + 2));
        return item;
      });
      saveItems(result);
    } catch (e) {
      setError((e as Error).message);
    }
  };
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    let action: Action;
    if (kind === "edit") action = { type: "save", id: a.id, mod: m, data };
    else if (kind === "convert")
      action = {
        type: "convert",
        id: a.id,
        createDeal: withDeal,
        data: withDeal ? data : {},
      };
    else if (kind === "pay")
      action = { type: "pay", id: a.id, amount: Number(amount), note };
    else if (kind === "refund")
      action = { type: "refund", id: a.id, amount: Number(amount), note };
    else if (kind === "invoice") action = { type: "invoice", id: a.id, data };
    else if (kind === "import") action = { type: "import", mod: m, items };
    else if (kind === "help") {
      close();
      return;
    } else
      action = {
        type: "bulk",
        ids: a.ids,
        note: kind,
        data:
          kind === "state"
            ? { state: data.state, reason: data.reason }
            : kind === "assign"
              ? { owner: data.owner }
              : {},
      };
    const id = await run(action);
    if (
      id &&
      (["convert", "invoice"].includes(kind) || (kind === "edit" && !r))
    )
      detail(id);
    if (id && ["state", "assign", "import"].includes(kind)) go(m);
  };
  const verb: Record<string, string> = {
    edit: "Save",
    convert: "Convert",
    delete: "Delete",
    invoice: "Create Invoice",
    pay: "Record Payment",
    refund: "Record Refund",
    import: "Import",
    help: "Got it",
  };
  return (
    <Modal
      title={title}
      wide={kind === "edit" || kind === "convert"}
      close={close}
    >
      <form onSubmit={submit}>
        <div className="body stack">
          {kind === "edit" && (
            <>
              <div className="formgrid">
                {m === "Enrollments" &&
                  reference("contact", "Student", ["Contacts"])}
                {input(
                  "name",
                  nameLabel(m),
                  true,
                  "text",
                  undefined,
                  m === "Enrollments" && !!data.contact,
                )}
                {owner}
                {m === "Leads" && input("company", "Company")}
                {m === "Leads" &&
                  reference("course", "Interested in (course batch)", [
                    "Courses",
                  ])}
                {(m === "Contacts" || m === "Deals") &&
                  reference("account", "Account Name", ["Accounts"])}
                {m === "Deals" &&
                  reference("contact", "Contact Name", ["Contacts"])}
                {m === "Deals" && pipelineField}
                {m === "Deals" &&
                  pipelineOf(data) === "Course" &&
                  reference("course", "Course Batch", ["Courses"])}
                {m !== "Invoices" && state(m)}
                {["Contacts", "Leads", "Accounts"].includes(m) && (
                  <>
                    {input("email", "Email", false, "email")}
                    {input("phone", "Phone", false, "tel")}
                    {m === "Accounts"
                      ? input("industry", "Industry")
                      : input("position", "Job Title")}
                    {input("location", "City")}
                  </>
                )}
                {m === "Contacts" &&
                  reference("guardian", "Guardian (parent or payer)", [
                    "Contacts",
                  ])}
                {["Leads", "Contacts", "Deals"].includes(m) &&
                  input("source", "Lead Source", false, "text", sources)}
                {m === "Meetings" &&
                  input(
                    "category",
                    "Meeting Type",
                    false,
                    "text",
                    meetingTypes,
                  )}
                {m === "Deals" && deal}
                {m === "Products" &&
                  input("amount", "Unit Price (₹)", true, "number")}
                {m === "Courses" && (
                  <>
                    {input("amount", "Course Fee (₹)", true, "number")}
                    {input("trainer", "Trainer")}
                    {input("date", "Batch Start", false, "date")}
                    {input("end", "Batch End", false, "date")}
                    {input("location", "Mode / Venue", false, "text", [
                      "Online",
                      "Classroom",
                      "Hybrid",
                    ])}
                    {input(
                      "seats",
                      "Seats (blank = unlimited)",
                      false,
                      "number",
                    )}
                  </>
                )}
                {m === "Enrollments" && (
                  <>
                    {reference("course", "Course", ["Courses"], true)}
                    {reference("link", "Interest (Deal)", ["Deals"])}
                    {input("email", "Email", false, "email")}
                    {input("phone", "Phone", false, "tel")}
                    {input("amount", "Course Fee (₹)", true, "number")}
                    {input("date", "Enrollment Date", true, "date")}
                  </>
                )}
                {(activity(m) || m === "Cases" || bill) && (
                  <>
                    {reference(
                      "link",
                      "Related To",
                      bill
                        ? ["Accounts", "Contacts", "Deals"]
                        : [
                            "Leads",
                            "Contacts",
                            "Accounts",
                            "Deals",
                            "Cases",
                            "Quotes",
                            "Invoices",
                          ],
                      bill,
                      locked,
                    )}
                    {input("date", dateLabel(m), m !== "Cases", "date")}
                    {(m === "Cases" || m === "Tasks") &&
                      input("priority", "Priority", true, "text", [
                        "High",
                        "Medium",
                        "Low",
                      ])}
                    {activity(m) &&
                      input("time", "Start Time (IST)", m !== "Tasks", "time")}
                    {(m === "Meetings" || m === "Calls") &&
                      input("duration", "Duration (minutes)", true, "number")}
                    {m === "Meetings" && input("location", "Location or Link")}
                    {bill && (
                      <>
                        {reference(
                          "product",
                          "Product",
                          ["Products"],
                          false,
                          locked,
                        )}
                        {input(
                          "quantity",
                          "Quantity",
                          true,
                          "number",
                          undefined,
                          locked,
                        )}
                        {input(
                          "unit",
                          "Unit Price (₹)",
                          true,
                          "number",
                          undefined,
                          locked,
                        )}
                        <div className="calc">
                          Total{" "}
                          <b>
                            {rupee((data.unit || 0) * (data.quantity || 0))}
                          </b>
                        </div>
                      </>
                    )}
                  </>
                )}
                {db.prefs.fields
                  .filter((f) => f.mod === m)
                  .map((f) => (
                    <label key={f.label}>
                      {f.label}
                      {f.required && <em> *</em>}
                      {f.kind === "Picklist" ? (
                        <select
                          required={f.required}
                          value={data.custom?.[f.label] || ""}
                          onChange={(e) =>
                            setField("custom", {
                              ...data.custom,
                              [f.label]: e.target.value,
                            })
                          }
                        >
                          <option value="">Select a value</option>
                          {f.options?.map((x) => (
                            <option key={x}>{x}</option>
                          ))}
                        </select>
                      ) : (
                        <input
                          type={
                            f.kind === "Number"
                              ? "number"
                              : f.kind === "Date"
                                ? "date"
                                : "text"
                          }
                          step={f.kind === "Number" ? "any" : undefined}
                          required={f.required}
                          maxLength={200}
                          value={data.custom?.[f.label] || ""}
                          onChange={(e) =>
                            setField("custom", {
                              ...data.custom,
                              [f.label]: e.target.value,
                            })
                          }
                        />
                      )}
                    </label>
                  ))}
              </div>
              <label>
                Description
                <textarea
                  maxLength={4000}
                  value={data.description || ""}
                  onChange={(e) => setField("description", e.target.value)}
                />
              </label>
              {m === "Leads" && !r && (db.prefs.autoTask || autoDealOn) && (
                <small>
                  {autoDealOn
                    ? "Saving opens a course deal for this enquiry" +
                      (data.course ? " in the chosen batch" : "") +
                      (db.prefs.autoTask
                        ? ", with a follow-up task for the owner."
                        : ".")
                    : "A follow-up task will be created for the lead owner."}
                </small>
              )}
            </>
          )}
          {kind === "convert" && r && (
            <>
              <p>
                Converting <strong>{r.name}</strong> moves the lead out of the
                active list. This action is permanent.
              </p>
              <div className="summarybox">
                <div className="rowbetween">
                  Contact{" "}
                  <b>
                    {match
                      ? "Use existing • " + match.name
                      : "Create • " + r.name}
                  </b>
                </div>
                <div className="rowbetween">
                  Account{" "}
                  <b>
                    {match?.account
                      ? info(match, db.rows)
                      : customer
                        ? "Use existing • " + customer.name
                        : r.company
                          ? "Create • " + r.company
                          : "None"}
                  </b>
                </div>
              </div>
              {match && (
                <p>
                  Existing contact details take priority. Notes and activities
                  will be transferred.
                </p>
              )}
              <label className="check">
                <input
                  type="checkbox"
                  checked={withDeal}
                  onChange={() => makeDeal(!withDeal)}
                />
                Create a new deal
              </label>
              {withDeal && (
                <div className="formgrid">
                  {input("name", "Deal Name", true)}
                  {pipelineField}
                  {state("Deals")}
                  {pipelineOf(data) === "Course" &&
                    reference("course", "Course Batch", ["Courses"])}
                  {deal}
                  {gates.includes("description") &&
                    input("description", "Deal description", true)}
                  {gates.includes("source") &&
                    !r.source &&
                    input("source", "Lead Source", true, "text", sources)}
                  {gates.includes("account") &&
                    !r.company &&
                    !match?.account && (
                      <p>
                        Add a company to this lead or choose a stage without an
                        account requirement.
                      </p>
                    )}
                </div>
              )}
            </>
          )}
          {kind === "invoice" && r && (
            <>
              <p>
                Create an invoice for {rupee(r.amount)} and mark this quote
                accepted.
              </p>
              {input("date", "Due Date", true, "date")}
            </>
          )}
          {kind === "refund" && r && (
            <>
              <p>
                Record money returned to the customer. No money is sent from
                here; this only updates the record.
              </p>
              <h3>Paid so far {rupee(r.paid)}</h3>
              <label>
                Refund amount (₹)
                <input
                  type="number"
                  min=".01"
                  max={r.paid}
                  step=".01"
                  required
                  value={amount}
                  onChange={(e) => pay(e.target.value)}
                />
              </label>
              <label>
                Refund reference
                <input
                  required
                  maxLength={160}
                  value={note}
                  onChange={(e) => write(e.target.value)}
                />
              </label>
            </>
          )}
          {kind === "pay" && r && (
            <>
              <p>Record an offline payment. No money will be charged.</p>
              <h3>Outstanding {rupee((r.amount || 0) - (r.paid || 0))}</h3>
              <label>
                Amount (₹)
                <input
                  type="number"
                  min=".01"
                  step=".01"
                  required
                  value={amount}
                  onChange={(e) => pay(e.target.value)}
                />
              </label>
              <label>
                Payment reference
                <input
                  required
                  maxLength={160}
                  value={note}
                  onChange={(e) => write(e.target.value)}
                />
              </label>
            </>
          )}
          {kind === "delete" && (
            <p>
              Move {a.ids?.length} record(s) to the recycle bin? Related records
              will be kept. You can restore these records later.
            </p>
          )}
          {kind === "assign" && owner}
          {kind === "state" && (
            <>
              {state(m)}
              {reason}
              {!!gates.length && (
                <p className="bluehint">
                  Blueprint · {data.state} requires {gates.join(", ")}.
                </p>
              )}
            </>
          )}
          {kind === "import" && (
            <>
              <p>
                Upload records from an Excel (.xlsx) or CSV file of any size.
                Large files are imported in batches automatically. The first
                sheet is read and its first row must hold the template column
                names and existing owner names. Matching emails or phone numbers
                are skipped for leads and contacts.
              </p>
              <button
                type="button"
                className="textbtn"
                onClick={() =>
                  exportCSV(m + "-template", [
                    [
                      ...fields.map((k) => labels(k, m)),
                      ...customFields.map((f) => f.label),
                    ],
                  ])
                }
              >
                <Download />
                Download CSV template
              </button>
              <input
                aria-label="Upload Excel or CSV"
                type="file"
                accept=".xlsx,.csv,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                onChange={(e) => onFile(e.target.files?.[0])}
              />
              {error && <p className="danger">{error}</p>}
              {!!items.length && (
                <p>
                  {items.length} rows ready to import. First record:{" "}
                  {items[0].name}
                </p>
              )}
            </>
          )}
          {kind === "help" && (
            <>
              <p>
                Use the workspace menu to switch between sample and live
                records. Each workspace keeps its own records and settings.
              </p>
              <p>
                Open a lead and choose Convert Lead to create a contact and an
                optional deal. Drag deal cards between stages or choose a stage
                on the card.
              </p>
              <p>
                Use Setup to manage owner names, fields, task rules and your
                revenue goal. In Live records, open Teams &amp; Members and
                choose Add Member. Enter their ChatGPT email, team and access
                level. Share the private site with the same email separately.
              </p>
              <p>
                Amounts are in INR. Activities use India Standard Time. Email
                and phone links open your own apps. Invoices and payments are
                local business records.
              </p>
            </>
          )}
        </div>
        <footer>
          {kind !== "help" && (
            <button type="button" className="btn" onClick={close}>
              Cancel
            </button>
          )}
          <button
            className={"btn " + (kind === "delete" ? "redbtn" : "primary")}
            disabled={busy || (kind === "import" && !items.length)}
          >
            {busy ? "Saving…" : verb[kind] || "Save"}
          </button>
        </footer>
      </form>
    </Modal>
  );
}
