import { useCallback, useEffect, useMemo, useState } from "react";
import { Plus, Trash2, Printer, Save, RefreshCw, FileText } from "lucide-react";
import { supabase, SCHOOL_ID } from "../lib/supabase";
import { useAuth } from "../auth/AuthContext";
import { computeResults, gradeFor } from "../lib/grading";
import { printHTML, buildMarkSheetHTML, buildReportCardsHTML } from "../lib/print";

const COMMON_SUBJECTS = [
  ["Mathematics", "MAT"], ["English", "ENG"], ["Kiswahili", "KIS"], ["Biology", "BIO"], ["Chemistry", "CHE"],
  ["Physics", "PHY"], ["History", "HIS"], ["Geography", "GEO"], ["CRE", "CRE"], ["Business Studies", "BST"],
  ["Agriculture", "AGR"], ["Computer Studies", "CMP"]
];
const TERMS = ["Term 1", "Term 2", "Term 3"];
const classLabel = (c) => `${c.class_name}${c.stream ? ` - ${c.stream}` : ""}`;
const friendly = (m) => /row-level security|permission denied/i.test(m || "") ? `${m} — you may not have permission, or the academics SQL file has not been run in Supabase.` : m;
const chunks = (a, n) => { const o = []; for (let i = 0; i < a.length; i += n) o.push(a.slice(i, i + n)); return o; };
const fmt = (n, d = 1) => (n === null || n === undefined || Number.isNaN(n) ? "—" : Number(n).toFixed(d).replace(/\.0+$/, ""));

async function fetchAll(table, columns, build) {
  const out = [];
  for (let from = 0; ; from += 1000) {
    let q = supabase.from(table).select(columns).eq("school_id", SCHOOL_ID);
    if (build) q = build(q);
    const { data, error } = await q.order("id").range(from, from + 999);
    if (error) return { error };
    out.push(...data);
    if (data.length < 1000) break;
  }
  return { data: out };
}

/* ---------------- Subjects ---------------- */
function SubjectsTab({ subjects, canEdit, canDelete, reload, flash }) {
  const [name, setName] = useState(""); const [code, setCode] = useState(""); const [busy, setBusy] = useState(false);
  async function add(e) {
    e.preventDefault();
    const n = name.trim(); if (!n) return;
    if (subjects.some(s => s.name.toLowerCase() === n.toLowerCase())) { flash("error", "That subject already exists."); return; }
    setBusy(true);
    const { error } = await supabase.from("subjects").insert({ school_id: SCHOOL_ID, name: n, code: code.trim().toUpperCase() || null });
    setBusy(false);
    if (error) { flash("error", friendly(error.message)); return; }
    setName(""); setCode(""); flash("success", `${n} added.`); reload();
  }
  async function addCommon() {
    const have = new Set(subjects.map(s => s.name.toLowerCase()));
    const rows = COMMON_SUBJECTS.filter(([n]) => !have.has(n.toLowerCase())).map(([n, c]) => ({ school_id: SCHOOL_ID, name: n, code: c }));
    if (!rows.length) { flash("success", "All the common subjects are already added."); return; }
    setBusy(true);
    const { error } = await supabase.from("subjects").insert(rows);
    setBusy(false);
    if (error) { flash("error", friendly(error.message)); return; }
    flash("success", `${rows.length} subject(s) added.`); reload();
  }
  async function remove(s) {
    if (!window.confirm(`Delete ${s.name}? All marks entered for this subject will also be deleted.`)) return;
    const { error } = await supabase.from("subjects").delete().eq("id", s.id).eq("school_id", SCHOOL_ID);
    if (error) { flash("error", friendly(error.message)); return; }
    flash("success", `${s.name} deleted.`); reload();
  }
  return <>
    {canEdit && <section className="finance-panel"><div className="panel-heading"><div><h2>Add a subject</h2><p>Add subjects one by one, or add the common Kenyan subjects in one click.</p></div>
      <button className="refresh-button" onClick={addCommon} disabled={busy}><Plus size={15} /> Add common subjects</button></div>
      <form className="student-form" onSubmit={add}>
        <div className="field"><label>Subject name *</label><input required value={name} onChange={e => setName(e.target.value)} placeholder="e.g. Mathematics" /></div>
        <div className="field"><label>Short code</label><input value={code} maxLength={6} onChange={e => setCode(e.target.value)} placeholder="e.g. MAT" /></div>
        <button className="primary-button" disabled={busy}>Save subject</button></form></section>}
    <section className="finance-panel"><div className="panel-heading"><div><h2>Subjects</h2><p>{subjects.length} subject(s)</p></div></div>
      {subjects.length === 0 ? <div className="table-empty">No subjects yet.</div> :
        <div className="table-wrap"><table><thead><tr><th>Subject</th><th>Code</th>{canDelete && <th>Actions</th>}</tr></thead><tbody>
          {subjects.map(s => <tr key={s.id}><td>{s.name}</td><td>{s.code || "—"}</td>{canDelete && <td className="row-actions"><button className="icon-btn danger" title="Delete" onClick={() => remove(s)}><Trash2 size={14} /></button></td>}</tr>)}</tbody></table></div>}
    </section></>;
}

/* ---------------- Exams ---------------- */
function ExamsTab({ exams, canEdit, canDelete, reload, flash }) {
  const [form, setForm] = useState({ name: "", term: "Term 1", year: new Date().getFullYear(), max_marks: 100 });
  const [busy, setBusy] = useState(false);
  async function add(e) {
    e.preventDefault();
    const max = Number(form.max_marks);
    if (!form.name.trim() || !(max > 0)) { flash("error", "Enter the exam name and a valid 'marked out of' number."); return; }
    setBusy(true);
    const { error } = await supabase.from("exams").insert({ school_id: SCHOOL_ID, name: form.name.trim(), term: form.term, year: Number(form.year), max_marks: max });
    setBusy(false);
    if (error) { flash("error", friendly(error.message)); return; }
    setForm({ ...form, name: "" }); flash("success", "Exam created."); reload();
  }
  async function remove(x) {
    if (!window.confirm(`Delete "${x.name}"? All marks entered for this exam will also be deleted.`)) return;
    const { error } = await supabase.from("exams").delete().eq("id", x.id).eq("school_id", SCHOOL_ID);
    if (error) { flash("error", friendly(error.message)); return; }
    flash("success", "Exam deleted."); reload();
  }
  return <>
    {canEdit && <section className="finance-panel"><div className="panel-heading"><div><h2>Create an exam</h2><p>For example "Opening Exam", "Mid-Term" or "End of Term".</p></div></div>
      <form className="student-form" onSubmit={add}>
        <div className="field"><label>Exam name *</label><input required value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} placeholder="e.g. End of Term 1 Exam" /></div>
        <div className="field"><label>Term</label><select value={form.term} onChange={e => setForm({ ...form, term: e.target.value })}>{TERMS.map(t => <option key={t}>{t}</option>)}</select></div>
        <div className="field"><label>Year</label><input type="number" value={form.year} onChange={e => setForm({ ...form, year: e.target.value })} /></div>
        <div className="field"><label>Each subject marked out of</label><input type="number" min="1" value={form.max_marks} onChange={e => setForm({ ...form, max_marks: e.target.value })} /></div>
        <button className="primary-button" disabled={busy}>Create exam</button></form></section>}
    <section className="finance-panel"><div className="panel-heading"><div><h2>Exams</h2><p>{exams.length} exam(s)</p></div></div>
      {exams.length === 0 ? <div className="table-empty">No exams yet.</div> :
        <div className="table-wrap"><table><thead><tr><th>Exam</th><th>Term</th><th>Year</th><th>Out of</th>{canDelete && <th>Actions</th>}</tr></thead><tbody>
          {exams.map(x => <tr key={x.id}><td>{x.name}</td><td>{x.term}</td><td>{x.year}</td><td className="amount-cell">{x.max_marks}</td>{canDelete && <td className="row-actions"><button className="icon-btn danger" title="Delete" onClick={() => remove(x)}><Trash2 size={14} /></button></td>}</tr>)}</tbody></table></div>}
    </section></>;
}

/* ---------------- Marks entry ---------------- */
function MarksTab({ exams, classes, subjects, students, canEdit, flash }) {
  const [examId, setExamId] = useState(""); const [classId, setClassId] = useState(""); const [subjectId, setSubjectId] = useState("");
  const [values, setValues] = useState({}); const [existing, setExisting] = useState({});
  const [loading, setLoading] = useState(false); const [saving, setSaving] = useState(false);
  useEffect(() => { if (!examId && exams[0]) setExamId(exams[0].id); }, [exams, examId]);
  useEffect(() => { if (!classId && classes[0]) setClassId(classes[0].id); }, [classes, classId]);
  useEffect(() => { if (!subjectId && subjects[0]) setSubjectId(subjects[0].id); }, [subjects, subjectId]);

  const exam = exams.find(x => x.id === examId);
  const roster = useMemo(() => students.filter(s => s.class_id === classId && s.status !== "inactive").sort((a, b) => a.full_name.localeCompare(b.full_name)), [students, classId]);

  const load = useCallback(async () => {
    if (!examId || !subjectId) return;
    setLoading(true);
    const r = await fetchAll("marks", "id, student_id, score", q => q.eq("exam_id", examId).eq("subject_id", subjectId));
    setLoading(false);
    if (r.error) { flash("error", friendly(r.error.message)); return; }
    const ex = {}, vals = {};
    r.data.forEach(m => { ex[m.student_id] = m; vals[m.student_id] = String(Number(m.score)); });
    setExisting(ex); setValues(vals);
  }, [examId, subjectId, flash]);
  useEffect(() => { load(); }, [load]);

  const filled = roster.filter(s => (values[s.id] ?? "").trim() !== "").length;
  const nums = roster.map(s => Number(values[s.id])).filter((n, i) => (values[roster[i].id] ?? "").trim() !== "" && !Number.isNaN(n));
  const classMean = nums.length ? nums.reduce((a, b) => a + b, 0) / nums.length : null;

  async function save() {
    if (!exam) return;
    const upserts = [], deletes = [], bad = [];
    roster.forEach(s => {
      const raw = (values[s.id] ?? "").trim(); const ex = existing[s.id];
      if (raw === "") { if (ex) deletes.push(ex.id); return; }
      const n = Number(raw);
      if (Number.isNaN(n) || n < 0 || n > exam.max_marks) { bad.push(s.full_name); return; }
      if (!ex || Number(ex.score) !== n) upserts.push({ school_id: SCHOOL_ID, exam_id: examId, subject_id: subjectId, student_id: s.id, score: n });
    });
    if (bad.length) { flash("error", `Marks must be between 0 and ${exam.max_marks}. Check: ${bad.slice(0, 5).join(", ")}${bad.length > 5 ? "…" : ""}`); return; }
    if (!upserts.length && !deletes.length) { flash("success", "Nothing has changed."); return; }
    setSaving(true);
    for (const part of chunks(upserts, 200)) {
      const { error } = await supabase.from("marks").upsert(part, { onConflict: "exam_id,student_id,subject_id" });
      if (error) { setSaving(false); flash("error", friendly(error.message)); return; }
    }
    for (const part of chunks(deletes, 100)) {
      const { error } = await supabase.from("marks").delete().in("id", part);
      if (error) { setSaving(false); flash("error", friendly(error.message)); return; }
    }
    setSaving(false);
    flash("success", `Saved ${upserts.length} mark(s)${deletes.length ? `, cleared ${deletes.length}` : ""}.`);
    await load();
  }

  if (!exams.length || !subjects.length || !classes.length) return <section className="finance-panel"><div className="table-empty">Before entering marks you need at least one exam, one subject and one class (with students). Set up the missing ones in the other tabs.</div></section>;
  return <section className="finance-panel">
    <div className="panel-heading"><div><h2>Enter marks</h2><p>Pick the exam, class and subject, type each score, and press Enter to jump to the next student.</p></div></div>
    <div className="pick-row">
      <div className="field"><label>Exam</label><select value={examId} onChange={e => setExamId(e.target.value)}>{exams.map(x => <option key={x.id} value={x.id}>{x.name} ({x.term} {x.year})</option>)}</select></div>
      <div className="field"><label>Class</label><select value={classId} onChange={e => setClassId(e.target.value)}>{classes.map(c => <option key={c.id} value={c.id}>{classLabel(c)}</option>)}</select></div>
      <div className="field"><label>Subject</label><select value={subjectId} onChange={e => setSubjectId(e.target.value)}>{subjects.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}</select></div>
    </div>
    {loading ? <div className="table-empty">Loading marks…</div> : roster.length === 0 ? <div className="table-empty">This class has no active students.</div> : <>
      <div className="import-summary"><span className="status-pill completed">{filled} of {roster.length} entered</span>{classMean !== null && <span className="status-pill approved">Class mean: {fmt(classMean)} / {exam?.max_marks}</span>}</div>
      <div className="table-wrap"><table><thead><tr><th>#</th><th>Adm no.</th><th>Student</th><th>Score (out of {exam?.max_marks})</th></tr></thead><tbody>
        {roster.map((s, i) => <tr key={s.id}><td>{i + 1}</td><td className="amount-cell">{s.admission_number}</td><td>{s.full_name}</td>
          <td><input className="mark-input" data-mark={i} type="number" step="0.01" min="0" max={exam?.max_marks} disabled={!canEdit}
            value={values[s.id] ?? ""} onChange={e => setValues({ ...values, [s.id]: e.target.value })}
            onKeyDown={e => { if (e.key === "Enter") { e.preventDefault(); document.querySelector(`[data-mark="${i + 1}"]`)?.focus(); } }} /></td></tr>)}</tbody></table></div>
      {canEdit && <button className="primary-button import-go" onClick={save} disabled={saving}><Save size={16} /> {saving ? "Saving…" : "Save marks"}</button>}
    </>}
  </section>;
}

/* ---------------- Results (staff) ---------------- */
function ResultsTab({ exams, classes, subjects, students, flash }) {
  const [examId, setExamId] = useState(""); const [classId, setClassId] = useState("");
  const [marks, setMarks] = useState([]); const [loading, setLoading] = useState(false);
  useEffect(() => { if (!examId && exams[0]) setExamId(exams[0].id); }, [exams, examId]);
  useEffect(() => { if (!classId && classes[0]) setClassId(classes[0].id); }, [classes, classId]);
  const exam = exams.find(x => x.id === examId); const cls = classes.find(c => c.id === classId);
  const load = useCallback(async () => {
    if (!examId) return;
    setLoading(true);
    const r = await fetchAll("marks", "student_id, subject_id, score", q => q.eq("exam_id", examId));
    setLoading(false);
    if (r.error) { flash("error", friendly(r.error.message)); return; }
    setMarks(r.data);
  }, [examId, flash]);
  useEffect(() => { load(); }, [load]);

  const roster = useMemo(() => students.filter(s => s.class_id === classId && s.status !== "inactive"), [students, classId]);
  const result = useMemo(() => (exam && cls ? computeResults(roster, subjects, marks, exam.max_marks, cls.curriculum) : null), [roster, subjects, marks, exam, cls]);
  const payload = result && { exam, className: cls ? classLabel(cls) : "", curriculum: cls?.curriculum, ...result };

  if (!exams.length || !classes.length) return <section className="finance-panel"><div className="table-empty">Create an exam and a class first.</div></section>;
  return <section className="finance-panel">
    <div className="panel-heading"><div><h2>Class results</h2><p>Totals, mean, grade and position for every student.</p></div>
      <div className="student-actions"><button className="refresh-button" onClick={load}><RefreshCw size={15} /> Refresh</button>
        <button className="refresh-button" disabled={!result || !result.rows.some(r => r.count)} onClick={() => printHTML(buildMarkSheetHTML(payload))}><Printer size={15} /> Print mark sheet</button>
        <button className="refresh-button" disabled={!result || !result.rows.some(r => r.count)} onClick={() => printHTML(buildReportCardsHTML(payload))}><FileText size={15} /> Print report cards</button></div></div>
    <div className="pick-row">
      <div className="field"><label>Exam</label><select value={examId} onChange={e => setExamId(e.target.value)}>{exams.map(x => <option key={x.id} value={x.id}>{x.name} ({x.term} {x.year})</option>)}</select></div>
      <div className="field"><label>Class</label><select value={classId} onChange={e => setClassId(e.target.value)}>{classes.map(c => <option key={c.id} value={c.id}>{classLabel(c)}</option>)}</select></div>
    </div>
    {loading ? <div className="table-empty">Loading results…</div> : !result || result.usedSubjects.length === 0 ? <div className="table-empty">No marks have been entered for this class and exam yet.</div> :
      <div className="table-wrap"><table><thead><tr><th>Pos</th><th>Student</th>{result.usedSubjects.map(s => <th key={s.id} title={s.name}>{s.code || s.name.slice(0, 4)}</th>)}<th>Total</th><th>Mean %</th><th>Grade</th></tr></thead><tbody>
        {result.rows.map(r => <tr key={r.student.id}><td className="amount-cell">{r.position ?? "—"}</td><td>{r.student.full_name}</td>
          {result.usedSubjects.map(s => <td key={s.id}>{r.scores[s.id] === undefined ? "—" : fmt(r.scores[s.id], 2)}</td>)}
          <td className="amount-cell">{fmt(r.total, 2)}</td><td>{fmt(r.mean)}%</td><td><span className="status-pill approved">{r.grade}</span></td></tr>)}</tbody></table></div>}
  </section>;
}

/* ---------------- My results (student role) ---------------- */
function MyResults({ student, exams, subjects, flash }) {
  const [marks, setMarks] = useState([]); const [examId, setExamId] = useState(""); const [curriculum, setCurriculum] = useState("");
  useEffect(() => {
    (async () => {
      if (!student?.id) return;
      const r = await fetchAll("marks", "exam_id, subject_id, score", q => q.eq("student_id", student.id));
      if (r.error) { flash("error", friendly(r.error.message)); return; }
      setMarks(r.data);
      const s = await supabase.from("students").select("class_id").eq("id", student.id).maybeSingle();
      if (s.data?.class_id) { const c = await supabase.from("classes").select("curriculum").eq("id", s.data.class_id).maybeSingle(); setCurriculum(c.data?.curriculum || ""); }
    })();
  }, [student, flash]);
  const myExams = exams.filter(x => marks.some(m => m.exam_id === x.id));
  useEffect(() => { if (!examId && myExams[0]) setExamId(myExams[0].id); }, [myExams, examId]);
  const exam = exams.find(x => x.id === examId);
  const rows = marks.filter(m => m.exam_id === examId).map(m => ({ subject: subjects.find(s => s.id === m.subject_id), score: Number(m.score) })).filter(r => r.subject);
  const total = rows.reduce((a, r) => a + r.score, 0);
  const mean = rows.length && exam ? (total / (rows.length * exam.max_marks)) * 100 : null;
  return <section className="finance-panel"><div className="panel-heading"><div><h2>My results</h2><p>{student?.full_name} · {student?.admission_number}</p></div></div>
    {myExams.length === 0 ? <div className="table-empty">No results have been published for you yet.</div> : <>
      <div className="pick-row"><div className="field"><label>Exam</label><select value={examId} onChange={e => setExamId(e.target.value)}>{myExams.map(x => <option key={x.id} value={x.id}>{x.name} ({x.term} {x.year})</option>)}</select></div></div>
      <div className="table-wrap"><table><thead><tr><th>Subject</th><th>Score</th><th>Percent</th><th>Grade</th></tr></thead><tbody>
        {rows.map(r => { const p = (r.score / exam.max_marks) * 100; return <tr key={r.subject.id}><td>{r.subject.name}</td><td>{fmt(r.score, 2)} / {exam.max_marks}</td><td>{fmt(p)}%</td><td><span className="status-pill approved">{gradeFor(p, curriculum)}</span></td></tr>; })}
        <tr><td><b>Total / Mean</b></td><td><b>{fmt(total, 2)}</b></td><td><b>{fmt(mean)}%</b></td><td><span className="status-pill completed">{gradeFor(mean, curriculum)}</span></td></tr></tbody></table></div></>}
  </section>;
}

/* ---------------- page ---------------- */
export default function Academics() {
  const { role, student } = useAuth();
  const isStudent = role === "student";
  const canEdit = ["admin", "teacher"].includes(role);
  const canDelete = role === "admin";
  const [tab, setTab] = useState(isStudent ? "mine" : "marks");
  const [subjects, setSubjects] = useState([]); const [exams, setExams] = useState([]);
  const [classes, setClasses] = useState([]); const [students, setStudents] = useState([]);
  const [loading, setLoading] = useState(true); const [note, setNote] = useState(null);
  const flash = useCallback((type, text) => setNote({ type, text }), []);

  const reload = useCallback(async () => {
    setLoading(true);
    const [a, b, c, d] = await Promise.all([
      fetchAll("subjects", "id, name, code", q => q.order("name")),
      fetchAll("exams", "id, name, term, year, max_marks, created_at", q => q.order("year", { ascending: false })),
      isStudent ? { data: [] } : fetchAll("classes", "id, class_name, curriculum, stream", q => q.order("class_name")),
      isStudent ? { data: [] } : fetchAll("students", "id, admission_number, full_name, class_id, status", q => q.order("full_name"))
    ]);
    const errs = [a, b, c, d].filter(r => r.error).map(r => r.error.message);
    if (errs.length) flash("error", friendly(errs[0]));
    setSubjects(a.data || []); setExams(b.data || []); setClasses(c.data || []); setStudents(d.data || []);
    setLoading(false);
  }, [isStudent, flash]);
  useEffect(() => { reload(); }, [reload]);

  const tabs = isStudent ? [["mine", "My results"]] : [["marks", "Enter marks"], ["results", "Results"], ["exams", `Exams (${exams.length})`], ["subjects", `Subjects (${subjects.length})`]];
  return <>
    <div className="welcome-row"><div><p className="eyebrow">SCHOOL MANAGEMENT</p><h1>Academics</h1><p className="muted">Subjects, exams, marks entry, results and report cards.</p></div><span className="role-pill">ACADEMIC RECORDS</span></div>
    <div className="tab-row">{tabs.map(([k, l]) => <button key={k} className={`tab-button ${tab === k ? "active" : ""}`} onClick={() => { setTab(k); setNote(null); }}>{l}</button>)}</div>
    {note && <div className={note.type === "error" ? "error-message finance-alert" : "success-message"}>{note.text}</div>}
    {loading ? <div className="table-empty">Loading…</div> : <>
      {tab === "mine" && <MyResults student={student} exams={exams} subjects={subjects} flash={flash} />}
      {tab === "marks" && <MarksTab exams={exams} classes={classes} subjects={subjects} students={students} canEdit={canEdit} flash={flash} />}
      {tab === "results" && <ResultsTab exams={exams} classes={classes} subjects={subjects} students={students} flash={flash} />}
      {tab === "exams" && <ExamsTab exams={exams} canEdit={canEdit} canDelete={canDelete} reload={reload} flash={flash} />}
      {tab === "subjects" && <SubjectsTab subjects={subjects} canEdit={canEdit} canDelete={canDelete} reload={reload} flash={flash} />}
    </>}
  </>;
}
