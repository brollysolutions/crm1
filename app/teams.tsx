"use client";
import { useEffect, useState, type FormEvent } from "react";
import {
  UserRoundPlus,
  ShieldCheck,
  Handshake,
  BriefcaseBusiness,
  ContactRound,
  Building2,
  Network,
  Code2,
  Megaphone,
  ArrowUpRight,
  CircleHelp,
  Search,
  Pencil,
  UsersRound,
  ChevronRight,
  ArrowRight,
  X,
  UserRoundCheck,
  CircleAlert,
} from "lucide-react";
import { useCRM, Modal, Avatar, IconButton, Empty } from "./ui";
import { type Member, departments, profilesFor, projected } from "./policy";
import { lower, modules } from "./model";
import "./teams.css";
import { EmployeeDirectory } from "./employees";
import { type Employee, memberIndex } from "./directory";

type Dept = (typeof departments)[number];
const scopeLabel = {
  Assigned: "Assigned only",
  Team: "Team records",
  All: "All records",
};
const deptIcons = [
  Handshake,
  Code2,
  Megaphone,
  BriefcaseBusiness,
  ContactRound,
];
type Action = { idx?: number; dept?: Dept; employee?: Employee } | "guide";

export function Teams() {
  const { db, demo, go, switchSpace, busy } = useCRM();
  const p = db.prefs,
    members = p.members || [];
  const [tab, setTab] = useState<
    "Employees" | "Reporting lines" | "CRM access"
  >(demo ? "CRM access" : "Employees");
  const [newPerson, create] = useState(false);
  const [filter, setFilter] = useState<Dept>(),
    [q, query] = useState(""),
    [dialog, show] = useState<Action>();
  const clear = () => {
    setFilter(undefined);
    query("");
  };
  const close = () => show(undefined);
  useEffect(() => {
    function escape(e: KeyboardEvent) {
      if (e.key === "Escape") show(undefined);
    }
    document.addEventListener("keydown", escape);
    return () => document.removeEventListener("keydown", escape);
  }, []);
  const search = lower(q);
  const rows = members
    .map((m, i) => ({ ...m, i }))
    .filter(
      (m) =>
        (!filter || m.department === filter) &&
        lower([m.owner, m.email, m.profile, m.department].join(" ")).includes(
          search,
        ),
    );
  const admin =
    !filter &&
    lower([p.me, db.identity, "Administrator"].join(" ")).includes(search);
  const count = rows.length + Number(admin);
  const add = () => show({ dept: filter });
  return (
    <div className="teamsPage">
      <div className="tmHeading">
        <div>
          <div className="tmCrumb">
            <button onClick={() => go("Setup")}>Admin Setup</button>
            <ChevronRight size={13} />
            {p.org} <span>·</span> {demo ? "Sample data" : "Live records"}
          </div>
          <h1>Teams &amp; Members</h1>
        </div>
        <div className="tmActions">
          <button className="btn" onClick={() => show("guide")}>
            <CircleHelp />
            Access guide
          </button>
          {tab === "CRM access" ? (
            <button className="btn primary" disabled={busy} onClick={add}>
              <UserRoundPlus />
              Add Member
            </button>
          ) : (
            <button
              className="btn primary"
              disabled={busy}
              onClick={() => create(true)}
            >
              <UserRoundPlus />
              Add Employee
            </button>
          )}
        </div>
      </div>
      {demo && (
        <div className="tmDemo">
          <CircleAlert size={19} />
          <span>
            You’re viewing sample data. Add staff in your live workspace.
          </span>
          <button disabled={busy} onClick={switchSpace}>
            Switch to live records <ArrowRight size={16} />
          </button>
        </div>
      )}
      {!demo && (
        <div className="peopleTabs" aria-label="Team views">
          {(["Employees", "Reporting lines", "CRM access"] as const).map(
            (v, i) => {
              const Icon = [Building2, Network, ShieldCheck][i];
              return (
                <button
                  key={v}
                  aria-pressed={tab === v}
                  onClick={() => {
                    clear();
                    setTab(v);
                    create(false);
                  }}
                >
                  <Icon size={17} />
                  {v}
                  {!i && <small>{db.directory?.length || 0}</small>}
                </button>
              );
            },
          )}
        </div>
      )}
      {tab !== "CRM access" ? (
        <EmployeeDirectory
          hierarchy={tab === "Reporting lines"}
          newPerson={newPerson}
          stopNew={() => create(false)}
          access={(person) => {
            const idx = memberIndex(person, members);
            show({
              idx: idx < 0 ? undefined : idx,
              dept: person.team === "Leadership" ? undefined : person.team,
              employee: person,
            });
          }}
        />
      ) : (
        <>
          <div className="departmentGrid accessGrid">
            {departments.map((d, i) => {
              const Icon = deptIcons[i];
              const active = members.filter(
                (m) => m.department === d && m.enabled,
              );
              return (
                <button
                  key={d}
                  className="panel departmentCard"
                  aria-pressed={d === filter}
                  aria-label={"Filter by " + d}
                  onClick={() => {
                    setFilter(filter === d ? undefined : d);
                    query("");
                  }}
                >
                  <span className="tmIcon">
                    <Icon size={23} />
                  </span>
                  <span className="tmCardLabel">
                    <b>{d}</b>
                    <small>
                      {active.length} active{" "}
                      {active.length === 1 ? "member" : "members"}
                    </small>
                  </span>
                  {filter === d ? <X size={17} /> : <ArrowUpRight size={18} />}
                </button>
              );
            })}
          </div>
          <section className="panel tmDirectory">
            <div className="tmTitle">
              <h2>
                {filter || "All members"} <small>{count}</small>
              </h2>
              {filter && (
                <button className="textbtn" onClick={clear}>
                  Show all
                </button>
              )}
              <label className="miniSearch">
                <Search size={17} />
                <input
                  type="search"
                  value={q}
                  onChange={(e) => query(e.target.value)}
                  placeholder="Search members"
                  aria-label="Search members"
                />
              </label>
            </div>
            {count > 0 && (
              <div className="tmEntries">
                <div className="tmEntry tmLabels">
                  <span>Member</span>
                  <span>Team</span>
                  <span>Profile</span>
                  <span>Record access</span>
                  <span>Status</span>
                  <span />
                </div>
                {admin && (
                  <div className="tmEntry">
                    <div className="tmIdentity">
                      <Avatar name={p.me} size={38} primary />
                      <div>
                        <b>
                          {p.me} <small>(you)</small>
                        </b>
                        <small>{db.identity}</small>
                      </div>
                    </div>
                    <span data-label="Team">All teams</span>
                    <span data-label="Profile">Administrator</span>
                    <span data-label="Record access">All records</span>
                    <span className="tmStatus">Active</span>
                    <span className="tmEdit" title="Workspace administrator">
                      <ShieldCheck size={18} />
                    </span>
                  </div>
                )}
                {rows.map((m) => (
                  <div className="tmEntry" key={m.email}>
                    <div className="tmIdentity">
                      <Avatar name={m.owner} size={38} />
                      <div>
                        <b>{m.owner}</b>
                        <small>{m.email}</small>
                      </div>
                    </div>
                    <span data-label="Team">
                      {m.department || "Unassigned"}
                    </span>
                    <span data-label="Profile">{m.profile}</span>
                    <span data-label="Record access">
                      {m.enabled ? scopeLabel[m.scope] : "None"}
                    </span>
                    <span
                      className={"tmStatus" + (!m.enabled ? " inactive" : "")}
                    >
                      {m.enabled ? "Active" : "Inactive"}
                    </span>
                    <span className="tmEdit">
                      <IconButton
                        label={"Edit " + m.owner}
                        onClick={() => show({ idx: m.i })}
                      >
                        <Pencil />
                      </IconButton>
                    </span>
                  </div>
                ))}
              </div>
            )}
            {count === 0 && (
              <Empty
                text={
                  search
                    ? "No members match your search"
                    : "No members in this team yet"
                }
                action={
                  search ? (
                    <button className="textbtn" onClick={() => query("")}>
                      Clear search
                    </button>
                  ) : (
                    <button className="btn" onClick={add}>
                      <UserRoundPlus />
                      Add to {filter}
                    </button>
                  )
                }
              />
            )}
            {count > 0 &&
              !members.length &&
              !search &&
              !!db.directory?.length && (
                <div className="tmStart">
                  <h3>Only the administrator has access</h3>
                  <p>
                    Select an employee to review their access before enabling
                    it.
                  </p>
                  <button className="btn" onClick={() => setTab("Employees")}>
                    View employees
                  </button>
                </div>
              )}
            {count > 0 &&
              !members.length &&
              !search &&
              !db.directory?.length && (
                <div className="tmStart">
                  <span>
                    <UsersRound size={26} />
                  </span>
                  <h3>Add your first team member</h3>
                  <p>Choose a team and decide which records they can see.</p>
                  <button className="btn" onClick={add}>
                    <UserRoundPlus />
                    Add a team member
                  </button>
                </div>
              )}
          </section>
          <div className="tmNote">
            <ShieldCheck size={18} />
            <span>
              Members need both CRM access and a private site invitation. Use
              the same email for both.
            </span>
            <button onClick={() => show("guide")}>
              How to share <ArrowRight size={15} />
            </button>
          </div>
        </>
      )}
      {dialog === "guide" ? (
        <Modal title="How to give staff access" close={close}>
          <div className="body stack tmGuide">
            <p>
              <b>1. Select an employee in Live records</b>Open Employees and
              select Set up access. Confirm their ChatGPT sign-in email, team,
              permission profile and record access. Save the member. For a
              person outside the directory, use CRM access and Add Member.
            </p>
            <p>
              <b>2. Share the private site</b>In ChatGPT, open Sites, select
              Digital Brolly CRM and choose Share. Invite the same email with
              viewer access. Saving a CRM member does not send an invitation.
            </p>
            <p>
              <b>3. Sign in and check the workspace</b>Ask them to open the site
              with the invited account. If needed, use Switch workspace and
              choose {p.org} · Live. Assign a task to their name to check
              access.
            </p>
            <p>
              <b>When someone leaves</b>Edit their membership and turn off CRM
              access. Remove their site access separately in Share and transfer
              their records to another owner.
            </p>
          </div>
          <footer>
            <button className="btn primary" onClick={close}>
              Done
            </button>
          </footer>
        </Modal>
      ) : (
        dialog && (
          <MemberEditor
            key={db.version}
            dept={dialog.dept}
            idx={dialog.idx}
            employee={dialog.employee}
            close={close}
            onSaved={() => {
              clear();
              close();
            }}
          />
        )
      )}
    </div>
  );
}

function MemberEditor({
  employee,
  idx,
  dept,
  close,
  onSaved,
}: {
  employee?: Employee;
  idx?: number;
  dept?: Dept;
  close: () => void;
  onSaved: () => void;
}) {
  const { db, toast, run, demo, busy } = useCRM();
  const p = db.prefs,
    members = p.members || [],
    profiles = profilesFor(p),
    original = idx === undefined ? undefined : members[idx];
  const chooseDefault = (d: Dept) =>
    profiles.find((x) => lower(x.name) === lower(d))?.name || "";
  const start = original?.department || dept || "Sales";
  const [department, setDept] = useState<Dept>(start);
  const [profile, setProfile] = useState(
    original?.profile || chooseDefault(start),
  );
  const [scope, setScope] = useState<Member["scope"]>(
    original?.scope || "Assigned",
  );
  const [enabled, enable] = useState(original?.enabled ?? true);
  const [owner, setOwner] = useState(original?.owner || employee?.name || "");
  const [email, setEmail] = useState(original?.email || employee?.email || "");
  const linkedOwner = p.assignmentLinks?.find(
    (x) => x.id === employee?.id,
  )?.owner;
  const [existing, link] = useState(
    !original && linkedOwner && !members.some((m) => m.owner === linkedOwner)
      ? linkedOwner
      : "",
  );
  const [remove, confirmRemove] = useState(false);
  const [confirm, ack] = useState(false);
  const unused = p.owners.filter(
    (o) => o !== p.me && !members.some((m) => m.owner === o),
  );
  const rights = profiles.find((x) => x.name === profile)?.rights;
  const name = existing || owner.trim();
  const member: Member = {
    employeeId:
      original?.employeeId ||
      employee?.id ||
      p.assignmentLinks?.find((x) => x.owner === name)?.id,
    owner: name,
    email: lower(email),
    department,
    scope,
    profile,
    enabled,
  };
  const next = original
    ? members.map((m, i) => (i === idx ? member : m))
    : [...members, member];
  const owners = original || existing ? p.owners : [...p.owners, name];
  const visible =
    enabled && rights
      ? projected({ ...db, prefs: { ...p, owners, members: next } }, member)
          .rows.length
      : 0;
  const changedEmail = original && lower(email) !== original.email;
  async function save(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    if (remove) {
      if (
        await run({
          type: "prefs",
          prefs: { members: members.filter((_, i) => i !== idx) },
        })
      ) {
        onSaved();
        toast("CRM access removed. The record owner name is retained.");
      }
      return;
    }
    if (!name || !profile) return toast("Enter a name and choose a profile.");
    if (
      !original &&
      !existing &&
      p.owners.some((o) => lower(o) === lower(name))
    )
      return toast(
        unused.some((o) => lower(o) === lower(name))
          ? "Choose this name from Link an existing owner."
          : "This name is in use. Include a surname or initial.",
      );
    if (
      lower(email) === lower(db.identity) ||
      members.some((m, i) => i !== idx && m.email === lower(email))
    )
      return toast("This email already has a CRM account.");
    if (!original && !existing && p.owners.length >= 100)
      return toast("The workspace limit is 100 owners.");
    if (await run({ type: "prefs", prefs: { owners, members: next } })) {
      onSaved();
      toast(
        !enabled
          ? "CRM access disabled."
          : original
            ? "Member updated."
            : "Member added. Share the private site separately.",
      );
    }
  }
  return (
    <Modal
      title={
        remove ? "Remove CRM access?" : original ? "Edit Member" : "Add Member"
      }
      wide={!remove}
      close={close}
    >
      <form onSubmit={save}>
        {remove ? (
          <div className="body stack">
            <p>
              {original?.owner} will lose access to this workspace. Their name
              will remain on records and in assignment rules. To temporarily
              stop automatic assignment, turn off CRM access instead.
            </p>
            <p>Remove private site access separately in Share.</p>
          </div>
        ) : (
          <div className="body stack tmForm">
            {demo && (
              <div className="tmDemo">
                This membership is for sample data only.
              </div>
            )}
            {employee && (
              <div className="employeeLink">
                <Avatar name={employee.name} />
                <div>
                  <b>{employee.name}</b>
                  <small>
                    {employee.id} · {employee.role} · {employee.team}
                  </small>
                </div>
              </div>
            )}
            {!original && !!unused.length && (
              <label>
                Link an existing owner
                <select
                  value={existing}
                  disabled={!!linkedOwner}
                  onChange={(e) => link(e.target.value)}
                >
                  <option value="">Create a new owner</option>
                  {unused.map((o) => (
                    <option key={o}>{o}</option>
                  ))}
                </select>
              </label>
            )}
            <div className="formgrid">
              {!existing && (
                <label>
                  Full name
                  <input
                    placeholder="First and last name"
                    required
                    maxLength={200}
                    autoComplete="off"
                    value={owner}
                    readOnly={!!original}
                    onChange={(e) => setOwner(e.target.value)}
                  />
                </label>
              )}
              <label className={existing ? "tmWide" : ""}>
                ChatGPT sign-in email
                <input
                  required
                  type="email"
                  autoComplete="off"
                  maxLength={200}
                  placeholder="name@company.com"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    ack(false);
                  }}
                />
              </label>
              <label>
                Team
                <select
                  value={department}
                  required
                  onChange={(e) => {
                    const d = e.target.value as Dept;
                    setDept(d);
                    setProfile(chooseDefault(d));
                  }}
                >
                  {departments.map((d) => (
                    <option key={d}>{d}</option>
                  ))}
                </select>
              </label>
              <label>
                Permission profile
                <select
                  value={profile}
                  required
                  onChange={(e) => setProfile(e.target.value)}
                >
                  <option value="" disabled>
                    Choose a profile
                  </option>
                  {profiles.map((d) => (
                    <option key={d.name}>{d.name}</option>
                  ))}
                </select>
              </label>
            </div>
            <div className="tmScope">
              <b>Record access</b>
              <div>
                {(["Assigned", "Team", "All"] as const).map((v) => (
                  <button
                    type="button"
                    key={v}
                    aria-pressed={v === scope}
                    onClick={() => setScope(v)}
                  >
                    {scopeLabel[v]}
                  </button>
                ))}
              </div>
              <small>
                {scope === "Team"
                  ? "Records owned by active members of " + department + "."
                  : scope === "All"
                    ? "Everyone’s records in the permitted modules."
                    : "Only records assigned to this person."}
              </small>
            </div>
            <div className="tmSummary">
              <b>
                <UserRoundCheck size={17} />
                {enabled
                  ? visible +
                    " visible " +
                    (visible === 1 ? "record" : "records") +
                    " now"
                  : "Access disabled"}
              </b>
              {enabled &&
                (["Edit", "View"] as const).map((level) => {
                  const allowed = modules.filter((m) => rights?.[m] === level);
                  return (
                    allowed.length > 0 && (
                      <div key={level}>
                        <strong>
                          {level === "View" ? "View only" : "Edit"}
                        </strong>{" "}
                        {allowed.join(", ")}
                      </div>
                    )
                  );
                })}
              {enabled &&
                !modules.some((m) =>
                  ["View", "Edit"].includes(rights?.[m] || ""),
                ) && <div>All modules are hidden.</div>}
            </div>
            {original && (
              <label className="check">
                <input
                  type="checkbox"
                  checked={enabled}
                  onChange={(e) => enable(e.target.checked)}
                />
                Enable CRM access
              </label>
            )}
            {changedEmail && (
              <label className="check">
                <input
                  type="checkbox"
                  checked={confirm}
                  required
                  onChange={(e) => ack(e.target.checked)}
                />
                I understand this changes the account linked to {original.owner}
                .
              </label>
            )}
            <small>
              Share the private site with this email separately. Saving here
              sends no invitation.
            </small>
          </div>
        )}
        <footer className="tmFooter">
          {original && !remove && (
            <button
              disabled={busy}
              className="textbtn danger"
              type="button"
              onClick={() => confirmRemove(true)}
            >
              Remove member
            </button>
          )}
          <button
            className="btn"
            type="button"
            disabled={busy}
            onClick={remove ? () => confirmRemove(false) : close}
          >
            Cancel
          </button>
          <button
            className={"btn " + (remove ? "redbtn" : "primary")}
            disabled={busy}
          >
            {busy
              ? "Saving…"
              : remove
                ? "Remove access"
                : original
                  ? "Save Changes"
                  : "Save Member"}
          </button>
        </footer>
      </form>
    </Modal>
  );
}
