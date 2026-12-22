import { useMemo, useState } from "react";
import { Printer, Download } from "lucide-react";
import { buildMeritList, curriculumKey } from "../lib/merit";
import { buildMarkSheetHTML, printHTML } from "../lib/print";
import { downloadCSV } from "../lib/csv";

const box = "w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm";
const btn = "inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50";
const cell = v => {
  const s = String(v ?? "");
  return `"${(/^[=+@\t\r]|^-(?!\d)/.test(s) ? "'" : "") + s.replace(/"/g, '""')}"`;
};
const classLabel = c => `${c.class_name} ${c.stream || ""}`.trim();

export default function MeritList({ data }) {
  const [choice, setChoice] = useState("");
  const [examId, setExamId] = useState("");

  // Each stream on its own, plus "all streams" where a form or grade has more than one.
  const groups = useMemo(() => {
    const levels = {};
    data.classes.forEach(c => (levels[`${c.class_name}|${curriculumKey(c.curriculum)}`] ||= []).push(c));
    const combined = Object.entries(levels).filter(([, list]) => list.length > 1).map(([key, list]) => ({
      id: key, label: `${list[0].class_name} (all streams)`, classes: list, combined: true
    }));
    const single = data.classes.map(c => ({ id: c.id, label: classLabel(c), classes: [c], combined: false }));
    return [...combined, ...single];
  }, [data.classes]);

  const group = groups.find(g => g.id === choice);
  const exam = data.exams.find(e => e.id === examId);
  const curriculum = group ? curriculumKey(group.classes[0].curriculum) : "";

  const list = useMemo(() => {
    if (!group || !exam) return null;
    const ids = new Set(group.classes.map(c => c.id));
    return buildMeritList({
      students: data.students.filter(s => ids.has(s.class_id) && s.status !== "inactive"),
      subjects: data.subjects,
      marks: data.marks.filter(m => m.exam_id === exam.id),
      maxMarks: exam.max_marks,
      curriculum
    });
  }, [group, exam, curriculum, data.students, data.subjects, data.marks]);

  const streamOf = r => group.classes.find(c => c.id === r.student.class_id)?.stream || "—";
  const hasMarks = list?.rows.some(r => r.count > 0);
  const note = list && `Ranked on the best ${list.required} subjects, out of ${list.required * Number(exam.max_marks)} marks. * = not counted. Students with fewer than ${list.required} subjects are not ranked.`;

  const print = () => printHTML(buildMarkSheetHTML({
    exam, className: group.label, curriculum, usedSubjects: list.usedSubjects, rows: list.rows,
    title: "Merit list", note, streamOf: group.combined ? streamOf : null
  }));

  const exportCSV = () => {
    const extra = group.combined ? ["Stream", "Stream position"] : [];
    const rows = [["Position", ...extra, "Admission Number", "Student Name",
      ...list.usedSubjects.map(s => s.code || s.name), "Subjects", "Total", "Mean %", "Grade"]];
    list.rows.forEach(r => rows.push([r.position ?? "", ...(group.combined ? [streamOf(r), r.streamPosition ?? ""] : []),
      r.student.admission_number, r.student.full_name,
      ...list.usedSubjects.map(s => r.scores[s.id] ?? ""),
      r.count, r.total, r.mean === null ? "" : r.mean.toFixed(1), r.grade === "—" ? "" : r.grade]));
    downloadCSV(`merit-list-${group.label}-${exam.name}.csv`.replace(/[^\w.-]+/g, "_"),
      rows.map(r => r.map(cell).join(",")).join("\n"));
  };

  return (
    <section className="space-y-4 rounded-2xl border bg-white p-5 shadow-sm">
      <div>
        <h2 className="text-lg font-bold">Merit list</h2>
        <p className="text-sm text-slate-500">Rank a class or a whole form/grade for one examination.</p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <select className={box} value={choice} onChange={e => setChoice(e.target.value)}>
          <option value="">Select class</option>
          {groups.map(g => <option key={g.id} value={g.id}>{g.label} — {curriculumKey(g.classes[0].curriculum)}</option>)}
        </select>
        <select className={box} value={examId} onChange={e => setExamId(e.target.value)}>
          <option value="">Select examination</option>
          {data.exams.map(e => <option key={e.id} value={e.id}>{e.name} — {e.year} {e.term}</option>)}
        </select>
      </div>

      {!list ? <p className="text-sm text-slate-500">Choose a class and an examination.</p>
        : !hasMarks ? <p className="text-sm text-slate-500">No marks have been entered for this class in this examination.</p>
        : <>
          <div className="flex flex-wrap items-center gap-2">
            <button className={btn} onClick={print}><Printer size={16} /> Print / save PDF</button>
            <button className={btn} onClick={exportCSV}><Download size={16} /> Download for Excel</button>
            <span className="text-sm text-slate-500">{list.rankedCount} of {list.rows.length} students ranked</span>
          </div>
          <p className="text-xs text-slate-500">{note}</p>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th className="p-3">Pos</th>
                  {group.combined && <th className="p-3">Stream (pos)</th>}
                  <th className="p-3">Adm no.</th>
                  <th className="p-3">Student</th>
                  {list.usedSubjects.map(s => <th key={s.id} className="p-3" title={s.name}>{s.code || s.name.slice(0, 4)}</th>)}
                  <th className="p-3">Total</th>
                  <th className="p-3">Mean</th>
                  <th className="p-3">Grade</th>
                </tr>
              </thead>
              <tbody>
                {list.rows.map(r => <tr key={r.student.id} className="border-t">
                  <td className="p-3 font-bold">{r.position ?? "—"}</td>
                  {group.combined && <td className="p-3">{streamOf(r)}{r.streamPosition ? ` (${r.streamPosition})` : ""}</td>}
                  <td className="p-3">{r.student.admission_number}</td>
                  <td className="p-3 font-semibold">
                    {r.student.full_name}
                    {!r.complete && <span className="block text-xs font-normal text-red-600">{r.count} of {list.required} subjects</span>}
                  </td>
                  {list.usedSubjects.map(s => <td key={s.id} className="p-3">
                    {r.scores[s.id] ?? "—"}{r.dropped.has(s.id) ? "*" : ""}
                  </td>)}
                  <td className="p-3 font-bold">{r.total}</td>
                  <td className="p-3">{r.mean === null ? "—" : `${r.mean.toFixed(1)}%`}</td>
                  <td className="p-3 font-bold">{r.grade}</td>
                </tr>)}
              </tbody>
            </table>
          </div>
        </>}
    </section>
  );
}
