"use client";
import { useState } from "react";

const post = async (body: Record<string, string>) => {
  const res = await fetch("/api/auth", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = (await res.json().catch(() => ({}))) as {
    error?: string;
    mustChange?: boolean;
  };
  if (!res.ok) throw Error(data.error || "Sign-in failed. Please retry.");
  return data;
};

// Sign-in screen. mode "change" asks for a new password, either because the
// account must change it before first use or because the person chose to.
export function Login({
  forced = false,
  mode: initial = "login",
  done,
  cancel,
}: {
  forced?: boolean;
  mode?: "login" | "change";
  done: () => void;
  cancel?: () => void;
}) {
  const [mode, setMode] = useState(initial),
    [email, setEmail] = useState(""),
    [password, setPassword] = useState(""),
    [current, setCurrent] = useState(""),
    [next, setNext] = useState(""),
    [confirm, setConfirm] = useState(""),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [mustChange, setMustChange] = useState(forced);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      if (mode === "login") {
        const r = await post({ action: "login", email, password });
        if (r.mustChange) {
          setMustChange(true);
          setCurrent(password);
          setMode("change");
        } else done();
      } else {
        if (next !== confirm) throw Error("The new passwords do not match.");
        await post({ action: "change", current, next });
        done();
      }
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <form className="loginform" onSubmit={submit}>
      {mode === "login" ? (
        <>
          <p>Sign in with your work email.</p>
          <label>
            Email
            <input
              type="email"
              autoComplete="username"
              required
              autoFocus
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </label>
          <label>
            Password
            <input
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </label>
        </>
      ) : (
        <>
          <p>
            {mustChange
              ? "Choose a new password before you continue. Your current one was shared in a spreadsheet."
              : "Change your password. Other devices will be signed out."}
          </p>
          {!(mustChange && current) && (
            <label>
              Current password
              <input
                type="password"
                autoComplete="current-password"
                required
                value={current}
                onChange={(e) => setCurrent(e.target.value)}
              />
            </label>
          )}
          <label>
            New password (at least 8 characters)
            <input
              type="password"
              autoComplete="new-password"
              required
              minLength={8}
              autoFocus
              value={next}
              onChange={(e) => setNext(e.target.value)}
            />
          </label>
          <label>
            Confirm new password
            <input
              type="password"
              autoComplete="new-password"
              required
              minLength={8}
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
            />
          </label>
        </>
      )}
      {error && (
        <p className="loginerror" role="alert">
          {error}
        </p>
      )}
      <div className="inline">
        <button className="btn primary" disabled={busy}>
          {busy
            ? "Please wait…"
            : mode === "login"
              ? "Sign in"
              : "Save new password"}
        </button>
        {cancel && (
          <button type="button" className="btn" onClick={cancel}>
            Cancel
          </button>
        )}
      </div>
    </form>
  );
}
