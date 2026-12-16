const STANDARD = [
  "date",
  "kind",
  "category",
  "type",
  "member",
  "amount",
  "notes",
];
const LEGACY = [
  "category",
  "type",
  "assigned to",
  "monthly amount (inr)",
  "remarks",
];
const UUID = /^[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/i;
const MONTH = /^(?:19\d{2}|[2-9]\d{3})-(?:0[1-9]|1[0-2])$/;
const FORMULA = /^(?:[\t\r\n]|\s*[+=@＝＋＠－-])/;
export const MAX_CSV_BYTES = 5 * 1024 * 1024;
const MAX_COLUMNS = 64;
const MAX_ROWS = 2000;

function parseRows(text) {
  if (typeof text !== "string" || !text.trim())
    throw Error("Choose a nonempty CSV file.");
  if (
    text.length > MAX_CSV_BYTES ||
    new TextEncoder().encode(text).length > MAX_CSV_BYTES
  )
    throw Error("CSV files must be 5 MiB or smaller.");
  const input = text.replace(/^\uFEFF/, "");
  let field = "",
    fields = [],
    quoted = false,
    closed = false,
    line = 1,
    start = 1;
  const rows = [];
  function finish() {
    fields.push(field);
    if (fields.some((value) => value.trim()))
      rows.push({ line: start, fields });
    fields = [];
    field = "";
    closed = false;
    if (rows.length > MAX_ROWS + 1)
      throw Error("Import up to 2,000 records per file.");
  }
  for (let i = 0; i < input.length; i++) {
    const c = input[i];
    if (quoted) {
      if (c === '"' && input[i + 1] === '"') {
        field += '"';
        i++;
      } else if (c === '"') {
        quoted = false;
        closed = true;
      } else if (c === "\r" || c === "\n") {
        if (c === "\r" && input[i + 1] === "\n") i++;
        field += "\n";
        line++;
      } else field += c;
      continue;
    }
    if (c === ",") {
      if (fields.length >= MAX_COLUMNS - 1)
        throw Error(`Line ${line}: use up to ${MAX_COLUMNS} columns.`);
      fields.push(field);
      field = "";
      closed = false;
      continue;
    }
    if (c === "\r" || c === "\n") {
      if (c === "\r" && input[i + 1] === "\n") i++;
      finish();
      line++;
      start = line;
      continue;
    }
    if (c === '"' && !field && !closed) {
      quoted = true;
      continue;
    }
    if (closed || c === '"')
      throw Error(
        `Line ${line}: a quoted field must end before a comma or line break.`,
      );
    field += c;
  }
  if (quoted)
    throw Error(
      `Line ${start}: an opening quote is missing its closing quote.`,
    );
  finish();
  return rows;
}

function protect(value) {
  const s = String(value ?? "");
  return FORMULA.test(s) || s.startsWith("'") ? "'" + s : s;
}
function unprotect(s) {
  return s.startsWith("'") && (FORMULA.test(s.slice(1)) || s.startsWith("''"))
    ? s.slice(1)
    : s;
}
function csvCell(value) {
  return '"' + protect(value).replaceAll('"', '""') + '"';
}
const dateISO = (value) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || value < "1900-01-01") return false;
  const parsed = new Date(value + "T00:00:00.000Z");
  return (
    Number.isFinite(+parsed) && parsed.toISOString().slice(0, 10) === value
  );
};
function parseAmount(value) {
  const s = value
    .trim()
    .replace(/^(?:₹|INR\s+)/i, "")
    .trim();
  if (
    !/^(?:\d+|\d{1,3}(?:,\d{3})+|\d{1,2}(?:,\d{2})*,\d{3})(?:\.\d{1,2})?$/.test(
      s,
    )
  ) {
    throw Error(
      "Amount must be a nonnegative number with at most two decimal places.",
    );
  }
  const amount = Number(s.replaceAll(",", ""));
  if (amount > 999999999.99) throw Error("Amount cannot exceed 999999999.99.");
  return amount;
}
function memberFor(name, id, members) {
  if (id) {
    if (!UUID.test(id)) throw Error("Member_id must be a UUID when provided.");
    const matching = members.find(
      (m) => String(m.id).toLowerCase() === id.toLowerCase(),
    );
    if (!matching)
      throw Error(
        "Member_id is outside this workspace. Clear that column to match by member name.",
      );
    return matching.id;
  }
  if (!name || name.toLowerCase() === "shared") return null;
  if (name.length > 160 || [...name].length > 80)
    throw Error("Member names must have at most 80 characters.");
  const matches = members.filter(
    (m) => String(m.name).trim().toLowerCase() === name.toLowerCase(),
  );
  if (!matches.length)
    throw Error(
      `Unknown member “${name}”. Add this member to the family or correct the name.`,
    );
  if (matches.length > 1)
    throw Error(
      `More than one member is named “${name}”. Specify member_id to identify the person.`,
    );
  return matches[0].id;
}
async function stableId(content) {
  const bytes = new Uint8Array(
    await crypto.subtle.digest("SHA-256", new TextEncoder().encode(content)),
  );
  bytes[6] = (bytes[6] & 15) | 128;
  bytes[8] = (bytes[8] & 63) | 128;
  const hex = Array.from(bytes.slice(0, 16), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
  return [
    hex.slice(0, 8),
    hex.slice(8, 12),
    hex.slice(12, 16),
    hex.slice(16, 20),
    hex.slice(20),
  ].join("-");
}

/** Parse and validate the complete file before returning its import preview. */
export async function parseImport(text, members, month, visibleRows = []) {
  const history = new Map(visibleRows.map(row => [row.id, row]));
  const [header, ...rows] = parseRows(text);
  if (!header || !rows.length)
    throw Error("Include a header row and at least one data row.");
  const columns = header.fields.map((s) => s.trim().toLowerCase());
  if (columns.some((c) => !c) || new Set(columns).size !== columns.length)
    throw Error("Each CSV column needs a distinct, nonempty header.");
  const legacy = LEGACY.every((c) => columns.includes(c));
  if (!legacy) {
    const missing = STANDARD.filter(
      (c) => !columns.includes(c) && c !== "notes",
    );
    if (missing.length)
      throw Error(
        "Missing CSV columns: " +
          missing.join(", ") +
          ". Download the sample CSV for the expected format.",
      );
  } else if (!MONTH.test(month ?? ""))
    throw Error("Choose a budget month for this legacy Budget-Panda file.");
  const result = [],
    seenIds = new Set(),
    repeats = new Map(),
    errors = [];
  // The family scope keeps identical Shared sample rows independent between families.
  const scope =
    members.find((m) => m.family_id)?.family_id ||
    members
      .map((m) => m.id)
      .sort()
      .join("|");
  for (const row of rows) {
    try {
      if (row.fields.length !== columns.length)
        throw Error(
          `Expected ${columns.length} columns but found ${row.fields.length}. Put fields containing commas in double quotes.`,
        );
      const value = (key) => unprotect(row.fields[columns.indexOf(key)] ?? "");
      const kind = legacy ? "plan" : value("kind").trim().toLowerCase();
      if (!["income", "plan", "expense"].includes(kind))
        throw Error("Kind must be income, plan or expense.");
      const date = legacy ? month + "-01" : value("date").trim();
      if (!dateISO(date))
        throw Error(
          "Use a real date in YYYY-MM-DD format, from year 1900 onward.",
        );
      const category = value("category").trim(),
        type = value("type").trim();
      if (
        !category ||
        !type ||
        category.length > 200 ||
        type.length > 200 ||
        [...category].length > 100 ||
        [...type].length > 100
      )
        throw Error("Category and type must each have 1–100 characters.");
      const recordId = value("id").trim().toLowerCase();
      const payerId = value("member_id").trim().toLowerCase();
      const existing = history.get(recordId);
      const historical = payerId && existing?.member_id === payerId && !members.some(m => m.id === payerId);
      const member_id = historical ? payerId : memberFor(
        value(legacy ? "assigned to" : "member").trim(), payerId, members,
      );
      if (!member_id && kind !== "plan")
        throw Error(
          "Choose the payer for an expense or the member for income. Set is_shared to true for a household expense.",
        );
      const amount = parseAmount(
        value(legacy ? "monthly amount (inr)" : "amount"),
      );
      const notes = value(legacy ? "remarks" : "notes");
      if (notes.length > 4000 || [...notes].length > 2000)
        throw Error("Notes exceed 2,000 characters.");
      if ([category, type, notes].some((v) => v.includes("\0")))
        throw Error("Text contains an unsupported null character.");
      const sharing = value("is_shared").trim().toLowerCase();
      if(!["","true","false"].includes(sharing) || (sharing==="true" && kind!=="expense"))
        throw Error("Use true or false for is_shared. Only an expense can be shared.");
      const record = { date, kind, category, type, member_id, amount, notes, ...(sharing==="true" ? {is_shared:true} : {}) };
      if (historical && Object.entries({...record, is_shared:!!record.is_shared}).some(([key, val]) => {
        if (key === "amount") return Number(existing.amount) !== val;
        if (key === "is_shared") return Boolean(existing.is_shared) !== val;
        return existing[key] !== val;
      })) throw Error("The historical entry has changed. Only an exact copy may be reimported.");
      let id = recordId;
      if (id && !UUID.test(id)) throw Error("ID must be a UUID or left empty.");
      if (!id) {
        const signature = JSON.stringify([scope, record]);
        const sequence = repeats.get(signature) || 0;
        repeats.set(signature, sequence + 1);
        id = await stableId(signature + "#" + sequence);
      }
      if (seenIds.has(id))
        throw Error("This record ID also appears earlier in the file.");
      seenIds.add(id);
      result.push({ id, ...record });
    } catch (error) {
      errors.push(`Line ${row.line}: ${error.message}`);
    }
  }
  if (errors.length)
    throw Error(
      errors.slice(0, 8).join("\n") +
        (errors.length > 8
          ? `\n… plus ${errors.length - 8} more invalid rows.`
          : ""),
    );
  return result;
}
export function csvText(rows, members) {
  const names = new Map(members.map((m) => [m.id, m.name]));
  const header = [
    "date",
    "kind",
    "category",
    "type",
    "member",
    "amount",
    "notes",
    "id",
    "member_id",
    "is_shared",
  ];
  const output = rows.map((r) => [
    r.date,
    r.kind,
    r.category,
    r.type,
    r.member_id ? names.get(r.member_id) || "Other member" : "Shared",
    Number(r.amount).toFixed(2),
    r.notes,
    r.id,
    r.member_id,
    r.is_shared ? "true" : "",
  ]);
  return (
    "\uFEFF" +
    [header, ...output].map((row) => row.map(csvCell).join(",")).join("\r\n") +
    "\r\n"
  );
}
function download(blob, filename) {
  const url = URL.createObjectURL(blob),
    link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export function exportCSV(rows, members, filename = "budget-panda-records.csv") {
  download(
    new Blob([csvText(rows, members)], { type: "text/csv;charset=utf-8" }),
    filename,
  );
}
export function downloadSample(month, member, isMaster = true) {
  if (!MONTH.test(month)) throw Error("Select a valid month for the sample.");
  const rows = [
    ...(isMaster
      ? [
          {
            kind: "income",
            category: "Salary",
            type: "Salary",
            member_id: member.id,
            amount: 45000,
            notes: "Monthly take-home income",
          },
          {
            kind: "plan",
            category: "Groceries",
            type: "Family Expense",
            member_id: null,
            amount: 8500,
            notes: "Household grocery allocation",
          },
        ]
      : []),
    {
      kind: "expense",
      category: "Groceries",
      type: "Family Expense",
      member_id: member.id,
      amount: 350,
      notes: "Vegetables and rice",
    },
  ].map((r) => ({ ...r, date: month + "-01" }));
  exportCSV(rows, [member], "budget-panda-sample-" + month + ".csv");
}

const PALETTE = {
  ink: "#2a2536",
  accent: "#6749bb",
  subtle: "#615d6d",
  line: "#dfdce8",
  pale: "#f3f1f8",
};
function inr(amount) {
  return Number(amount).toLocaleString("en-IN", {
    minimumFractionDigits: Number.isInteger(
      Math.round(Number(amount) * 100) / 100,
    )
      ? 0
      : 2,
    maximumFractionDigits: 2,
  });
}
function monthName(month) {
  return new Intl.DateTimeFormat("en-IN", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(month + "-01T00:00:00Z"));
}
/** Produce an actual multi-page PDF. Non-Latin names use the browser's script-aware text renderer. */
export function reportGroups(records, members) {
  const byId = new Map(members.map(m => [m.id, {name:m.name, rows:[]}]));
  const historical = {name:"Former members", rows:[]};
  const shared = {name:"Shared", rows:[]};
  for (const record of records) {
    const group = record.is_shared || !record.member_id ? shared : byId.get(record.member_id) || historical;
    group.rows.push(record);
  }
  return [...byId.values(), ...[historical, shared].filter(group => group.rows.length)];
}

export async function buildPDF({ family, month, rows, members, memberView = false }) {
  if (!MONTH.test(month)) throw Error("Select a valid month for the report.");
  const { jsPDF } = await import("jspdf");
  const pdf = new jsPDF({
    unit: "mm",
    format: "a4",
    compress: true,
    putOnlyUsedFonts: true,
  });
  const title = typeof family === "string" ? family : family?.name || "Family";
  const period = monthName(month),
    records = rows
      .filter((r) => r.date.startsWith(month + "-"))
      .sort(
        (a, b) =>
          a.date.localeCompare(b.date) ||
          String(a.id).localeCompare(String(b.id)),
      );
  const names = new Map(members.map((m) => [m.id, m.name]));
  const nameFor = (row) =>
    (row.is_shared ? "Shared / " : "") + (row.member_id ? names.get(row.member_id) || (memberView ? "Other member" : "Former member") : "Shared");
  const groupSum = (list) =>
    list.reduce((a, r) => a + Math.round(Number(r.amount) * 100), 0) / 100;
  const total = (kind) => groupSum(records.filter((r) => r.kind === kind));
  pdf.setProperties({
    title: title + " | " + period + " finance report",
    subject: "Monthly family budget and spending",
    author: "Budget-Panda",
  });
  let y = 0,
    canvas;
  function font(size, bold = false) {
    pdf.setFont("helvetica", bold ? "bold" : "normal");
    pdf.setFontSize(size);
  }
  function context(size, bold) {
    if (typeof document === "undefined") return null;
    canvas ||= document.createElement("canvas");
    const ctx = canvas.getContext("2d");
    ctx.font = (bold ? "600 " : "400 ") + size * 3 + "px Arial, sans-serif";
    return ctx;
  }
  function measure(value, size, bold = false) {
    font(size, bold);
    if (/[^\x20-\x7e\xa0-\xff]/.test(value)) {
      const ctx = context(size, bold);
      if (ctx) return ((ctx.measureText(value).width / 3) * 25.4) / 72;
    }
    return pdf.getTextWidth(value);
  }
  function text(value, x, baseline, size = 9, style = {}) {
    value = String(value);
    const { bold = false, color = PALETTE.ink, align = "left" } = style;
    font(size, bold);
    pdf.setTextColor(color);
    const ctx = /[^\x20-\x7e\xa0-\xff]/.test(value) && context(size, bold);
    if (!ctx) {
      pdf.text(value, x, baseline, { align });
      return;
    }
    const w = Math.max(1, Math.ceil(ctx.measureText(value).width) + 4),
      h = Math.ceil(size * 5);
    canvas.width = w;
    canvas.height = h;
    const cx = context(size, bold);
    cx.textBaseline = "alphabetic";
    cx.fillStyle = color;
    const base = Math.ceil(size * 3.55);
    cx.fillText(value, 1, base);
    const scale = 25.4 / (72 * 3);
    pdf.addImage(
      canvas.toDataURL("image/png"),
      "PNG",
      x - (align === "right" ? w * scale : 0),
      baseline - base * scale,
      w * scale,
      h * scale,
      undefined,
      "FAST",
    );
  }
  function lines(input, maxWidth, size, bold = false) {
    const all = [];
    for (const para of String(input ?? "")
      .replaceAll("\r", "")
      .split("\n")) {
      const words = para.split(/\s+/).filter(Boolean);
      let line = "";
      for (const word of words) {
        const candidate = line ? line + " " + word : word;
        if (measure(candidate, size, bold) <= maxWidth) {
          line = candidate;
          continue;
        }
        if (line) all.push(line);
        line = "";
        for (const letter of word) {
          if (line && measure(line + letter, size, bold) > maxWidth) {
            all.push(line);
            line = "";
          }
          line += letter;
        }
      }
      all.push(line);
    }
    return all;
  }
  function rule(at) {
    pdf.setDrawColor(PALETTE.line);
    pdf.setLineWidth(0.25);
    pdf.line(16, at, 194, at);
  }
  function pageHeader() {
    pdf.setFillColor(PALETTE.accent);
    pdf.rect(0, 0, 210, 2.1, "F");
    text("Budget-Panda", 16, 14, 14, { bold: true, color: PALETTE.accent });
    text(period, 194, 14, 9, { align: "right", color: PALETTE.subtle });
    rule(19);
    y = 28;
  }
  function newPage() {
    pdf.addPage();
    pageHeader();
  }
  function ensure(mm) {
    if (y + mm > 279) newPage();
  }
  function section(value) {
    ensure(21);
    text(value, 16, y, 13, { bold: true });
    y += 5;
  }
  pageHeader();
  text("Monthly finance report", 16, y + 3, 22, { bold: true });
  y += 11;
  for (const line of lines(title, 176, 12)) {
    ensure(6);
    text(line, 16, y, 12, { color: PALETTE.subtle });
    y += 5.5;
  }
  y += 3;
  if (memberView) {
    text("Member view includes your entries and shared household entries.", 16, y, 10, {color:PALETTE.subtle});
    y += 7;
  }
  const cards = [
    ["Income", total("income")],
    ["Planned", total("plan")],
    ["Spent", total("expense")],
  ];
  ensure(29);
  cards.forEach(([label, amount], i) => {
    const x = 16 + i * 60.5;
    pdf.setFillColor(i === 0 ? "#eae4f8" : PALETTE.pale);
    pdf.roundedRect(x, y, 56.5, 24, 2, 2, "F");
    text(label, x + 4, y + 7, 9, { color: PALETTE.subtle });
    let digits = 14;
    const display = "INR " + inr(amount);
    while (digits > 8 && measure(display, digits, true) > 49) digits--;
    text(display, x + 4, y + 17, digits, { bold: true });
  });
  y += 31;
  text(
    "Unallocated income: INR " + inr(total("income") - total("plan")),
    16,
    y,
    9,
  );
  text(
    "Plan less spending: INR " + inr(total("plan") - total("expense")),
    194,
    y,
    9,
    { align: "right" },
  );
  y += 11;
  function tableHeader(cols) {
    pdf.setFillColor(PALETTE.pale);
    pdf.rect(16, y, 178, 7, "F");
    for (const c of cols)
      text(c.label, c.x, y + 4.8, 8, {
        bold: true,
        color: PALETTE.subtle,
        align: c.align,
      });
    y += 7;
  }
  const memberCols = [
    { label: "Member", x: 18 },
    { label: "Income", x: 113, align: "right" },
    { label: "Planned", x: 152, align: "right" },
    { label: "Spent", x: 192, align: "right" },
  ];
  section("Recorded amounts by member");
  tableHeader(memberCols);
  const groups = reportGroups(records, members);
  for (const g of groups) {
    const nameLines = lines(g.name, 72, 9);
    if (y + Math.max(8, nameLines.length * 4 + 4) > 278) {
      newPage();
      section("Recorded amounts by member (continued)");
      tableHeader(memberCols);
    }
    nameLines.forEach((line, i) => text(line, 18, y + 5 + i * 4, 9));
    ["income", "plan", "expense"].forEach((k, i) =>
      text(
        inr(groupSum(g.rows.filter((r) => r.kind === k))),
        memberCols[i + 1].x,
        y + 5,
        9,
        { align: "right" },
      ),
    );
    y += Math.max(8, nameLines.length * 4 + 4);
    rule(y);
  }
  y += 10;
  const detailCols = [
    { label: "Date", x: 18 },
    { label: "Category / details", x: 42 },
    { label: "Member", x: 127 },
    { label: "INR", x: 192, align: "right" },
  ];
  for (const [kind, label] of [
    ["income", "Income"],
    ["plan", "Budget allocations"],
    ["expense", "Expense tracker"],
  ]) {
    const selected = records.filter((r) => r.kind === kind);
    if (!selected.length) continue;
    ensure(26);
    section(label);
    tableHeader(detailCols);
    function continueTable() {
      newPage();
      section(label + " (continued)");
      tableHeader(detailCols);
    }
    for (const row of selected) {
      const mainLines = [
        ...lines(row.category, 82, 9, true).map((line) => ({
          line,
          size: 9,
          bold: true,
          color: PALETTE.ink,
        })),
        ...lines(row.type, 82, 8).map((line) => ({
          line,
          size: 8,
          color: PALETTE.subtle,
        })),
        ...(row.notes
          ? lines(row.notes, 82, 8).map((line) => ({
              line,
              size: 8,
              color: PALETTE.subtle,
            }))
          : []),
      ];
      const memberLines = lines(nameFor(row), 37, 8);
      let i = 0;
      while (i < Math.max(mainLines.length, memberLines.length)) {
        if (y + 10 > 279) continueTable();
        const count = Math.min(
          Math.max(mainLines.length, memberLines.length) - i,
          Math.floor((277 - y - 3) / 4.2),
        );
        for (let k = 0; k < count; k++) {
          const idx = i + k,
            at = y + 4.5 + 4.2 * k,
            line = mainLines[idx];
          if (idx === 0) {
            text(row.date, 18, at, 8);
            text(inr(row.amount), 192, at, 9, { align: "right", bold: true });
          }
          if (line) text(line.line, 42, at, line.size, line);
          if (memberLines[idx]) text(memberLines[idx], 127, at, 8);
        }
        y += count * 4.2 + 3;
        i += count;
      }
      rule(y);
    }
    y += 9;
  }
  if (!records.length) {
    ensure(13);
    text("No records for this month.", 16, y, 10, { color: PALETTE.subtle });
  }
  const pages = pdf.getNumberOfPages();
  for (let page = 1; page <= pages; page++) {
    pdf.setPage(page);
    rule(283);
    text("All amounts in Indian rupees (INR)", 16, 289, 8, {
      color: PALETTE.subtle,
    });
    text(page + " / " + pages, 194, 289, 8, {
      align: "right",
      color: PALETTE.subtle,
    });
  }
  return pdf;
}
export async function downloadPDF(options) {
  const pdf = await buildPDF(options);
  pdf.save("hearth-finance-report-" + options.month + ".pdf");
}
