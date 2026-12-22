import { useState } from "react";
import { useAuth } from "../auth/AuthContext";
import { Plus, Save, Printer, Trash2 } from "lucide-react";
import { supabase, SCHOOL_ID } from "../lib/supabase";
import { gradeFor } from "../lib/grading";
import { printTranscripts } from "./transcript";

// How a subject's overall mark is made up. Change this one number to match school policy.
export const CAT_WEIGHT = 0.3; // CATs count 30%, the end-of-term exam 70%

const field = "w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100";
const primary = "inline-flex items-center justify-center gap-2 rounded-xl bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-50";
const panel = "space-y-4 rounded-2xl border bg-white p-5 shadow-sm";
const th = "p-3";
const terms = ["Term 1", "Term 2", "Term 3", "Semester 1", "Semester 2"];

const pct = (score, max) => (Number(max) ? (Number(score) / Number(max)) * 100 : null);
const mean = list => (list.length ? list.reduce((a, b) => a + b, 0) / list.length : null);
const show = v => (v === null || v === undefined ? "—" : v.toFixed(1));
const subjectName = (data, id) => data.subjects.find(s => s.id === id)?.name || "Subject";
const curriculumOf = (data, classId) => data.classes.find(c => c.id === classId)?.curriculum;

function Label({ text, children }) {
  return <label className="block space-y-1.5"><span className="text-xs font-semibold uppercase tracking-wide text-slate-500">{text}</span>{children}</label>;
}

// ---------- Staff: create CATs, enter marks, see class and individual performance ----------
export function CatsManager({ data, isAdmin, notify, reload }) {
  const [form, setForm] = useState({ year: new Date().getFullYear(), max_marks: 30 });
  const [catId, setCatId] = useState("");
  const [scores, setScores] = useState({});
  const [busy, setBusy] = useState(false);
  const set = (k, v) => setForm(f => ({ ...f, [k]: v }));

  const cat = data.cats.find(c => c.id === catId);
  const roster = cat ? data.students.filter(s => s.class_id === cat.class_id && s.status !== "inactive") : [];
  const catMarks = cat ? data.cat_marks.filter(m => m.cat_id === cat.id) : [];
  const percents = catMarks.map(m => pct(m.score, cat.max_marks));
  const className = id => data.classes.find(c => c.id === id)?.class_name || "";

  function choose(id) {
    setCatId(id);
    const start = {};
    data.cat_marks.filter(m => m.cat_id === id).forEach(m => { start[m.student_id] = String(m.score); });
    setScores(start);
  }

  async function run(request, done) {
    setBusy(true);
    const { error } = await request;
    setBusy(false);
    if (error) return notify(error.message);
    done?.();
    await reload();
  }

  const create = () => {
    if (!form.name || !form.class_id || !form.subject_id || !form.term) return notify("Fill in the name, class, subject and term.");
    run(supabase.from("cats").insert({ school_id: SCHOOL_ID, name: form.name.trim(), class_id: form.class_id,
      subject_id: form.subject_id, term: form.term, year: Number(form.year), max_marks: Number(form.max_marks) || 30 }),
      () => { setForm({ year: form.year, max_marks: form.max_marks }); notify("CAT created."); });
  };

  const saveMarks = () => {
    const rows = [];
    for (const s of roster) {
      const raw = scores[s.id];
      if (raw === undefined || raw === "") continue;
      const score = Number(raw);
      if (!Number.isFinite(score) || score < 0 || score > Number(cat.max_marks)) return notify(`${s.full_name}: enter a mark from 0 to ${cat.max_marks}.`);
      rows.push({ school_id: SCHOOL_ID, cat_id: cat.id, student_id: s.id, score });
    }
    if (!rows.length) return notify("No marks entered.");
    run(supabase.from("cat_marks").upsert(rows, { onConflict: "cat_id,student_id" }), () => notify(`${rows.length} marks saved.`));
  };

  const remove = c => {
    if (window.confirm(`Delete "${c.name}" and all its marks?`)) run(supabase.from("cats").delete().eq("id", c.id), () => setCatId(""));
  };

  // Each student's average across every CAT their class has taken
  const averages = cat ? roster.map(s => {
    const mine = data.cat_marks.filter(m => m.student_id === s.id).map(m => {
      const c = data.cats.find(x => x.id === m.cat_id);
      return c ? pct(m.score, c.max_marks) : null;
    }).filter(v => v !== null);
    return { student: s, count: mine.length, avg: mean(mine) };
  }).sort((a, b) => (b.avg ?? -1) - (a.avg ?? -1)) : [];

  return (
    <div className="space-y-5">
      <section className={panel}>
        <div><h2 className="text-lg font-bold">Create a CAT</h2><p className="text-sm text-slate-500">A continuous assessment test for one subject in one class.</p></div>
        <div className="grid gap-4 sm:grid-cols-3">
          <Label text="Name"><input className={field} placeholder="CAT 1" value={form.name || ""} onChange={e => set("name", e.target.value)} /></Label>
          <Label text="Class"><select className={field} value={form.class_id || ""} onChange={e => set("class_id", e.target.value)}>
            <option value="">Select class</option>{data.classes.map(c => <option key={c.id} value={c.id}>{c.class_name} {c.stream}</option>)}</select></Label>
          <Label text="Subject"><select className={field} value={form.subject_id || ""} onChange={e => set("subject_id", e.target.value)}>
            <option value="">Select subject</option>{data.subjects.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}</select></Label>
          <Label text="Term"><select className={field} value={form.term || ""} onChange={e => set("term", e.target.value)}>
            <option value="">Select term</option>{terms.map(t => <option key={t}>{t}</option>)}</select></Label>
          <Label text="Year"><input type="number" className={field} value={form.year} onChange={e => set("year", e.target.value)} /></Label>
          <Label text="Maximum marks"><input type="number" min="1" className={field} value={form.max_marks} onChange={e => set("max_marks", e.target.value)} /></Label>
        </div>
        <button className={primary} disabled={busy} onClick={create}><Plus size={16} /> Create CAT</button>
      </section>

      <section className={panel}>
        <h2 className="text-lg font-bold">CATs</h2>
        {data.cats.length === 0 ? <p className="text-sm text-slate-500">No CATs created yet.</p> : (
          <div className="overflow-x-auto"><table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500"><tr>
              {["CAT", "Class", "Subject", "Term", "Out of", "Marks entered", ""].map(h => <th key={h} className={th}>{h}</th>)}</tr></thead>
            <tbody>{data.cats.map(c => <tr key={c.id} className={`border-t ${c.id === catId ? "bg-blue-50" : ""}`}>
              <td className="p-3 font-semibold">{c.name}</td><td className="p-3">{className(c.class_id)}</td><td className="p-3">{subjectName(data, c.subject_id)}</td>
              <td className="p-3">{c.term} {c.year}</td><td className="p-3">{c.max_marks}</td>
              <td className="p-3">{data.cat_marks.filter(m => m.cat_id === c.id).length}</td>
              <td className="p-3"><div className="flex gap-2">
                <button className="text-blue-700 font-semibold" onClick={() => choose(c.id)}>Open</button>
                {isAdmin && <button className="text-red-600" onClick={() => remove(c)} aria-label="Delete CAT"><Trash2 size={16} /></button>}
              </div></td></tr>)}</tbody></table></div>)}
      </section>

      {cat && <>
        <section className={panel}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div><h2 className="text-lg font-bold">{cat.name}: {subjectName(data, cat.subject_id)}, {className(cat.class_id)}</h2>
              <p className="text-sm text-slate-500">Enter each mark out of {cat.max_marks}. Leave a box empty if the student did not sit it.</p></div>
            <button className={primary} disabled={busy} onClick={saveMarks}><Save size={16} /> Save marks</button>
          </div>
          {roster.length === 0 ? <p className="text-sm text-slate-500">No active students are registered in this class.</p> : (
            <div className="overflow-x-auto"><table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500"><tr><th className={th}>Admission no.</th><th className={th}>Student</th><th className={th}>Mark</th></tr></thead>
              <tbody>{roster.map(s => <tr key={s.id} className="border-t"><td className="p-3">{s.admission_number}</td><td className="p-3 font-semibold">{s.full_name}</td>
                <td className="p-3"><input type="number" min="0" max={cat.max_marks} className={`${field} max-w-[7rem]`} value={scores[s.id] ?? ""} onChange={e => setScores(v => ({ ...v, [s.id]: e.target.value }))} /></td></tr>)}</tbody></table></div>)}
        </section>

        <section className={panel}>
          <h2 className="text-lg font-bold">Class performance</h2>
          <div className="grid gap-3 sm:grid-cols-4">
            {[["Students marked", `${catMarks.length} of ${roster.length}`], ["Class average", `${show(mean(percents))}%`],
              ["Highest", `${show(percents.length ? Math.max(...percents) : null)}%`], ["Lowest", `${show(percents.length ? Math.min(...percents) : null)}%`]]
              .map(([l, v]) => <div key={l} className="rounded-xl bg-slate-50 p-4"><p className="text-xs text-slate-500">{l}</p><p className="text-xl font-bold">{v}</p></div>)}
          </div>
          <h3 className="pt-3 font-bold">Individual averages across all CATs</h3>
          <div className="overflow-x-auto"><table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500"><tr><th className={th}>Student</th><th className={th}>CATs taken</th><th className={th}>Average %</th><th className={th}>Grade</th></tr></thead>
            <tbody>{averages.map(r => <tr key={r.student.id} className="border-t"><td className="p-3 font-semibold">{r.student.full_name}</td><td className="p-3">{r.count}</td>
              <td className="p-3">{show(r.avg)}</td><td className="p-3">{gradeFor(r.avg, curriculumOf(data, cat.class_id))}</td></tr>)}</tbody></table></div>
        </section>
      </>}
    </div>
  );
}

// ---------- Student: own CAT results ----------
export function StudentCats({ data }) {
  const student = data.students[0];
  const rows = data.cat_marks.filter(m => m.student_id === student?.id).map(m => ({ m, cat: data.cats.find(c => c.id === m.cat_id) })).filter(r => r.cat);
  const average = mean(rows.map(r => pct(r.m.score, r.cat.max_marks)));
  return (
    <section className={panel}>
      <div><h2 className="text-lg font-bold">My CAT results</h2><p className="text-sm text-slate-500">Average {show(average)}%, grade {gradeFor(average, curriculumOf(data, student?.class_id))}</p></div>
      {rows.length === 0 ? <p className="text-sm text-slate-500">No CAT results yet.</p> : (
        <div className="overflow-x-auto"><table className="w-full text-left text-sm">
          <thead className="bg-slate-50 text-xs uppercase text-slate-500"><tr>{["CAT", "Subject", "Term", "Score", "Percent"].map(h => <th key={h} className={th}>{h}</th>)}</tr></thead>
          <tbody>{rows.map(({ m, cat }) => <tr key={m.id} className="border-t"><td className="p-3 font-semibold">{cat.name}</td><td className="p-3">{subjectName(data, cat.subject_id)}</td>
            <td className="p-3">{cat.term} {cat.year}</td><td className="p-3">{m.score} / {cat.max_marks}</td><td className="p-3">{show(pct(m.score, cat.max_marks))}%</td></tr>)}</tbody></table></div>)}
    </section>
  );
}

// ---------- Transcript: staff pick a student; a student only ever gets their own ----------
export function Transcript({ data, isStudent }) {
  const [pickedId, setPickedId] = useState("");
  const student = isStudent ? data.students[0] : data.students.find(s => s.id === pickedId);
  const years = [...new Set([...data.exams.map(e => e.year), ...data.cats.map(c => c.year)])].sort((a, b) => b - a);
  const [yearPick, setYearPick] = useState("");
  const year = Number(yearPick || years[0]);

  const build = student => {
    const bySubject = {};
    const slot = id => (bySubject[id] ||= { cats: [], exams: [] });
    data.cat_marks.filter(m => m.student_id === student.id).forEach(m => {
      const c = data.cats.find(x => x.id === m.cat_id);
      if (c && c.year === year) slot(c.subject_id).cats.push(pct(m.score, c.max_marks));
    });
    data.marks.filter(m => m.student_id === student.id).forEach(m => {
      const e = data.exams.find(x => x.id === m.exam_id);
      if (e && e.year === year) slot(m.subject_id).exams.push(pct(m.score, e.max_marks));
    });
    const curriculum = curriculumOf(data, student.class_id);
    const rows = Object.entries(bySubject).map(([id, v]) => {
      const cat = mean(v.cats), exam = mean(v.exams);
      const overall = cat !== null && exam !== null ? cat * CAT_WEIGHT + exam * (1 - CAT_WEIGHT) : cat ?? exam;
      return { name: subjectName(data, id), cat, exam, overall, grade: gradeFor(overall, curriculum) };
    }).sort((a, b) => a.name.localeCompare(b.name));
    const overall = mean(rows.map(r => r.overall).filter(v => v !== null));
    return { rows, overall, grade: gradeFor(overall, curriculum) };
  };

  const result = student && year ? build(student) : null;
  const className = student ? data.classes.find(c => c.id === student.class_id) : null;

  const sheetFor = s => {
    const cls = data.classes.find(c => c.id === s.class_id);
    return { ...build(s), student: s, year, weight: CAT_WEIGHT, official: !isStudent,
      className: cls ? `${cls.class_name} ${cls.stream || ""}`.trim() : "", curriculum: cls?.curriculum };
  };
  const auth = useAuth();
  const [preparedBy, setPreparedBy] = useState(null);
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const officer = preparedBy ?? auth?.profile?.full_name ?? "";

  // Each copy is recorded first, which gives it a reference and QR code.
  // The database only lets students record unofficial copies of their own.
  const newRef = () => {
    const stamp = new Date().toISOString().replace(/\D/g, "").slice(0, 14);
    return `SPN-${stamp}-${crypto.randomUUID().replace(/-/g, "").slice(0, 10).toUpperCase()}`;
  };
  const printAll = async sheets => {
    setBusy(true);
    setStatus("Preparing...");
    const rows = sheets.map(t => ({
      ref: newRef(), school_id: SCHOOL_ID, student_id: t.student.id,
      admission_number: t.student.admission_number, student_name: t.student.full_name,
      academic_year: year, overall: t.overall === null ? null : Number(t.overall.toFixed(1)),
      grade: t.grade, official: !isStudent
    }));
    const { error } = await supabase.from("transcript_issues").insert(rows);
    setStatus(error ? `Printed without a QR code: ${error.message}` : "");
    setBusy(false);
    printTranscripts(sheets.map((t, i) => ({ ...t, ref: error ? null : rows[i].ref, preparedBy: isStudent ? "" : officer })));
  };
  const print = () => printAll([sheetFor(student)]);

  const [classPick, setClassPick] = useState("");
  const classSheets = classPick && year
    ? data.students.filter(s => s.class_id === classPick && s.status !== "inactive").map(sheetFor).filter(t => t.rows.length)
    : [];

  return (
    <section className={panel}>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div><h2 className="text-lg font-bold">{isStudent ? "Provisional transcript" : "Official academic transcript"}</h2><p className="text-sm text-slate-500">{isStudent ? "Not an official document. Ask the Academic Office for a signed and stamped transcript." : "Office of Academics. Print it, sign it and stamp it before giving it to the student."}</p></div>
        <button className={primary} disabled={busy || !result?.rows.length} onClick={print}><Printer size={16} /> Print / save PDF</button>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        {!isStudent && <Label text="Student"><select className={field} value={pickedId} onChange={e => setPickedId(e.target.value)}>
          <option value="">Select student</option>{data.students.map(s => <option key={s.id} value={s.id}>{s.admission_number}: {s.full_name}</option>)}</select></Label>}
        <Label text="Academic year"><select className={field} value={year || ""} onChange={e => setYearPick(e.target.value)}>
          {years.length === 0 && <option value="">No records</option>}{years.map(y => <option key={y}>{y}</option>)}</select></Label>
      </div>
      {status && <p role="status" className="text-sm font-semibold">{status}</p>}
      {!isStudent && <div className="flex flex-wrap items-end gap-3">
        <Label text="Prepared by / Designation"><input className={field} value={officer} onChange={e => setPreparedBy(e.target.value)} /></Label>
        <Label text="Or a whole class"><select className={field} value={classPick} onChange={e => setClassPick(e.target.value)}>
          <option value="">Select class</option>{data.classes.map(c => <option key={c.id} value={c.id}>{c.class_name} {c.stream}</option>)}</select></Label>
        <button className={primary} disabled={busy || !classSheets.length} onClick={() => printAll(classSheets)}><Printer size={16} /> Print class ({classSheets.length})</button>
      </div>}
      {!student ? <p className="text-sm text-slate-500">Choose a student to see the transcript.</p>
        : !result?.rows.length ? <p className="text-sm text-slate-500">No CAT or examination marks for {year}.</p> : <>
        <div className="overflow-x-auto"><table className="w-full text-left text-sm">
          <thead className="bg-slate-50 text-xs uppercase text-slate-500"><tr>{["Subject", "CAT %", "Exam %", "Overall %", "Grade"].map(h => <th key={h} className={th}>{h}</th>)}</tr></thead>
          <tbody>{result.rows.map(r => <tr key={r.name} className="border-t"><td className="p-3 font-semibold">{r.name}</td><td className="p-3">{show(r.cat)}</td>
            <td className="p-3">{show(r.exam)}</td><td className="p-3 font-bold">{show(r.overall)}</td><td className="p-3 font-bold">{r.grade}</td></tr>)}</tbody></table></div>
        <p className="text-sm font-semibold">Overall: {show(result.overall)}% (grade {result.grade})</p></>}
    </section>
  );
}
