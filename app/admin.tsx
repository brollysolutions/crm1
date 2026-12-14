"use client";
import { Capture } from "./capture";
import { useState } from "react";
import {
  Building2,
  ShieldCheck,
  SlidersHorizontal,
  Workflow,
  GitBranch,
  Database,
  Search,
  ChevronRight,
  Plus,
  X,
  Download,
  Trash2,
  Shield,
  ChevronUp,
  CircleHelp,
  type LucideIcon,
} from "lucide-react";
import { useCRM, Modal, Avatar, Empty, IconButton, exportCSV } from "./ui";
import {
  type Mod,
  type Prefs,
  modules,
  active,
  stages,
  chances,
  sources,
  status,
  rupee,
  fmtDay,
  today,
  clock,
  score,
  lower,
} from "./model";
import {
  profilesFor,
  type Field,
  type Member,
  type Profile,
  type Level,
  days,
  due,
  defaultScores,
  points,
  projected,
  routeOwner,
  type RouteRule,
} from "./policy";
import "./admin.css";
type Section = {
  title: string;
  icon: LucideIcon;
  color: string;
  links: [string, string, string][];
};
const sections: Section[] = [
  {
    title: "General",
    icon: Building2,
    color: "#3369eb",
    links: [
      [
        "org",
        "Company Details",
        "organization name profile personal preferences",
      ],
      [
        "days",
        "Business Days",
        "work week business days follow-up date calendar",
      ],
      ["targets", "Sales Targets", "monthly revenue quotas forecast goals"],
    ],
  },
  {
    title: "Users & Control",
    icon: ShieldCheck,
    color: "#7752ce",
    links: [
      [
        "teams",
        "Teams & Members",
        "staff directory reporting lines managers department agency HR sales AI development digital marketing users add employees access email enable deactivate",
      ],
      ["people", "Record Owners", "owner names assignments"],
      [
        "profiles",
        "Permission Profiles",
        "roles rights module access read write edit",
      ],
      [
        "sharing",
        "Data Sharing Settings",
        "scope visibility staff hierarchy access preview",
      ],
    ],
  },
  {
    title: "Customization",
    icon: SlidersHorizontal,
    color: "#169680",
    links: [
      [
        "fields",
        "Modules & Fields",
        "custom text picklist dropdown date number required",
      ],
      ["prob", "Stage Probabilities", "deals pipeline forecast"],
      [
        "template",
        "Email Templates",
        "compose mailbox draft message communication",
      ],
    ],
  },
  {
    title: "Automation",
    icon: Workflow,
    color: "#c67417",
    links: [
      [
        "rules",
        "Workflow Rules",
        "follow-up onboarding create task notification",
      ],
      ["route", "Assignment Rules", "round robin source owner city routing"],
      ["score", "Lead Scoring Rules", "weight points rating prioritization"],
      [
        "capture",
        "Lead capture",
        "website form walk-in reception tablet qr intake key enquiry webhook",
      ],
    ],
  },
  {
    title: "Process Management",
    icon: GitBranch,
    color: "#466bdc",
    links: [
      [
        "gates",
        "Deal Blueprint",
        "validation criteria stages checklist required fields",
      ],
      ["lost", "Lost Deal Policy", "closing reason loss mandatory"],
      [
        "convert",
        "Lead Conversion",
        "contacts accounts deals duplicate matching",
      ],
    ],
  },
  {
    title: "Data Administration",
    icon: Database,
    color: "#b55388",
    links: [
      ["import", "Import Data", "upload csv records"],
      ["export", "Data Export", "download backup workspace json"],
      ["audit", "Audit Log", "changes activity history security actions"],
      ["bin", "Recycle Bin", "deleted restore recovery"],
    ],
  },
];
const readOnly = ["audit", "export", "import", "convert", "capture"];
const cleanList = (s: string) =>
  Array.from(
    new Set(
      s
        .split(",")
        .map((x) => x.trim())
        .filter(Boolean),
    ),
  );

const remove = <T,>(list: T[], i: number) => list.filter((_, j) => i !== j);
const change = <T,>(list: T[], i: number, value: T) =>
  list.map((item, j) => (j === i ? value : item));
const download = (data: unknown) => {
  const link = document.createElement("a"),
    url = URL.createObjectURL(
      new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }),
    );
  link.href = url;
  link.download = "Brolly-CRM-" + today() + ".json";
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
};
export function Setup() {
  const { db, demo, go, busy, show, switchSpace } = useCRM();
  const [search, query] = useState(""),
    [panel, open] = useState("");
  const groups = sections
    .map((section) => ({
      ...section,
      links: section.links.filter(([, name, keywords]) =>
        lower(section.title + " " + name + " " + keywords).includes(
          lower(search),
        ),
      ),
    }))
    .filter((g) => g.links.length);
  const selected = sections.flatMap((s) => s.links).find((x) => x[0] === panel);
  const choose = (id: string) =>
    id === "teams" ? go("Teams") : id === "bin" ? go("Recycle Bin") : open(id);
  return (
    <div className="admin">
      <div className="setupTop">
        <div>
          <h1>Setup</h1>
          <p>
            {db.prefs.org} <span>·</span>{" "}
            {demo ? "Sample workspace" : "Live workspace"}
          </p>
        </div>
        <div className="setupSearch">
          <Search size={18} />
          <input
            type="search"
            aria-label="Search setup"
            placeholder="Search setup"
            value={search}
            onChange={(e) => query(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && groups[0]) choose(groups[0].links[0][0]);
            }}
          />
        </div>
      </div>
      <div className="settingsGrid">
        {groups.map(({ title, links, icon: Icon, color }) => (
          <section key={title} className="panel settingsBox">
            <h2>
              <span style={{ background: color + "13", color }}>
                <Icon size={21} />
              </span>
              {title}
            </h2>
            {links.map(([key, name]) => (
              <button onClick={() => choose(key)} key={key}>
                {name}
                <ChevronRight size={15} />
              </button>
            ))}
          </section>
        ))}
      </div>
      {!groups.length && (
        <Empty
          text="No settings match this search"
          action={
            <button className="textbtn" onClick={() => query("")}>
              Clear search
            </button>
          }
        />
      )}
      <div className="setupFoot">
        <span>
          <Shield size={16} />
          Workspace administrator · {db.prefs.me}
        </span>
        <button className="textbtn" disabled={busy} onClick={switchSpace}>
          Switch to {demo ? "live records" : "sample data"}
        </button>
        <button className="textbtn" onClick={() => show({ kind: "help" })}>
          <CircleHelp />
          Getting started
        </button>
      </div>
      {selected && (
        <Editor
          section={panel}
          title={selected[1]}
          key={panel}
          close={() => open("")}
        />
      )}
    </div>
  );
}
function Editor({
  section: s,
  title,
  close,
}: {
  section: string;
  title: string;
  close: () => void;
}) {
  const { db, run, show, toast, busy, go, demo, list } = useCRM();
  const [p, set] = useState<Prefs>(() => structuredClone(db.prefs));
  const changePrefs = (x: Partial<Prefs>) => set((old) => ({ ...old, ...x }));
  const [text, type] = useState(""),
    [mod, choose] = useState<Mod>("Leads"),
    [idx, index] = useState(0),
    [stage, setStage] = useState(stages[2]),
    [person, choosePerson] = useState("");
  const [kind, fieldKind] = useState<NonNullable<Field["kind"]>>("Text"),
    [options, choices] = useState(""),
    [required, toggle] = useState(false);
  const [source, select] = useState("Website"),
    [city, locate] = useState("Hyderabad");
  const members = p.members || [],
    profiles = profilesFor(p),
    pr = profiles[idx] || profiles[0],
    routes = p.routes || [],
    templates = p.templates || [];
  const enable = (
    key:
      "autoTask" | "autoOnboard" | "requireReason" | "autoAssign" | "autoDeal",
    name: string,
    desc: string,
  ) => (
    <label className="switchrow">
      <span>
        <b>{name}</b>
        <small>{desc}</small>
      </span>
      <input
        type="checkbox"
        role="switch"
        // Automatic course deals are on unless switched off.
        checked={key === "autoDeal" ? p.autoDeal !== false : !!p[key]}
        onChange={() =>
          changePrefs({
            [key]: key === "autoDeal" ? p.autoDeal === false : !p[key],
          })
        }
      />
    </label>
  );
  const setMember = (i: number, v: Partial<Member>) =>
    changePrefs({ members: change(members, i, { ...members[i], ...v }) });
  const setRoute = (i: number, v: Partial<RouteRule>) =>
    changePrefs({ routes: change(routes, i, { ...routes[i], ...v }) });
  const draftProfile = pr || profiles[0];
  const updateProfile = (v: Partial<Profile>) =>
    changePrefs({ profiles: change(profiles, idx, { ...draftProfile, ...v }) });
  const current = p.workdays || [0, 1, 2, 3, 4, 5, 6];
  const audit = (p.log || []).filter((e) =>
    lower(e.actor + " " + e.action + " " + e.info).includes(lower(text)),
  );
  const calibrate = p.scoring || defaultScores;
  const peek =
    active(list, "Leads").find((r) => r.id === person) ||
    active(list, "Leads")[0];
  const routePreview = routeOwner(structuredClone({ ...p, autoAssign: true }), {
    source,
    location: city,
    state: "New",
    company: text,
  });
  const save = async () => {
    if (busy || readOnly.includes(s)) {
      if (!busy) close();
      return;
    }
    if (s === "people" && text.trim()) {
      toast("Add the owner before saving or clear the name.");
      return;
    }
    if ((s === "profiles" || s === "fields") && text.trim()) {
      toast("Add the new item or clear its name before saving.");
      return;
    }
    if (s === "days" && !current.length) {
      toast("Select at least one business day.");
      return;
    }
    if (s === "org" && (!p.org.trim() || !p.me.trim())) {
      toast("Enter both names.");
      return;
    }
    if (await run({ type: "prefs", prefs: p })) close();
  };
  return (
    <Modal
      title={title}
      wide={
        ![
          "org",
          "rules",
          "lost",
          "targets",
          "days",
          "prob",
          "convert",
          "import",
          "export",
        ].includes(s)
      }
      close={close}
    >
      <div className="body stack setupEditor">
        {s === "org" && (
          <>
            <label>
              Company name
              <input
                value={p.org}
                onChange={(e) => changePrefs({ org: e.target.value })}
              />
            </label>
            <label>
              Administrator display name
              <input
                value={p.me}
                onChange={(e) => changePrefs({ me: e.target.value })}
              />
            </label>
            <small>
              The display name applies to new assignments. Existing records
              retain their owner.
            </small>
            <div className="summarybox">
              <label>Signed-in account</label>
              {db.identity}
              <hr />
              INR · Asia/Kolkata (IST)
            </div>
          </>
        )}
        {s === "days" && (
          <>
            <p>
              Select the working days for automatic lead follow-ups. A task that
              falls on a closed day moves to the next working day.
            </p>
            <div className="days">
              {days.map((d, i) => (
                <button
                  className={current.includes(i) ? "picked" : ""}
                  aria-pressed={current.includes(i)}
                  key={d}
                  onClick={() =>
                    changePrefs({
                      workdays: current.includes(i)
                        ? current.filter((n) => n !== i)
                        : [...current, i],
                    })
                  }
                >
                  {d.slice(0, 3)}
                </button>
              ))}
            </div>
            <label>
              Days after receiving a lead
              <input
                type="number"
                min={0}
                max={30}
                value={p.delay ?? 0}
                onChange={(e) => changePrefs({ delay: +e.target.value })}
              />
            </label>
            <div className="bluehint">
              A lead received today gets a follow-up on {fmtDay(due(p), true)}{" "}
              when the workflow is enabled.
            </div>
          </>
        )}
        {s === "targets" && (
          <>
            <label>
              Monthly sales target (₹)
              <input
                type="number"
                min={0}
                value={p.target}
                onChange={(e) => changePrefs({ target: +e.target.value })}
              />
            </label>
            <p>
              The Forecasts page will compare won revenue against{" "}
              {rupee(p.target)} each month.
            </p>
          </>
        )}
        {s === "people" && (
          <>
            <div className="bluehint">
              Add a name here to assign records without giving CRM access. To
              add a sign-in email and a department, use{" "}
              <button className="textbtn" onClick={() => go("Teams")}>
                Teams &amp; Members
              </button>
              .
            </div>
            <div className="rowbetween">
              <h3>Record owners</h3>
              <small>{p.owners.length} names</small>
            </div>
            <div className="ownerchips">
              {p.owners.map((o) => (
                <span key={o}>
                  <Avatar name={o} size={24} />
                  {o}
                  {o === p.me ? (
                    <small>Admin</small>
                  ) : members.some((m) => m.owner === o) ? (
                    <small>Member</small>
                  ) : (
                    <IconButton
                      label={"Remove " + o}
                      onClick={() =>
                        changePrefs({ owners: p.owners.filter((x) => x !== o) })
                      }
                    >
                      <X />
                    </IconButton>
                  )}
                </span>
              ))}
            </div>
            <div className="addline">
              <input
                aria-label="New owner"
                placeholder="Full name"
                value={text}
                onChange={(e) => type(e.target.value)}
              />
              <button
                className="btn"
                disabled={!text.trim()}
                onClick={() => {
                  if (p.owners.some((x) => lower(x) === lower(text))) {
                    toast("This name already exists.");
                    return;
                  }
                  changePrefs({ owners: [...p.owners, text.trim()] });
                  type("");
                }}
              >
                <Plus />
                Add Owner
              </button>
            </div>
          </>
        )}
        {s === "profiles" && (
          <>
            <p>
              Choose a profile and set access for each module. Only the
              workspace administrator can manage settings, transfer ownership,
              import or delete records.
            </p>
            <label>
              Permission profile
              <select value={idx} onChange={(e) => index(+e.target.value)}>
                {profiles.map((x, i) => (
                  <option key={x.name} value={i}>
                    {x.name}
                  </option>
                ))}
              </select>
            </label>
            <div className="permissions">
              {modules.map((m) => (
                <div className="permission" key={m}>
                  <strong>{m}</strong>
                  <div>
                    {(["Hidden", "View", "Edit"] as Level[]).map((level) => (
                      <button
                        key={level}
                        aria-label={m + " " + level}
                        aria-pressed={(pr.rights[m] || "Hidden") === level}
                        onClick={() =>
                          updateProfile({
                            rights: { ...pr.rights, [m]: level },
                          })
                        }
                      >
                        {level}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
            <small>
              Edit includes creating and updating records. Linked workflows also
              require edit rights on each affected module.
            </small>
            <div className="addline">
              <input
                placeholder="New profile name"
                aria-label="New profile name"
                value={text}
                onChange={(e) => type(e.target.value)}
              />
              <button
                className="btn"
                disabled={!text.trim()}
                onClick={() => {
                  if (profiles.some((x) => lower(x.name) === lower(text))) {
                    toast("Choose a different name.");
                    return;
                  }
                  changePrefs({
                    profiles: [
                      ...profiles,
                      { name: text.trim(), rights: { ...pr.rights } },
                    ],
                  });
                  index(profiles.length);
                  type("");
                }}
              >
                Clone Profile
              </button>
            </div>
          </>
        )}
        {s === "sharing" && (
          <>
            <p>
              Each member sees only modules allowed by their profile. Choose
              their record scope below. Counts reflect active records in this
              workspace.
            </p>
            {!members.length && (
              <div className="bluehint">
                Only the administrator has access. Add a member under{" "}
                <button className="textbtn" onClick={() => go("Teams")}>
                  Teams &amp; Members
                </button>{" "}
                to manage sharing.
              </div>
            )}
            {members.map((m, i) => (
              <div key={m.email} className="stack adminCard">
                <div className="adminRow">
                  <Avatar name={m.owner} />
                  <div>
                    <b>{m.owner}</b>
                    <small>
                      {m.profile} · {m.enabled ? "Active" : "Inactive"}
                    </small>
                  </div>
                  <select
                    aria-label={"Record access for " + m.owner}
                    value={m.scope}
                    onChange={(e) =>
                      setMember(i, { scope: e.target.value as Member["scope"] })
                    }
                  >
                    <option value="Assigned">Only assigned</option>
                    {m.department && (
                      <option value="Team">{m.department} team</option>
                    )}
                    <option value="All">All allowed records</option>
                  </select>
                </div>
                <small>
                  {m.enabled
                    ? projected({ ...db, prefs: p }, m).rows.length
                    : 0}{" "}
                  accessible records
                </small>
              </div>
            ))}
          </>
        )}
        {s === "fields" && (
          <>
            <label>
              Module
              <select
                value={mod}
                onChange={(e) => {
                  choose(e.target.value as Mod);
                  toggle(false);
                }}
              >
                {modules.map((m) => (
                  <option key={m}>{m}</option>
                ))}
              </select>
            </label>
            {p.fields.map(
              (f, i) =>
                f.mod === mod && (
                  <div className="adminRow" key={i}>
                    <div>
                      <b>{f.label}</b>
                      <small>
                        {f.kind || "Text"} {f.options?.join(" · ")}
                      </small>
                    </div>
                    {mod === "Leads" && (
                      <label className="check">
                        <input
                          type="checkbox"
                          checked={!!f.required}
                          onChange={() =>
                            changePrefs({
                              fields: change(p.fields, i, {
                                ...f,
                                required: !f.required,
                              }),
                            })
                          }
                        />
                        Required
                      </label>
                    )}
                    <IconButton
                      label={"Remove " + f.label}
                      onClick={() =>
                        changePrefs({ fields: remove(p.fields, i) })
                      }
                    >
                      <Trash2 />
                    </IconButton>
                  </div>
                ),
            )}
            <div className="formgrid">
              <label>
                Field label
                <input
                  value={text}
                  onChange={(e) => type(e.target.value)}
                  placeholder="Course preference"
                />
              </label>
              <label>
                Field type
                <select
                  value={kind}
                  onChange={(e) => fieldKind(e.target.value as typeof kind)}
                >
                  {["Text", "Number", "Date", "Picklist"].map((k) => (
                    <option key={k}>{k}</option>
                  ))}
                </select>
              </label>
            </div>
            {kind === "Picklist" && (
              <label>
                Options separated by commas
                <input
                  value={options}
                  placeholder="Python, AI, Digital Marketing"
                  onChange={(e) => choices(e.target.value)}
                />
              </label>
            )}
            {mod === "Leads" && (
              <label className="check">
                <input
                  type="checkbox"
                  checked={required}
                  onChange={() => toggle(!required)}
                />
                Require this field on lead forms
              </label>
            )}
            <button
              className="btn"
              disabled={
                !text.trim() ||
                (kind === "Picklist" && !cleanList(options).length)
              }
              onClick={() => {
                changePrefs({
                  fields: [
                    ...p.fields,
                    {
                      mod,
                      label: text.trim(),
                      kind,
                      options:
                        kind === "Picklist" ? cleanList(options) : undefined,
                      required,
                    },
                  ],
                });
                type("");
                choices("");
                toggle(false);
              }}
            >
              <Plus />
              Add Field
            </button>
            <small>
              Removing a field hides it on forms. Existing values remain in
              record details.
            </small>
          </>
        )}
        {s === "prob" && (
          <>
            <p>
              Probabilities determine the weighted revenue in deal details and
              forecasts. Closed Won stays at 100% and Closed Lost at 0%.
            </p>
            {stages.slice(0, 5).map((stage, i) => (
              <label key={stage} className="weight">
                {stage}
                <input
                  aria-label={stage + " probability"}
                  type="number"
                  min={0}
                  max={100}
                  value={(p.probabilities || chances)[i]}
                  onChange={(e) =>
                    changePrefs({
                      probabilities: change(
                        p.probabilities || chances,
                        i,
                        +e.target.value,
                      ),
                    })
                  }
                />
                %
              </label>
            ))}
            <button
              className="textbtn"
              onClick={() => changePrefs({ probabilities: chances })}
            >
              Restore default probabilities
            </button>
          </>
        )}
        {s === "template" && (
          <>
            <p>
              Use a template from a lead or contact with an email address to
              open a draft in your mail app. Review it before sending.
            </p>
            <small>
              Available fields ·{" "}
              {["name", "company", "owner", "email", "phone"]
                .map((x) => "{{" + x + "}}")
                .join("  ")}
            </small>
            {templates.map((t, i) => (
              <div key={i} className="stack adminCard">
                <div className="rowbetween">
                  <b>Template {i + 1}</b>
                  <IconButton
                    label="Remove template"
                    onClick={() =>
                      changePrefs({ templates: remove(templates, i) })
                    }
                  >
                    <Trash2 />
                  </IconButton>
                </div>
                <label>
                  Name
                  <input
                    value={t.name}
                    onChange={(e) =>
                      changePrefs({
                        templates: change(templates, i, {
                          ...t,
                          name: e.target.value,
                        }),
                      })
                    }
                  />
                </label>
                <label>
                  Subject
                  <input
                    value={t.subject}
                    onChange={(e) =>
                      changePrefs({
                        templates: change(templates, i, {
                          ...t,
                          subject: e.target.value,
                        }),
                      })
                    }
                  />
                </label>
                <label>
                  Message
                  <textarea
                    value={t.body}
                    onChange={(e) =>
                      changePrefs({
                        templates: change(templates, i, {
                          ...t,
                          body: e.target.value,
                        }),
                      })
                    }
                  />
                </label>
              </div>
            ))}
            <button
              className="btn"
              onClick={() =>
                changePrefs({
                  templates: [
                    ...templates,
                    {
                      name: "Enquiry follow-up",
                      subject: "Your enquiry with " + p.org,
                      body: "Hi {{name}},\n\nThank you for your enquiry. When would be a good time to talk?\n\n{{owner}}",
                    },
                  ],
                })
              }
            >
              <Plus />
              Add Template
            </button>
          </>
        )}

        {s === "capture" && <Capture />}
        {s === "rules" && (
          <>
            {enable(
              "autoDeal",
              "Course deal for every new lead",
              "Turn each new enquiry into a contact and a course deal at stage New, in the batch chosen on the lead. A repeat enquiry for an open deal is added to it as a note. Staff who cannot create deals keep a plain lead.",
            )}
            {enable(
              "autoTask",
              "New lead follow-up",
              "Create a high-priority task for the lead owner. Scheduling follows your working days.",
            )}
            {enable(
              "autoOnboard",
              "Closed Won onboarding",
              "Update a prospect account to Customer and schedule onboarding for the next day.",
            )}
            <small>
              Rules apply when records are created or change stage. Saving these
              switches will not change existing records.
            </small>
          </>
        )}
        {s === "lost" && (
          <>
            {enable(
              "requireReason",
              "Require a loss reason",
              "Closing a deal as lost requires the salesperson to enter a reason. This applies to the board, edits and bulk changes.",
            )}
            <p>
              Review loss reasons from each lost deal’s details and timeline.
            </p>
          </>
        )}
        {s === "gates" && (
          <>
            <p>
              Set the information required to enter each deal stage. The CRM
              checks these rules on the server before saving a change.
            </p>
            <label>
              Deal stage
              <select value={stage} onChange={(e) => setStage(e.target.value)}>
                {stages.map((st) => (
                  <option key={st}>{st}</option>
                ))}
              </select>
            </label>
            {["account", "contact", "source", "amount", "description"].map(
              (key, i) => {
                const keys = p.gates?.[stage] || [],
                  on = keys.includes(key);
                return (
                  <label className="check" key={key}>
                    <input
                      type="checkbox"
                      checked={on}
                      onChange={() =>
                        changePrefs({
                          gates: {
                            ...p.gates,
                            [stage]: on
                              ? keys.filter((k) => k !== key)
                              : [...keys, key],
                          },
                        })
                      }
                    />
                    {
                      [
                        "Linked account",
                        "Linked contact",
                        "Lead source",
                        "Positive amount",
                        "Deal description",
                      ][i]
                    }
                  </label>
                );
              },
            )}
            <small>
              Closed Won always requires a positive amount. Stage requirements
              also apply when editing a deal already in that stage.
            </small>
          </>
        )}
        {s === "convert" && (
          <>
            <p>
              Conversion creates or matches a contact using email or phone. A
              company name links to a matching account or creates one. Notes and
              activities move to the contact.
            </p>
            <p>
              When creating a deal, enter the amount and closing date and
              satisfy any required fields for the chosen stage. Conversion
              permanently removes the lead from the active list.
            </p>
            <button
              className="btn"
              onClick={() => go("Leads", { filter: "Qualified" })}
            >
              Open Qualified Leads
            </button>
          </>
        )}
        {s === "route" && (
          <>
            {enable(
              "autoAssign",
              "Automatic lead assignment",
              "The first matching rule wins. Automatic assignment skips inactive members and profiles without lead editing rights. Unmatched leads rotate across eligible owners. Choosing a specific owner overrides these rules.",
            )}
            {routes.map((r, i) => (
              <div key={i} className="adminCard stack">
                <div className="adminRow">
                  <b>Rule {i + 1}</b>
                  <label className="check">
                    <input
                      type="checkbox"
                      checked={r.enabled}
                      onChange={() => setRoute(i, { enabled: !r.enabled })}
                    />
                    Active
                  </label>
                  <button
                    className="iconbtn push"
                    aria-label="Move rule up"
                    disabled={!i}
                    onClick={() => {
                      const ordered = [...routes];
                      ordered.splice(i, 1);
                      ordered.splice(i - 1, 0, r);
                      changePrefs({ routes: ordered });
                    }}
                  >
                    <ChevronUp size={18} />
                  </button>
                  <IconButton
                    label="Delete rule"
                    onClick={() => changePrefs({ routes: remove(routes, i) })}
                  >
                    <Trash2 />
                  </IconButton>
                </div>
                <label>
                  Rule name
                  <input
                    value={r.name}
                    onChange={(e) => setRoute(i, { name: e.target.value })}
                  />
                </label>
                <div className="formgrid">
                  <label>
                    Match field
                    <select
                      value={r.key}
                      onChange={(e) =>
                        setRoute(i, {
                          key: e.target.value as RouteRule["key"],
                          value: "",
                        })
                      }
                    >
                      <option value="source">Lead Source</option>
                      <option value="location">City</option>
                      <option value="company">Company</option>
                      <option value="state">Lead Status</option>
                    </select>
                  </label>
                  <label>
                    Equals
                    {["source", "state"].includes(r.key) ? (
                      <select
                        value={r.value}
                        onChange={(e) => setRoute(i, { value: e.target.value })}
                      >
                        <option value="">Select a value</option>
                        {(r.key === "source" ? sources : status.Leads).map(
                          (x) => (
                            <option key={x}>{x}</option>
                          ),
                        )}
                      </select>
                    ) : (
                      <input
                        value={r.value}
                        onChange={(e) => setRoute(i, { value: e.target.value })}
                      />
                    )}
                  </label>
                </div>
                <small>
                  Assign to one owner or rotate between selected owners
                </small>
                <div className="ownerchips">
                  {p.owners.map((o) => (
                    <label key={o} className="check">
                      <input
                        type="checkbox"
                        checked={r.owners.includes(o)}
                        onChange={() =>
                          setRoute(i, {
                            owners: r.owners.includes(o)
                              ? r.owners.filter((n) => n !== o)
                              : [...r.owners, o],
                          })
                        }
                      />
                      {o}
                    </label>
                  ))}
                </div>
              </div>
            ))}
            <button
              className="btn"
              onClick={() =>
                changePrefs({
                  routes: [
                    ...routes,
                    {
                      key: "source",
                      value: "Website",
                      owners: [p.me],
                      enabled: true,
                      name: "Website enquiries",
                    },
                  ],
                })
              }
            >
              <Plus />
              Add Assignment Rule
            </button>
            <div className="stack summarybox">
              <h3>Test a new lead</h3>
              <div className="formgrid">
                <label>
                  Lead source
                  <select
                    value={source}
                    onChange={(e) => select(e.target.value)}
                  >
                    {sources.map((x) => (
                      <option key={x}>{x}</option>
                    ))}
                  </select>
                </label>
                <label>
                  City
                  <input
                    value={city}
                    onChange={(e) => locate(e.target.value)}
                  />
                </label>
                <label>
                  Company
                  <input value={text} onChange={(e) => type(e.target.value)} />
                </label>
              </div>
              <b>
                {p.autoAssign
                  ? "Next owner · " + (routePreview || "Choose an owner")
                  : "Automatic assignment is off"}
              </b>
            </div>
          </>
        )}
        {s === "score" && (
          <>
            <p>
              Set the points each matching criterion adds or subtracts. Scores
              stay between 0 and 100. Saving recalculates existing leads.
            </p>
            <div className="scoregrid">
              {Object.keys(defaultScores).map((k) => (
                <label key={k} className="weight">
                  {k}
                  <input
                    aria-label={k + " points"}
                    type="number"
                    min={-100}
                    max={100}
                    value={calibrate[k] ?? defaultScores[k]}
                    onChange={(e) =>
                      changePrefs({
                        scoring: { ...calibrate, [k]: +e.target.value },
                      })
                    }
                  />
                </label>
              ))}
            </div>
            {peek && (
              <div className="summarybox">
                <div className="rowbetween">
                  <b>Score preview</b>
                  <strong>{score(peek, p)} / 100</strong>
                </div>
                <select
                  aria-label="Lead preview"
                  value={peek.id}
                  onChange={(e) => choosePerson(e.target.value)}
                >
                  {active(list, "Leads").map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name}
                    </option>
                  ))}
                </select>
                <small>
                  {points(peek, p)
                    .map(
                      (x) => x.label + " " + (x.value > 0 ? "+" : "") + x.value,
                    )
                    .join(" · ")}
                </small>
              </div>
            )}
            <button
              className="textbtn"
              onClick={() => changePrefs({ scoring: defaultScores })}
            >
              Restore default scoring
            </button>
          </>
        )}
        {s === "import" && (
          <>
            <p>
              Select a module to download a template and upload up to 500
              records from a CSV file. Email and phone matches in the same
              people module are skipped.
            </p>
            {(["Leads", "Contacts", "Accounts", "Products"] as Mod[]).map(
              (m) => (
                <button
                  className="btn"
                  key={m}
                  onClick={() => {
                    close();
                    show({ kind: "import", mod: m });
                  }}
                >
                  Import {m}
                </button>
              ),
            )}
          </>
        )}
        {s === "export" && (
          <>
            <p>
              This workspace contains {list.length} active records across{" "}
              {modules.length} modules. The JSON file also includes converted
              and deleted records, notes, settings and user email addresses. The
              employee directory is excluded. Store it securely.
            </p>
            <button
              className="btn"
              onClick={() =>
                download({
                  workspace: demo ? "Sample" : "Live",
                  exported: new Date().toISOString(),
                  version: db.version,
                  records: db.rows,
                  settings: db.prefs,
                })
              }
            >
              <Download />
              Download Workspace JSON
            </button>
            <hr />
            <p>
              For a single module, open its list and choose More actions, then
              Export CSV.
            </p>
            <div className="ownerchips">
              {modules.map((m) => (
                <button key={m} className="btn" onClick={() => go(m)}>
                  {m} · {active(list, m).length}
                </button>
              ))}
            </div>
          </>
        )}
        {s === "audit" && (
          <>
            <p>
              The latest 200 saved actions since this update. Times use IST.
            </p>
            <div className="addline">
              <input
                type="search"
                aria-label="Filter audit log"
                placeholder="Filter by user, action or record"
                value={text}
                onChange={(e) => type(e.target.value)}
              />
              <button
                className="btn"
                disabled={!audit.length}
                onClick={() =>
                  exportCSV("Audit", [
                    ["Time (IST)", "User", "Action", "Details"],
                    ...audit.map((e) => [e.time, e.actor, e.action, e.info]),
                  ])
                }
              >
                <Download />
                Export CSV
              </button>
            </div>
            {audit.map((e, i) => (
              <div key={i} className="logitem">
                <div className="rowbetween">
                  <b>{e.action}</b>
                  <small>
                    {fmtDay(e.time, true)} · {clock(e.time.slice(11))}
                  </small>
                </div>
                <p>{e.info}</p>
                <small>{e.actor}</small>
              </div>
            ))}
            {!audit.length && (
              <Empty
                text={text ? "No matching changes" : "No changes recorded yet"}
              />
            )}
          </>
        )}
      </div>
      <footer>
        {!readOnly.includes(s) && (
          <button className="btn" disabled={busy} onClick={close}>
            Cancel
          </button>
        )}
        <button className="btn primary" disabled={busy} onClick={save}>
          {readOnly.includes(s) ? "Done" : busy ? "Saving…" : "Save Changes"}
        </button>
      </footer>
    </Modal>
  );
}
