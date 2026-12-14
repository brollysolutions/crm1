// Lead intake: turns a website or walk-in form submission into lead fields.
// Everything a visitor sends is untrusted: values are trimmed, length-limited
// and validated; anything unrecognised goes into the description as text.
import { type Row, lower } from "./model";

export type IntakeKey = {
  id: string;
  name: string;
  source: string;
  hash: string;
  created: string;
  enabled: boolean;
};
export const intakeSources = ["Website", "Walk-in"] as const;
export const heardOptions = [
  "Friend or family",
  "Google search",
  "Instagram",
  "Facebook",
  "YouTube",
  "WhatsApp",
  "Passing by",
  "Other",
];

// A filled-in hidden field means an automated form-filler, not a person.
export class Spam extends Error {}

const text = (v: unknown, max: number) =>
  typeof v === "string" || typeof v === "number"
    ? String(v).replace(/\s+/g, " ").trim().slice(0, max)
    : "";

// Courses a visitor may choose: published batches still taking students.
export const openCourses = (rows: Row[]) =>
  rows
    .filter(
      (r) =>
        r.mod === "Courses" &&
        !r.deleted &&
        !["Completed", "Inactive"].includes(r.state),
    )
    .sort((a, b) => a.name.localeCompare(b.name));

export function intakeLead(
  body: Record<string, unknown>,
  courses: Row[],
  source: string,
): Partial<Row> {
  if (text(body.company_website, 200) || text(body.website_url, 200))
    throw new Spam();
  const name = text(body.name, 120);
  if (!name) throw Error("Please enter your name.");
  const phone = text(body.phone, 20);
  if (phone && !/^\+?[0-9 ()-]{7,20}$/.test(phone))
    throw Error("Please enter a valid phone number.");
  if (phone && phone.replace(/\D/g, "").length < 7)
    throw Error("Please enter a valid phone number.");
  const email = lower(text(body.email, 160));
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
    throw Error("Please enter a valid email address.");
  if (!phone && !email) throw Error("Please enter a phone number or email.");
  const wanted = text(body.course, 200);
  const course = wanted
    ? courses.find((c) => c.id === wanted || lower(c.name) === lower(wanted))
    : undefined;
  const lines = [
    text(body.message, 1000),
    wanted && !course ? "Course asked about: " + wanted : "",
    text(body.heard, 60) ? "Heard about us via: " + text(body.heard, 60) : "",
    text(body.utm_source, 100)
      ? "UTM source: " + text(body.utm_source, 100)
      : "",
    text(body.utm_medium, 100)
      ? "UTM medium: " + text(body.utm_medium, 100)
      : "",
    text(body.utm_campaign, 100)
      ? "UTM campaign: " + text(body.utm_campaign, 100)
      : "",
    text(body.page, 300) ? "Form page: " + text(body.page, 300) : "",
  ].filter(Boolean);
  const city = text(body.city, 80);
  return {
    name,
    source,
    ...(phone ? { phone } : {}),
    ...(email ? { email } : {}),
    ...(course ? { course: course.id } : {}),
    ...(city ? { location: city } : {}),
    ...(lines.length ? { description: lines.join("\n").slice(0, 4000) } : {}),
  };
}
