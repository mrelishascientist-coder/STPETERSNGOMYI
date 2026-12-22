import { gradeFor } from "./grading";

export const SCHOOL_NAME = "St. Peters Ngonyi Senior Hybrid School";
export const esc = (v) => String(v ?? "").replace(/[&<>"']/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));
const fmt = (n, d = 1) => (n === null || n === undefined || Number.isNaN(n) ? "—" : Number(n).toFixed(d).replace(/\.0+$/, ""));

export function printHTML(html) {
  const frame = document.createElement("iframe");
  frame.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0";
  document.body.appendChild(frame);
  const doc = frame.contentWindow.document;
  doc.open(); doc.write(html); doc.close();
  frame.contentWindow.onafterprint = () => setTimeout(() => frame.remove(), 500);
  setTimeout(() => { frame.contentWindow.focus(); frame.contentWindow.print(); setTimeout(() => frame.remove(), 120000); }, 300);
}

const BASE_CSS = `
  *{box-sizing:border-box}
  body{margin:0;font-family:"Segoe UI",Helvetica,Arial,sans-serif;color:#1c2b3f;font-size:12px}
  .page.break{page-break-after:always}
  header{display:flex;align-items:center;gap:14px;border-bottom:3px solid #174f91;padding-bottom:12px}
  .crest{width:48px;height:48px;border-radius:12px;background:#174f91;color:#fff;display:grid;place-items:center;font-weight:800;font-size:15px}
  .titles h1{margin:0;font-size:19px;color:#174f91}
  .titles p{margin:3px 0 0;font-size:11px;letter-spacing:1.6px;text-transform:uppercase;color:#6b7c92}
  .band{display:flex;margin:14px 0;border:1px solid #d6e0ec;border-radius:9px;overflow:hidden}
  .band div{flex:1;padding:9px 13px;background:#f4f8fc;border-right:1px solid #d6e0ec}
  .band div:last-child{border-right:0}
  .band span{display:block;font-size:9px;text-transform:uppercase;letter-spacing:1.2px;color:#7a8ba0}
  .band strong{font-size:14px;color:#13365f}
  table{width:100%;border-collapse:collapse}
  thead{display:table-header-group}
  th{background:#174f91;color:#fff;text-align:left;font-size:10px;text-transform:uppercase;letter-spacing:.7px;padding:8px 8px}
  td{padding:7px 8px;border-bottom:1px solid #e3eaf2}
  tbody tr:nth-child(even) td{background:#f8fafc}
  tr{page-break-inside:avoid}
  .c{text-align:center}
  .tot td{font-weight:700;background:#eaf2fb !important;border-top:2px solid #174f91}
  footer{display:flex;justify-content:space-between;margin-top:14px;font-size:9px;color:#8a99aa;border-top:1px solid #e3eaf2;padding-top:8px}
  .remark{margin-top:18px;font-size:11px;color:#34516f}
  .line{border-bottom:1px solid #9fb0c4;height:26px}
  .sign{display:flex;gap:30px;margin-top:26px;font-size:10px;color:#6b7c92}
  .sign div{flex:1;border-top:1px solid #9fb0c4;padding-top:5px}
  *{-webkit-print-color-adjust:exact;print-color-adjust:exact}`;

const head = (sub) => `<header><div class="crest">SPN</div><div class="titles"><h1>${esc(SCHOOL_NAME)}</h1><p>${esc(sub)}</p></div></header>`;
const printedOn = () => new Date().toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });

export function buildMarkSheetHTML({ exam, className, curriculum, usedSubjects, rows, title = "Class mark sheet", note = "", streamOf = null }) {
  const subjHead = usedSubjects.map(s => `<th class="c">${esc(s.code || s.name.slice(0, 4))}</th>`).join("");
  const body = rows.map(r => `<tr><td class="c">${r.position ?? "—"}</td><td>${esc(r.student.admission_number)}</td><td>${esc(r.student.full_name)}</td>${streamOf ? `<td>${esc(streamOf(r))}${r.streamPosition ? ` (${r.streamPosition})` : ""}</td>` : ""}
    ${usedSubjects.map(s => `<td class="c">${r.scores[s.id] === undefined ? "—" : fmt(r.scores[s.id], 2)}${r.dropped?.has(s.id) ? "*" : ""}</td>`).join("")}
    <td class="c"><b>${fmt(r.total, 2)}</b></td><td class="c">${fmt(r.mean)}%</td><td class="c"><b>${esc(r.grade)}</b></td></tr>`).join("");
  return `<!doctype html><html><head><meta charset="utf-8"><title>${esc(title)}</title><style>@page{size:A4 landscape;margin:12mm}${BASE_CSS}</style></head><body><section class="page">
    ${head(title)}
    <div class="band"><div><span>Exam</span><strong>${esc(exam.name)}</strong></div><div><span>Term / Year</span><strong>${esc(exam.term)} · ${esc(exam.year)}</strong></div><div><span>Class</span><strong>${esc(className)}</strong></div><div><span>Marked out of</span><strong>${esc(exam.max_marks)}</strong></div><div><span>Students</span><strong>${rows.length}</strong></div></div>
    <table><thead><tr><th class="c">Pos</th><th>Adm no.</th><th>Student name</th>${streamOf ? "<th>Stream (pos)</th>" : ""}${subjHead}<th class="c">Total</th><th class="c">Mean</th><th class="c">Grade</th></tr></thead><tbody>${body}</tbody></table>${note ? `<p class="remark">${esc(note)}</p>` : ""}
    <footer><span>Printed on ${printedOn()}</span><span>${esc(SCHOOL_NAME)}</span></footer></section></body></html>`;
}

export function buildReportCardsHTML({ exam, className, curriculum, usedSubjects, rows, rankedCount }) {
  const cards = rows.filter(r => r.count > 0);
  const html = cards.map((r, i) => `<section class="page ${i < cards.length - 1 ? "break" : ""}">
    ${head("Student report card")}
    <div class="band"><div><span>Student</span><strong>${esc(r.student.full_name)}</strong></div><div><span>Admission no.</span><strong>${esc(r.student.admission_number)}</strong></div><div><span>Class</span><strong>${esc(className)}</strong></div></div>
    <div class="band"><div><span>Exam</span><strong>${esc(exam.name)}</strong></div><div><span>Term / Year</span><strong>${esc(exam.term)} · ${esc(exam.year)}</strong></div><div><span>Position</span><strong>${r.position ? `${r.position} of ${rankedCount}` : "—"}</strong></div></div>
    <table><thead><tr><th>Subject</th><th class="c">Score</th><th class="c">Out of</th><th class="c">Percent</th><th class="c">Grade</th></tr></thead><tbody>
      ${usedSubjects.filter(s => r.scores[s.id] !== undefined).map(s => { const pct = (r.scores[s.id] / exam.max_marks) * 100;
        return `<tr><td>${esc(s.name)}</td><td class="c">${fmt(r.scores[s.id], 2)}</td><td class="c">${esc(exam.max_marks)}</td><td class="c">${fmt(pct)}%</td><td class="c"><b>${esc(gradeFor(pct, curriculum))}</b></td></tr>`; }).join("")}
      <tr class="tot"><td>Total / Mean</td><td class="c">${fmt(r.total, 2)}</td><td class="c">${r.count * exam.max_marks}</td><td class="c">${fmt(r.mean)}%</td><td class="c">${esc(r.grade)}</td></tr>
    </tbody></table>
    <div class="remark">Class teacher's remarks<div class="line"></div><div class="line"></div></div>
    <div class="remark">Principal's remarks<div class="line"></div></div>
    <div class="sign"><div>Class teacher's signature</div><div>Principal's signature &amp; stamp</div><div>Parent's signature</div></div>
    <footer><span>Printed on ${printedOn()}</span><span>${esc(SCHOOL_NAME)}</span></footer></section>`).join("");
  return `<!doctype html><html><head><meta charset="utf-8"><title>Report cards</title><style>@page{size:A4;margin:14mm 12mm}${BASE_CSS}</style></head><body>${html}</body></html>`;
}
