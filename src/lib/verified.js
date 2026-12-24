// Verifiable finance documents: each printout is registered with the school and carries a QR code.
import qrcode from "qrcode-generator";
import { supabase, SCHOOL_ID } from "./supabase";
import { esc, printHTML, SCHOOL_NAME } from "./print";
import { longDate } from "./document";

const newRef = () => `FD-${new Date().getFullYear()}-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;

async function sha256(text) {
  const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(bytes)].map(b => b.toString(16).padStart(2, "0")).join("");
}

function qrSvg(text) {
  const qr = qrcode(0, "M");
  qr.addData(text);
  qr.make();
  return qr.createSvgTag({ scalable: true, margin: 0 });
}

const CSS = `@page{size:A4;margin:12mm 12mm 18mm}
*{box-sizing:border-box;-webkit-print-color-adjust:exact;print-color-adjust:exact}
body{margin:0;font:11.5px/1.45 Georgia,"Times New Roman",serif;color:#16202e}
.wm{position:fixed;inset:0;display:flex;align-items:center;justify-content:center;transform:rotate(-32deg);font:700 96px Georgia,serif;letter-spacing:.08em;color:rgba(18,58,107,.05);white-space:nowrap;z-index:-1}
header{display:flex;align-items:center;gap:14px;padding-bottom:10px;border-bottom:3px double #123a6b}
.crest{flex:none;width:58px;height:58px;border-radius:50%;background:#123a6b;border:3px solid #b8892b;box-shadow:0 0 0 2px #123a6b;color:#fff;font:700 16px Arial,sans-serif;display:flex;align-items:center;justify-content:center}
.head{flex:1}
.office{font:600 10px Arial,sans-serif;letter-spacing:.28em;text-transform:uppercase;color:#7a5a14}
h1{margin:2px 0 0;font-size:19px;letter-spacing:.04em;text-transform:uppercase;color:#123a6b}
.refbox{text-align:right;font:10px Arial,sans-serif;color:#4a586b}
.refbox b{display:block;font-size:12px;color:#123a6b}
h2{margin:14px 0 4px;text-align:center;font-size:15px;letter-spacing:.18em;text-transform:uppercase}
.badge{display:block;width:max-content;margin:0 auto 12px;padding:3px 14px;border-radius:99px;font:700 9.5px Arial,sans-serif;letter-spacing:.12em;text-transform:uppercase}
.official{background:#e7f3ea;color:#1d6b35;border:1px solid #1d6b35}
.copy{background:#fff3df;color:#9a5b00;border:1px solid #9a5b00}
.info{display:grid;grid-template-columns:1fr 1fr;gap:0 24px;margin-bottom:10px}
.info div{display:flex;justify-content:space-between;gap:10px;padding:4px 0;border-bottom:1px dotted #8a97a8}
.info span{font:600 9px Arial,sans-serif;letter-spacing:.08em;text-transform:uppercase;color:#5b6b80}
.info b{text-align:right}
table{width:100%;border-collapse:collapse}
thead{display:table-header-group}
th{background:#123a6b;color:#fff;font:600 9.5px Arial,sans-serif;letter-spacing:.06em;text-transform:uppercase;padding:6px 7px;text-align:left}
td{padding:5px 7px;border-bottom:1px solid #d3dae4;vertical-align:top}
tbody tr:nth-child(even){background:#f3f6fa}
tr{break-inside:avoid}
.r{text-align:right;white-space:nowrap}
.totals{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin:14px 0 6px;break-inside:avoid}
.totals div{border:1px solid #123a6b;border-top:4px solid #b8892b;padding:7px;text-align:center}
.totals small{display:block;font:600 9px Arial,sans-serif;letter-spacing:.08em;text-transform:uppercase;color:#5b6b80}
.totals strong{font-size:15px;color:#123a6b}
.note{font-size:10.5px;color:#4a586b;margin:6px 0}
.bottom{display:grid;grid-template-columns:34mm 1fr 1fr;gap:14px;align-items:end;margin-top:22px;break-inside:avoid}
.qr{text-align:center;font:9px Arial,sans-serif;color:#4a586b}
.qr svg{width:30mm;height:30mm;display:block;margin:0 auto 3px}
.stamp{width:30mm;height:30mm;border:1.5px dashed #8a97a8;border-radius:50%;display:flex;align-items:center;justify-content:center;font:9px Arial,sans-serif;text-align:center;color:#8a97a8;margin:0 auto}
.sigs{display:grid;gap:24px}
.sigs div{border-top:1px solid #16202e;padding-top:3px;text-align:center;font:600 9.5px Arial,sans-serif;text-transform:uppercase;letter-spacing:.06em}
tfoot{display:table-footer-group}
.run{border-top:1px solid #b8892b;padding:4px 0 0;text-align:center;font:8.5px Arial,sans-serif;color:#5b6b80;background:#fff}
td.run{border-bottom:0}
.signlist td{height:11mm;vertical-align:bottom}
.signlist th:last-child,.signlist td:last-child{width:45mm}
.signlist td:last-child:not(.run){border-bottom:1px solid #16202e;border-left:1px solid #d3dae4}
div.run{margin-top:14px}`;

// Registers the document with the school, then opens the print window.
// Returns an error message, or null when it printed.
export async function issueDocument({
  docType, title, office = "Office of Finance", details = [], head, rows, alignRight = [],
  totals = [], note = "", signers = ["Accounts clerk", "Principal"], official, student = null, issuedBy = ""
}) {
  const ref = newRef();
  const checksum = await sha256(JSON.stringify({ title, details, head, rows, totals, note }));
  const { error } = await supabase.from("document_issues").insert({
    ref, school_id: SCHOOL_ID, doc_type: docType, title, official,
    student_id: student?.id || null, student_name: student?.full_name || null, admission_number: student?.admission_number || null,
    records: rows.length, summary: totals, checksum
  });
  if (error) return `The document was not printed because it could not be registered: ${error.message}`;

  const url = `${window.location.origin}/?verify=${encodeURIComponent(ref)}`;
  // Printouts are filed as hard copies, so students sign them: one line each on lists
  // of students, or a signature line on a student's own document.
  const isList = Boolean(head?.includes("Student"));
  const signLines = isList ? signers : [...signers.filter(s => s !== "Parent / student"), "Student signature"];
  const columns = isList ? [...head, "Student signature"] : head;
  const bodyRows = isList ? rows.map(r => [...r, ""]) : rows;

  const cell = (c, i, tag) => `<${tag}${alignRight.includes(i) ? ' class="r"' : ""}>${esc(c)}</${tag}>`;
  const row = (cells, tag) => `<tr>${cells.map((c, i) => cell(c, i, tag)).join("")}</tr>`;

  const runLine = `${esc(SCHOOL_NAME)} | ${esc(ref)} | Checksum ${checksum.slice(0, 16).toUpperCase()} | ${issuedBy ? `Issued by ${esc(issuedBy)} | ` : ""}Verify at ${esc(window.location.host)}`;

  printHTML(`<!doctype html><html><head><meta charset="utf-8"><title>${esc(title)} ${esc(ref)}</title><style>${CSS}${isList ? "@page{size:A4 landscape}" : ""}</style></head><body>
<div class="wm">${official ? "OFFICIAL" : "COPY"}</div>
<header><div class="crest">SPN</div><div class="head"><div class="office">${esc(office)}</div><h1>${esc(SCHOOL_NAME)}</h1></div>
<div class="refbox">Reference<b>${esc(ref)}</b>${longDate()}</div></header>
<h2>${esc(title)}</h2>
<span class="badge ${official ? "official" : "copy"}">${official ? "Official document" : "Account holder copy - not an official document"}</span>
${details.length ? `<div class="info">${details.map(d => `<div><span>${esc(d[0])}</span><b>${esc(d[1])}</b></div>`).join("")}</div>` : ""}
${head ? `<table${isList ? ' class="signlist"' : ""}><thead>${row(columns, "th")}</thead><tbody>${rows.length ? bodyRows.map(r => row(r, "td")).join("") : `<tr><td colspan="${columns.length}" style="text-align:center;padding:14px">No records for this period.</td></tr>`}</tbody><tfoot><tr><td colspan="${columns.length}" class="run">${runLine}</td></tr></tfoot></table>` : ""}
${totals.length ? `<div class="totals">${totals.map(t => `<div><small>${esc(t[0])}</small><strong>${esc(t[1])}</strong></div>`).join("")}</div>` : ""}
${note ? `<p class="note">${esc(note)}</p>` : ""}
<div class="bottom">
<div class="qr">${qrSvg(url)}Scan to verify<br><b>${esc(ref)}</b></div>
<div class="stamp">Official<br>school stamp</div>
<div class="sigs">${signLines.map(s => `<div>${esc(s)}</div>`).join("")}</div>
</div>
${head ? "" : `<div class="run">${runLine}</div>`}
</body></html>`);
  return null;
}
