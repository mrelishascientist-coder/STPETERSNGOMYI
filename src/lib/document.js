// Official school documents: one letterhead for reports, receipts, statements and leave-out passes.
import qrcode from "qrcode-generator";
import { esc, printHTML, SCHOOL_NAME } from "./print";

const CSS = `@page{size:A4;margin:16mm}
body{margin:0;font:12px/1.5 Georgia,"Times New Roman",serif;color:#111}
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
footer{margin-top:24px;font-size:10px;text-align:center;color:#555}
.qr{margin-top:24px;text-align:center;font-size:10px;break-inside:avoid}
.qr svg{display:block;width:34mm;height:34mm;margin:0 auto 4px}
.letter{font-size:14px;line-height:1.9;color:#000}
.letter header{border-color:#000}.letter header h1{color:#000}
.letter h2{margin:22px 0}.letter p{margin:0 0 14px;text-align:justify}
.letter .sign{font-size:12px;margin-top:56px}
.letter .proof{display:flex;justify-content:space-between;align-items:center;margin-top:28px;break-inside:avoid}
.letter .proof .qr{margin:0}
.stamp{width:34mm;height:34mm;border:1.5px dashed #000;border-radius:50%;display:flex;align-items:center;justify-content:center;text-align:center;font-size:10px}`;

function qrSvg(text) {
  const qr = qrcode(0, "M");
  qr.addData(text);
  qr.make();
  return qr.createSvgTag({ scalable: true, margin: 0 });
}

export const longDate = v => new Date(v || Date.now()).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });

// details: [[label, value]]; head and rows: the main table; signers: names under the signature lines; qr: web address to encode; letter: paragraphs, **bold** allowed, for a letter instead of a table
export function printDocument({ office = "Office of the Principal", title, ref, details = [], head, rows, note = "", signers, qr, letter, css = "" }) {
  const tr = (cells, tag) => `<tr>${cells.map(c => `<${tag}>${esc(c)}</${tag}>`).join("")}</tr>`;
  printHTML(`<!doctype html><html><head><meta charset="utf-8"><title>${esc(title)}</title><style>${CSS}${css}</style></head><body${letter ? ' class="letter"' : ""}>
<header><h1>${esc(SCHOOL_NAME)}</h1><div>${esc(office)}</div></header>
<h2>${esc(title)}</h2>
<div class="meta"><span>${ref ? `Ref: ${esc(ref)}` : ""}</span><span>Date: ${longDate()}</span></div>
${letter ? letter.map(p => `<p>${esc(p).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>")}</p>`).join("") : ""}
${details.length ? `<table>${details.map(d => `<tr><th style="width:32%">${esc(d[0])}</th><td>${esc(d[1])}</td></tr>`).join("")}</table>` : ""}
${head ? `<table><thead>${tr(head, "th")}</thead><tbody>${rows.map(r => tr(r, "td")).join("")}</tbody></table>` : ""}
${note ? `<p>${esc(note)}</p>` : ""}
<div class="sign">${signers.map(s => `<div>${esc(s)}</div>`).join("")}</div>
${qr ? `${letter ? '<div class="proof">' : ""}<div class="qr">${qrSvg(qr)}Scan to verify this document</div>${letter ? '<div class="stamp">Official<br>school stamp</div></div>' : ""}` : ""}
<footer>Not valid without an authorised signature and the official school stamp.</footer>
</body></html>`);
}
