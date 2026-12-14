import { validateDirectory, type Employee } from "./directory";

// The capsule is installed through a private Worker binding, never in the build.
// The stable live scope and the authenticated account must both match.
export async function loadRoster(
  encoded: string | undefined,
  scope: string,
  email: string,
  group: string,
): Promise<Employee[] | undefined> {
  if (!encoded || group || !scope.endsWith(":live")) return;
  try {
    const bytes = Uint8Array.from(atob(encoded), (c) => c.charCodeAt(0));
    const stream = new Blob([bytes])
      .stream()
      .pipeThrough(new DecompressionStream("gzip"));
    const packet = (await new Response(stream).json()) as {
      scope: string;
      email: string;
      people: unknown;
    };
    if (
      packet.scope !== scope ||
      email.trim().toLowerCase() !== packet.email.toLowerCase()
    )
      return;
    return validateDirectory(packet.people);
  } catch {
    throw Error("The private directory import could not be validated.");
  }
}
