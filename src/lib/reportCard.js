// Printed report card: one A4 page per learner.
import { esc, printHTML, SCHOOL_NAME } from "./print";
import { gradeFor } from "./grading";

const CSS = `@page{size:A4;margin:10mm}
*{box-sizing:border-box;-webkit-print-color-adjust:exact;print-color-adjust:exact}
body{margin:0;font:11.5px/1.45 "Segoe UI",Helvetica,Arial,sans-serif;color:#17233a}
.page{break-after:page;border:2px solid #123a6b;border-radius:10px;padding:16px 18px}
.page:last-child{break-after:auto}
header{text-align:center;border-bottom:4px double #123a6b;padding-bottom:8px}
h1{margin:0;font:700 21px Georgia,serif;color:#123a6b;text-transform:uppercase}
header p{margin:3px 0 0;letter-spacing:2px;text-transform:uppercase;color:#5d6b82;font-size:10.5px}
.who,.stats{display:grid;grid-template-columns:repeat(4,1fr);gap:6px;margin:10px 0}
.who div,.stats div{border:1px solid #d5deea;border-radius:7px;padding:6px 9px}
small{display:block;font-size:9px;text-transform:uppercase;letter-spacing:1px;color:#5d6b82}
.stats div{background:#eef3fa;text-align:center}.stats b{font-size:19px;color:#123a6b}
table{width:100%;border-collapse:collapse}
th{background:#123a6b;color:#fff;font-size:9.5px;text-transform:uppercase;letter-spacing:.6px}
th,td{padding:5.5px 7px;border-bottom:1px solid #d5deea;text-align:center}
th:first-child,td:first-child{text-align:left}
tbody tr:nth-child(even){background:#f6f8fc}
.box{border:1px solid #d5deea;border-left:4px solid #123a6b;border-radius:7px;padding:7px 10px;margin-top:9px;min-height:44px}
.sign{display:flex;gap:26px;margin-top:34px}
.sign div{flex:1;border-top:1px solid #17233a;text-align:center;padding-top:3px}
.key{margin-top:10px;text-align:center;font-size:9.5px;color:#5d6b82}`;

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
  const cell = ([label, value]) => `<div><small>${esc(label)}</small><b>${esc(value)}</b></div>`;
  const pages = cards.map(c => `<section class="page">
<header><h1>${esc(SCHOOL_NAME)}</h1><p>Academic report card · ${esc(exam.name)} · ${esc(exam.term)} ${esc(exam.year)}</p></header>
<div class="who">${[["Learner", c.student.full_name], ["Admission no.", c.student.admission_number], ["Class", c.className], ["Curriculum", c.curriculum]].map(cell).join("")}</div>
<table><thead><tr><th>Subject</th><th>Score</th><th>%</th><th>Grade</th><th>Subject position</th><th>Remarks</th></tr></thead><tbody>
${c.subjects.map(s => `<tr><td>${esc(s.name)}</td><td>${esc(s.score)} / ${esc(s.max)}</td><td>${Math.round((s.score / s.max) * 100)}</td><td><b>${esc(s.grade)}</b></td><td>${esc(s.position)}</td><td>${esc(s.remark)}</td></tr>`).join("")}
</tbody></table>
<div class="stats">${c.stats.map(cell).join("")}</div>
<div class="box"><small>Class teacher’s comment</small>${esc(c.teacher)}</div>
<div class="box"><small>Principal’s comment</small>${esc(c.principal)}</div>
<div class="sign"><div>Class teacher</div><div>Principal</div><div>Parent or guardian</div></div>
<p class="key">${esc(gradeKey(c.curriculum))}</p></section>`).join("");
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
