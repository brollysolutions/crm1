"use client";
// Walk-in enquiry form for a reception tablet or a QR code. Opened as
// /walk-in?key=<lead-capture key>; it clears itself after each enquiry.
import { useEffect, useState } from "react";
import { heardOptions } from "../intake";

type Info = { org: string; courses: { id: string; name: string }[] };
const blank = {
  name: "",
  phone: "",
  email: "",
  course: "",
  heard: "",
  message: "",
  company_website: "",
};

export default function WalkIn() {
  const [key, setKey] = useState(""),
    [info, setInfo] = useState<Info>(),
    [form, setForm] = useState(blank),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [thanks, setThanks] = useState("");

  useEffect(() => {
    const k = new URLSearchParams(window.location.search).get("key") || "";
    queueMicrotask(() => setKey(k));
    if (!k) return;
    fetch("/api/leads?key=" + encodeURIComponent(k), { cache: "no-store" })
      .then(async (r) => {
        const data = (await r.json()) as Info & { error?: string };
        if (!r.ok) throw Error(data.error || "This form link is not active.");
        setInfo(data);
      })
      .catch((e: Error) => setError(e.message));
  }, []);

  useEffect(() => {
    if (!thanks) return;
    const t = setTimeout(() => setThanks(""), 6000);
    return () => clearTimeout(t);
  }, [thanks]);

  const set = (k: keyof typeof blank, v: string) =>
    setForm((f) => ({ ...f, [k]: v }));
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      const r = await fetch("/api/leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...form, key }),
      });
      const data = (await r.json().catch(() => ({}))) as { error?: string };
      if (!r.ok) throw Error(data.error || "Could not send. Please retry.");
      setThanks(form.name.split(" ")[0]);
      setForm(blank);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="intakepage">
      <main className="intakecard">
        <img src="/digital-brolly.png" width={110} alt="Digital Brolly" />
        <h1>{info ? "Welcome to " + info.org : "Enquiry form"}</h1>
        {!key ? (
          <p className="intakeerror">
            This page needs a form link from the CRM administrator (Admin Setup
            → Lead capture).
          </p>
        ) : thanks ? (
          <div className="intakethanks" role="status">
            <h2>Thank you, {thanks}!</h2>
            <p>A counsellor will contact you shortly.</p>
            <button className="btn" onClick={() => setThanks("")}>
              New enquiry
            </button>
          </div>
        ) : (
          <form onSubmit={submit}>
            <p>Tell us how we can help. We will get back to you soon.</p>
            <label>
              Full name <em>*</em>
              <input
                required
                maxLength={120}
                autoComplete="name"
                value={form.name}
                onChange={(e) => set("name", e.target.value)}
              />
            </label>
            <label>
              Phone <em>*</em>
              <input
                required
                type="tel"
                maxLength={20}
                autoComplete="tel"
                value={form.phone}
                onChange={(e) => set("phone", e.target.value)}
              />
            </label>
            <label>
              Email
              <input
                type="email"
                maxLength={160}
                autoComplete="email"
                value={form.email}
                onChange={(e) => set("email", e.target.value)}
              />
            </label>
            <label>
              Course you are interested in
              <select
                value={form.course}
                onChange={(e) => set("course", e.target.value)}
              >
                <option value="">Not sure yet</option>
                {info?.courses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              How did you hear about us?
              <select
                value={form.heard}
                onChange={(e) => set("heard", e.target.value)}
              >
                <option value="">Choose one</option>
                {heardOptions.map((h) => (
                  <option key={h}>{h}</option>
                ))}
              </select>
            </label>
            <label>
              Anything else?
              <textarea
                maxLength={1000}
                rows={3}
                value={form.message}
                onChange={(e) => set("message", e.target.value)}
              />
            </label>
            {/* Hidden from people; automated form-fillers complete it. */}
            <input
              className="intakehoney"
              tabIndex={-1}
              autoComplete="off"
              aria-hidden="true"
              value={form.company_website}
              onChange={(e) => set("company_website", e.target.value)}
            />
            {error && (
              <p className="intakeerror" role="alert">
                {error}
              </p>
            )}
            <button className="btn primary" disabled={busy || !info}>
              {busy ? "Sending…" : "Send enquiry"}
            </button>
          </form>
        )}
      </main>
    </div>
  );
}
