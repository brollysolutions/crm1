"use client";
import React, { useState } from "react";
import {
  ChevronDown,
  CalendarDays,
  SlidersHorizontal,
  Check,
  UsersRound,
  Wallet,
  BriefcaseBusiness,
  ChartNoAxesCombined,
  ChartColumn,
  ArrowUpRight,
  ArrowDownRight,
} from "lucide-react";
import {
  type Row,
  active,
  open,
  today,
  plus,
  total,
  rupee,
  short,
  relative,
  dueSort,
  info,
  fmtDay,
  stages,
  courseStages,
} from "./model";
import {
  palette,
  Popup,
  Avatar,
  Empty,
  Modal,
  Complete,
  Badge,
  useCRM,
} from "./ui";
import { Counsellor } from "./counsellor";

type Overview = "sales" | "mine" | "counsellor";
// The main address opens the dashboard for the person's role: the
// administrator and managers (team or all records) get the team-wide Sales
// Overview, staff who work their own records get the Counsellor View. A choice
// made from the menu holds for that browser tab only.
const chosen = (): Overview | undefined => {
  try {
    const v = sessionStorage.getItem("home-overview");
    return v === "sales" || v === "mine" || v === "counsellor" ? v : undefined;
  } catch {
    return undefined;
  }
};
const roleDashboard = (db: { member?: { scope: string } }): Overview =>
  db.member?.scope === "Assigned" ? "counsellor" : "sales";
const titles: Record<Overview, string> = {
  sales: "Sales Overview",
  mine: "My Overview",
  counsellor: "Counsellor View",
};

export const between = (s: string | undefined, start: string, end: string) =>
  !!s && s.slice(0, 10) >= start && s.slice(0, 10) <= end;
const path = (
  v: number[],
  width: number,
  h: number,
  min = 0,
  max = Math.max(...v, 1),
  pad = 0,
) => {
  const dx = width / Math.max(v.length - 1, 1);
  const y = (i: number) =>
    h - pad - ((v[i] - min) / (max - min || 1)) * (h - 2 * pad);
  return v
    .map((_, i) =>
      i
        ? "C" +
          (i - 0.56) * dx +
          " " +
          y(i - 1) +
          "," +
          (i - 0.44) * dx +
          " " +
          y(i) +
          "," +
          i * dx +
          " " +
          y(i)
        : "M0 " + y(0),
    )
    .join(" ");
};
function Spark({
  values,
  color,
  id,
}: {
  values: number[];
  color: string;
  id: number;
}) {
  const d = path(values, 90, 42, Math.min(...values), Math.max(...values), 4);
  return (
    <svg
      viewBox="0 0 90 42"
      aria-hidden
      className="spark"
      preserveAspectRatio="none"
    >
      <defs>
        <linearGradient id={"spark" + id} x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity=".21" />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={d + " L90 42 L0 42 Z"} fill={"url(#spark" + id + ")"} />
      <path
        d={d}
        fill="none"
        stroke={color}
        strokeWidth="2.1"
        strokeLinecap="round"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}
function Performance({ days, won }: { days: number; won: Row[] }) {
  const [hover, setHover] = useState(-1),
    [mode, setMode] = useState("Revenue");
  const { list, go } = useCRM();
  const input = mode === "Revenue" ? won : active(list, "Leads");
  const count = days === 7 ? 7 : 15,
    step = days / count;
  const buckets = Array.from({ length: count }, (_, i) => {
    const date = plus(1 - days + i * step),
      end = plus(step - 1, date);
    const curr = input.filter((r) =>
      between(mode === "Revenue" ? r.closed : r.created, date, end),
    );
    const prev = input.filter((r) =>
      between(
        mode === "Revenue" ? r.closed : r.created,
        plus(-days, date),
        plus(-days, end),
      ),
    );
    return {
      date,
      end,
      curr,
      now: mode === "Revenue" ? total(curr) : curr.length,
      prev: mode === "Revenue" ? total(prev) : prev.length,
    };
  });
  const a = buckets.map((b) => b.now),
    b = buckets.map((b) => b.prev);
  const peak = Math.max(...a, ...b, 4);
  const factor = Math.pow(10, Math.floor(Math.log10(peak / 4)));
  const max = Math.ceil(peak / 4 / factor) * factor * 4;
  const line = path(a, 600, 180, 0, max),
    other = path(b, 600, 180, 0, max);
  const val = mode === "Revenue" ? short : String,
    point = buckets[hover];
  return (
    <section className="panel performance">
      <div className="panelhead">
        <h2>{mode} Overview</h2>
        <Popup id="revenueOptions" label="Chart options">
          <button
            onClick={() => setMode(mode === "Revenue" ? "Lead" : "Revenue")}
          >
            <ChartColumn />
            Show {mode === "Revenue" ? "leads" : "revenue"}
          </button>
          <button onClick={() => go("Reports")}>View reports</button>
        </Popup>
      </div>
      <div className="key">
        <span>
          <i />
          Current period
        </span>
        <span>
          <i />
          Previous period
        </span>
      </div>
      <div className="graph">
        {[4, 3, 2, 1, 0].map((n) => (
          <div key={n} style={{ bottom: n * 25 + "%" }} className="gridline">
            <span>{val((max * n) / 4)}</span>
          </div>
        ))}
        <svg
          viewBox="0 0 600 180"
          preserveAspectRatio="none"
          role="img"
          aria-label={
            mode +
            " over " +
            days +
            " days, current period compared with previous period"
          }
        >
          <defs>
            <linearGradient id="area" x2="0" y2="1">
              <stop offset="0%" stopColor="#f8ff00" stopOpacity=".48" />
              <stop offset="100%" stopColor="#f8ff00" stopOpacity=".03" />
            </linearGradient>
          </defs>
          <path d={line + " L600 180 L0 180 Z"} fill="url(#area)" />
          <path
            d={other}
            fill="none"
            stroke="#95968d"
            strokeWidth="2.25"
            strokeDasharray="5 5"
            vectorEffect="non-scaling-stroke"
            strokeLinecap="round"
          />
          <path
            d={line}
            fill="none"
            stroke="#171816"
            strokeWidth="3"
            vectorEffect="non-scaling-stroke"
            strokeLinecap="round"
          />
        </svg>
        {buckets.map((p, i) => (
          <React.Fragment key={i}>
            {(i % 2 === 0 || days === 7) && (
              <span
                className={"xaxis " + (days === 7 ? "week" : "x") + i}
                style={{ left: (100 * i) / (count - 1) + "%" }}
              >
                {fmtDay(i === count - 1 ? p.end : p.date)}
              </span>
            )}
            <button
              className="graphpoint"
              style={{
                left: (100 * i) / (count - 1) + "%",
                width: 100 / (count - 1) + "%",
              }}
              aria-label={fmtDay(p.date) + " " + val(p.now)}
              onClick={() =>
                go(mode === "Revenue" ? "Deals" : "Leads", {
                  ids: p.curr.map((r) => r.id),
                  label:
                    mode +
                    " • " +
                    fmtDay(p.date) +
                    (step > 1 ? " – " + fmtDay(p.end) : ""),
                })
              }
              onMouseEnter={() => setHover(i)}
              onMouseLeave={() => setHover(-1)}
              onFocus={() => setHover(i)}
              onBlur={() => setHover(-1)}
            />
          </React.Fragment>
        ))}
        {point && (
          <div
            className="guide"
            style={{ left: (hover / (count - 1)) * 100 + "%" }}
          >
            <i style={{ bottom: (point.now / max) * 100 + "%" }} />
            <div className={"tooltip " + (hover > count / 2 ? "flip" : "")}>
              <strong>
                {fmtDay(point.date)}
                {step > 1 ? " – " + fmtDay(point.end) : ""}
              </strong>
              <span>
                Current {mode === "Revenue" ? rupee(point.now) : point.now}
              </span>
              <span>
                Previous {mode === "Revenue" ? rupee(point.prev) : point.prev}
              </span>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
export function Pipeline({ deals }: { deals: Row[] }) {
  const [selected, set] = useState(-1);
  const { go } = useCRM();
  const [value, setValue] = useState(false);
  const count = value ? total(deals) : deals.length;
  const open = [...stages.slice(0, 5), ...courseStages.slice(0, 5)].filter(
    (s, i) => i < 5 || deals.some((d) => d.state === s),
  );
  const data = open.map((s) => {
    const group = deals.filter((d) => d.state === s);
    return { s, num: value ? total(group) : group.length, items: group };
  });
  const text = (n: number) => (value ? short(n) : String(n));
  const drill = (i: number) =>
    go("Deals", {
      ids: (i < 0 ? deals : data[i].items).map((r) => r.id),
      label: i < 0 ? "Open Deals" : data[i].s,
    });
  return (
    <section className="panel pipe">
      <div className="panelhead">
        <h2>Deals by Stage</h2>
        <Popup id="pipelineMenu" label="Pipeline options">
          <button onClick={() => setValue(!value)}>
            {value ? "Show deal count" : "Show deal value"}
          </button>
          <button onClick={() => drill(-1)}>View open deals</button>
        </Popup>
      </div>
      <div className="pipebody">
        <div className="donut">
          <svg
            viewBox="0 0 200 200"
            role="img"
            aria-label="Distribution of open deals by stage"
          >
            {!count && (
              <circle
                cx="100"
                cy="100"
                r="82"
                fill="none"
                stroke="#eeefea"
                strokeWidth="29"
              />
            )}
            {data.map(({ s, num }, i) => {
              const l = count ? (num / count) * 100 : 0,
                off = count
                  ? data
                      .slice(0, i)
                      .reduce((sum, d) => sum + (d.num / count) * 100, 0)
                  : 0;
              return (
                l > 0 && (
                  <circle
                    key={s}
                    cx="100"
                    cy="100"
                    r="82"
                    fill="none"
                    stroke={palette[i]}
                    strokeWidth={selected === i ? 35 : 30}
                    pathLength="100"
                    strokeDasharray={Math.max(l - 0.48, l * 0.86) + " 100"}
                    strokeDashoffset={-off}
                    transform="rotate(-90 100 100)"
                    onMouseEnter={() => set(i)}
                    onMouseLeave={() => set(-1)}
                    opacity={selected >= 0 && selected !== i ? 0.62 : 1}
                    onClick={() => drill(i)}
                  />
                )
              );
            })}
          </svg>
          <button onClick={() => drill(-1)}>
            <strong>{text(selected < 0 ? count : data[selected].num)}</strong>
            <span>
              {selected < 0
                ? value
                  ? "Pipeline"
                  : "Open deals"
                : data[selected].s}
            </span>
          </button>
        </div>
        <div className="legend">
          {data.map(({ s, num }, i) => (
            <button
              key={s}
              onMouseEnter={() => set(i)}
              onMouseLeave={() => set(-1)}
              onClick={() => drill(i)}
            >
              <i style={{ background: palette[i] }} />
              {s}
              <b>{text(num)}</b>
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}
const widgets = [
  "Key metrics",
  "Performance chart",
  "Deals by Stage",
  "My Open Tasks",
  "Recent Leads",
];
export function Home() {
  const { db, list, go, detail, edit } = useCRM();
  const [days, period] = useState(30),
    [overview, setOverviewState] = useState<Overview>(
      () => chosen() || roleDashboard(db),
    ),
    [custom, setCustom] = useState(false);
  const mine = overview === "mine";
  const setOverview = (v: Overview) => {
    try {
      sessionStorage.setItem("home-overview", v);
    } catch {}
    setOverviewState(v);
  };
  const [hidden, hide] = useState<string[]>(() =>
    JSON.parse(localStorage.getItem("hidden-panels") || "[]"),
  );
  const input = list.filter((r) => !mine || r.owner === db.prefs.me);
  // Every enquiry counts, including leads already converted into deals.
  const leads = db.rows
      .filter(
        (r) =>
          r.mod === "Leads" && !r.deleted && (!mine || r.owner === db.prefs.me),
      )
      .sort((a, b) => b.created.localeCompare(a.created)),
    deals = active(input, "Deals"),
    won = deals.filter((r) => r.state === "Closed Won"),
    openDeals = deals.filter(open);
  const tasks = active(list, "Tasks")
    .filter((r) => r.owner === db.prefs.me && open(r))
    .sort(dueSort);
  const past = plus(-days),
    begin = plus(1 - days),
    end = today(),
    earlier = plus(1 - 2 * days);
  const currentLeads = leads.filter((r) => between(r.created, begin, end)),
    currentWon = won.filter((r) => between(r.closed, begin, end));
  const oldDeals = deals.filter(
    (r) => r.created.slice(0, 10) <= past && (!r.closed || r.closed > past),
  );
  const metrics = [
    {
      name: "Active Leads",
      value: currentLeads.length,
      previous: leads.filter((r) => between(r.created, earlier, past)).length,
      icon: UsersRound,
      items: currentLeads,
      color: "#1e201e",
    },
    {
      name: "Open Deals",
      value: openDeals.length,
      previous: oldDeals.length,
      icon: BriefcaseBusiness,
      items: openDeals,
      color: "#8069ca",
    },
    {
      name: "Pipeline Value",
      value: total(openDeals),
      previous: total(oldDeals),
      icon: ChartNoAxesCombined,
      items: openDeals,
      color: "#128674",
    },
    {
      name: "Revenue Won",
      value: total(currentWon),
      previous: total(won.filter((r) => between(r.closed, earlier, past))),
      icon: Wallet,
      items: currentWon,
      color: "#bd6d10",
    },
  ];
  return (
    <div className="home">
      <div className="heading">
        <Popup
          id="overview"
          label="Select overview"
          align="left"
          cls="overview"
          trigger={
            <>
              <h1>{titles[overview]}</h1>
              <ChevronDown size={19} />
            </>
          }
        >
          {(Object.keys(titles) as Overview[]).map((v) => (
            <button key={v} onClick={() => setOverview(v)}>
              {titles[v]}
              {overview === v && <Check />}
            </button>
          ))}
        </Popup>
        {overview !== "counsellor" && (
          <div className="tools">
            <Popup
              id="period"
              label="Reporting period"
              cls="btn"
              trigger={
                <>
                  <CalendarDays />
                  Last {days} days
                  <ChevronDown size={15} />
                </>
              }
            >
              {[7, 30, 90].map((n) => (
                <button key={n} onClick={() => period(n)}>
                  Last {n} days{days === n && <Check />}
                </button>
              ))}
            </Popup>
            <button
              className="btn customize"
              onClick={() => setCustom(true)}
              aria-label="Customize dashboard"
            >
              <SlidersHorizontal />
              <span>Customize</span>
            </button>
          </div>
        )}
      </div>
      {overview === "counsellor" ? (
        <Counsellor />
      ) : (
        <>
          {!hidden.includes(widgets[0]) && (
            <div className="metrics">
              {metrics.map(
                ({ name, value, previous, icon: Icon, items, color }, i) => {
                  const delta = previous
                    ? Math.round((value / previous - 1) * 1000) / 10
                    : null;
                  const buckets = days === 7 ? 7 : 15;
                  const points = Array.from({ length: buckets }, (_, j) => {
                    const first = plus(1 - days + (days / buckets) * j),
                      last = plus(days / buckets - 1, first);
                    const sample =
                      i === 1 || i === 2
                        ? deals.filter(
                            (r) =>
                              r.created.slice(0, 10) <= last &&
                              (!r.closed || r.closed > last),
                          )
                        : items.filter((r) =>
                            between(
                              i === 3 ? r.closed : r.created,
                              first,
                              last,
                            ),
                          );
                    return i < 2 ? sample.length : total(sample);
                  });
                  return (
                    <button
                      key={name}
                      className="panel metric"
                      title={
                        (i === 1 || i === 2
                          ? "Currently open, compared with " + fmtDay(past)
                          : "Last " +
                            days +
                            " days vs previous " +
                            days +
                            " days") + (i > 1 ? " • " + rupee(value) : "")
                      }
                      onClick={() =>
                        go(i ? "Deals" : "Leads", {
                          ids: items.map((r) => r.id),
                          label:
                            name +
                            (i === 1 || i === 2
                              ? ""
                              : " • Last " + days + " days"),
                        })
                      }
                    >
                      <span className="metriclabel">
                        <span
                          style={{
                            backgroundColor:
                              i === 0 ? "var(--brand)" : color + "17",
                            color,
                          }}
                        >
                          <Icon size={19} />
                        </span>
                        {name}
                      </span>
                      <strong>{i < 2 ? value : short(value)}</strong>
                      <Spark values={points} id={i} color={color} />
                      <span className="compare">
                        <b className={delta != null && delta < 0 ? "down" : ""}>
                          {delta !== null &&
                            delta !== 0 &&
                            (delta < 0 ? <ArrowDownRight /> : <ArrowUpRight />)}
                          {delta !== null
                            ? Math.abs(delta) + "%"
                            : value
                              ? "New"
                              : "—"}
                        </b>
                        {i === 1 || i === 2
                          ? "vs " + days + " days ago"
                          : "vs previous period"}
                      </span>
                    </button>
                  );
                },
              )}
            </div>
          )}
          <div className="panelgrid">
            {!hidden.includes(widgets[1]) && (
              <Performance won={won} days={days} />
            )}
            {!hidden.includes(widgets[2]) && <Pipeline deals={openDeals} />}
            {!hidden.includes(widgets[3]) && (
              <section className="panel feed">
                <div className="panelhead">
                  <h2>My Open Tasks</h2>
                  <button
                    className="textbtn"
                    onClick={() =>
                      go("Tasks", { owner: db.prefs.me, filter: ":open" })
                    }
                  >
                    View all
                  </button>
                </div>
                {tasks.slice(0, 5).map((t) => (
                  <div className="feedrow" key={t.id}>
                    <Complete r={t} />
                    <button className="taskrow" onClick={() => detail(t.id)}>
                      <div>
                        <strong>{t.name}</strong>
                        <small>{info(t, list)}</small>
                      </div>
                      <span
                        className={"due " + (t.date! < today() ? "late" : "")}
                      >
                        <CalendarDays />
                        {relative(t.date)}
                      </span>
                      <Badge value={t.priority} />
                    </button>
                  </div>
                ))}
                {!tasks.length && (
                  <Empty
                    text="No open tasks"
                    action={
                      <button className="textbtn" onClick={() => edit("Tasks")}>
                        Add a task
                      </button>
                    }
                  />
                )}
              </section>
            )}
            {!hidden.includes(widgets[4]) && (
              <section className="panel feed">
                <div className="panelhead">
                  <h2>Recent Leads</h2>
                  <button
                    className="textbtn"
                    onClick={() =>
                      go("Leads", mine ? { owner: db.prefs.me } : {})
                    }
                  >
                    View all
                  </button>
                </div>
                {leads.slice(0, 5).map((r) => (
                  <button
                    key={r.id}
                    className="feedrow leadsrow"
                    onClick={() => detail(r.converted || r.id)}
                  >
                    <Avatar name={r.name} size={36} />
                    <div>
                      <strong>{r.name}</strong>
                      <small>
                        {r.company || r.email || r.phone || r.source}
                      </small>
                    </div>
                    <Badge value={r.converted ? "Converted" : r.state} />
                  </button>
                ))}
                {!leads.length && (
                  <Empty
                    text="No leads yet"
                    action={
                      <button className="textbtn" onClick={() => edit("Leads")}>
                        Create a lead
                      </button>
                    }
                  />
                )}
              </section>
            )}
          </div>
        </>
      )}
      {custom && (
        <Modal title="Customize dashboard" close={() => setCustom(false)}>
          <div className="body stack">
            <p>Choose the sections to display on Home.</p>
            {widgets.map((w) => (
              <label className="check" key={w}>
                <input
                  type="checkbox"
                  checked={!hidden.includes(w)}
                  disabled={hidden.length === 4 && !hidden.includes(w)}
                  onChange={() => {
                    const next = hidden.includes(w)
                      ? hidden.filter((n) => n !== w)
                      : [...hidden, w];
                    hide(next);
                    localStorage.setItem("hidden-panels", JSON.stringify(next));
                  }}
                />
                {w}
              </label>
            ))}
          </div>
          <footer>
            <button className="btn primary" onClick={() => setCustom(false)}>
              Done
            </button>
          </footer>
        </Modal>
      )}
    </div>
  );
}
