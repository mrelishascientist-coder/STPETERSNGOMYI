// Official school documents: one letterhead for reports, receipts, statements and leave-out passes.
import { esc, printHTML, SCHOOL_NAME } from "./print";

const CSS = `@page{size:A4;margin:16mm}
body{margin:0;font:12px/1.5 Georgia,"Times New Roman",serif;color:#111}
.crest{width:54px;height:54px;border-radius:50%;background:#123a6b;color:#fff;font:bold 15px Arial,sans-serif;display:flex;align-items:center;justify-content:center;margin:0 auto 6px;-webkit-print-color-adjust:exact;print-color-adjust:exact}
.office{font-size:11px;letter-spacing:.14em;text-transform:uppercase}
header{text-align:center;border-bottom:4px double #123a6b;padding-bottom:10px}
header h1{margin:0;font-size:20px;text-transform:uppercase;color:#123a6b}
h2{text-align:center;font-size:15px;text-transform:uppercase;text-decoration:underline;margin:16px 0}
.meta{display:flex;justify-content:space-between}
table{width:100%;border-collapse:collapse;margin:12px 0}
th,td{border:1px solid #555;padding:5px 7px;text-align:left;vertical-align:top}
th{background:#e9eef5;-webkit-print-color-adjust:exact;print-color-adjust:exact}
thead{display:table-header-group}tr{break-inside:avoid}
.sign{display:flex;gap:28px;margin-top:48px;break-inside:avoid}
.sign div{flex:1;border-top:1px solid #111;padding-top:4px;text-align:center}
footer{margin-top:24px;font-size:10px;text-align:center;color:#555}`;

export const longDate = v => new Date(v || Date.now()).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });

// details: [[label, value]]; head and rows: the main table; signers: names under the signature lines
export function printDocument({ office = "Office of the Principal", title, ref, details = [], head, rows, note = "", signers }) {
  const tr = (cells, tag) => `<tr>${cells.map(c => `<${tag}>${esc(c)}</${tag}>`).join("")}</tr>`;
  printHTML(`<!doctype html><html><head><meta charset="utf-8"><title>${esc(title)}</title><style>${CSS}</style></head><body>
<header><div class="crest">SPN</div><div class="office">${esc(office)}</div><h1>${esc(SCHOOL_NAME)}</h1></header>
<h2>${esc(title)}</h2>
<div class="meta"><span>${ref ? `Ref: ${esc(ref)}` : ""}</span><span>Date: ${longDate()}</span></div>
${details.length ? `<table>${details.map(d => `<tr><th style="width:32%">${esc(d[0])}</th><td>${esc(d[1])}</td></tr>`).join("")}</table>` : ""}
${head ? `<table><thead>${tr(head, "th")}</thead><tbody>${rows.map(r => tr(r, "td")).join("")}</tbody></table>` : ""}
${note ? `<p>${esc(note)}</p>` : ""}
<div class="sign">${signers.map(s => `<div>${esc(s)}</div>`).join("")}</div>
<footer>Not valid without an authorised signature and the official school stamp.</footer>
</body></html>`);
}
