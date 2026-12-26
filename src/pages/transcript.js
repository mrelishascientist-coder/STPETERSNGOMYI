// Decorated academic transcript. Staff copies carry a QR code that opens the public verification page.
import qrcode from "qrcode-generator";
import { esc, printHTML, SCHOOL_NAME } from "../lib/print";
import { longDate } from "../lib/document";

const CSS = `@page{size:A4;margin:9mm}
*{box-sizing:border-box;-webkit-print-color-adjust:exact;print-color-adjust:exact}
body{margin:0;font:12px/1.45 Georgia,"Times New Roman",serif;color:#16202e}
.sheet{border:3px double #123a6b;padding:5px;min-height:268mm}
.inner{position:relative;border:1px solid #b8892b;padding:7mm 10mm 6mm;min-height:260mm;overflow:hidden}
.wm{pointer-events:none;position:absolute;inset:0;display:flex;align-items:center;justify-content:center;transform:rotate(-32deg);font:700 92px Georgia,serif;letter-spacing:.08em;color:rgba(18,58,107,.055);white-space:nowrap}
.content{position:relative;min-height:238mm;display:flex;flex-direction:column}
header{text-align:center}
.crest{width:64px;height:64px;border-radius:50%;margin:0 auto 6px;background:#123a6b;border:3px solid #b8892b;box-shadow:0 0 0 2px #123a6b;color:#fff;font:700 17px Arial,sans-serif;display:flex;align-items:center;justify-content:center}
.office{font:600 11px Arial,sans-serif;letter-spacing:.3em;text-transform:uppercase;color:#7a5a14}
h1{margin:3px 0 0;font-size:22px;letter-spacing:.05em;text-transform:uppercase;color:#123a6b}
.rule{display:flex;align-items:center;gap:10px;margin:9px 0;color:#b8892b}
.rule:before,.rule:after{content:"";flex:1;border-top:1px solid #b8892b}
h2{margin:2px 0 4px;text-align:center;font-size:16px;letter-spacing:.2em;text-transform:uppercase}
.badge{display:block;width:max-content;margin:0 auto 12px;padding:3px 14px;border-radius:99px;font:700 10px Arial,sans-serif;letter-spacing:.12em;text-transform:uppercase}
.official{background:#e7f3ea;color:#1d6b35;border:1px solid #1d6b35}
.copy{background:#fff3df;color:#9a5b00;border:1px solid #9a5b00}
.info{display:grid;grid-template-columns:1fr 1fr;gap:0 26px;margin-bottom:12px}
.info div{display:flex;justify-content:space-between;gap:10px;padding:5px 0;border-bottom:1px dotted #8a97a8}
.info span{font:600 9.5px Arial,sans-serif;letter-spacing:.08em;text-transform:uppercase;color:#5b6b80}
.info b{text-align:right}
table{width:100%;border-collapse:collapse}
th{background:#123a6b;color:#fff;font:600 10px Arial,sans-serif;letter-spacing:.07em;text-transform:uppercase;padding:7px 8px;text-align:center}
th:first-child,td:first-child{text-align:left}
td{padding:4px 8px;text-align:center;border-bottom:1px solid #d3dae4}
tbody tr:nth-child(even){background:#f3f6fa}
tr{break-inside:avoid}
td.g{font-weight:700;color:#123a6b}
.summary{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin:14px 0 6px}
.summary div{border:1px solid #123a6b;border-top:4px solid #b8892b;padding:8px;text-align:center}
.summary small{display:block;font:600 9.5px Arial,sans-serif;letter-spacing:.1em;text-transform:uppercase;color:#5b6b80}
.summary strong{font-size:20px;color:#123a6b}
.key{font-size:10.5px;color:#4a586b;margin:6px 0 0}
.by{display:block;font:italic 12px Georgia,serif;text-transform:none;letter-spacing:0}
.bottom{display:grid;grid-template-columns:34mm 34mm 1fr;gap:14px;align-items:end;margin-top:auto;padding-top:22px;break-inside:avoid}
.qr{text-align:center;font:9px Arial,sans-serif;color:#4a586b}
.qr svg{width:28mm;height:28mm;display:block;margin:0 auto 3px}
.stamp{width:30mm;height:30mm;border:1.5px dashed #8a97a8;border-radius:50%;display:flex;align-items:center;justify-content:center;font:9px Arial,sans-serif;text-align:center;color:#8a97a8;margin:0 auto}
.sigs{display:grid;gap:26px}
.sigs div{border-top:1px solid #16202e;padding-top:3px;text-align:center;font:600 10px Arial,sans-serif;text-transform:uppercase;letter-spacing:.06em}
.sheet+.sheet{break-before:page;page-break-before:always}
.cute{height:6px;border-radius:9px;margin-bottom:10px;background:linear-gradient(90deg,#123a6b,#2f80c9,#e4b64a,#e8788a)}
footer{margin-top:12px;border-top:1px solid #b8892b;padding-top:5px;text-align:center;font:9px Arial,sans-serif;color:#5b6b80}`;

function qrSvg(text) {
  const qr = qrcode(0, "M");
  qr.addData(text);
  qr.make();
  return qr.createSvgTag({ scalable: true, margin: 0 });
}

const f = v => (v === null || v === undefined ? "—" : v.toFixed(1));

function sheet({ student, className, curriculum, year, rows, overall, grade, weight, official, ref, preparedBy }) {
  return `<div class="sheet"><div class="inner"><div class="wm">${official ? "OFFICIAL" : "PROVISIONAL"}</div><div class="content">
<div class="cute"></div>
<header><div class="crest">SPN</div><div class="office">Office of Academics</div><h1>${esc(SCHOOL_NAME)}</h1></header>
<div class="rule">&#10022;</div>
<h2>Student Academic Transcript</h2>
<span class="badge ${official ? "official" : "copy"}">${official ? "Official school document &middot; Official record" : "Provisional transcript - not an official document"}</span>
<div class="info">
<div><span>Student name</span><b>${esc(student.full_name)}</b></div><div><span>Admission number</span><b>${esc(student.admission_number)}</b></div>
<div><span>Class</span><b>${esc(className)}</b></div><div><span>Academic year</span><b>${esc(year)}</b></div>
<div><span>Curriculum</span><b>${esc(curriculum || "")}</b></div><div><span>Date issued</span><b>${longDate()}</b></div>
${ref ? `<div><span>Reference</span><b>${esc(ref)}</b></div>` : ""}
</div>
<table><thead><tr><th>Subject</th><th>CAT %</th><th>Exam %</th><th>Overall %</th><th>Grade</th></tr></thead><tbody>
${rows.map(r => `<tr><td>${esc(r.name)}</td><td>${f(r.cat)}</td><td>${f(r.exam)}</td><td>${f(r.overall)}</td><td class="g">${esc(r.grade)}</td></tr>`).join("")}
</tbody></table>
<div class="summary"><div><small>Subjects</small><strong>${rows.length}</strong></div><div><small>Overall performance</small><strong>${f(overall)}%</strong></div><div><small>Overall grade</small><strong>${esc(grade)}</strong></div></div>
<p class="key">Overall mark = CATs ${Math.round(weight * 100)}% + examinations ${100 - Math.round(weight * 100)}%. Where a subject has only one of the two, that mark is used.${String(curriculum || "").toUpperCase().includes("CBC") ? "" : " The overall grade counts Mathematics, the best language and the five best other subjects."}</p>
<div class="bottom">
<div class="qr">${ref ? `${qrSvg(`${window.location.origin}/?verify=${encodeURIComponent(ref)}`)}Scan to verify<br><b>${esc(ref)}</b>` : ""}</div>
<div>${official ? `<div class="stamp">Official<br>school stamp</div>` : ""}</div>
<div class="sigs"><div>${preparedBy ? `<b class="by">${esc(preparedBy)}</b>` : ""}Prepared by / Designation</div><div>Head of Department &middot; Signature</div><div>Principal</div></div>
</div>
<footer>${official ? "Valid only with the official school stamp and signatures." : "Provisional copy, subject to confirmation. Request an official transcript from the Academic Office."}<br>This document is generated from the school's electronic records. Verify the information with the relevant school office.${ref ? `<br>Document reference: ${esc(ref)}` : ""}</footer>
</div></div></div>`;
}

// One page per student. Pass one item for a single transcript, many for a whole class.
export function printTranscripts(list) {
  const title = list.length === 1 ? `Transcript ${list[0].student.admission_number}` : "Class transcripts";
  printHTML(`<!doctype html><html><head><meta charset="utf-8"><title>${esc(title)}</title><style>${CSS}</style></head><body>${list.map(sheet).join("")}</body></html>`);
}
