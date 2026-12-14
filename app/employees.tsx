"use client";
import { useEffect, useState, type FormEvent } from "react";
import {
  Search,
  ShieldCheck,
  ContactRound,
  Megaphone,
  Handshake,
  Code2,
  BriefcaseBusiness,
  ChevronDown,
  Pencil,
  UserRoundPlus,
  ListTodo,
  CircleCheck,
  X,
} from "lucide-react";
import { Avatar, useCRM, Modal, IconButton, Empty } from "./ui";
import { lower, open } from "./model";
import {
  type Employee,
  staffRoles,
  staffTeams,
  memberIndex,
  reports,
} from "./directory";
import "./employees.css";
const teamIcons = [
  Megaphone,
  BriefcaseBusiness,
  Code2,
  Handshake,
  ContactRound,
  ShieldCheck,
];
const byName = (a: Employee, b: Employee) => a.name.localeCompare(b.name);
const blank: Employee = {
  name: "",
  id: "",
  username: "",
  email: "",
  team: "Sales",
  role: "Employee",
  department: "",
  managerId: "",
};
export function EmployeeDirectory({
  hierarchy,
  newPerson,
  stopNew,
  access,
}: {
  hierarchy: boolean;
  newPerson: boolean;
  stopNew: () => void;
  access: (person: Employee) => void;
}) {
  const { db, run, busy, edit, list, go } = useCRM();
  const people = db.directory || [],
    members = db.prefs.members || [];
  const [query, search] = useState(""),
    [team, filter] = useState(""),
    [role, filterRole] = useState(""),
    [manager, setManager] = useState(""),
    [accessFilter, setAccess] = useState("");
  const [personId, pick] = useState(""),
    [editing, modify] = useState(false);
  const [folded, fold] = useState<string[]>([]);
  const current = people.find((p) => p.id === personId);
  const byId = new Map(people.map((p) => [p.id, p]));
  const managers = people.filter((p) =>
    people.some((e) => e.managerId === p.id),
  );
  const mapped = (p: Employee) => members[memberIndex(p, members)];
  const admin = (p: Employee) => lower(p.email) === lower(db.identity);
  const status = (p: Employee) =>
    admin(p)
      ? "Administrator"
      : mapped(p)?.enabled
        ? "Enabled"
        : mapped(p)
          ? "Disabled"
          : "No access";
  const owner = (p: Employee) =>
    admin(p)
      ? db.prefs.me
      : mapped(p)?.owner ||
        db.prefs.assignmentLinks?.find((x) => x.id === p.id)?.owner ||
        db.prefs.owners.find(
          (o) =>
            o === p.name &&
            !db.prefs.assignmentLinks?.some((a) => a.owner === o) &&
            !members.some((m) => m.owner === o) &&
            o !== db.prefs.me,
        );
  const rows = people.filter(
    (p) =>
      (!team || p.team === team) &&
      (!role || p.role === role) &&
      (!manager || p.managerId === manager) &&
      (!accessFilter || status(p) === accessFilter) &&
      (!query ||
        lower(
          [
            p.name,
            p.id,
            p.email,
            p.username,
            p.department,
            p.team,
            p.role,
            byId.get(p.managerId)?.name,
          ].join(" "),
        ).includes(lower(query))),
  );
  const clear = () => {
    search("");
    filter("");
    filterRole("");
    setManager("");
    setAccess("");
  };
  const close = () => {
    stopNew();
    modify(false);
    pick("");
  };
  useEffect(() => {
    function esc(e: KeyboardEvent) {
      if (e.key === "Escape") {
        stopNew();
        modify(false);
        pick("");
      }
    }
    document.addEventListener("keydown", esc);
    return () => document.removeEventListener("keydown", esc);
  }, [stopNew]);
  const openAccess = (p: Employee) => {
    close();
    access(p);
  };
  const personButton = (p: Employee) => (
    <button
      key={p.id}
      className="personButton"
      onClick={() => {
        modify(false);
        pick(p.id);
      }}
    >
      <Avatar size={37} name={p.name} />
      <span>
        <b>{p.name}</b>
        <small>{p.id}</small>
      </span>
    </button>
  );
  const accessButton = (p: Employee) =>
    admin(p) ? (
      <span className="empAdmin">
        <ShieldCheck size={16} />
        Admin
      </span>
    ) : (
      <button
        className={"empAccess " + (mapped(p)?.enabled ? "ok" : "")}
        onClick={() => openAccess(p)}
      >
        {mapped(p)?.enabled ? (
          <>
            <CircleCheck size={14} />
            Enabled
          </>
        ) : mapped(p) ? (
          "Disabled"
        ) : (
          "Set up access"
        )}
      </button>
    );
  const tree = (p: Employee, level = 0): React.ReactNode => {
    const children = reports(people, p.id).sort(
      (a, b) =>
        reports(people, b.id).length - reports(people, a.id).length ||
        byName(a, b),
    );
    const closed = folded.includes(p.id);
    return (
      <li key={p.id}>
        <div className="reportPerson">
          {children.length ? (
            <button
              aria-label={(closed ? "Expand " : "Collapse ") + p.name}
              aria-expanded={!closed}
              className="branchButton"
              onClick={() =>
                fold(
                  closed
                    ? folded.filter((id) => id !== p.id)
                    : [...folded, p.id],
                )
              }
            >
              <ChevronDown size={17} />
            </button>
          ) : (
            <i />
          )}
          {personButton(p)}
          <span>{p.role}</span>
          <small>{p.team}</small>
          {!!children.length && (
            <button
              className="countReports"
              onClick={() =>
                fold(
                  closed
                    ? folded.filter((id) => id !== p.id)
                    : [...folded, p.id],
                )
              }
            >
              {children.length} direct{" "}
              {children.length === 1 ? "report" : "reports"}
            </button>
          )}
        </div>
        {!!children.length && !closed && level < people.length && (
          <ul>{children.map((c) => tree(c, level + 1))}</ul>
        )}
      </li>
    );
  };
  const openTasks =
    current && owner(current)
      ? list.filter(
          (r) => r.mod === "Tasks" && r.owner === owner(current) && open(r),
        )
      : [];
  const managerName = current && byId.get(current.managerId)?.name;
  return (
    <>
      {!hierarchy ? (
        <>
          <div className="employeeTeams">
            {staffTeams.map((t, i) => {
              const Icon = teamIcons[i];
              const count = people.filter((p) => p.team === t).length;
              if (!count && t === "Leadership") return null;
              return (
                <button
                  className="panel"
                  key={t}
                  aria-pressed={team === t}
                  onClick={() => {
                    clear();
                    filter(team === t ? "" : t);
                  }}
                >
                  <span>
                    <Icon size={20} />
                    <b>{count}</b>
                  </span>
                  <strong>{t}</strong>
                </button>
              );
            })}
          </div>
          <section className="panel empList">
            <div className="empFilters">
              <label className="miniSearch">
                <Search size={17} />
                <input
                  aria-label="Search employees"
                  type="search"
                  value={query}
                  placeholder="Search name, email or ID"
                  onChange={(e) => search(e.target.value)}
                />
              </label>
              <select
                value={role}
                aria-label="Filter by role"
                onChange={(e) => filterRole(e.target.value)}
              >
                <option value="">All roles</option>
                {staffRoles.map((v) => (
                  <option key={v}>{v}</option>
                ))}
              </select>
              <select
                value={manager}
                aria-label="Filter by manager"
                onChange={(e) => setManager(e.target.value)}
              >
                <option value="">All managers</option>
                {managers.map((m) => (
                  <option value={m.id} key={m.id}>
                    {m.name}
                  </option>
                ))}
              </select>
              <select
                value={accessFilter}
                aria-label="Filter CRM access"
                onChange={(e) => setAccess(e.target.value)}
              >
                <option value="">Any access</option>
                {["Administrator", "Enabled", "Disabled", "No access"].map(
                  (v) => (
                    <option key={v}>{v}</option>
                  ),
                )}
              </select>
              {(team || role || query || manager || accessFilter) && (
                <button className="textbtn" onClick={clear}>
                  <X />
                  Clear
                </button>
              )}
              <small aria-live="polite">
                {rows.length} of {people.length}
              </small>
            </div>
            <div className="empRow empCols">
              <span>Employee</span>
              <span>Team &amp; role</span>
              <span>Reports to</span>
              <span>CRM access</span>
              <span />
            </div>
            {rows.map((p) => (
              <div className="empRow" key={p.id}>
                {personButton(p)}
                <div className="empTeam">
                  <b>{p.team}</b>
                  <small>{p.role}</small>
                </div>
                <span className="empManager">
                  {byId.get(p.managerId)?.name || "—"}
                </span>
                <div>{accessButton(p)}</div>
                <IconButton
                  label={"Edit employee " + p.name}
                  onClick={() => {
                    pick(p.id);
                    modify(true);
                  }}
                >
                  <Pencil />
                </IconButton>
              </div>
            ))}
            {!rows.length && (
              <Empty
                text={
                  people.length ? "No matching employees" : "No employees yet"
                }
                action={
                  !!people.length && (
                    <button className="textbtn" onClick={clear}>
                      Clear filters
                    </button>
                  )
                }
              />
            )}
          </section>
          <p className="empHelp">
            <ShieldCheck size={17} />
            Only the workspace administrator can see this directory. Employee
            roles and reporting lines do not grant CRM access.
          </p>
        </>
      ) : (
        <section className="panel empTree">
          <div className="treeTitle">
            <div>
              <h2>Reporting lines</h2>
              <small>
                {people.length} people · {managers.length} people with direct
                reports
              </small>
            </div>
            <button
              className="btn"
              onClick={() =>
                fold(
                  folded.length
                    ? []
                    : managers.filter((m) => m.managerId).map((m) => m.id),
                )
              }
            >
              {folded.length ? "Expand all" : "Collapse teams"}
            </button>
          </div>
          <ul>{people.filter((p) => !p.managerId).map((p) => tree(p))}</ul>
          {!people.length && (
            <Empty text="Add an employee to start your team structure" />
          )}
        </section>
      )}
      {newPerson || (editing && current) ? (
        <EmployeeForm
          key={current?.id || "new"}
          original={newPerson ? undefined : current}
          people={people}
          close={close}
        />
      ) : (
        current && (
          <Modal wide title="Employee details" close={close}>
            <div className="body stack empDetails">
              <div className="profileTitle">
                <Avatar name={current.name} size={49} />
                <div>
                  <h2>{current.name}</h2>
                  <small>
                    {current.id} · {current.role}
                  </small>
                </div>
                <button className="btn" onClick={() => modify(true)}>
                  <Pencil />
                  Edit
                </button>
              </div>
              <div className="empFacts">
                {[
                  ["Work email", current.email],
                  ["Username", current.username],
                  ["Team", current.team],
                  ["Department", current.department || "Not listed"],
                  ["Reports to", managerName || "No manager"],
                  ["CRM access", status(current)],
                ].map(([key, v]) => (
                  <div key={key}>
                    <small>{key}</small>
                    <b>{v || "—"}</b>
                  </div>
                ))}
              </div>
              {reports(people, current.id).length > 0 && (
                <div className="empReports">
                  <h3>Direct reports ({reports(people, current.id).length})</h3>
                  <div>
                    {reports(people, current.id).map((p) => personButton(p))}
                  </div>
                </div>
              )}
              <div className="workBlock">
                {owner(current) ? (
                  <>
                    <div>
                      <b>Record owner · {owner(current)}</b>
                      <small>{openTasks.length} open tasks</small>
                    </div>
                    {!!openTasks.length && (
                      <button
                        className="textbtn"
                        onClick={() =>
                          go("Tasks", {
                            owner: owner(current),
                            filter: ":open",
                          })
                        }
                      >
                        View tasks
                      </button>
                    )}
                    <button
                      className="btn"
                      onClick={() => {
                        close();
                        edit("Tasks", { owner: owner(current) });
                      }}
                    >
                      <ListTodo />
                      Assign task
                    </button>
                  </>
                ) : (
                  <>
                    <div>
                      <b>Assign work without a login</b>
                      <small>
                        Add this name to the owner list for manual assignments.
                        Automatic lead routing stays unchanged.
                      </small>
                    </div>
                    <button
                      className="btn"
                      disabled={busy}
                      onClick={() =>
                        run({ type: "directoryOwner", id: current.id })
                      }
                    >
                      <UserRoundPlus />
                      Add as owner
                    </button>
                  </>
                )}
              </div>
              {mapped(current) && (
                <small>
                  CRM profile · {mapped(current).profile} ·{" "}
                  {mapped(current).scope} · {mapped(current).email}
                </small>
              )}
            </div>
            <footer>
              <button className="btn" onClick={close}>
                Close
              </button>
              {!admin(current) && (
                <button
                  className="btn primary"
                  onClick={() => openAccess(current)}
                >
                  <ShieldCheck />
                  {mapped(current) ? "Manage access" : "Set up access"}
                </button>
              )}
            </footer>
          </Modal>
        )
      )}
    </>
  );
}

function EmployeeForm({
  original,
  people,
  close,
}: {
  original?: Employee;
  people: Employee[];
  close: () => void;
}) {
  const { run, busy } = useCRM();
  const [entry, set] = useState<Employee>(original || blank);
  const patch = (k: keyof Employee, v: string) =>
    set((old) => ({ ...old, [k]: v }));
  async function save(e: FormEvent) {
    e.preventDefault();
    if (await run({ type: "employee", id: original?.id, employee: entry }))
      close();
  }
  return (
    <Modal
      title={original ? "Edit employee" : "Add employee"}
      wide
      close={close}
    >
      <form onSubmit={save}>
        <div className="body stack">
          <div className="formgrid">
            {(
              [
                ["id", "Employee ID"],
                ["name", "Full name"],
                ["email", "Work email"],
                ["username", "Username"],
              ] as const
            ).map(([key, label]) => (
              <label key={key}>
                {label}
                <input
                  type={key === "email" ? "email" : "text"}
                  readOnly={!!original && key === "id"}
                  value={entry[key]}
                  required={key !== "username"}
                  maxLength={180}
                  onChange={(e) => patch(key, e.target.value)}
                />
              </label>
            ))}
            <label>
              Team
              <select
                value={entry.team}
                onChange={(e) => patch("team", e.target.value)}
              >
                {staffTeams.map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </select>
            </label>
            <label>
              Job role
              <select
                value={entry.role}
                onChange={(e) => patch("role", e.target.value)}
              >
                {staffRoles.map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </select>
            </label>
            <label>
              Department
              <input
                value={entry.department}
                placeholder="Optional"
                maxLength={180}
                onChange={(e) => patch("department", e.target.value)}
              />
            </label>
            <label>
              Reports to
              <select
                value={entry.managerId}
                onChange={(e) => patch("managerId", e.target.value)}
              >
                <option value="">No manager</option>
                {people
                  .filter((p) => p.id !== entry.id)
                  .sort(byName)
                  .map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} · {p.id}
                    </option>
                  ))}
              </select>
            </label>
          </div>
          <p className="empHelp">
            <ShieldCheck size={18} />
            Directory changes leave sign-in emails, owner names and permissions
            unchanged. Manage them under CRM access.
          </p>
        </div>
        <footer>
          <button type="button" className="btn" onClick={close}>
            Cancel
          </button>
          <button className="btn primary" disabled={busy}>
            Save employee
          </button>
        </footer>
      </form>
    </Modal>
  );
}
