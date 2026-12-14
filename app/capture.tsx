"use client";
// Admin Setup → Lead capture: keys for website forms and the walk-in page.
import { useState } from "react";
import { Copy, Plus, Trash2 } from "lucide-react";
import { useCRM, Empty, IconButton } from "./ui";
import { fmtDay } from "./model";
import { intakeSources } from "./intake";

const websiteSnippet = (origin: string, key: string) =>
  `<form action="${origin}/api/leads" method="POST">
  <input type="hidden" name="key" value="${key}">
  <!-- Optional: the page visitors see after sending -->
  <input type="hidden" name="redirect" value="https://your-website.com/thank-you">
  <input name="name" required placeholder="Full name">
  <input name="phone" type="tel" required placeholder="Phone">
  <input name="email" type="email" placeholder="Email">
  <input name="course" placeholder="Course you are interested in">
  <textarea name="message" placeholder="Message"></textarea>
  <!-- Spam trap: keep hidden and empty -->
  <input name="company_website" tabindex="-1" autocomplete="off" style="position:absolute;left:-9999px">
  <button type="submit">Send enquiry</button>
</form>`;

export function Capture() {
  const { db, run, toast, busy, demo } = useCRM();
  const keys = db.prefs.intake || [];
  const [name, setName] = useState(""),
    [source, setSource] = useState<string>(intakeSources[0]),
    [fresh, setFresh] = useState<{ key: string; source: string }>();
  const origin = typeof window === "undefined" ? "" : window.location.origin;
  const copy = (text: string, what: string) =>
    navigator.clipboard
      .writeText(text)
      .then(() => toast(what + " copied"))
      .catch(() => toast("Select the text and copy it manually."));

  const create = async () => {
    const secret = await run({
      type: "intake",
      data: { name: name.trim(), source },
    });
    if (secret?.startsWith("bl_")) {
      setFresh({ key: secret, source });
      setName("");
    }
  };

  return (
    <div className="stack">
      <p>
        Enquiries from your website and the reception walk-in form arrive here
        as leads, with their source set, and follow your assignment, duplicate
        and course-deal rules. Each form uses its own key; revoke a key to stop
        that form at once.
      </p>
      {demo && (
        <p className="bluehint">
          You are in the sample workspace. Switch to live records to collect
          real enquiries.
        </p>
      )}

      {fresh && (
        <div className="adminCard stack">
          <b>Copy this key now. It will not be shown again.</b>
          <code className="keybox">{fresh.key}</code>
          {fresh.source === "Walk-in" ? (
            <>
              <span>Walk-in form link (open on the reception tablet):</span>
              <code className="keybox">
                {origin}/walk-in?key={fresh.key}
              </code>
              <button
                className="btn"
                onClick={() =>
                  copy(origin + "/walk-in?key=" + fresh.key, "Walk-in link")
                }
              >
                <Copy />
                Copy walk-in link
              </button>
              <small>
                For a QR code, use an offline or trusted generator: the link
                contains the key.
              </small>
            </>
          ) : (
            <>
              <span>
                Add this form to your website (or post these fields as JSON to{" "}
                <code>{origin}/api/leads</code>). Fields: name, phone, email,
                course, message, city, utm_source, utm_medium, utm_campaign,
                page.
              </span>
              <pre className="keybox">{websiteSnippet(origin, fresh.key)}</pre>
              <button
                className="btn"
                onClick={() =>
                  copy(websiteSnippet(origin, fresh.key), "Website form")
                }
              >
                <Copy />
                Copy website form
              </button>
            </>
          )}
          <button className="textbtn" onClick={() => setFresh(undefined)}>
            I have saved it
          </button>
        </div>
      )}

      <div className="formgrid">
        <label>
          Key name
          <input
            value={name}
            maxLength={80}
            placeholder="Main website, Reception tablet…"
            onChange={(e) => setName(e.target.value)}
          />
        </label>
        <label>
          Lead source
          <select value={source} onChange={(e) => setSource(e.target.value)}>
            {intakeSources.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </label>
      </div>
      <button
        className="btn"
        disabled={busy || !name.trim()}
        onClick={() => void create()}
      >
        <Plus />
        Create key
      </button>

      <h3>Active keys</h3>
      {keys.map((k) => (
        <div key={k.id} className="rowbetween adminCard">
          <span>
            <b>{k.name}</b>
            <small>
              {" "}
              · {k.source} · created {fmtDay(k.created, true)}
            </small>
          </span>
          <IconButton
            label={"Revoke " + k.name}
            onClick={() => {
              if (fresh) setFresh(undefined);
              void run({ type: "intake", id: k.id, note: "revoke" });
            }}
          >
            <Trash2 />
          </IconButton>
        </div>
      ))}
      {!keys.length && <Empty text="No lead capture keys yet" />}
      <small>
        Keys cannot be shown again after creation. If one is lost, create a new
        key, update the form, then revoke the old one.
      </small>
    </div>
  );
}
