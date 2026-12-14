"use client";
import { useState } from "react";
import { Download } from "lucide-react";
import { useCRM, exportCSV } from "./ui";
import { today, plus, rupee, fmtDay } from "./model";
import {
  dailyReport,
  groupChoices,
  metricKeys,
  metricInfo,
  type Counts,
} from "./report";

const periods = {
  today: "Today",
  yesterday: "Yesterday",
  week: "Last 7 days",
  month: "This month",
  day: "Pick a day",
} as const;
type Period = keyof typeof periods;

function range(period: Period, day: string): [string, string] {
  const t = today();
  if (period === "yesterday") return [plus(-1), plus(-1)];
  if (period === "week") return [plus(-6), t];
  if (period === "month") return [t.slice(0, 7) + "-01", t];
  if (period === "day") return [day, day];
  return [t, t];
}
const pct = (a: number, b: number) =>
  b ? Math.round((100 * a) / b) + "%" : "—";

export function DailyReport() {
  const { list, db, go } = useCRM();
  const choices = groupChoices(db.prefs);
  const [by, setBy] = useState(
    () =>
      choices.find((c) => /brand/i.test(c.value))?.value || choices[0].value,
  );
  const [period, setPeriod] = useState<Period>("today");
  const [day, setDay] = useState(today());
  const [start, end] = range(period, day);
  const { groups, totals } = dailyReport(list, by, start, end);
  const show = (k: keyof Counts, c: Counts) =>
    metricInfo[k].money ? rupee(c[k]) : String(c[k]);
  const label = choices.find((c) => c.value === by)?.label || by;
  const cards: [string, string, string][] = [
    [
      "Unique leads",
      String(totals.leads),
      totals.interests + " course interests",
    ],
    [
      "Demos",
      totals.demosAttended + " / " + totals.demosBooked,
      "attended / booked · " + totals.noShows + " no-show",
    ],
    [
      "Enrollments",
      String(totals.enrollments),
      pct(totals.enrollments, totals.demosAttended) + " of demos attended",
    ],
    [
      "Collections (net)",
      rupee(totals.net),
      rupee(totals.gross) + " gross − " + rupee(totals.refunds) + " refunds",
    ],
    [
      "Overdue follow-ups",
      String(totals.overdue),
      totals.nextBatch + " expected next-batch joins",
    ],
  ];
  return (
    <>
      <div className="heading">
        <h1>Daily Report</h1>
        <div className="tools">
          <select
            aria-label="Period"
            value={period}
            onChange={(e) => setPeriod(e.target.value as Period)}
          >
            {Object.entries(periods).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
          {period === "day" && (
            <input
              type="date"
              aria-label="Report date"
              value={day}
              max={today()}
              onChange={(e) => e.target.value && setDay(e.target.value)}
            />
          )}
          <select
            aria-label="Group by"
            value={by}
            onChange={(e) => setBy(e.target.value)}
          >
            {choices.map((c) => (
              <option key={c.value} value={c.value}>
                By {c.label.toLowerCase()}
              </option>
            ))}
          </select>
          {!db.member && (
            <button
              className="btn"
              onClick={() =>
                exportCSV("Daily-report-" + start + "-to-" + end, [
                  [label, ...metricKeys.map((k) => metricInfo[k].label)],
                  ...groups.map(([g, c]) => [
                    g,
                    ...metricKeys.map((k) => c[k]),
                  ]),
                  ["Total", ...metricKeys.map((k) => totals[k])],
                ])
              }
            >
              <Download />
              Export
            </button>
          )}
        </div>
      </div>
      <div className="metrics five">
        {cards.map(([title, value, sub]) => (
          <div key={title} className="panel block">
            <p>{title}</p>
            <h2 className="statnum">{value}</h2>
            <small>{sub}</small>
          </div>
        ))}
      </div>
      <div className="stack">
        <section className="panel">
          <div className="block">
            <h2>
              {fmtDay(start, true)}
              {start !== end && " – " + fmtDay(end, true)} · by{" "}
              {label.toLowerCase()}
            </h2>
            <p>
              Each record is counted once, in one group, so every column adds up
              to the total row.
              {!choices.some((c) => /brand/i.test(c.value)) && !db.member && (
                <>
                  {" "}
                  To split by brand, add a Brand picklist field in{" "}
                  <button className="textbtn" onClick={() => go("Setup")}>
                    Setup
                  </button>
                  .
                </>
              )}
            </p>
          </div>
          <div className="tablewrap">
            <table>
              <thead>
                <tr>
                  <th>{label}</th>
                  {metricKeys.map((k) => (
                    <th key={k} title={metricInfo[k].counts}>
                      {metricInfo[k].label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {groups.map(([g, c]) => (
                  <tr key={g}>
                    <td>{g}</td>
                    {metricKeys.map((k) => (
                      <td key={k}>{show(k, c)}</td>
                    ))}
                  </tr>
                ))}
                {!groups.length && (
                  <tr>
                    <td colSpan={metricKeys.length + 1}>
                      No activity in this period.
                    </td>
                  </tr>
                )}
              </tbody>
              <tfoot>
                <tr>
                  <th>Total</th>
                  {metricKeys.map((k) => (
                    <th key={k}>{show(k, totals)}</th>
                  ))}
                </tr>
              </tfoot>
            </table>
          </div>
        </section>
        <section className="panel">
          <div className="block">
            <h2>How each number is counted</h2>
          </div>
          <div className="tablewrap">
            <table>
              <thead>
                <tr>
                  <th>Metric</th>
                  <th>Counts</th>
                  <th>Date used</th>
                </tr>
              </thead>
              <tbody>
                {metricKeys.map((k) => (
                  <tr key={k}>
                    <td>{metricInfo[k].label}</td>
                    <td>{metricInfo[k].counts}</td>
                    <td>{metricInfo[k].date}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </>
  );
}
