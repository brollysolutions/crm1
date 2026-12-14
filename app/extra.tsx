"use client";
import { Setup } from "./admin";
import { useState } from "react";
import { ChevronLeft, ChevronRight, Download, RotateCcw } from "lucide-react";
import {
  useCRM,
  Avatar,
  IconButton,
  Empty,
  Badge,
  Create,
  exportCSV,
} from "./ui";
import {
  activity,
  dueSort,
  clock,
  active,
  open,
  today,
  plus,
  fmtDay,
  total,
  stages,
  rupee,
  chances,
  courseStages,
  courseChances,
} from "./model";
import { Pipeline, between } from "./home";
import { DailyReport } from "./daily";
export function Extra() {
  const { view } = useCRM();
  if (view.page === "Setup") return <Setup />;
  if (view.page === "Calendar") return <Calendar />;
  if (view.page === "Recycle Bin") return <Bin />;
  if (view.page === "Daily Report") return <DailyReport />;
  return <Insights forecast={view.page === "Forecasts"} />;
}
function Bin() {
  const { db, run } = useCRM();
  const rows = db.rows.filter((r) => r.deleted);
  return (
    <>
      <div className="heading">
        <h1>Recycle Bin</h1>
      </div>
      <div className="panel">
        {!rows.length && <Empty text="Recycle bin is empty" />}
        {rows.map((r) => (
          <div key={r.id} className="feedrow">
            <Avatar name={r.name} />
            <div>
              <strong>{r.name}</strong>
              <small>
                {r.mod} · {fmtDay(r.history[0].time, true)}
              </small>
            </div>
            <button
              className="btn push"
              onClick={() =>
                run({ type: "bulk", ids: [r.id], note: "restore" })
              }
            >
              <RotateCcw />
              Restore
            </button>
          </div>
        ))}
      </div>
    </>
  );
}
function Calendar() {
  const { list, detail } = useCRM();
  const [date, set] = useState(today()),
    [type, choose] = useState("");
  const first = date.slice(0, 7) + "-01",
    begin = plus(-new Date(first + "T12:00Z").getUTCDay(), first);
  const shift = (d: number) =>
    set(plus(d > 0 ? 32 : -1, first).slice(0, 7) + "-01");
  const items = list
    .filter(
      (r) =>
        activity(r.mod) && (!type || r.mod === type) && r.state !== "Cancelled",
    )
    .sort(dueSort);
  const agenda = items.filter((r) => r.date === date);
  return (
    <>
      <div className="heading">
        <h1>Calendar</h1>
        <Create mods={["Tasks", "Meetings", "Calls"]} date={date} />
      </div>
      <div className="panel calendar">
        <div className="rowbetween wrap">
          <div className="inline">
            <IconButton label="Previous month" onClick={() => shift(-1)}>
              <ChevronLeft />
            </IconButton>
            <h2>
              {new Date(first + "T12:00Z").toLocaleDateString("en-IN", {
                month: "long",
                year: "numeric",
              })}
            </h2>
            <IconButton label="Next month" onClick={() => shift(1)}>
              <ChevronRight />
            </IconButton>
          </div>
          <div className="inline">
            <button className="btn" onClick={() => set(today())}>
              Today
            </button>
            <select
              aria-label="Activity type"
              value={type}
              onChange={(e) => choose(e.target.value)}
            >
              <option value="">All activities</option>
              {["Tasks", "Meetings", "Calls"].map((m) => (
                <option key={m}>{m}</option>
              ))}
            </select>
          </div>
        </div>
        <div className="month">
          {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => (
            <small key={d}>{d}</small>
          ))}
          {Array.from({ length: 42 }, (_, i) => {
            const d = plus(i, begin),
              day = items.filter((r) => r.date === d);
            return (
              <button
                className={
                  (d === date ? "picked " : "") +
                  (d.slice(0, 7) !== date.slice(0, 7) ? "elsewhere " : "") +
                  (d === today() ? "today" : "")
                }
                key={d}
                onClick={() => set(d)}
                aria-label={fmtDay(d, true)}
              >
                <b>{Number(d.slice(-2))}</b>
                {day.slice(0, 2).map((r) => (
                  <span key={r.id} className={r.mod}>
                    {r.name}
                  </span>
                ))}
                {day.length > 2 && <small>+{day.length - 2} more</small>}
              </button>
            );
          })}
        </div>
        <h2>{fmtDay(date, true)} · IST</h2>
        {agenda.map((r) => (
          <button className="feedrow" key={r.id} onClick={() => detail(r.id)}>
            <div>
              <strong>{r.name}</strong>
              <small>
                {r.mod} · {clock(r.time) || "All day"}{" "}
                {r.duration && r.mod !== "Tasks"
                  ? " · " + r.duration + " min"
                  : ""}{" "}
                · {r.owner}
              </small>
            </div>
            <Badge value={r.state} />
          </button>
        ))}
        {!agenda.length && <p>No activities scheduled for this date.</p>}
      </div>
    </>
  );
}
function Insights({ forecast }: { forecast: boolean }) {
  const { list, db, go } = useCRM();
  const [period, setPeriod] = useState(forecast ? "month" : "all");
  const first = today().slice(0, 7) + "-01",
    last = plus(-1, plus(32, first).slice(0, 7) + "-01");
  const start =
      period === "month"
        ? first
        : period === "next"
          ? plus(1, last)
          : "0000-01-01",
    end =
      period === "month"
        ? last
        : period === "next"
          ? plus(-1, plus(33, last).slice(0, 7) + "-01")
          : "9999-12-31";
  const deals = active(list, "Deals").filter((r) =>
      between(r.closed || r.date, start, end),
    ),
    pipeline = deals.filter(open),
    won = deals.filter((r) => r.state === "Closed Won"),
    lost = deals.filter((r) => r.state === "Closed Lost");
  const leads = db.rows.filter(
    (r) => r.mod === "Leads" && !r.deleted && between(r.created, start, end),
  );
  const forecasted = total(won) + total(pipeline, true, db.prefs.probabilities);
  const metrics = forecast
    ? [
        ["Won revenue", rupee(total(won))],
        [
          "Weighted pipeline",
          rupee(total(pipeline, true, db.prefs.probabilities)),
        ],
        ["Projected total", rupee(forecasted)],
        ["Monthly target", rupee(db.prefs.target)],
      ]
    : [
        ["Leads received", String(leads.length)],
        ["Leads converted", String(leads.filter((r) => r.converted).length)],
        [
          "Win rate",
          won.length + lost.length
            ? Math.round((100 * won.length) / (won.length + lost.length)) + "%"
            : "—",
        ],
        ["Won revenue", rupee(total(won))],
      ];
  // Open stages of both pipelines; course stages appear once they hold deals.
  const openStages = [
    ...stages.slice(0, 5),
    ...courseStages
      .slice(0, 5)
      .filter((s) => pipeline.some((r) => r.state === s)),
  ];
  const chanceOf = (s: string) =>
    stages.includes(s)
      ? (db.prefs.probabilities || chances)[stages.indexOf(s)]
      : courseChances[courseStages.indexOf(s)];
  const breakdown = forecast ? openStages : db.prefs.owners;
  const headers = forecast
    ? ["Stage", "Open Deals", "Amount", "Probability", "Expected Revenue"]
    : ["Owner", "Active Leads", "Open Deals", "Won Deals", "Revenue Won"];
  const report = breakdown.map((s) => {
    const d = pipeline.filter((r) =>
        forecast ? r.state === s : r.owner === s,
      ),
      w = won.filter((r) => r.owner === s);
    return forecast
      ? [
          s,
          d.length,
          total(d),
          chanceOf(s) + "%",
          total(d, true, db.prefs.probabilities),
        ]
      : [
          s,
          leads.filter((r) => r.owner === s && !r.converted).length,
          d.length,
          w.length,
          total(w),
        ];
  });
  return (
    <>
      <div className="heading">
        <h1>{forecast ? "Forecasts" : "Reports"}</h1>
        <div className="tools">
          <select
            aria-label="Period"
            value={period}
            onChange={(e) => setPeriod(e.target.value)}
          >
            {!forecast && <option value="all">All time</option>}
            <option value="month">This month</option>
            <option value="next">Next month</option>
          </select>
          {!db.member && (
            <button
              className="btn"
              onClick={() =>
                exportCSV(forecast ? "Forecast" : "Performance", [
                  headers,
                  ...report,
                ])
              }
            >
              <Download />
              Export
            </button>
          )}
        </div>
      </div>
      <div className="metrics">
        {metrics.map(([title, v]) => (
          <div key={title} className="panel block">
            <p>{title}</p>
            <h2 className="statnum">{v}</h2>
          </div>
        ))}
      </div>
      <div className="stack">
        <section className="panel">
          <div className="block">
            <h2>
              {forecast ? "Expected revenue by stage" : "Performance by owner"}
            </h2>
            <p>
              {forecast
                ? "Projected total combines won amounts with open deals weighted by stage probability."
                : "Leads use creation dates. Open deals use closing dates. Win rate counts only closed deals."}
            </p>
          </div>
          <div className="tablewrap">
            <table>
              <thead>
                <tr>
                  {headers.map((h) => (
                    <th key={h}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {report.map((row, i) => (
                  <tr
                    key={i}
                    onClick={() =>
                      go("Deals", {
                        ids: deals
                          .filter((r) =>
                            forecast
                              ? r.state === breakdown[i]
                              : r.owner === breakdown[i],
                          )
                          .map((r) => r.id),
                        label: breakdown[i] + " • " + period,
                      })
                    }
                  >
                    {row.map((cell, j) => (
                      <td key={j}>
                        {j === 0 ? (
                          <button className="textbtn">{cell}</button>
                        ) : j === 4 || (j === 2 && forecast) ? (
                          rupee(Number(cell))
                        ) : (
                          cell
                        )}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
        <div className="panelgrid">
          <section className="panel block stack">
            <h2>{forecast ? "Monthly target progress" : "Leads by source"}</h2>
            {forecast ? (
              <>
                <h1>
                  {db.prefs.target
                    ? Math.round((total(won) * 100) / db.prefs.target) +
                      "% achieved"
                    : "Set a sales target in Setup"}
                </h1>
                <progress
                  value={Math.min(db.prefs.target, total(won))}
                  max={db.prefs.target || 1}
                />
                <p>
                  {rupee(Math.max(0, db.prefs.target - total(won)))} remaining
                  to reach your target.
                </p>
                <button className="btn" onClick={() => go("Setup")}>
                  Manage Target
                </button>
              </>
            ) : (
              <>
                {[...new Set(leads.map((r) => r.source || "Unspecified"))].map(
                  (s) => {
                    const n = leads.filter(
                      (r) => (r.source || "Unspecified") === s,
                    ).length;
                    return (
                      <div className="source" key={s}>
                        <span>{s}</span>
                        <progress value={n} max={leads.length} />
                        <b>{n}</b>
                      </div>
                    );
                  },
                )}
                {!leads.length && <Empty text="No leads for this period" />}
              </>
            )}
          </section>
          <Pipeline deals={pipeline} />
        </div>
      </div>
    </>
  );
}
