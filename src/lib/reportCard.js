// Printed report card: one A4 page per learner.
import { esc, printHTML, SCHOOL_NAME } from "./print";
import { gradeFor } from "./grading";

const CSS = `@page{size:A4;margin:10mm}
*{box-sizing:border-box;-webkit-print-color-adjust:exact;print-color-adjust:exact}
body{margin:0;font:12.5px/1.4 "Times New Roman",Times,serif;color:#000}
.page{break-after:page;height:274mm;border:3px double #000;padding:7mm 8mm;display:flex;flex-direction:column}
.page:last-child{break-after:auto}
header{text-align:center;border-bottom:2px solid #000;padding-bottom:6px}
h1{margin:0;font-size:22px;text-transform:uppercase;letter-spacing:.5px}
header p{margin:2px 0 0;font-size:13px;font-style:italic}
h2{text-align:center;margin:10px 0 2px;font-size:15px;text-transform:uppercase;text-decoration:underline}
.sub{display:flex;justify-content:space-between;font-size:11.5px;margin:4px 0}
table{width:100%;border-collapse:collapse;margin-top:8px}
th,td{border:1px solid #000;padding:4px 7px;text-align:center}
th{background:#e8e8e8;font-size:11px;text-transform:uppercase}
.l{text-align:left}.who td{text-align:left;width:32%}.who th{text-align:left;width:18%}
.stats td{font-size:17px;font-weight:bold}
.remark{border:1px solid #000;margin-top:8px;padding:6px 9px}
.remark b{text-transform:uppercase;font-size:11px}
.remark p{margin:3px 0 14px;min-height:30px}
.line{display:flex;justify-content:space-between;font-size:11.5px}
.foot{margin-top:auto;display:flex;justify-content:space-between;align-items:flex-end;gap:12px}
.stamp{width:30mm;height:30mm;border:1.5px dashed #000;border-radius:50%;display:flex;align-items:center;justify-content:center;text-align:center;font-size:10px}
.parent{flex:1;line-height:2.4;font-size:12px}
.key{border-top:1px solid #000;margin:8px 0 0;padding-top:4px;text-align:center;font-size:10px}`;

function gradeKey(curriculum) {
  const bands = [];
  for (let p = 100; p >= 0; p--) {
    const g = gradeFor(p, curriculum);
    const last = bands[bands.length - 1];
    if (last?.g === g) last.low = p; else bands.push({ g, low: p, high: p });
  }
  return bands.map(b => `${b.g} ${b.low}–${b.high}`).join(" · ");
}

// cards: [{ student, className, curriculum, stats: [[label, value]], subjects: [{ name, score, max, grade, position, remark }], teacher, principal }]
export function printReportCards(exam, cards) {
  const today = new Date().toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
  const row = (cells, tag = "td") => `<tr>${cells.map(c => `<${tag}>${esc(c)}</${tag}>`).join("")}</tr>`;
  const sign = "<div class=\"line\"><span>Signature: ______________________</span><span>Date: ______________</span></div>";
  const pages = cards.map(c => `<section class="page">
<header><h1>${esc(SCHOOL_NAME)}</h1><p>Office of the Principal</p></header>
<h2>Learner’s Academic Report Form</h2>
<div class="sub"><span><b>Ref:</b> RC/${esc(exam.year)}/${esc(c.student.admission_number)}</span><span><b>Date of issue:</b> ${today}</span></div>
<table class="who">
<tr><th>Name</th><td>${esc(c.student.full_name)}</td><th>Adm. number</th><td>${esc(c.student.admission_number)}</td></tr>
<tr><th>Class</th><td>${esc(c.className)}</td><th>Curriculum</th><td>${esc(c.curriculum)}</td></tr>
<tr><th>Examination</th><td>${esc(exam.name)}</td><th>Term and year</th><td>${esc(exam.term)}, ${esc(exam.year)}</td></tr></table>
<table><thead><tr><th>No.</th><th class="l">Subject</th><th>Marks</th><th>%</th><th>Grade</th><th>Position</th><th class="l">Remarks</th></tr></thead><tbody>
${c.subjects.map((s, i) => `<tr><td>${i + 1}</td><td class="l">${esc(s.name.charAt(0).toUpperCase() + s.name.slice(1))}${s.counted === false ? " *" : ""}</td><td>${esc(s.score)} / ${esc(s.max)}</td><td>${Math.round((s.score / s.max) * 100)}</td><td><b>${esc(s.grade)}</b></td><td>${esc(s.position)}</td><td class="l">${esc(s.remark)}</td></tr>`).join("")}
</tbody></table>
${c.subjects.some(s => s.counted === false) ? "<div class=\"line\">* Sat but not counted: only seven subjects make up the total and mean grade.</div>" : ""}
<table class="stats">${row(c.stats.map(x => x[0]), "th")}${row(c.stats.map(x => x[1]))}</table>
<div class="remark"><b>Class teacher’s remarks</b><p>${esc(c.teacher)}</p>${sign}</div>
<div class="remark"><b>Principal’s remarks</b><p>${esc(c.principal)}</p>${sign}</div>
<div class="foot"><div class="parent">Parent / Guardian: ______________________________<br>Signature: ____________________ Date: ______________<br>Next term begins on: ______________________________</div><div class="stamp">Official<br>school stamp</div></div>
<p class="key"><b>Grading key (%):</b> ${esc(gradeKey(c.curriculum))}<br>This report is not valid without an authorised signature and the official school stamp.</p></section>`).join("");
  printHTML(`<!doctype html><html><head><meta charset="utf-8"><title>Report cards</title><style>${CSS}</style></head><body>${pages}</body></html>`);
}

// Comments used when a teacher has not typed one.
export function autoComments(name, lines, complete) {
  const first = String(name).split(" ")[0];
  if (!complete) {
    return {
      teacher: `${first}, some required subject marks are missing. Please see me so that your results can be completed.`,
      principal: "Incomplete results. An overall judgement will be made once all marks are in."
    };
  }
  const sorted = [...lines].sort((a, b) => b.score / b.max - a.score / a.max);
  const average = lines.reduce((n, l) => n + (l.score / l.max) * 100, 0) / lines.length;
  const best = sorted[0].name, weak = sorted[sorted.length - 1].name;
  const [teacher, principal] =
    average >= 75 ? [`Excellent work, ${first}. ${best} is outstanding; keep stretching yourself in ${weak}.`, "An excellent performance. Keep it up."]
    : average >= 60 ? [`Good work, ${first}. You did well in ${best}; more practice in ${weak} will lift you higher.`, "A good performance. Aim even higher next term."]
    : average >= 45 ? [`A fair effort, ${first}. Build on ${best} and set regular study time for ${weak}.`, "You can do better with steady effort."]
    : average >= 30 ? [`${first}, you showed promise in ${best}. Let us work together on ${weak} and ask for help early.`, "More effort is needed. Make good use of your teachers’ support."]
    : [`${first}, do not give up. Start with small daily revision, especially in ${weak}, and see me for help.`, "You need close support this term. The school and your parent or guardian should plan it together."];
  return { teacher, principal };
}
