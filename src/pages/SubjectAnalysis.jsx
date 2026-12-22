import { useMemo, useState } from "react";
import { Printer, Download } from "lucide-react";
import { analyseSubjects } from "../lib/analysis";
import { classGroups, curriculumKey } from "../lib/merit";
import { printHTML, esc, SCHOOL_NAME } from "../lib/print";
import { downloadCSV } from "../lib/csv";

const box = "w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm";
const btn = "inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50";
const cell = v => {
  const s = String(v ?? "");
  return `"${(/^[=+@\t\r]|^-(?!\d)/.test(s) ? "'" : "") + s.replace(/"/g, '""')}"`;
};
const signed = v => (v === null ? "—" : `${v > 0 ? "+" : ""}${v.toFixed(1)}`);
const examLabel = e => `${e.name} — ${e.year} ${e.term}`;

export default function SubjectAnalysis({ data }) {
  const [choice, setChoice] = useState("");
  const [examId, setExamId] = useState("");
  const [previousId, setPreviousId] = useState("");

  const groups = useMemo(() => classGroups(data.classes), [data.classes]);
  const group = groups.find(g => g.id === choice);
  const exam = data.exams.find(e => e.id === examId);
  const previous = data.exams.find(e => e.id === previousId && e.id !== examId);
  const curriculum = group ? curriculumKey(group.classes[0].curriculum) : "";

  const result = useMemo(() => {
    if (!group || !exam) return null;
    const ids = new Set(group.classes.map(c => c.id));
    return analyseSubjects({
      students: data.students.filter(s => ids.has(s.class_id) && s.status !== "inactive"),
      subjects: data.subjects, marks: data.marks, exam, previous, curriculum
    });
  }, [group, exam, previous, curriculum, data.students, data.subjects, data.marks]);

  // The same table is shown on screen, printed and downloaded.
  const head = result ? ["Rank", "Subject", "Entries", "Mean %", "Mean points", "Grade", ...(previous ? ["Change"] : []),
    "Highest %", "Lowest %", "Top student", ...result.grades] : [];
  const body = result ? result.rows.map((r, i) => [i + 1, r.subject.name, r.entries, r.mean.toFixed(1), r.points.toFixed(2), r.grade,
    ...(previous ? [signed(r.change)] : []), r.high.toFixed(1), r.low.toFixed(1), r.top, ...result.grades.map(g => r.counts[g])]) : [];

  const fileName = () => `subject-analysis-${group.label}-${exam.name}`.replace(/[^\w.-]+/g, "_");
  const exportCSV = () => downloadCSV(`${fileName()}.csv`, [head, ...body].map(r => r.map(cell).join(",")).join("\n"));
  const print = () => printHTML(`<!doctype html><html><head><meta charset="utf-8"><title>${esc(fileName())}</title><style>
    @page{size:A4 landscape;margin:10mm}body{font:10px Arial,sans-serif;color:#1c2b3f;margin:0}
    h1{font-size:16px;color:#174f91;margin:0}p{margin:4px 0 10px}table{width:100%;border-collapse:collapse}
    th,td{border:1px solid #9fb0c4;padding:4px;text-align:center}th{background:#eaf2fb;-webkit-print-color-adjust:exact;print-color-adjust:exact}
    .sign{display:flex;gap:40px;margin-top:34px}.sign div{flex:1;border-top:1px solid #444;padding-top:4px}
  </style></head><body><h1>${esc(SCHOOL_NAME)}</h1>
    <p><b>Subject analysis</b> · ${esc(group.label)} (${esc(curriculum)}) · ${esc(examLabel(exam))}${previous ? ` · compared with ${esc(examLabel(previous))}` : ""}</p>
    <table><thead><tr>${head.map(h => `<th>${esc(h)}</th>`).join("")}</tr></thead>
    <tbody>${body.map(r => `<tr>${r.map(v => `<td>${esc(v)}</td>`).join("")}</tr>`).join("")}</tbody></table>
    <div class="sign"><div>Director of Studies</div><div>Principal</div></div></body></html>`);

  return (
    <section className="space-y-4 rounded-2xl border bg-white p-5 shadow-sm">
      <div>
        <h2 className="text-lg font-bold">Subject analysis</h2>
        <p className="text-sm text-slate-500">Performance and grade distribution for each subject.</p>
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        <select className={box} value={choice} onChange={e => setChoice(e.target.value)}>
          <option value="">Select class</option>
          {groups.map(g => <option key={g.id} value={g.id}>{g.label} — {curriculumKey(g.classes[0].curriculum)}</option>)}
        </select>
        <select className={box} value={examId} onChange={e => setExamId(e.target.value)}>
          <option value="">Select examination</option>
          {data.exams.map(e => <option key={e.id} value={e.id}>{examLabel(e)}</option>)}
        </select>
        <select className={box} value={previousId} onChange={e => setPreviousId(e.target.value)}>
          <option value="">Compare with (optional)</option>
          {data.exams.filter(e => e.id !== examId).map(e => <option key={e.id} value={e.id}>{examLabel(e)}</option>)}
        </select>
      </div>

      {!result ? <p className="text-sm text-slate-500">Choose a class and an examination.</p>
        : !result.rows.length ? <p className="text-sm text-slate-500">No marks have been entered for this class in this examination.</p>
        : <>
          <div className="flex flex-wrap gap-2">
            <button className={btn} onClick={print}><Printer size={16} /> Print / save PDF</button>
            <button className={btn} onClick={exportCSV}><Download size={16} /> Download for Excel</button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                <tr>{head.map(h => <th key={h} className="p-3">{h}</th>)}</tr>
              </thead>
              <tbody>
                {body.map(r => <tr key={r[0]} className="border-t">
                  {r.map((v, i) => <td key={i} className={`p-3 ${i === 1 ? "font-semibold" : ""}`}>{v}</td>)}
                </tr>)}
              </tbody>
            </table>
          </div>
        </>}
    </section>
  );
}
