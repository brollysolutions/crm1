"use client";
import { useEffect, useState, useRef, useCallback } from "react";
import {
  Bell,
  UsersRound,
  Settings,
  Search,
  ChevronDown,
  PanelLeftClose,
  PanelLeftOpen,
  ChevronsUpDown,
  X,
  Check,
  CalendarDays,
  Menu,
  Layers,
  Database,
  KeyRound,
  LogOut,
  RefreshCw,
  History,
  Clock,
  CircleHelp,
} from "lucide-react";
import {
  type Action,
  type Row,
  type Db,
  type Mod,
  modules,
  visible,
  lower,
  activity,
  open,
  today,
  dueSort,
  relative,
  clock,
  info,
} from "./model";
import {
  type View,
  type Dialog,
  type App,
  Context,
  icons,
  groups,
  Popup,
  IconButton,
  Avatar,
  Create,
  Empty,
  Modal,
} from "./ui";
import { canEdit, canRead } from "./policy";
import { Teams } from "./teams";
import { Home } from "./home";
import { Records } from "./records";
import { Extra } from "./extra";
import { Drawer, Forms } from "./forms";
import { Login } from "./login";

export default function PageRoot() {
  const [db, setDb] = useState<Db>(),
    [view, setView] = useState<View>({ page: "Home" }),
    [demo, setDemo] = useState(true),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    // Password sign-in: whether it is on, and whether this person must sign in
    // (or change their password) before the workspace can load.
    [auth, setAuth] = useState<{
      enabled: boolean;
      need?: "login" | "change";
      changing?: boolean;
    }>({ enabled: false });
  const [record, setRecord] = useState(""),
    [modal, show] = useState<Dialog>(),
    [menu, setMenu] = useState(""),
    [query, setQuery] = useState(""),
    [message, toast] = useState(""),
    [collapsed, collapse] = useState(false),
    [hidden, hide] = useState<string[]>([]),
    [mobile, openMobile] = useState(false);
  const search = useRef<HTMLInputElement>(null),
    lock = useRef(false),
    epoch = useRef(0);
  const team = useRef("");
  const endpoint = (sample: boolean) =>
    "/api/crm?space=" +
    (sample ? "demo" : "live") +
    (team.current ? "&team=" + encodeURIComponent(team.current) : "");
  const load = useCallback(
    async (sample: boolean, refresh = false, welcome = false) => {
      const seq = ++epoch.current;
      const url = endpoint(sample) + (welcome ? "&welcome=1" : "");
      setError("");
      setBusy(true);
      try {
        let res = await fetch(url, { cache: "no-store" });
        if (res.status === 403 && team.current) {
          team.current = "";
          setView({ page: "Home" });
          setRecord("");
          show(undefined);
          res = await fetch(endpoint(sample), { cache: "no-store" });
          toast(
            "Shared access is unavailable. Your private workspace is open.",
          );
        }
        if (res.status === 401) {
          const status = (await fetch("/api/auth", { cache: "no-store" })
            .then((r) => r.json())
            .catch(() => null)) as {
            enabled: boolean;
            account: { mustChange: boolean } | null;
          } | null;
          if (status?.enabled) {
            if (seq !== epoch.current) return;
            setAuth({
              enabled: true,
              need: status.account?.mustChange ? "change" : "login",
            });
            return;
          }
        }
        if (!res.ok)
          throw Error(
            res.status === 401
              ? "Sign in to open your CRM."
              : "Could not load your workspace. Please retry.",
          );
        const data = (await res.json()) as Db;
        if (seq !== epoch.current) return;
        if (welcome && data.member) {
          const linked = data.teams?.find((t) => t.key === data.workspaceKey);
          if (linked) {
            team.current = linked.key;
            sample = linked.demo;
            setView({ page: "Home" });
            if (window.location.hash)
              window.history.replaceState(
                null,
                "",
                window.location.pathname + window.location.search,
              );
          }
        }
        setDb(data);
        setDemo(sample);
        fetch("/api/auth", { cache: "no-store" })
          .then((r) => r.json() as Promise<{ enabled: boolean }>)
          .then((a) =>
            setAuth((x) => ({ ...x, enabled: !!a.enabled, need: undefined })),
          )
          .catch(() => {});
        if (refresh) toast("Workspace refreshed");
        // Staff who open /admin are sent to their own dashboard.
        if (
          data.member &&
          window.location.pathname.replace(/\/+$/, "") === "/admin"
        ) {
          window.history.replaceState(null, "", "/" + window.location.search);
          setView({ page: "Home" });
          toast("Admin Setup is only available to the administrator.");
        }
      } catch (e) {
        if (seq === epoch.current) setError((e as Error).message);
      } finally {
        if (seq === epoch.current) setBusy(false);
      }
    },
    [],
  );
  useEffect(() => {
    // Read the workspace preference after hydration and ignore a cancelled mount.
    let cancelled = false;
    queueMicrotask(() => {
      if (cancelled) return;
      const hash = window.location.hash;
      const demo =
        hash === "#teams"
          ? false
          : hash === "#teams-demo" ||
            localStorage.getItem("crm-workspace") !== "live";
      setDemo(demo);
      if (hash === "#teams" || hash === "#teams-demo") {
        setView({ page: "Teams" });
        localStorage.setItem("crm-workspace", demo ? "demo" : "live");
      } else if (
        hash === "#setup" ||
        window.location.pathname.replace(/\/+$/, "") === "/admin"
      )
        setView({ page: "Setup" });
      void load(demo, false, true);
      collapse(localStorage.getItem("compact") === "yes");
    });
    return () => {
      cancelled = true;
    };
  }, [load]);
  useEffect(() => {
    if (message) {
      const t = setTimeout(() => toast(""), 3800);
      return () => clearTimeout(t);
    }
  }, [message]);
  useEffect(() => {
    const outside = (e: MouseEvent) => {
      if (!(e.target as HTMLElement).closest(".popup,.globalSearch"))
        setMenu("");
    };
    const key = (e: KeyboardEvent) => {
      if (
        (e.metaKey || e.ctrlKey) &&
        e.key.toLowerCase() === "k" &&
        !modal &&
        !record
      ) {
        e.preventDefault();
        search.current?.focus();
        setMenu("search");
      }
      if (e.key === "Escape") {
        if (menu) {
          setMenu("");
          search.current?.blur();
        } else if (modal) show(undefined);
        else if (record) setRecord("");
        else openMobile(false);
      }
    };
    document.addEventListener("mousedown", outside);
    window.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("mousedown", outside);
      window.removeEventListener("keydown", key);
    };
  }, [menu, modal, record]);
  const signOut = async () => {
    await fetch("/api/auth", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "logout" }),
    }).catch(() => {});
    // A full reload clears every record from memory after signing out.
    window.history.replaceState(null, "", "/");
    window.location.reload();
  };
  if (!db)
    return (
      <div className="loading">
        <img src="/digital-brolly.png" width={116} alt="Digital Brolly" />
        <h2>Digital Brolly CRM</h2>
        {auth.need ? (
          <Login
            key={auth.need}
            forced={auth.need === "change"}
            mode={auth.need}
            done={() => {
              setAuth({ enabled: true });
              void load(demo, false, true);
            }}
            cancel={auth.need === "change" ? signOut : undefined}
          />
        ) : error ? (
          <>
            <p>{error}</p>
            <button className="btn" onClick={() => load(demo)}>
              Retry
            </button>
          </>
        ) : (
          <i />
        )}
      </div>
    );
  const list = db.rows
    .filter(visible)
    .sort((a, b) => b.created.localeCompare(a.created));
  const go: App["go"] = (page, opts = {}) => {
    if (
      db.member &&
      (page === "Setup" ||
        page === "Teams" ||
        page === "Recycle Bin" ||
        modules.some((m) => m === page && !canRead(db, m)))
    ) {
      toast("This module is outside your permission profile.");
      return;
    }
    // Admin Setup lives at /admin; every other page at the main address.
    const path = page === "Setup" ? "/admin" : "/";
    const hash = page === "Teams" ? (demo ? "#teams-demo" : "#teams") : "";
    if (
      hash ||
      window.location.hash ||
      window.location.pathname.replace(/\/+$/, "") !== path.replace(/\/$/, "")
    )
      window.history.replaceState(
        null,
        "",
        path + window.location.search + hash,
      );
    setView({ page, ...opts, key: (view.key || 0) + 1 });
    setRecord("");
    setMenu("");
    show(undefined);
    openMobile(false);
    setQuery("");
    document.querySelector("main")?.scrollTo(0, 0);
  };
  const detail = (id?: string) => {
    setMenu("");
    show(undefined);
    openMobile(false);
    setRecord(id || "");
    setQuery("");
  };
  const edit: App["edit"] = (mod, data = {}, id) => {
    setMenu("");
    if (!canEdit(db, mod)) {
      toast("Your profile does not allow editing this module.");
      return;
    }
    show({ kind: "edit", mod, data, id });
  };
  const chooseSpace = (sample: boolean, key = "") => {
    if (busy) return;
    team.current = key;
    if (!key) localStorage.setItem("crm-workspace", sample ? "demo" : "live");
    if (!key && !db.member && view.page === "Teams") {
      go("Teams");
      window.history.replaceState(null, "", sample ? "#teams-demo" : "#teams");
    } else go("Home");
    setDb(undefined);
    setDemo(sample);
    void load(sample);
  };
  const switchSpace = () => {
    chooseSpace(!demo);
  };
  const run = async (action: Action) => {
    if (lock.current || busy) return;
    lock.current = true;
    setBusy(true);
    // Large imports are sent in batches the server accepts, one after another.
    const BATCH = 500;
    const items = action.type === "import" ? (action.items ?? []) : [];
    const batches =
      items.length > BATCH
        ? Array.from({ length: Math.ceil(items.length / BATCH) }, (_, i) => ({
            ...action,
            items: items.slice(i * BATCH, (i + 1) * BATCH),
          }))
        : [action];
    let current = db,
      imported = 0,
      skipped = 0;
    try {
      let v!: {
        error?: string;
        id?: string;
        snapshot?: Db;
        directory?: Db["directory"];
        dirty: Row[];
        prefs: Db["prefs"];
        version: number;
        message: string;
        secret?: string;
      };
      for (const [n, part] of batches.entries()) {
        if (batches.length > 1)
          toast(
            "Importing rows " +
              (n * BATCH + 1) +
              "–" +
              Math.min((n + 1) * BATCH, items.length) +
              " of " +
              items.length +
              "…",
          );
        const res = await fetch(endpoint(demo), {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: part, version: current.version }),
        });
        if (res.status === 409 || res.status === 403) {
          await load(demo);
          show(undefined);
        }
        if (!res.headers.get("content-type")?.includes("application/json"))
          throw Error("Save failed. Refresh the page and try again.");
        v = await res.json();
        if (!res.ok) {
          let msg = v.error || "Unable to save changes.";
          if (batches.length > 1) {
            // Server row numbers are relative to the batch; make them file rows.
            msg = msg.replace(
              /^Row (\d+)/,
              (_, r) => "Row " + (Number(r) + n * BATCH),
            );
            if (imported)
              msg +=
                " (" + imported + " rows from earlier batches were imported)";
          }
          throw Error(msg);
        }
        if (v.snapshot) current = v.snapshot;
        else {
          const ids = new Set(v.dirty.map((r) => r.id));
          current = {
            ...current,
            rows: v.dirty.concat(current.rows.filter((r) => !ids.has(r.id))),
            prefs: v.prefs,
            directory: v.directory ?? current.directory,
            version: v.version,
          };
        }
        setDb(current);
        const m = /^(\d+) imported, (\d+) duplicates/.exec(v.message);
        if (m) {
          imported += Number(m[1]);
          skipped += Number(m[2]);
        }
      }
      if (batches.length > 1) {
        v.message = imported + " imported, " + skipped + " duplicates skipped";
      }
      show(undefined);
      toast(v.message);
      if (action.type === "bulk" && action.note === "delete") setRecord("");
      // A new lead-capture key comes back once, for the screen that asked for it.
      return v.secret || v.id || "ok";
    } catch (e) {
      toast((e as Error).message);
    } finally {
      lock.current = false;
      setBusy(false);
    }
  };
  const app: App = {
    db,
    list,
    go,
    view,
    detail,
    edit,
    run,
    show,
    busy,
    toast,
    menu,
    setMenu,
    demo,
    switchSpace,
    refresh: () => load(demo, true),
  };
  const alerts = list
    .filter((r) => activity(r.mod) && open(r) && r.date && r.date <= today())
    .sort(dueSort);
  const matches = query.trim()
    ? list
        .filter((r) =>
          lower(
            [
              r.name,
              r.company,
              r.phone,
              r.email,
              r.mod,
              r.description,
              r.id,
            ].join(" "),
          ).includes(lower(query)),
        )
        .slice(0, 12)
    : list
        .filter((r) => ["Leads", "Contacts", "Deals"].includes(r.mod))
        .slice(0, 5);
  const { org, me } = db.prefs;
  const current = list.find((r) => r.id === record);
  return (
    <Context.Provider value={app}>
      <div
        className={
          "shell " +
          (collapsed ? "compact " : "") +
          (mobile ? "mobileopen" : "")
        }
      >
        {mobile && (
          <button
            className="veil"
            onClick={() => openMobile(false)}
            aria-label="Close menu"
          />
        )}
        <aside>
          <div className="brand">
            <button onClick={() => go("Home")}>
              <img src="/digital-brolly.png" alt="Digital Brolly" />
              <strong>CRM</strong>
            </button>
            <IconButton
              label="Close navigation"
              onClick={() => openMobile(false)}
              className="mobileOnly"
            >
              <X />
            </IconButton>
          </div>
          <div className="sidecontent">
            <div className="space">
              <Popup
                label="Switch workspace"
                id="space"
                align="left"
                cls="workspace"
                trigger={
                  <>
                    <span className="spaceicon">
                      <Layers size={17} />
                    </span>
                    <span className="spacename">{org}</span>
                    {demo && <small className="demoTag">Demo</small>}
                    <ChevronsUpDown size={15} />
                  </>
                }
              >
                <small>Workspace</small>
                {[true, false].map((s) => (
                  <button
                    key={String(s)}
                    onClick={() => {
                      if (s !== demo || db.member) chooseSpace(s);
                    }}
                  >
                    <Database />
                    {db.teams?.length ? "Personal · " : ""}
                    {s ? "Sample data" : "Live records"}
                    {s === demo && !db.member && <Check />}
                  </button>
                ))}
                {db.teams?.map((t) => (
                  <button
                    key={t.key}
                    onClick={() => chooseSpace(t.demo, t.key)}
                  >
                    <Layers />
                    {t.org} · {t.demo ? "Demo" : "Live"}
                    {t.key === db.workspaceKey && <Check />}
                  </button>
                ))}
                <hr />
                {!db.member && (
                  <button onClick={() => go("Setup")}>
                    <Settings />
                    Manage workspace
                  </button>
                )}
              </Popup>
            </div>
            <nav>
              {groups.map(([title, links]) => {
                const shown = links.filter((p) =>
                  p === "Recycle Bin"
                    ? !db.member
                    : !modules.includes(p as Mod) || canRead(db, p as Mod),
                );
                return (
                  shown.length > 0 && (
                    <div className="group" key={title}>
                      {title && (
                        <button
                          className="grouptitle"
                          aria-expanded={!hidden.includes(title)}
                          onClick={() =>
                            hide(
                              hidden.includes(title)
                                ? hidden.filter((t) => t !== title)
                                : [...hidden, title],
                            )
                          }
                        >
                          {title}
                          <ChevronDown
                            size={14}
                            className={hidden.includes(title) ? "fold" : ""}
                          />
                        </button>
                      )}
                      {(!hidden.includes(title) || collapsed) &&
                        shown.map((p) => {
                          const Icon = icons[p];
                          return (
                            <button
                              key={p}
                              title={p}
                              className={
                                "navitem " + (view.page === p ? "active" : "")
                              }
                              onClick={() => go(p)}
                            >
                              <Icon />
                              <span>{p}</span>
                              {p === "Tasks" &&
                                alerts.some((t) => t.mod === "Tasks") && (
                                  <b>
                                    {
                                      alerts.filter((t) => t.mod === "Tasks")
                                        .length
                                    }
                                  </b>
                                )}
                            </button>
                          );
                        })}
                    </div>
                  )
                );
              })}
            </nav>
          </div>
          <div className="navbottom">
            {!db.member && (
              <button
                className={"navitem " + (view.page === "Teams" ? "active" : "")}
                title="Teams & Members"
                onClick={() => go("Teams")}
              >
                <UsersRound />
                <span>Teams &amp; Members</span>
              </button>
            )}
            {!db.member && (
              <button
                className={
                  "navitem adminNav " + (view.page === "Setup" ? "active" : "")
                }
                title="Admin Setup"
                onClick={() => go("Setup")}
              >
                <Settings />
                <span>Admin Setup</span>
              </button>
            )}
            <button
              className="navitem"
              onClick={() => {
                collapse(!collapsed);
                localStorage.setItem("compact", collapsed ? "no" : "yes");
              }}
              title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            >
              {collapsed ? <PanelLeftOpen /> : <PanelLeftClose />}
              <span>Collapse sidebar</span>
            </button>
          </div>
        </aside>
        <div className="stage">
          <header className="topbar">
            <IconButton
              label="Open navigation"
              className="mobileOnly"
              onClick={() => openMobile(true)}
            >
              <Menu />
            </IconButton>
            <div className="globalSearch">
              <Search size={19} />
              <input
                placeholder="Search across CRM"
                aria-label="Search across CRM"
                value={query}
                ref={search}
                onFocus={() => setMenu("search")}
                onChange={(e) => {
                  setMenu("search");
                  setQuery(e.target.value);
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && matches[0]) detail(matches[0].id);
                }}
              />
              {query ? (
                <IconButton label="Clear search" onClick={() => setQuery("")}>
                  <X />
                </IconButton>
              ) : (
                <kbd>Ctrl K</kbd>
              )}
              {menu === "search" && (
                <div className="pop left results">
                  <small>{query ? "Search results" : "Recent records"}</small>
                  {matches.map((r) => {
                    const Icon = icons[r.mod];
                    return (
                      <button key={r.id} onClick={() => detail(r.id)}>
                        <Icon />
                        <div>
                          <strong>{r.name}</strong>
                          <small>
                            {r.mod} · {info(r, list)}
                          </small>
                        </div>
                      </button>
                    );
                  })}
                  {!matches.length && <Empty text="No matching records" />}
                </div>
              )}
            </div>
            <div className="tools">
              <Create />
              <div className="vline" />
              <IconButton
                label="Calendar"
                className="desktop"
                onClick={() => go("Calendar")}
              >
                <CalendarDays />
              </IconButton>
              <Popup
                label="Notifications"
                id="alerts"
                trigger={
                  <>
                    <Bell />
                    {!!alerts.length && <i className="alertdot" />}
                  </>
                }
              >
                <strong className="poptitle">Due today & overdue</strong>
                {alerts.map((r) => (
                  <button key={r.id} onClick={() => detail(r.id)}>
                    <Clock />
                    <div>
                      <strong>{r.name}</strong>
                      <small>
                        {relative(r.date)} · {clock(r.time) || r.owner}
                      </small>
                    </div>
                  </button>
                ))}
                {!alerts.length && <small>No activities due</small>}
              </Popup>
              {!db.member && (
                <IconButton
                  label="Setup"
                  onClick={() => go("Setup")}
                  className="desktop"
                >
                  <Settings />
                </IconButton>
              )}
              <Popup
                label="My profile"
                id="profile"
                cls="profile"
                trigger={<Avatar name={me} size={35} primary />}
              >
                <strong className="poptitle">{me}</strong>
                <small>
                  {demo ? "Sample workspace" : "Live workspace"} · IST
                </small>
                <button onClick={switchSpace}>
                  <Database />
                  Use {demo ? "live records" : "sample data"}
                </button>
                {!db.member && (
                  <>
                    <button onClick={() => go("Setup")}>
                      <Settings />
                      Setup
                    </button>
                    <button onClick={() => go("Recycle Bin")}>
                      <History />
                      Recycle Bin
                    </button>
                  </>
                )}
                <button onClick={() => show({ kind: "help" })}>
                  <CircleHelp />
                  Getting started
                </button>
                <button onClick={app.refresh}>
                  <RefreshCw />
                  Refresh workspace
                </button>
                {auth.enabled && (
                  <>
                    <button
                      onClick={() => setAuth((x) => ({ ...x, changing: true }))}
                    >
                      <KeyRound />
                      Change password
                    </button>
                    <button onClick={signOut}>
                      <LogOut />
                      Sign out
                    </button>
                  </>
                )}
              </Popup>
            </div>
          </header>
          <main>
            {busy && <div className="saving" />}
            {error && (
              <div className="notice">
                {error}
                <button onClick={app.refresh}>Retry</button>
              </div>
            )}
            {db.member && (
              <div className="notice">
                {db.member.department || "Shared workspace"} ·{" "}
                {db.member.profile === db.member.department
                  ? ""
                  : db.member.profile + " · "}
                {db.member.scope === "All"
                  ? "All accessible records"
                  : db.member.scope === "Team"
                    ? "Team records"
                    : "Assigned to " + db.member.owner}
              </div>
            )}
            {!db.member && !!db.teams?.length && view.page === "Home" && (
              <div className="notice teamLinks">
                Shared with you{" "}
                {db.teams.map((t) => (
                  <button
                    key={t.key}
                    className="textbtn"
                    onClick={() => chooseSpace(t.demo, t.key)}
                  >
                    Open {t.org} · {t.demo ? "Demo" : "Live"}
                  </button>
                ))}
              </div>
            )}
            {view.page === "Home" ||
            (db.member &&
              (view.page === "Setup" ||
                view.page === "Teams" ||
                view.page === "Recycle Bin" ||
                modules.some((m) => m === view.page && !canRead(db, m)))) ? (
              <Home />
            ) : view.page === "Teams" ? (
              <Teams key={view.key} />
            ) : modules.some((m) => m === view.page) ? (
              <Records key={view.key} mod={view.page as Mod} />
            ) : (
              <Extra key={view.key} />
            )}
          </main>
        </div>
      </div>
      {current && <Drawer key={current.id} r={current} />}
      {modal && <Forms key={modal.kind + (modal.mod || "")} modal={modal} />}
      {auth.changing && (
        <Modal
          title="Change password"
          close={() => setAuth((x) => ({ ...x, changing: false }))}
        >
          <div className="body">
            <Login
              mode="change"
              done={() => {
                setAuth((x) => ({ ...x, changing: false }));
                toast("Password changed. Other devices are signed out.");
              }}
              cancel={() => setAuth((x) => ({ ...x, changing: false }))}
            />
          </div>
        </Modal>
      )}
      {message && (
        <div className="toast" role="status">
          <span>{message}</span>
          <IconButton label="Dismiss" onClick={() => toast("")}>
            <X />
          </IconButton>
        </div>
      )}
    </Context.Provider>
  );
}
