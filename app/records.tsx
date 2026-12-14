"use client";
import { canEdit, departments } from "./policy";
import React, { useState } from "react";
import {
  Plus,
  Search,
  Columns3,
  List,
  Ellipsis,
  Download,
  Upload,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Check,
  Pencil,
  Trash2,
  ArrowUpDown,
  Columns3Cog,
  Funnel,
  X,
} from "lucide-react";
import {
  type Mod,
  type Row,
  active,
  activity,
  status,
  open,
  overdue,
  lower,
  info,
  rupee,
  total,
  clock,
  fmtDay,
  score,
  singular,
  nameLabel,
  dateLabel,
  stateLabel,
  chances,
  enrolledCount,
  stagesFor,
  pipelineOf,
  courseChances,
} from "./model";
import {
  Popup,
  Complete,
  Badge,
  Avatar,
  Empty,
  IconButton,
  useCRM,
  exportCSV,
  palette,
} from "./ui";
type Col = keyof Row | "score" | "balance" | "enrolled";
export const columns: Record<Mod, Col[]> = {
  Leads: [
    "name",
    "company",
    "email",
    "phone",
    "course",
    "state",
    "source",
    "owner",
    "score",
    "created",
  ],
  Contacts: [
    "name",
    "account",
    "guardian",
    "email",
    "phone",
    "position",
    "owner",
    "state",
  ],
  Accounts: ["name", "industry", "phone", "location", "state", "owner"],
  Deals: [
    "name",
    "pipeline",
    "amount",
    "state",
    "date",
    "account",
    "contact",
    "owner",
  ],
  Tasks: ["name", "date", "state", "priority", "link", "owner", "time"],
  Meetings: [
    "name",
    "category",
    "date",
    "time",
    "duration",
    "link",
    "location",
    "state",
    "owner",
  ],
  Calls: ["name", "date", "time", "duration", "link", "state", "owner"],
  Products: ["name", "amount", "state", "owner", "created"],
  Quotes: ["name", "link", "amount", "state", "date", "owner"],
  Invoices: [
    "name",
    "link",
    "amount",
    "paid",
    "balance",
    "state",
    "date",
    "owner",
  ],
  Cases: ["name", "link", "state", "priority", "owner", "date"],
  Courses: [
    "name",
    "amount",
    "date",
    "end",
    "trainer",
    "location",
    "seats",
    "enrolled",
    "state",
    "owner",
  ],
  Enrollments: [
    "name",
    "course",
    "email",
    "phone",
    "amount",
    "paid",
    "balance",
    "state",
    "date",
    "owner",
  ],
};
export const labels = (k: Col, m: Mod) =>
  (
    ({
      name: nameLabel(m),
      email: "Email",
      phone: "Phone",
      owner: singular[m] + " Owner",
      state: stateLabel(m),
      date: dateLabel(m),
      link: "Related To",
      account: "Account Name",
      contact: "Contact Name",
      source: "Lead Source",
      amount:
        m === "Products"
          ? "Unit Price"
          : m === "Courses" || m === "Enrollments"
            ? "Course Fee"
            : "Amount",
      paid: m === "Enrollments" ? "Fee Paid" : "Paid",
      course: "Course",
      guardian: "Guardian",
      pipeline: "Pipeline",
      category: "Type",
      trainer: "Trainer",
      seats: "Seats",
      enrolled: "Enrolled",
      end: "Batch End",
      created: "Created On",
      position: "Title",
      ...(m === "Courses" ? { location: "Mode / Venue" } : {}),
      duration: "Duration (min)",
      product: "Product",
      unit: "Unit Price",
      balance: "Balance Due",
    }) as Partial<Record<Col, string>>
  )[k] || k[0].toUpperCase() + k.slice(1);
export function cell(
  r: Row,
  k: Col,
  list: Row[],
  prefs?: import("./model").Prefs,
): string | number {
  if (k === "score") return score(r, prefs);
  if (k === "balance") return (r.amount || 0) - (r.paid || 0);
  if (k === "enrolled") return enrolledCount(list, r.id);
  if (k === "pipeline") return pipelineOf(r);
  if (k === "state" && r.converted) return "Converted";
  const v = r[k];
  if (
    k === "account" ||
    k === "contact" ||
    k === "link" ||
    k === "product" ||
    k === "course" ||
    k === "guardian"
  )
    return list.find((x) => x.id === v)?.name || "";
  if (typeof v === "number") return v;
  return String(v ?? "");
}
export function Records({ mod: m }: { mod: Mod }) {
  const { view, list, db, go, detail, show, edit } = useCRM();
  const writable = canEdit(db, m);
  const [q, query] = useState(""),
    [owner, own] = useState(view.owner || ""),
    [department, setDepartment] = useState(""),
    [filter, setFilter] = useState(view.filter || ""),
    [sort, order] = useState<{ by: Col; desc: boolean }>({
      by: activity(m) ? "date" : "created",
      desc: !activity(m),
    }),
    [selected, select] = useState<string[]>([]),
    [page, setPage] = useState(0),
    [size, limit] = useState(20);
  const [pipe, setPipe] = useState<"" | "Course" | "Agency">("Course");
  const [board, setBoard] = useState(m === "Deals" && !view.ids),
    [more, expand] = useState(false),
    [source, setSource] = useState(""),
    [after, setAfter] = useState(""),
    [before, setBefore] = useState("");
  const [hidden, hide] = useState<Col[]>(() =>
    JSON.parse(localStorage.getItem("cols-" + m) || "[]"),
  );
  const keys = columns[m].filter((c) => !hidden.includes(c));
  const teamNames = new Set(
    (db.prefs.members || [])
      .filter((m) => m.enabled && m.department === department)
      .map((m) => m.owner),
  );
  // Converted leads leave the active list; the Converted filter shows them.
  // Leads is the log of every enquiry: All includes converted leads (marked
  // Converted), the Converted filter shows only them, and status filters show
  // leads still being worked.
  const allLeads = m === "Leads" && (!filter || filter === ":converted");
  const all = allLeads
      ? db.rows.filter(
          (r) =>
            r.mod === m &&
            !r.deleted &&
            (filter !== ":converted" || !!r.converted),
        )
      : active(list, m),
    data = all.filter(
      (r) =>
        (!view.ids || view.ids.includes(r.id)) &&
        (m !== "Deals" || !pipe || pipelineOf(r) === pipe) &&
        (!q ||
          lower(
            columns[m].map((k) => cell(r, k, list, db.prefs)).join(" "),
          ).includes(lower(q))) &&
        (!owner || r.owner === owner) &&
        (!department || teamNames.has(r.owner)) &&
        (!source || r.source === source) &&
        (!after || r.created.slice(0, 10) >= after) &&
        (!before || r.created.slice(0, 10) <= before) &&
        (!filter ||
          (filter === ":open"
            ? open(r)
            : filter === ":overdue"
              ? overdue(r)
              : filter === ":converted"
                ? !!r.converted
                : r.state === filter)),
    );
  data.sort((a, b) => {
    const x = cell(a, sort.by, list, db.prefs),
      y = cell(b, sort.by, list, db.prefs);
    return (
      (typeof x === "number" && typeof y === "number"
        ? x - y
        : String(x).localeCompare(String(y))) * (sort.desc ? -1 : 1)
    );
  });
  const max = Math.max(0, Math.ceil(data.length / size) - 1),
    current = Math.min(page, max),
    start = current * size,
    chunk = data.slice(start, start + size);
  const reset = () => {
    select([]);
    setPage(0);
  };
  const choose = (id: string) =>
    select(
      selected.includes(id)
        ? selected.filter((x) => x !== id)
        : [...selected, id],
    );
  const ids = selected.filter((id) => data.some((r) => r.id === id));
  const allSelected =
    chunk.length > 0 && chunk.every((r) => ids.includes(r.id));
  const download = () => {
    const custom = db.prefs.fields.filter((f) => f.mod === m);
    const fields = Array.from(
      new Set<Col>([
        ...columns[m],
        "description",
        ...(m === "Quotes" || m === "Invoices"
          ? (["quantity", "unit", "product"] as Col[])
          : []),
      ]),
    );
    exportCSV(m, [
      [...fields.map((k) => labels(k, m)), ...custom.map((f) => f.label)],
      ...data
        .filter((r) => !ids.length || ids.includes(r.id))
        .map((r) => [
          ...fields.map((k) => cell(r, k, list, db.prefs)),
          ...custom.map((f) => r.custom?.[f.label]),
        ]),
    ]);
  };
  return (
    <>
      <div className="heading">
        <div className="lefthead">
          <h1>{m}</h1>
          <span className="counter">{data.length}</span>
        </div>
        <div className="tools">
          {writable && (
            <button className="btn primary" onClick={() => edit(m)}>
              <Plus />
              Create {singular[m]}
            </button>
          )}
          <Popup
            id="data"
            cls="btn"
            label="More actions"
            trigger={<Ellipsis />}
          >
            {!db.member &&
              [
                "Leads",
                "Contacts",
                "Accounts",
                "Products",
                "Courses",
                "Enrollments",
              ].includes(m) && (
                <button onClick={() => show({ kind: "import", mod: m })}>
                  <Upload />
                  Import Excel / CSV
                </button>
              )}
            {!db.member && (
              <button onClick={download}>
                <Download />
                Export CSV
              </button>
            )}
            {!db.member && (
              <button onClick={() => go("Recycle Bin")}>
                <Trash2 />
                Recycle Bin
              </button>
            )}
          </Popup>
        </div>
      </div>
      {view.ids && (
        <div className="notice">
          {view.label}{" "}
          <button className="textbtn" onClick={() => go(m)}>
            Show all {m.toLowerCase()} <X size={15} />
          </button>
        </div>
      )}
      <div className="toolbar panel">
        <div className="toolgroup">
          <select
            aria-label="View by status"
            value={filter}
            onChange={(e) => {
              setFilter(e.target.value);
              reset();
            }}
          >
            <option value="">All {m}</option>
            {["Deals", "Tasks", "Meetings", "Calls"].includes(m) && (
              <option value=":open">Open {m}</option>
            )}

            {["Deals", "Tasks", "Invoices", "Cases"].includes(m) && (
              <option value=":overdue">Overdue</option>
            )}
            {m === "Leads" && <option value=":converted">Converted</option>}
            {(m === "Deals"
              ? [
                  ...new Set(
                    pipe
                      ? stagesFor({ pipeline: pipe })
                      : [...stagesFor({ pipeline: "Course" }), ...status.Deals],
                  ),
                ]
              : status[m]
            ).map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
          {m === "Deals" && (
            <select
              aria-label="Pipeline"
              value={pipe}
              onChange={(e) => {
                setPipe(e.target.value as typeof pipe);
                setFilter("");
                reset();
              }}
            >
              <option value="Course">Course enquiries</option>
              <option value="Agency">Agency (B2B)</option>
              {!board && <option value="">All pipelines</option>}
            </select>
          )}
          <select
            aria-label="Owner"
            value={department ? "d:" + department : owner ? "o:" + owner : ""}
            onChange={(e) => {
              const v = e.target.value;
              own(v.startsWith("o:") ? v.slice(2) : "");
              setDepartment(v.startsWith("d:") ? v.slice(2) : "");
              reset();
            }}
          >
            <option value="">All owners</option>
            {!!db.prefs.members?.some((m) => m.department && m.enabled) && (
              <optgroup label="Teams">
                {departments.map((d) => (
                  <option value={"d:" + d} key={d}>
                    {d} team
                  </option>
                ))}
              </optgroup>
            )}
            <optgroup label="Record owners">
              {db.prefs.owners.map((o) => (
                <option value={"o:" + o} key={o}>
                  {o}
                </option>
              ))}
            </optgroup>
          </select>
        </div>
        <div className="toolgroup">
          <label className="miniSearch">
            <Search size={17} />
            <input
              aria-label={"Search " + m}
              placeholder={"Search " + m.toLowerCase()}
              value={q}
              onChange={(e) => {
                query(e.target.value);
                reset();
              }}
            />
          </label>
          <button
            className={"btn " + (more || after || before || source ? "on" : "")}
            aria-label="Filters"
            onClick={() => expand(!more)}
          >
            <Funnel />
            Filters
          </button>
          {!board && (
            <Popup
              label="Manage columns"
              id="cols"
              cls="btn"
              trigger={<Columns3Cog />}
            >
              {columns[m].slice(1).map((k) => (
                <button
                  key={k}
                  onClick={(e) => {
                    e.stopPropagation();
                    const h = hidden.includes(k)
                      ? hidden.filter((c) => c !== k)
                      : [...hidden, k];
                    hide(h);
                    localStorage.setItem("cols-" + m, JSON.stringify(h));
                  }}
                >
                  {!hidden.includes(k) && <Check />}
                  {labels(k, m)}
                </button>
              ))}
            </Popup>
          )}
          {["Deals", "Leads", "Tasks", "Cases"].includes(m) && (
            <div className="seg">
              <IconButton
                label="List view"
                className={!board ? "on" : ""}
                onClick={() => {
                  reset();
                  setBoard(false);
                }}
              >
                <List />
              </IconButton>
              <IconButton
                label="Kanban view"
                className={board ? "on" : ""}
                onClick={() => {
                  reset();
                  setBoard(true);
                  if (!pipe) setPipe("Course");
                }}
              >
                <Columns3 />
              </IconButton>
            </div>
          )}
        </div>
        {more && (
          <div className="filterrow">
            <label>
              Created from
              <input
                type="date"
                value={after}
                onChange={(e) => {
                  setAfter(e.target.value);
                  reset();
                }}
              />
            </label>
            <label>
              Created through
              <input
                type="date"
                value={before}
                onChange={(e) => {
                  setBefore(e.target.value);
                  reset();
                }}
              />
            </label>
            {m === "Leads" && (
              <label>
                Lead source
                <select
                  value={source}
                  onChange={(e) => {
                    setSource(e.target.value);
                    reset();
                  }}
                >
                  <option value="">All sources</option>
                  {[...new Set(all.map((r) => r.source).filter(Boolean))].map(
                    (s) => (
                      <option key={s}>{s}</option>
                    ),
                  )}
                </select>
              </label>
            )}
            <button
              className="textbtn"
              onClick={() => {
                setSource("");
                setAfter("");
                setBefore("");
                own("");
                setDepartment("");
                setFilter("");
                query("");
                reset();
              }}
            >
              Clear filters
            </button>
          </div>
        )}
      </div>
      {ids.length > 0 && !board && (
        <div className="notice bulk">
          <b>{ids.length} selected</b>
          {!db.member && (
            <>
              <button onClick={() => show({ kind: "assign", mod: m, ids })}>
                Change Owner
              </button>
              {!["Invoices", "Quotes"].includes(m) && (
                <button onClick={() => show({ kind: "state", ids, mod: m })}>
                  Update {stateLabel(m)}
                </button>
              )}
              {!db.member && <button onClick={download}>Export</button>}
              <button
                className="danger"
                onClick={() => show({ kind: "delete", ids })}
              >
                Delete
              </button>
            </>
          )}
          <button onClick={() => select([])}>Clear</button>
        </div>
      )}
      {board ? (
        <Kanban mod={m} data={data} pipeline={pipe || "Course"} />
      ) : (
        <div className="panel">
          <div className="tablewrap">
            <table>
              <thead>
                <tr>
                  <th>
                    <input
                      aria-label="Select page"
                      type="checkbox"
                      checked={allSelected}
                      onChange={() =>
                        select(
                          allSelected
                            ? ids.filter(
                                (id) => !chunk.some((r) => r.id === id),
                              )
                            : [...new Set([...ids, ...chunk.map((r) => r.id)])],
                        )
                      }
                    />
                  </th>
                  {keys.map((k) => (
                    <th key={k}>
                      <button
                        onClick={() => {
                          order({
                            by: k,
                            desc: sort.by === k ? !sort.desc : false,
                          });
                          setPage(0);
                        }}
                      >
                        {labels(k, m)}
                        {k === sort.by ? (
                          <ChevronDown
                            className={sort.desc ? "" : "up"}
                            size={15}
                          />
                        ) : (
                          <ArrowUpDown size={13} />
                        )}
                      </button>
                    </th>
                  ))}
                  <th>Edit</th>
                </tr>
              </thead>
              <tbody>
                {chunk.map((r) => (
                  <tr
                    key={r.id}
                    onClick={() => detail(r.converted || r.id)}
                    title={
                      r.converted
                        ? "Converted: opens the contact with the full history"
                        : undefined
                    }
                    className={ids.includes(r.id) ? "chosen" : ""}
                  >
                    <td onClick={(e) => e.stopPropagation()}>
                      <input
                        type="checkbox"
                        aria-label={"Select " + r.name}
                        checked={ids.includes(r.id)}
                        onChange={() => choose(r.id)}
                      />
                    </td>
                    {keys.map((k) => {
                      const val = cell(r, k, list, db.prefs);
                      return (
                        <td key={k}>
                          {k === "name" ? (
                            <div className="inline">
                              {["Leads", "Contacts", "Accounts"].includes(
                                m,
                              ) && <Avatar name={r.name} size={30} />}
                              {activity(m) && <Complete r={r} />}
                              <button
                                className="recordname"
                                onClick={() => detail(r.id)}
                              >
                                {r.name}
                              </button>
                            </div>
                          ) : k === "owner" ? (
                            <div className="inline">
                              <Avatar name={r.owner} size={25} />
                              {r.owner}
                            </div>
                          ) : k === "state" || k === "priority" ? (
                            <Badge value={String(val)} />
                          ) : [
                              "account",
                              "contact",
                              "link",
                              "course",
                              "guardian",
                            ].includes(k) &&
                            r[k as "account"] &&
                            val ? (
                            <button
                              className="textbtn"
                              onClick={(e) => {
                                e.stopPropagation();
                                detail(r[k as "account"]);
                              }}
                            >
                              {val || "Deleted record"}
                            </button>
                          ) : k === "date" || k === "created" || k === "end" ? (
                            <span
                              className={
                                k === "date" && overdue(r) ? "late" : ""
                              }
                            >
                              {fmtDay(String(val), true)}
                            </span>
                          ) : k === "time" ? (
                            clock(r.time)
                          ) : ["amount", "balance", "paid"].includes(k) ? (
                            rupee(Number(val))
                          ) : val === "" ? (
                            "—"
                          ) : (
                            val
                          )}
                        </td>
                      );
                    })}
                    <td>
                      <button
                        className="iconbtn"
                        aria-label={"Edit " + r.name}
                        onClick={(e) => {
                          e.stopPropagation();
                          edit(m, r, r.id);
                        }}
                      >
                        <Pencil size={15} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {!data.length && (
            <Empty
              text={
                all.length
                  ? "No matching records"
                  : "No " + m.toLowerCase() + " yet"
              }
              action={
                <button
                  className="textbtn"
                  onClick={() => (all.length ? go(m) : edit(m))}
                >
                  {all.length ? "Clear filters" : "Create " + singular[m]}
                </button>
              }
            />
          )}
          <div className="pager">
            <span>
              {data.length ? start + 1 : 0}–{start + chunk.length} of{" "}
              {data.length}
            </span>
            <select
              aria-label="Rows per page"
              value={size}
              onChange={(e) => {
                limit(+e.target.value);
                setPage(0);
              }}
            >
              {[10, 20, 50, 100].map((n) => (
                <option key={n} value={n}>
                  {n} rows
                </option>
              ))}
            </select>
            <button
              aria-label="Previous page"
              className="iconbtn"
              disabled={!current}
              onClick={() => setPage(current - 1)}
            >
              <ChevronLeft />
            </button>
            <button
              aria-label="Next page"
              className="iconbtn"
              disabled={current === max}
              onClick={() => setPage(current + 1)}
            >
              <ChevronRight />
            </button>
          </div>
        </div>
      )}
    </>
  );
}
function Kanban({
  mod: m,
  data,
  pipeline,
}: {
  mod: Mod;
  data: Row[];
  pipeline: "Course" | "Agency";
}) {
  const lanes = m === "Deals" ? stagesFor({ pipeline }) : status[m];
  const { list, edit, detail, run, db } = useCRM();
  const [over, setOver] = useState(""),
    [fold, toggle] = useState<string[]>([]);
  const move = (id: string, state: string) => {
    if (!canEdit(db, m)) return;
    const r = data.find((x) => x.id === id);
    if (!r || r.state === state) return;
    if (
      (state === "Closed Lost" && db.prefs.requireReason) ||
      (state === "Closed Won" && !r.amount) ||
      db.prefs.gates?.[state]?.length
    ) {
      edit(m, { ...r, state }, id);
      return;
    }
    void run({ type: "save", id, data: { state } });
  };
  const startDrag = (e: React.PointerEvent<HTMLElement>, r: Row) => {
    if (
      e.button !== 0 ||
      (e.target as HTMLElement).closest("select,option") ||
      e.pointerType === "touch"
    )
      return;
    const card = e.currentTarget,
      board = card.closest(".kanban") as HTMLDivElement;
    const rect = card.getBoundingClientRect(),
      startX = e.clientX,
      startY = e.clientY;
    let ghost: HTMLDivElement | undefined;
    const under = (p: PointerEvent) =>
      document
        .elementFromPoint(p.clientX, p.clientY)
        ?.closest<HTMLElement>("[data-lane]")?.dataset.lane || "";
    const onMove = (p: PointerEvent) => {
      if (!ghost && Math.hypot(p.clientX - startX, p.clientY - startY) < 5)
        return;
      if (!ghost) {
        ghost = document.createElement("div");
        ghost.className = "ghostcard panel";
        ghost.textContent = r.name;
        ghost.style.width = rect.width + "px";
        document.body.appendChild(ghost);
        card.classList.add("moving");
      }
      ghost.style.left = p.clientX - 28 + "px";
      ghost.style.top = p.clientY - 15 + "px";
      const edge = board.getBoundingClientRect();
      if (p.clientX > edge.right - 32) board.scrollLeft += 15;
      if (p.clientX < edge.left + 32) board.scrollLeft -= 15;
      setOver(under(p));
    };
    const stop = (p: PointerEvent) => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", stop);
      window.removeEventListener("pointercancel", stop);
      card.classList.remove("moving");
      setOver("");
      if (!ghost) return;
      ghost.remove();
      const suppress = (ev: MouseEvent) => {
        ev.stopPropagation();
        ev.preventDefault();
      };
      window.addEventListener("click", suppress, { once: true, capture: true });
      setTimeout(
        () => window.removeEventListener("click", suppress, true),
        100,
      );
      const state = under(p);
      if (state && p.type === "pointerup") move(r.id, state);
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", stop);
    window.addEventListener("pointercancel", stop);
  };
  return (
    <div className="kanban">
      {lanes.map((s, i) => {
        const cards = data.filter((r) => r.state === s),
          closed = fold.includes(s);
        return (
          <div
            key={s}
            data-lane={s}
            className={
              "lane " + (over === s ? "over " : "") + (closed ? "folded" : "")
            }
            style={{ borderTopColor: palette[i % 7] }}
          >
            <div className="rowbetween">
              <button
                className="lanehead"
                title={closed ? "Expand stage" : "Collapse stage"}
                onClick={() =>
                  toggle(closed ? fold.filter((x) => x !== s) : [...fold, s])
                }
              >
                {s}
                <span className="counter">{cards.length}</span>
              </button>
              {!closed && (
                <IconButton
                  label={"Add to " + s}
                  onClick={() =>
                    edit(m, {
                      state: s,
                      ...(m === "Deals" ? { pipeline } : {}),
                    })
                  }
                >
                  <Plus />
                </IconButton>
              )}
            </div>
            {!closed && (
              <>
                {m === "Deals" && (
                  <div className="laneTotal">
                    {rupee(total(cards))}
                    <small>
                      {pipeline === "Course"
                        ? courseChances[i]
                        : (db.prefs.probabilities || chances)[i]}
                      %
                    </small>
                  </div>
                )}
                {cards.map((r) => (
                  <article
                    className="panel dealcard"
                    key={r.id}
                    onPointerDown={(e) => startDrag(e, r)}
                  >
                    <button className="cardname" onClick={() => detail(r.id)}>
                      {r.name}
                    </button>
                    <small>{info(r, list)}</small>
                    {m === "Deals" && <strong>{rupee(r.amount)}</strong>}
                    <div className="rowbetween">
                      <small className={overdue(r) ? "late" : ""}>
                        {r.date ? fmtDay(r.date, true) : r.source || r.priority}
                      </small>
                      <span title={r.owner}>
                        <Avatar size={27} name={r.owner} />
                      </span>
                    </div>
                    <select
                      disabled={!canEdit(db, m)}
                      aria-label={"Move " + r.name}
                      value={r.state}
                      onChange={(e) => move(r.id, e.target.value)}
                    >
                      {(m === "Deals" ? stagesFor(r) : status[m]).map(
                        (option) => (
                          <option key={option}>{option}</option>
                        ),
                      )}
                    </select>
                  </article>
                ))}
                {!cards.length && (
                  <button
                    className="blanklane"
                    onClick={() =>
                      edit(m, {
                        state: s,
                        ...(m === "Deals" ? { pipeline } : {}),
                      })
                    }
                  >
                    <Plus size={16} />
                    Add {singular[m].toLowerCase()}
                  </button>
                )}
              </>
            )}
          </div>
        );
      })}
    </div>
  );
}
