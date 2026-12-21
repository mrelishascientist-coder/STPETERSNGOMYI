// Small CSV helpers (no extra packages needed).

export function parseCSV(input) {
  const text = String(input || "").replace(/^\uFEFF/, "");
  const firstLine = text.split(/\r?\n/)[0] || "";
  const count = (ch) => firstLine.split(ch).length;
  const delim = count(";") > count(",") ? ";" : count("\t") > count(",") ? "\t" : ",";
  const rows = [];
  let row = [], cell = "", inQuotes = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') { cell += '"'; i++; } else inQuotes = false;
      } else cell += ch;
    } else if (ch === '"') inQuotes = true;
    else if (ch === delim) { row.push(cell); cell = ""; }
    else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      row.push(cell); cell = ""; rows.push(row); row = [];
    } else cell += ch;
  }
  if (cell !== "" || row.length) { row.push(cell); rows.push(row); }
  return rows.filter(r => r.some(c => String(c).trim() !== ""));
}

const squash = (s) => String(s || "").toLowerCase().replace(/[^a-z0-9]/g, "");

// aliases: { field: ["header spellings without spaces/symbols", ...] }
export function readTable(text, aliases) {
  const rows = parseCSV(text);
  if (rows.length < 2) return { records: [], missing: [], empty: true };
  const header = rows[0].map(squash);
  const index = {};
  Object.entries(aliases).forEach(([field, names]) => {
    const wanted = [squash(field), ...names.map(squash)];
    const found = header.findIndex(h => wanted.includes(h));
    if (found >= 0) index[field] = found;
  });
  const records = rows.slice(1).map(r => {
    const rec = {};
    Object.keys(aliases).forEach(f => { rec[f] = index[f] === undefined ? "" : String(r[index[f]] ?? "").trim(); });
    return rec;
  });
  return { records, index, empty: false };
}

export function downloadCSV(filename, text) {
  const blob = new Blob(["\uFEFF" + text], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = filename;
  document.body.appendChild(a); a.click(); a.remove();
  URL.revokeObjectURL(url);
}
