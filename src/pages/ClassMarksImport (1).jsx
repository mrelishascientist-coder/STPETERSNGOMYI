import { useState } from "react";
import { supabase, SCHOOL_ID } from "../lib/supabase";
import { parseCSV, downloadCSV } from "../lib/csv";

const box = "w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm";
const btn = "rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50";
const key = v => String(v ?? "").trim().toLowerCase();
const cell = v => {
  const s = String(v ?? "");
  return `"${(/^[=+@\t\r]|^-(?!\d)/.test(s) ? "'" : "") + s.replace(/"/g, '""')}"`;
};

// Existing marks for these students in one exam, read in small batches.
async function existingMarks(examId, ids) {
  const found = [];
  for (let i = 0; i < ids.length; i += 40) {
    const { data, error } = await supabase.from("marks")
      .select("id,student_id,subject_id,score")
      .eq("school_id", SCHOOL_ID).eq("exam_id", examId)
      .in("student_id", ids.slice(i, i + 40));
    if (error) throw error;
    found.push(...data);
  }
  return found;
}

export default function ClassMarksImport({ data, notify: popup, reload }) {
  const [status, setStatus] = useState("");
  // Show every message inside this box as well as in the page pop-up.
  const notify = text => { setStatus(text); popup(text); };
  const [classId, setClassId] = useState("");
  const [examId, setExamId] = useState("");
  const [preview, setPreview] = useState(null);
  const [busy, setBusy] = useState(false);

  const exam = data.exams.find(e => e.id === examId);
  const cls = data.classes.find(c => c.id === classId);
  const students = data.students.filter(s => s.class_id === classId);

  const template = async () => {
    try {
      const old = await existingMarks(examId, students.map(s => s.id));
      const rows = [["Admission Number", "Student Name", ...data.subjects.map(s => s.code || s.name)]];
      students.forEach(st => rows.push([st.admission_number, st.full_name,
        ...data.subjects.map(sub => old.find(m => m.student_id === st.id && m.subject_id === sub.id)?.score ?? "")]));
      downloadCSV(`marks-${cls.class_name}-${cls.stream || ""}-${exam.name}.csv`.replace(/[^\w.-]+/g, "_"),
        rows.map(r => r.map(cell).join(",")).join("\n"));
    } catch (e) { notify(e.message); }
  };

  const read = async event => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setPreview(null);
    setStatus(`Reading ${file.name}...`);
    let header, rows;
    try {
      [header, ...rows] = parseCSV(await file.text());
    } catch (e) {
      return notify(`Could not read the file: ${e.message}`);
    }
    if (!header || !rows.length) return notify("The file has no student rows.");
    if (key(header[0]) !== "admission number") return notify("The first column must be Admission Number. Use the template.");

    const columns = [];
    header.forEach((title, i) => {
      if (i === 0 || ["student name", "name", "student", ""].includes(key(title))) return;
      const sub = data.subjects.find(s => key(s.code) === key(title) || key(s.name) === key(title));
      if (!sub) errors.push(`Column "${title}" is not a registered subject.`);
      else if (columns.some(c => c.sub.id === sub.id)) errors.push(`Subject "${title}" appears twice.`);
      else columns.push({ i, sub });
    });

    rows.forEach((row, n) => {
      const adm = String(row[0] || "").trim();
      const st = students.find(s => key(s.admission_number) === key(adm));
      if (!st) return errors.push(`Row ${n + 2}: ${adm || "(blank)"} is not in this class.`);
      if (seen.has(st.id)) return errors.push(`Row ${n + 2}: ${adm} appears twice.`);
      seen.add(st.id);
      columns.forEach(({ i, sub }) => {
        const text = String(row[i] ?? "").trim();
        if (!text) return; // blank = leave as it is
        const score = Number(text);
        if (!Number.isFinite(score) || score < 0 || score > Number(exam.max_marks))
          errors.push(`Row ${n + 2}, ${sub.name}: "${text}" is not a mark from 0 to ${exam.max_marks}.`);
        else records.push({ student_id: st.id, subject_id: sub.id, score });
      });
    });
    setStatus(`Checked ${file.name}. Nothing is saved yet.`);
    setPreview({ records, errors, students: seen.size, subjects: columns.length });
  };

  const save = async () => {
    setBusy(true);
    try {
      const old = await existingMarks(examId, students.map(s => s.id));
      const added = [], changed = [];
      preview.records.forEach(r => {
        const m = old.find(o => o.student_id === r.student_id && o.subject_id === r.subject_id);
        if (!m) added.push({ ...r, exam_id: examId, school_id: SCHOOL_ID });
        else if (Number(m.score) !== r.score) changed.push({ id: m.id, score: r.score });
      });
      if (added.length) {
        const { error } = await supabase.from("marks").insert(added);
        if (error) throw error;
      }
      let failed = 0;
      for (const m of changed) {
        const { data: done, error } = await supabase.from("marks")
          .update({ score: m.score }).eq("id", m.id).eq("school_id", SCHOOL_ID).select("id");
        if (error || !done?.length) failed++;
      }
      notify(`New: ${added.length}. Updated: ${changed.length - failed}. Failed: ${failed}.`);
      setPreview(null);
      reload();
    } catch (e) {
      notify(e.message);
    } finally {
      setBusy(false);
    }
  };

  const ready = classId && examId && students.length;

  return (
    <div className="space-y-3 rounded-xl border border-blue-200 bg-blue-50 p-4">
      <h3 className="font-bold text-slate-900">Import a whole class (all subjects)</h3>
      <div className="grid gap-3 sm:grid-cols-2">
        <select className={box} value={classId} disabled={busy} onChange={e => { setClassId(e.target.value); setPreview(null); setStatus(""); }}>
          <option value="">Select class</option>
          {data.classes.map(c => <option key={c.id} value={c.id}>{c.class_name} {c.stream}</option>)}
        </select>
        <select className={box} value={examId} disabled={busy} onChange={e => { setExamId(e.target.value); setPreview(null); setStatus(""); }}>
          <option value="">Select examination</option>
          {data.exams.map(e => <option key={e.id} value={e.id}>{e.name} — {e.year} {e.term}</option>)}
        </select>
      </div>
      {classId && !students.length && <p className="text-sm text-red-600">No students in this class.</p>}
      <div className="flex flex-wrap items-center gap-2">
        <button className={btn} disabled={!ready || busy} onClick={template}>1. Download class sheet</button>
        <label className={`${btn} ${ready && !busy ? "cursor-pointer" : "opacity-50"}`}>
          2. Upload filled sheet (CSV)
          <input type="file" accept=".csv" className="hidden" disabled={!ready || busy} onChange={read} />
        </label>
      </div>
      {status && <p role="status" className="text-sm font-semibold text-slate-900">{status}</p>}
      {preview && (
        <div className="space-y-2 text-sm">
          <p className="font-semibold">{preview.records.length} marks for {preview.students} students, {preview.subjects} subjects.</p>
          {preview.errors.length > 0 ? (
            <ul className="max-h-40 overflow-y-auto text-red-700">
              {preview.errors.map((e, i) => <li key={i}>{e}</li>)}
              <li className="font-semibold">Nothing has been saved. Correct the file and upload it again.</li>
            </ul>
          ) : (
            <button className={btn} disabled={busy || !preview.records.length} onClick={save}>
              {busy ? "Saving..." : "3. Save marks"}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
