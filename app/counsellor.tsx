"use client";
// Counsellor view on Home: one person's working day. Figures for the month come
// from the Daily Report calculation, so both screens always agree.
import { CalendarDays, Plus } from "lucide-react";
import {
  type Row,
  active,
  open,
  today,
  rupee,
  relative,
  clock,
  dueSort,
  info,
  pipelineOf,
} from "./model";
import { canEdit } from "./policy";
import { Empty, Complete, Badge, useCRM } from "./ui";
import { dailyReport, empty } from "./report";

const balance = (r: Row) => (r.amount || 0) - (r.paid || 0);

export function Counsellor() {
  const { db, list, go, detail, edit, run } = useCRM();
  const me = db.prefs.me,
    now = today(),
    mine = list.filter((r) => r.owner === me);
  const month =
    dailyReport(list, "owner", now.slice(0, 7) + "-01", now).groups.find(
      ([g]) => g === me,
    )?.[1] || empty();

  const demos = active(mine, "Meetings")
    .filter((r) => r.category === "Demo" && r.date === now)
    .sort(dueSort);
  const followUps = active(mine, "Tasks")
    .filter((r) => open(r) && !!r.date && r.date <= now)
    .sort(dueSort);
  const overdue = followUps.filter((r) => r.date! < now).length;
  const booked = new Set(
    active(list, "Meetings")
      .filter((m) => m.category === "Demo" && m.state === "Scheduled")
      .map((m) => m.link),
  );
  const waiting = active(mine, "Deals").filter(
    (r) =>
      pipelineOf(r) === "Course" &&
      ["New", "Contacted"].includes(r.state) &&
      !booked.has(r.id),
  );
  const fees = active(mine, "Enrollments")
    .filter((r) => r.state !== "Dropped" && balance(r) > 0)
    .sort((a, b) => balance(b) - balance(a));
  const due = fees.reduce((n, r) => n + balance(r), 0);

  const cards: [string, string, string, () => void][] = [
    [
      "Today's demos",
      String(demos.length),
      demos.filter((d) => d.state === "Completed").length + " attended so far",
      () =>
        go("Meetings", { ids: demos.map((r) => r.id), label: "Today's demos" }),
    ],
    [
      "Follow-ups due",
      String(followUps.length),
      overdue + " overdue",
      () => go("Tasks", { owner: me, filter: ":open" }),
    ],
    [
      "Fees pending",
      rupee(due),
      fees.length + " student" + (fees.length === 1 ? "" : "s"),
      () =>
        go("Enrollments", {
          ids: fees.map((r) => r.id),
          label: "Fees pending",
        }),
    ],
    [
      "Enrolled this month",
      String(month.enrollments),
      month.demosAttended + " demos attended",
      () => go("Enrollments", { owner: me }),
    ],
    [
      "Collected this month",
      rupee(month.net),
      month.refunds ? rupee(month.refunds) + " refunded" : "net of refunds",
      () => go("Daily Report"),
    ],
  ];
  const mark = (r: Row, state: string) =>
    run({ type: "save", id: r.id, data: { state } });

  return (
    <>
      <div className="metrics five">
        {cards.map(([title, value, sub, onClick]) => (
          <button key={title} className="panel metric" onClick={onClick}>
            <span className="metriclabel">{title}</span>
            <strong>{value}</strong>
            <span className="compare">{sub}</span>
          </button>
        ))}
      </div>
      <div className="panelgrid">
        <section className="panel feed">
          <div className="panelhead">
            <h2>Today&apos;s demos</h2>
            <button
              className="textbtn"
              onClick={() => go("Meetings", { owner: me, filter: ":open" })}
            >
              View all
            </button>
          </div>
          {demos.map((r) => (
            <div className="feedrow" key={r.id}>
              <button className="taskrow" onClick={() => detail(r.id)}>
                <div>
                  <strong>{r.name}</strong>
                  <small>
                    {clock(r.time)} · {info(r, list)}
                  </small>
                </div>
                <Badge value={r.state} />
              </button>
              {r.state === "Scheduled" && canEdit(db, "Meetings") && (
                <div className="inline">
                  <button className="btn" onClick={() => mark(r, "Completed")}>
                    Attended
                  </button>
                  <button className="btn" onClick={() => mark(r, "No-show")}>
                    No-show
                  </button>
                </div>
              )}
            </div>
          ))}
          {!demos.length && <Empty text="No demos today" />}
        </section>

        <section className="panel feed">
          <div className="panelhead">
            <h2>Follow-ups due</h2>
            <button
              className="textbtn"
              onClick={() => go("Tasks", { owner: me, filter: ":open" })}
            >
              View all
            </button>
          </div>
          {followUps.slice(0, 6).map((t) => (
            <div className="feedrow" key={t.id}>
              <Complete r={t} />
              <button className="taskrow" onClick={() => detail(t.id)}>
                <div>
                  <strong>{t.name}</strong>
                  <small>{info(t, list)}</small>
                </div>
                <span className={"due " + (t.date! < now ? "late" : "")}>
                  <CalendarDays />
                  {relative(t.date)}
                </span>
              </button>
            </div>
          ))}
          {followUps.length > 6 && (
            <small>{followUps.length - 6} more in Tasks</small>
          )}
          {!followUps.length && <Empty text="Nothing due today" />}
        </section>

        <section className="panel feed">
          <div className="panelhead">
            <h2>Waiting for a demo</h2>
            <button
              className="textbtn"
              onClick={() =>
                go("Deals", {
                  ids: waiting.map((r) => r.id),
                  label: "Course enquiries without a demo",
                })
              }
            >
              View all
            </button>
          </div>
          {waiting.slice(0, 6).map((r) => (
            <div className="feedrow" key={r.id}>
              <button className="taskrow" onClick={() => detail(r.id)}>
                <div>
                  <strong>{r.name}</strong>
                  <small>
                    {info(r, list)} · {relative(r.created.slice(0, 10))}
                  </small>
                </div>
                <Badge value={r.state} />
              </button>
              {canEdit(db, "Meetings") && (
                <button
                  className="btn"
                  onClick={() =>
                    edit("Meetings", {
                      name: "Demo – " + r.name,
                      category: "Demo",
                      link: r.id,
                      owner: r.owner,
                    })
                  }
                >
                  <Plus />
                  Book demo
                </button>
              )}
            </div>
          ))}
          {!waiting.length && <Empty text="Every new enquiry has a demo" />}
        </section>

        <section className="panel feed">
          <div className="panelhead">
            <h2>Fees pending</h2>
            <button
              className="textbtn"
              onClick={() =>
                go("Enrollments", {
                  ids: fees.map((r) => r.id),
                  label: "Fees pending",
                })
              }
            >
              View all
            </button>
          </div>
          {fees.slice(0, 6).map((r) => (
            <button
              className="feedrow leadsrow"
              key={r.id}
              onClick={() => detail(r.id)}
            >
              <div>
                <strong>{r.name}</strong>
                <small>
                  {list.find((c) => c.id === r.course)?.name || "Course"} · paid{" "}
                  {rupee(r.paid)} of {rupee(r.amount)}
                </small>
              </div>
              <b>{rupee(balance(r))}</b>
            </button>
          ))}
          {!fees.length && <Empty text="No fees outstanding" />}
        </section>
      </div>
    </>
  );
}
