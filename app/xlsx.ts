// Minimal, dependency-free reader for the first worksheet of an .xlsx file.
// Returns rows of trimmed strings, like parseCSV. Dates become YYYY-MM-DD.

type Entry = { method: number; size: number; offset: number };

function readZip(buf: ArrayBuffer) {
  const v = new DataView(buf);
  let eocd = -1;
  for (
    let i = buf.byteLength - 22;
    i >= Math.max(0, buf.byteLength - 65557);
    i--
  )
    if (v.getUint32(i, true) === 0x06054b50) {
      eocd = i;
      break;
    }
  if (eocd < 0) throw Error("This file is not a valid .xlsx workbook.");
  const count = v.getUint16(eocd + 10, true);
  let p = v.getUint32(eocd + 16, true);
  const dec = new TextDecoder();
  const entries = new Map<string, Entry>();
  for (let n = 0; n < count; n++) {
    if (v.getUint32(p, true) !== 0x02014b50) break;
    const method = v.getUint16(p + 10, true);
    const size = v.getUint32(p + 20, true);
    const nameLen = v.getUint16(p + 28, true);
    const extra = v.getUint16(p + 30, true);
    const comment = v.getUint16(p + 32, true);
    const offset = v.getUint32(p + 42, true);
    const name = dec.decode(new Uint8Array(buf, p + 46, nameLen));
    entries.set(name.replace(/^\/+/, ""), { method, size, offset });
    p += 46 + nameLen + extra + comment;
  }
  return async (name: string) => {
    const e = entries.get(name);
    if (!e) return undefined;
    const local = e.offset;
    const start =
      local +
      30 +
      v.getUint16(local + 26, true) +
      v.getUint16(local + 28, true);
    const data = new Uint8Array(buf, start, e.size);
    if (e.method === 0) return dec.decode(data);
    if (e.method !== 8)
      throw Error("Unsupported compression in this workbook.");
    const stream = new Blob([data])
      .stream()
      .pipeThrough(new DecompressionStream("deflate-raw"));
    return new Response(stream).text();
  };
}

const xml = (s: string) =>
  new DOMParser().parseFromString(s, "application/xml");
const kids = (el: Element | Document, tag: string) =>
  Array.from(el.getElementsByTagNameNS("*", tag));
const text = (el: Element) =>
  kids(el, "t")
    .filter((t) => !t.closest("rPh"))
    .map((t) => t.textContent ?? "")
    .join("");

function colIndex(ref: string) {
  let n = 0;
  for (const ch of ref.replace(/\d+$/, "")) n = n * 26 + ch.charCodeAt(0) - 64;
  return n - 1;
}

function serialToDate(n: number) {
  const d = new Date(Math.round((n - 25569) * 86400000));
  return d.toISOString().slice(0, 10);
}

export async function parseXLSX(file: File): Promise<string[][]> {
  const read = readZip(await file.arrayBuffer());
  const wb = await read("xl/workbook.xml");
  if (!wb) throw Error("This file is not a valid .xlsx workbook.");

  // Locate the first worksheet through the workbook relationships.
  const firstSheet = kids(xml(wb), "sheet")[0];
  const rid =
    firstSheet?.getAttributeNS(
      "http://schemas.openxmlformats.org/officeDocument/2006/relationships",
      "id",
    ) ?? firstSheet?.getAttribute("r:id");
  let sheetPath = "xl/worksheets/sheet1.xml";
  const rels = await read("xl/_rels/workbook.xml.rels");
  if (rels && rid) {
    const target = kids(xml(rels), "Relationship")
      .find((r) => r.getAttribute("Id") === rid)
      ?.getAttribute("Target");
    if (target)
      sheetPath = target.startsWith("/")
        ? target.slice(1)
        : "xl/" + target.replace(/^\.\//, "");
  }
  const sheet = await read(sheetPath);
  if (!sheet) throw Error("The workbook has no readable worksheet.");

  const sst = await read("xl/sharedStrings.xml");
  const shared = sst ? kids(xml(sst), "si").map(text) : [];

  // Find which cell styles are date formats.
  const dateStyles = new Set<number>();
  const styles = await read("xl/styles.xml");
  if (styles) {
    const doc = xml(styles);
    const custom = new Map(
      kids(doc, "numFmt").map((f) => [
        Number(f.getAttribute("numFmtId")),
        f.getAttribute("formatCode") ?? "",
      ]),
    );
    const isDate = (id: number) =>
      (id >= 14 && id <= 22) ||
      (id >= 45 && id <= 47) ||
      /[dmy]/i.test((custom.get(id) ?? "").replace(/\[[^\]]*\]|"[^"]*"/g, ""));
    const xfs = kids(doc, "cellXfs")[0];
    if (xfs)
      kids(xfs, "xf").forEach((xf, i) => {
        if (isDate(Number(xf.getAttribute("numFmtId")))) dateStyles.add(i);
      });
  }

  const out: string[][] = [];
  for (const row of kids(xml(sheet), "row")) {
    const line: string[] = [];
    let next = 0;
    for (const c of kids(row, "c")) {
      const ref = c.getAttribute("r");
      const idx = ref ? colIndex(ref) : next;
      next = idx + 1;
      const type = c.getAttribute("t");
      const raw = kids(c, "v")[0]?.textContent ?? "";
      let value = raw;
      if (type === "s") value = shared[Number(raw)] ?? "";
      else if (type === "inlineStr") value = text(c);
      else if (type === "b") value = raw === "1" ? "TRUE" : "FALSE";
      else if (type === "e") value = "";
      else if (
        raw &&
        type !== "str" &&
        dateStyles.has(Number(c.getAttribute("s") ?? 0))
      )
        value = serialToDate(Number(raw));
      while (line.length < idx) line.push("");
      line[idx] = value.trim();
    }
    if (line.some(Boolean)) out.push(line);
  }
  return out;
}
