import { z } from "zod";
import type { Member } from "./policy";
export const staffRoles = [
  "Founder / Admin",
  "Manager",
  "HR",
  "Employee",
] as const;
export const staffTeams = [
  "Digital Marketing",
  "Agency",
  "AI Development",
  "Sales",
  "HR",
  "Leadership",
] as const;
const value = z.string().trim().min(1).max(180);
export const employeeSchema = z
  .object({
    id: value,
    name: value,
    email: value.email(),
    username: z.string().trim().max(180),
    department: z.string().trim().max(180),
    team: z.enum(staffTeams),
    role: z.enum(staffRoles),
    managerId: z.string().trim().max(180),
  })
  .strict();
export type Employee = z.infer<typeof employeeSchema>;
const norm = (v: string) => v.trim().toLowerCase();
export function validateDirectory(input: unknown) {
  const parsed = z.array(employeeSchema).max(500).safeParse(input);
  if (!parsed.success)
    throw Error("Check the employee fields and email format.");
  const people = parsed.data;
  for (const field of ["id", "email", "username"] as const) {
    const values = people.map((p) => norm(p[field])).filter(Boolean);
    if (new Set(values).size !== values.length)
      throw Error(
        "Each employee must have a unique " +
          (field === "id" ? "ID" : field) +
          ".",
      );
  }
  const byId = new Map(people.map((p) => [p.id, p]));
  for (const person of people) {
    let at = person;
    const visited = new Set<string>();
    while (at.managerId) {
      if (visited.has(at.id))
        throw Error("This manager would create a reporting loop.");
      visited.add(at.id);
      const parent = byId.get(at.managerId);
      if (!parent) throw Error("Choose a manager in the directory.");
      at = parent;
    }
  }
  return people;
}
export function upsertEmployee(people: Employee[], data: unknown, id?: string) {
  const next = employeeSchema.safeParse(data);
  if (!next.success)
    throw Error("Enter a valid employee ID, name, team, role and email.");
  if (id && (next.data.id !== id || !people.some((p) => p.id === id)))
    throw Error("Employee IDs cannot be changed.");
  return validateDirectory(
    id
      ? people.map((p) => (p.id === id ? next.data : p))
      : [...people, next.data],
  );
}
export function memberIndex(person: Employee, members: Member[]) {
  const linked = members.findIndex((m) => m.employeeId === person.id);
  return linked >= 0
    ? linked
    : members.findIndex(
        (m) => !m.employeeId && norm(m.email) === norm(person.email),
      );
}
export function reports(people: Employee[], id: string) {
  return people.filter((p) => p.managerId === id);
}
