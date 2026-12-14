"use client";
import { canEdit } from "./policy";
import React, { createContext, useContext, useEffect, useRef } from "react";
import {
  House,
  UsersRound,
  Building2,
  ContactRound,
  Handshake,
  Phone,
  CalendarDays,
  SquareCheckBig,
  ChartNoAxesCombined,
  ChartPie,
  Box,
  ReceiptText,
  FileText,
  Headset,
  Settings,
  Trash2,
  CalendarClock,
  X,
  ChevronDown,
  MoreHorizontal,
  UserRoundPlus,
  GraduationCap,
  ClipboardList,
  BookOpen,
  type LucideIcon,
  Check,
  Plus,
} from "lucide-react";
import {
  type Mod,
  type Row,
  type Page,
  type Db,
  type Action,
  modules,
  singular,
  today,
} from "./model";

export type Dialog = {
  kind: string;
  mod?: Mod;
  id?: string;
  data?: Partial<Row>;
  ids?: string[];
  state?: string;
};
export type View = {
  page: Page;
  filter?: string;
  owner?: string;
  ids?: string[];
  label?: string;
  key?: number;
};
export type App = {
  db: Db;
  list: Row[];
  view: View;
  go: (p: Page, opts?: Omit<View, "page">) => void;
  detail: (id?: string) => void;
  edit: (m: Mod, data?: Partial<Row>, id?: string) => void;
  show: (m?: Dialog) => void;
  run: (a: Action) => Promise<string | undefined>;
  busy: boolean;
  toast: (s: string) => void;
  menu: string;
  setMenu: (s: string) => void;
  demo: boolean;
  switchSpace: () => void;
  refresh: () => void;
};
export const Context = createContext<App>(null!);
export const useCRM = () => useContext(Context);
export const icons: Record<Page, LucideIcon> = {
  Home: House,
  Leads: UserRoundPlus,
  Contacts: ContactRound,
  Accounts: Building2,
  Deals: Handshake,
  Tasks: SquareCheckBig,
  Calls: Phone,
  Meetings: CalendarClock,
  Calendar: CalendarDays,
  Reports: ChartPie,
  "Daily Report": ClipboardList,
  Forecasts: ChartNoAxesCombined,
  Products: Box,
  Quotes: FileText,
  Invoices: ReceiptText,
  Cases: Headset,
  Courses: BookOpen,
  Enrollments: GraduationCap,
  Setup: Settings,
  Teams: UsersRound,
  "Recycle Bin": Trash2,
};
export const palette = [
  "#20211f",
  "#ebef00",
  "#39aa96",
  "#9781df",
  "#f69850",
  "#1b9361",
  "#a2a39b",
];
export const groups: [string, Page[]][] = [
  ["", ["Home"]],
  ["Enquiries", ["Leads", "Contacts", "Accounts", "Deals"]],
  ["Activities", ["Tasks", "Meetings", "Calls", "Calendar"]],
  ["Learning", ["Courses", "Enrollments"]],
  ["Billing", ["Products", "Quotes", "Invoices"]],
  ["Reports", ["Daily Report", "Reports", "Forecasts"]],
  ["Support", ["Cases", "Recycle Bin"]],
];
export function Avatar({
  name,
  size = 34,
  primary = false,
}: {
  name: string;
  size?: number;
  primary?: boolean;
}) {
  const i = primary ? 0 : (name.charCodeAt(0) + name.length) % 6;
  return (
    <span
      className={"avatar a" + i}
      style={{ width: size, height: size, fontSize: Math.max(11, size * 0.37) }}
    >
      {name
        .split(" ")
        .slice(0, 2)
        .map((n) => n[0])
        .join("")
        .toUpperCase()}
    </span>
  );
}
export function Badge({ value }: { value?: string }) {
  const state = value || "—",
    c = [
      "New",
      "Scheduled",
      "Prospect",
      "Sent",
      "Open",
      "Needs Analysis",
      "Contacted",
      "Partner",
    ].includes(state)
      ? "blue"
      : [
            "Qualified",
            "Customer",
            "Active",
            "Paid",
            "Accepted",
            "Completed",
            "Closed Won",
            "Closed",
            "Low",
            "Contract Sent",
          ].includes(state)
        ? "green"
        : ["High", "Closed Lost", "Declined", "Unpaid", "Overdue"].includes(
              state,
            )
          ? "red"
          : [
                "Medium",
                "Follow-up",
                "Negotiation",
                "Waiting on Customer",
                "Partially Paid",
              ].includes(state)
            ? "orange"
            : ["In Progress", "Proposal", "Qualification"].includes(state)
              ? "purple"
              : "gray";
  return <span className={"badge " + c}>{state}</span>;
}
export function IconButton({
  label,
  children,
  onClick,
  className = "",
}: {
  label: string;
  children: React.ReactNode;
  onClick: () => void;
  className?: string;
}) {
  return (
    <button
      className={"iconbtn " + className}
      aria-label={label}
      title={label}
      onClick={onClick}
    >
      {children}
    </button>
  );
}
export function Popup({
  id,
  trigger,
  children,
  label,
  align = "right",
  cls = "",
}: {
  id: string;
  trigger?: React.ReactNode;
  children: React.ReactNode;
  label: string;
  align?: string;
  cls?: string;
}) {
  const { menu, setMenu } = useCRM();
  return (
    <div className="popup">
      <button
        type="button"
        aria-label={label}
        aria-expanded={menu === id}
        title={label}
        onClick={() => setMenu(menu === id ? "" : id)}
        className={cls || "iconbtn"}
      >
        {trigger || <MoreHorizontal />}
      </button>
      {menu === id && (
        <div className={"pop " + align} onClick={() => setMenu("")}>
          {children}
        </div>
      )}
    </div>
  );
}
export function Create({
  id = "create",
  date,
  mods = modules,
}: {
  id?: string;
  date?: string;
  mods?: readonly Mod[];
}) {
  const { edit, db } = useCRM();
  mods = mods.filter((m) => canEdit(db, m));
  if (!mods.length) return null;
  return (
    <Popup
      id={id}
      label="Quick create"
      cls="btn primary create"
      trigger={
        <>
          <Plus size={18} />
          <span>Create</span>
          <ChevronDown size={15} className="caret" />
        </>
      }
    >
      {mods.map((m) => {
        const Icon = icons[m];
        return (
          <button key={m} onClick={() => edit(m, date ? { date } : {})}>
            <Icon />
            {singular[m]}
          </button>
        );
      })}
    </Popup>
  );
}
export function Modal({
  title,
  children,
  close,
  wide = false,
}: {
  title: string;
  children: React.ReactNode;
  close: () => void;
  wide?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const last = document.activeElement as HTMLElement;
    const el = ref.current;
    const first = el?.querySelector<HTMLElement>(
      ".body input:not([type=checkbox]),textarea",
    );
    (first || el)?.focus();
    function keys(e: KeyboardEvent) {
      if (e.key !== "Tab" || !el) return;
      const f = Array.from(
        el.querySelectorAll<HTMLElement>(
          "a,button:not(:disabled),select,input,textarea",
        ),
      ).filter((n) => n.offsetParent);
      if (!f.length) return;
      if (e.shiftKey && document.activeElement === f[0]) {
        e.preventDefault();
        f.at(-1)?.focus();
      }
      if (!e.shiftKey && document.activeElement === f.at(-1)) {
        e.preventDefault();
        f[0].focus();
      }
    }
    document.addEventListener("keydown", keys);
    return () => {
      document.removeEventListener("keydown", keys);
      last?.focus();
    };
  }, []);
  return (
    <div
      className="overlay"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <div
        className={"modal " + (wide ? "wide" : "")}
        tabIndex={-1}
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-label={title}
      >
        <div className="modalhead">
          <h2>{title}</h2>
          <IconButton label="Close dialog" onClick={close}>
            <X />
          </IconButton>
        </div>
        {children}
      </div>
    </div>
  );
}
export function Empty({
  text = "No records found",
  action,
}: {
  text?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="empty">
      <span>
        <UsersRound />
      </span>
      <strong>{text}</strong>
      {action}
    </div>
  );
}
export function Complete({ r }: { r: Row }) {
  const { run, db } = useCRM();
  if (!canEdit(db, r.mod)) return null;
  return (
    <button
      aria-label={
        r.state === "Completed" ? "Reopen " + r.name : "Complete " + r.name
      }
      className={"tick " + (r.state === "Completed" ? "checked" : "")}
      onClick={(e) => {
        e.stopPropagation();
        void run({
          type: "save",
          id: r.id,
          data: {
            state:
              r.state === "Completed"
                ? r.mod === "Tasks"
                  ? "Not Started"
                  : "Scheduled"
                : "Completed",
          },
        });
      }}
    >
      {r.state === "Completed" && <Check size={14} />}
    </button>
  );
}
export function exportCSV(
  name: string,
  rows: (string | number | undefined)[][],
) {
  const cell = (v?: string | number) => {
    let s = String(v ?? "");
    if (/^[\t\r\n ]*[+=@-]/.test(s)) s = "'" + s;
    return '"' + s.replaceAll('"', '""') + '"';
  };
  const url = URL.createObjectURL(
    new Blob(["\ufeff" + rows.map((r) => r.map(cell).join(",")).join("\r\n")], {
      type: "text/csv;charset=utf-8",
    }),
  );
  const a = document.createElement("a");
  a.href = url;
  a.download = name + "-" + today() + ".csv";
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export function parseCSV(src: string) {
  const out: string[][] = [];
  let quoted = false,
    value = "",
    line: string[] = [];
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (ch === '"') {
      if (quoted && src[i + 1] === '"') {
        value += '"';
        i++;
      } else quoted = !quoted;
    } else if (!quoted && (ch === "," || ch === "\n")) {
      line.push(value.trim());
      value = "";
      if (ch === "\n") {
        if (line.some(Boolean)) out.push(line);
        line = [];
      }
    } else value += ch;
  }
  if (quoted) throw Error("Check the quotation marks in the CSV file.");
  line.push(value.trim());
  if (line.some(Boolean)) out.push(line);
  return out;
}
