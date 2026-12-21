import { useCallback, useEffect, useMemo, useState } from "react";
import { Search, UserPlus, RefreshCw, Users, X, Upload, Download, FileSpreadsheet, Plus, Pencil, Trash2 } from "lucide-react";
import { supabase, SCHOOL_ID } from "../lib/supabase";
import { readTable, downloadCSV } from "../lib/csv";
import { useAuth } from "../auth/AuthContext";

/* ---------- helpers ---------- */
const norm = (s) => String(s || "").toLowerCase().replace(/\s+/g, " ").trim();
const classKey = (name, stream) => `${norm(name)}|${norm(stream)}`;
const classLabel = (c) => `${c.class_name}${c.stream ? ` - ${c.stream}` : ""}`;
const CURRICULA = ["CBC", "8-4-4"];

async function fetchAll(table, columns, orderCol, ascending) {
  const out = [];
  const size = 1000;
  for (let from = 0; ; from += size) {
    const { data, error } = await supabase.from(table).select(columns).eq("school_id", SCHOOL_ID)
      .order(orderCol, { ascending }).order("id").range(from, from + size - 1);
    if (error) return { error };
    out.push(...data);
    if (data.length < size) break;
  }
  return { data: out };
}

const chunks = (arr, n) => { const out = []; for (let i = 0; i < arr.length; i += n) out.push(arr.slice(i, i + n)); return out; };

const friendly = (message) =>
  /row-level security|permission denied/i.test(message || "")
    ? `${message} — you may not have permission for this, or the permissions SQL file has not been run in Supabase.`
    : /foreign key|violates/i.test(message || "")
      ? "This record is linked to other records (e.g. fees), so it cannot be deleted. Mark the student inactive instead."
      : message;

/* ---------- generic file import panel ---------- */
function ImportPanel({ title, hint, templateName, templateText, aliases, required, buildPlan, runImport, columns, onClose, onDone }) {
  const [fileName, setFileName] = useState("");
  const [records, setRecords] = useState(null);
  const [problem, setProblem] = useState("");
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState("");
  const [result, setResult] = useState("");

  async function onFile(event) {
    const file = event.target.files?.[0];
    setRecords(null); setProblem(""); setResult(""); setFileName(file ? file.name : "");
    if (!file) return;
    if (/\.xlsx?$/i.test(file.name)) {
      setProblem("Excel files can't be read directly. In Excel choose File → Save As → CSV (Comma delimited), then upload that CSV file.");
      return;
    }
    const parsed = readTable(await file.text(), aliases);
    if (parsed.empty) { setProblem("The file has no data rows. The first row must be the column headings."); return; }
    const missing = required.filter(f => parsed.index[f] === undefined);
    if (missing.length) { setProblem(`Missing column(s): ${missing.join(", ")}. Download the template to see the expected headings.`); return; }
    setRecords(parsed.records);
  }

  const plan = useMemo(() => (records ? buildPlan(records) : []), [records, buildPlan]);
  const okRows = plan.filter(p => p.status === "ok");
  const skipped = plan.filter(p => p.status === "skip").length;
  const errors = plan.filter(p => p.status === "error").length;

  async function start() {
    setBusy(true); setResult(""); setProgress("Starting…");
    const outcome = await runImport(okRows.map(p => p.data), setProgress);
    setBusy(false); setProgress("");
    setResult(outcome.message);
    if (outcome.added > 0) { setRecords(null); setFileName(""); await onDone(); }
  }

  return <section className="finance-panel">
    <div className="panel-heading"><div><h2>{title}</h2><p>{hint}</p></div>
      <button className="icon-close" onClick={onClose} aria-label="Close"><X size={18} /></button></div>
    <div className="import-bar">
      <label className="file-drop"><FileSpreadsheet size={18} /><span>{fileName || "Choose a CSV file…"}</span>
        <input type="file" accept=".csv,text/csv,.xlsx,.xls" onChange={onFile} disabled={busy} /></label>
      <button className="refresh-button" type="button" onClick={() => downloadCSV(templateName, templateText)}><Download size={15} /> Download template</button>
    </div>
    {problem && <div className="error-message">{problem}</div>}
    {records && <>
      <div className="import-summary">
        <span className="status-pill completed">{okRows.length} ready to import</span>
        {skipped > 0 && <span className="status-pill pending">{skipped} skipped (already exist / duplicates)</span>}
        {errors > 0 && <span className="status-pill rejected">{errors} with problems</span>}
      </div>
      <div className="table-wrap import-preview"><table><thead><tr>{columns.map(c => <th key={c.key}>{c.label}</th>)}<th>Result</th></tr></thead>
        <tbody>{plan.slice(0, 12).map((p, i) => <tr key={i}>{columns.map(c => <td key={c.key}>{p.data[c.key] || "—"}</td>)}
          <td><span className={`status-pill ${p.status === "ok" ? "completed" : p.status === "skip" ? "pending" : "rejected"}`}>{p.status === "ok" ? "OK" : p.note}</span></td></tr>)}</tbody></table></div>
      {plan.length > 12 && <p className="muted import-more">Showing the first 12 of {plan.length} rows.</p>}
      <button className="primary-button import-go" disabled={busy || okRows.length === 0} onClick={start}>
        <Upload size={16} /> {busy ? (progress || "Importing…") : `Import ${okRows.length} record(s)`}</button>
    </>}
    {result && <div className="success-message">{result}</div>}
  </section>;
}

/* ---------- main page ---------- */
export default function Students() {
  const { role } = useAuth();
  const canEdit = ["admin", "teacher"].includes(role);
  const canDelete = role === "admin";
  const [tab, setTab] = useState("students");
  const [students, setStudents] = useState([]);
  const [classes, setClasses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [search, setSearch] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [showImport, setShowImport] = useState(false);
  const [showClassForm, setShowClassForm] = useState(false);
  const [showClassImport, setShowClassImport] = useState(false);
  const [form, setForm] = useState({ admission_number: "", full_name: "", class_id: "", status: "active" });
  const [classForm, setClassForm] = useState({ class_name: "", curriculum: "CBC", stream: "" });
  const [editingStudent, setEditingStudent] = useState(null);
  const [editingClass, setEditingClass] = useState(null);
  const [selected, setSelected] = useState(() => new Set());
  const [bulkClass, setBulkClass] = useState("");

  const loadData = useCallback(async () => {
    setLoading(true); setError("");
    const [s, c] = await Promise.all([
      fetchAll("students", "id, admission_number, full_name, status, class_id, created_at", "created_at", false),
      fetchAll("classes", "id, class_name, curriculum, stream", "class_name", true)
    ]);
    const errs = [];
    if (s.error) errs.push(s.error.message); else setStudents(s.data);
    if (c.error) errs.push(`Classes: ${c.error.message}`); else setClasses(c.data);
    if (errs.length) setError(errs.join(" | "));
    setLoading(false);
  }, []);

  useEffect(() => { loadData(); }, [loadData]);

  const classMap = useMemo(() => Object.fromEntries(classes.map(c => [c.id, classLabel(c)])), [classes]);
  const countByClass = useMemo(() => {
    const m = {}; students.forEach(s => { if (s.class_id) m[s.class_id] = (m[s.class_id] || 0) + 1; }); return m;
  }, [students]);
  const filtered = students.filter(s => `${s.full_name} ${s.admission_number} ${classMap[s.class_id] || ""}`.toLowerCase().includes(search.toLowerCase()));

  /* ----- register one student ----- */
  async function registerStudent(event) {
    event.preventDefault(); setError(""); setSuccess("");
    const admission = form.admission_number.trim();
    const name = form.full_name.trim();
    if (!admission || !name) { setError("Enter the student's full name and admission number."); return; }
    setSaving(true);
    const { error: insertError } = await supabase.from("students").insert({
      school_id: SCHOOL_ID, admission_number: admission, full_name: name,
      class_id: form.class_id || null, status: form.status
    });
    setSaving(false);
    if (insertError) { setError(insertError.code === "23505" ? "That admission number is already in use." : friendly(insertError.message)); return; }
    setSuccess(`${name} has been registered successfully.`);
    setForm({ admission_number: "", full_name: "", class_id: "", status: "active" });
    setShowForm(false);
    await loadData();
  }

  /* ----- add one class ----- */
  async function addClass(event) {
    event.preventDefault(); setError(""); setSuccess("");
    const name = classForm.class_name.trim();
    const stream = classForm.stream.trim();
    if (!name) { setError("Enter the class name, e.g. Grade 10."); return; }
    if (classes.some(c => classKey(c.class_name, c.stream) === classKey(name, stream))) { setError("That class / stream already exists."); return; }
    setSaving(true);
    const { error: insertError } = await supabase.from("classes").insert({
      school_id: SCHOOL_ID, class_name: name, curriculum: classForm.curriculum, stream: stream || null
    });
    setSaving(false);
    if (insertError) { setError(friendly(insertError.message)); return; }
    setSuccess(`Class ${name}${stream ? ` - ${stream}` : ""} has been added.`);
    setClassForm({ class_name: "", curriculum: classForm.curriculum, stream: "" });
    setShowClassForm(false);
    await loadData();
  }

  /* ----- edit / delete: students ----- */
  async function saveStudentEdit(event) {
    event.preventDefault(); setError(""); setSuccess("");
    const e = editingStudent;
    const admission = e.admission_number.trim(), name = e.full_name.trim();
    if (!admission || !name) { setError("Admission number and full name are required."); return; }
    setSaving(true);
    const { error: ue } = await supabase.from("students").update({
      admission_number: admission, full_name: name, class_id: e.class_id || null, status: e.status
    }).eq("id", e.id).eq("school_id", SCHOOL_ID);
    setSaving(false);
    if (ue) { setError(ue.code === "23505" ? "That admission number is already used by another student." : friendly(ue.message)); return; }
    setSuccess(`${name} has been updated.`);
    setEditingStudent(null);
    await loadData();
  }

  async function deleteStudent(s) {
    if (!window.confirm(`Delete ${s.full_name} (${s.admission_number})? This cannot be undone.`)) return;
    setError(""); setSuccess("");
    const { error: de } = await supabase.from("students").delete().eq("id", s.id).eq("school_id", SCHOOL_ID);
    if (de) { setError(friendly(de.message)); return; }
    setSuccess(`${s.full_name} has been deleted.`);
    await loadData();
  }

  const toggleOne = (id) => setSelected(prev => { const n = new Set(prev); n.has(id) ? n.delete(id) : n.add(id); return n; });
  const allShownSelected = filtered.length > 0 && filtered.every(s => selected.has(s.id));
  const toggleAll = () => setSelected(prev => {
    const n = new Set(prev);
    if (allShownSelected) filtered.forEach(s => n.delete(s.id)); else filtered.forEach(s => n.add(s.id));
    return n;
  });

  async function bulkUpdate(patch, label) {
    const ids = [...selected];
    if (!ids.length) return;
    setError(""); setSuccess(""); setSaving(true);
    for (const part of chunks(ids, 100)) {
      const { error: ue } = await supabase.from("students").update(patch).in("id", part).eq("school_id", SCHOOL_ID);
      if (ue) { setSaving(false); setError(friendly(ue.message)); await loadData(); return; }
    }
    setSaving(false);
    setSuccess(`${ids.length} student(s) ${label}.`);
    setSelected(new Set()); setBulkClass("");
    await loadData();
  }

  async function bulkDelete() {
    const ids = [...selected];
    if (!ids.length || !window.confirm(`Delete ${ids.length} selected student(s)? This cannot be undone.`)) return;
    setError(""); setSuccess(""); setSaving(true);
    for (const part of chunks(ids, 100)) {
      const { error: de } = await supabase.from("students").delete().in("id", part).eq("school_id", SCHOOL_ID);
      if (de) { setSaving(false); setError(friendly(de.message)); await loadData(); return; }
    }
    setSaving(false);
    setSuccess(`${ids.length} student(s) deleted.`);
    setSelected(new Set());
    await loadData();
  }

  /* ----- edit / delete: classes ----- */
  async function saveClassEdit(event) {
    event.preventDefault(); setError(""); setSuccess("");
    const e = editingClass;
    const name = e.class_name.trim(), stream = (e.stream || "").trim();
    if (!name) { setError("Class name is required."); return; }
    if (classes.some(c => c.id !== e.id && classKey(c.class_name, c.stream) === classKey(name, stream))) { setError("Another class with that name and stream already exists."); return; }
    setSaving(true);
    const { error: ue } = await supabase.from("classes").update({ class_name: name, stream: stream || null, curriculum: e.curriculum })
      .eq("id", e.id).eq("school_id", SCHOOL_ID);
    setSaving(false);
    if (ue) { setError(friendly(ue.message)); return; }
    setSuccess("Class updated.");
    setEditingClass(null);
    await loadData();
  }

  async function deleteClass(c) {
    const n = countByClass[c.id] || 0;
    const msg = n ? `Delete ${classLabel(c)}? Its ${n} student(s) will stay registered but become "Not assigned".` : `Delete ${classLabel(c)}?`;
    if (!window.confirm(msg)) return;
    setError(""); setSuccess("");
    const { error: de } = await supabase.from("classes").delete().eq("id", c.id).eq("school_id", SCHOOL_ID);
    if (de) { setError(friendly(de.message)); return; }
    setSuccess(`${classLabel(c)} deleted.`);
    await loadData();
  }

  /* ----- bulk import: students ----- */
  const studentAliases = {
    admission_number: ["admission", "admno", "admissionno", "admnumber", "adm", "admissionnum", "regno"],
    full_name: ["name", "studentname", "learnername", "student", "fullnames"],
    class_name: ["class", "grade", "form", "level"],
    stream: [], curriculum: [], status: []
  };
  const buildStudentPlan = useCallback((records) => {
    const existing = new Set(students.map(s => norm(s.admission_number)));
    const seen = new Set();
    return records.map(r => {
      let cn = r.class_name, st = r.stream;
      if (cn && !st && cn.includes(" - ")) { const i = cn.lastIndexOf(" - "); st = cn.slice(i + 3).trim(); cn = cn.slice(0, i).trim(); }
      const data = {
        admission_number: r.admission_number, full_name: r.full_name, class_name: cn, stream: st,
        curriculum: CURRICULA.find(c => norm(c) === norm(r.curriculum)) || "CBC",
        status: /inactive|left|suspend|alumni/i.test(r.status) ? "inactive" : "active"
      };
      if (!data.admission_number || !data.full_name) return { data, status: "error", note: "Missing name or adm no." };
      const k = norm(data.admission_number);
      if (existing.has(k)) return { data, status: "skip", note: "Already registered" };
      if (seen.has(k)) return { data, status: "skip", note: "Repeated in file" };
      seen.add(k);
      return { data, status: "ok" };
    });
  }, [students]);

  async function importStudents(rows, setProgress) {
    // 1. make sure every class named in the file exists
    const fresh = await fetchAll("classes", "id, class_name, curriculum, stream", "class_name", true);
    if (fresh.error) return { added: 0, message: `Could not read classes: ${fresh.error.message}` };
    const idByKey = {};
    fresh.data.forEach(c => { idByKey[classKey(c.class_name, c.stream)] = c.id; });
    const toCreate = {};
    rows.forEach(r => {
      if (!r.class_name) return;
      const k = classKey(r.class_name, r.stream);
      if (!idByKey[k] && !toCreate[k]) toCreate[k] = { school_id: SCHOOL_ID, class_name: r.class_name, stream: r.stream || null, curriculum: r.curriculum };
    });
    const newClasses = Object.values(toCreate);
    if (newClasses.length) {
      setProgress(`Creating ${newClasses.length} new class(es)…`);
      const { data, error: ce } = await supabase.from("classes").insert(newClasses).select("id, class_name, stream");
      if (ce) return { added: 0, message: friendly(`Could not create classes: ${ce.message}`) };
      data.forEach(c => { idByKey[classKey(c.class_name, c.stream)] = c.id; });
    }
    // 2. insert students in batches
    const payload = rows.map(r => ({
      school_id: SCHOOL_ID, admission_number: r.admission_number, full_name: r.full_name, status: r.status,
      class_id: r.class_name ? idByKey[classKey(r.class_name, r.stream)] || null : null
    }));
    let added = 0, failed = 0, lastError = "";
    for (let i = 0; i < payload.length; i += 200) {
      setProgress(`Importing ${Math.min(i + 200, payload.length)} of ${payload.length}…`);
      const chunk = payload.slice(i, i + 200);
      const { error: ie } = await supabase.from("students").insert(chunk);
      if (!ie) { added += chunk.length; continue; }
      if (ie.code === "23505") {            // a duplicate in this batch: retry one by one
        for (const row of chunk) {
          const { error: one } = await supabase.from("students").insert(row);
          if (one) { failed++; lastError = one.message; } else added++;
        }
      } else { failed += chunk.length; lastError = ie.message; }
    }
    return {
      added,
      message: `${added} student(s) imported${newClasses.length ? `, ${newClasses.length} new class(es) created` : ""}${failed ? `. ${failed} failed: ${friendly(lastError)}` : "."}`
    };
  }

  /* ----- bulk import: classes ----- */
  const classAliases = { class_name: ["class", "name", "grade", "form", "level"], curriculum: [], stream: [] };
  const buildClassPlan = useCallback((records) => {
    const existing = new Set(classes.map(c => classKey(c.class_name, c.stream)));
    const seen = new Set();
    return records.map(r => {
      const data = { class_name: r.class_name, stream: r.stream, curriculum: CURRICULA.find(c => norm(c) === norm(r.curriculum)) || "CBC" };
      if (!data.class_name) return { data, status: "error", note: "Missing class name" };
      const k = classKey(data.class_name, data.stream);
      if (existing.has(k)) return { data, status: "skip", note: "Already exists" };
      if (seen.has(k)) return { data, status: "skip", note: "Repeated in file" };
      seen.add(k);
      return { data, status: "ok" };
    });
  }, [classes]);

  async function importClasses(rows) {
    const payload = rows.map(r => ({ school_id: SCHOOL_ID, class_name: r.class_name, stream: r.stream || null, curriculum: r.curriculum }));
    const { error: ie } = await supabase.from("classes").insert(payload);
    if (ie) return { added: 0, message: friendly(`Import failed: ${ie.message}`) };
    return { added: payload.length, message: `${payload.length} class(es) imported.` };
  }

  /* ---------- render ---------- */
  return <>
    <div className="welcome-row"><div><p className="eyebrow">SCHOOL MANAGEMENT</p><h1>Students</h1><p className="muted">Register learners, manage classes and import records from files.</p></div><span className="role-pill">STUDENT RECORDS</span></div>

    <div className="tab-row">
      <button className={`tab-button ${tab === "students" ? "active" : ""}`} onClick={() => setTab("students")}>Students ({students.length})</button>
      <button className={`tab-button ${tab === "classes" ? "active" : ""}`} onClick={() => setTab("classes")}>Classes ({classes.length})</button>
    </div>

    {error && <div className="error-message finance-alert">{error}</div>}{success && <div className="success-message">{success}</div>}

    {tab === "students" && <>
      <div className="student-toolbar"><div className="student-count"><span className="module-icon"><Users size={20} /></span><div><strong>{students.length}</strong><span>Registered students</span></div></div>
        <div className="student-actions">
          <label className="student-search"><Search size={16} /><input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search name or admission no." /></label>
          <button className="refresh-button" onClick={loadData} disabled={loading}><RefreshCw size={15} /> Refresh</button>
          <button className="refresh-button" onClick={() => { setShowImport(v => !v); setShowForm(false); }}><Upload size={15} /> Import file</button>
          <button className="primary-button student-add" onClick={() => { setShowForm(v => !v); setShowImport(false); setError(""); }}><UserPlus size={16} /> Register student</button>
        </div></div>

      {showImport && <ImportPanel
        title="Import students from a file"
        hint="Upload a CSV with: admission_number, full_name, class_name, stream, status. New classes are created automatically."
        templateName="students-template.csv"
        templateText={"admission_number,full_name,class_name,stream,status\nSPN/001/2027,Jane Wanjiru,Grade 10,A,active\nSPN/002/2027,John Mutua,Grade 10,B,active\n"}
        aliases={studentAliases} required={["admission_number", "full_name"]}
        buildPlan={buildStudentPlan} runImport={importStudents}
        columns={[{ key: "admission_number", label: "Adm no." }, { key: "full_name", label: "Name" }, { key: "class_name", label: "Class" }, { key: "stream", label: "Stream" }]}
        onClose={() => setShowImport(false)} onDone={loadData} />}

      {showForm && <section className="finance-panel"><div className="panel-heading"><div><h2>Register a student</h2><p>Enter the learner's basic school details.</p></div><button className="icon-close" onClick={() => setShowForm(false)} aria-label="Close"><X size={18} /></button></div>
        <form className="student-form" onSubmit={registerStudent}>
          <div className="field"><label>Admission number *</label><input required value={form.admission_number} onChange={e => setForm({ ...form, admission_number: e.target.value })} placeholder="e.g. SPN/001/2027" /></div>
          <div className="field"><label>Full name *</label><input required value={form.full_name} onChange={e => setForm({ ...form, full_name: e.target.value })} placeholder="Student's full name" /></div>
          <div className="field"><label>Class / stream</label><select value={form.class_id} onChange={e => setForm({ ...form, class_id: e.target.value })}><option value="">Not yet assigned</option>{classes.map(c => <option key={c.id} value={c.id}>{classLabel(c)} ({c.curriculum})</option>)}</select></div>
          <div className="field"><label>Status</label><select value={form.status} onChange={e => setForm({ ...form, status: e.target.value })}><option value="active">Active</option><option value="inactive">Inactive</option></select></div>
          <button className="primary-button" disabled={saving}>{saving ? "Saving student…" : "Save student"}</button>
        </form></section>}

      {editingStudent && <section className="finance-panel"><div className="panel-heading"><div><h2>Edit student</h2><p>Update details, move to another class, or change status.</p></div><button className="icon-close" onClick={() => setEditingStudent(null)} aria-label="Close"><X size={18} /></button></div>
        <form className="student-form" onSubmit={saveStudentEdit}>
          <div className="field"><label>Admission number *</label><input required value={editingStudent.admission_number} onChange={e => setEditingStudent({ ...editingStudent, admission_number: e.target.value })} /></div>
          <div className="field"><label>Full name *</label><input required value={editingStudent.full_name} onChange={e => setEditingStudent({ ...editingStudent, full_name: e.target.value })} /></div>
          <div className="field"><label>Class / stream</label><select value={editingStudent.class_id || ""} onChange={e => setEditingStudent({ ...editingStudent, class_id: e.target.value })}><option value="">Not assigned</option>{classes.map(c => <option key={c.id} value={c.id}>{classLabel(c)} ({c.curriculum})</option>)}</select></div>
          <div className="field"><label>Status</label><select value={editingStudent.status || "active"} onChange={e => setEditingStudent({ ...editingStudent, status: e.target.value })}><option value="active">Active</option><option value="inactive">Inactive</option></select></div>
          <button className="primary-button" disabled={saving}>{saving ? "Saving…" : "Save changes"}</button>
        </form></section>}

      {canEdit && selected.size > 0 && <div className="bulk-bar"><strong>{selected.size} selected</strong>
        <select value={bulkClass} onChange={e => setBulkClass(e.target.value)}><option value="">Move to class…</option><option value="__none">Not assigned</option>{classes.map(c => <option key={c.id} value={c.id}>{classLabel(c)}</option>)}</select>
        <button className="refresh-button" disabled={!bulkClass || saving} onClick={() => bulkUpdate({ class_id: bulkClass === "__none" ? null : bulkClass }, "moved")}>Apply</button>
        <button className="refresh-button" disabled={saving} onClick={() => bulkUpdate({ status: "inactive" }, "marked inactive")}>Mark inactive</button>
        <button className="refresh-button" disabled={saving} onClick={() => bulkUpdate({ status: "active" }, "marked active")}>Mark active</button>
        {canDelete && <button className="refresh-button danger" disabled={saving} onClick={bulkDelete}><Trash2 size={14} /> Delete</button>}
        <button className="refresh-button" onClick={() => setSelected(new Set())}>Clear</button></div>}

      <section className="finance-panel"><div className="panel-heading"><div><h2>Student register</h2><p>{filtered.length} record(s) shown</p></div></div>
        {loading ? <div className="table-empty">Loading student records…</div> : filtered.length === 0 ? <div className="table-empty">{students.length ? "No students match your search." : "No students have been registered yet."}</div> :
          <div className="table-wrap"><table><thead><tr>{canEdit && <th><input type="checkbox" checked={allShownSelected} onChange={toggleAll} aria-label="Select all" /></th>}<th>Admission no.</th><th>Student name</th><th>Class / stream</th><th>Status</th>{canEdit && <th>Actions</th>}</tr></thead><tbody>{filtered.map(s => <tr key={s.id}>{canEdit && <td><input type="checkbox" checked={selected.has(s.id)} onChange={() => toggleOne(s.id)} aria-label={`Select ${s.full_name}`} /></td>}<td className="amount-cell">{s.admission_number}</td><td>{s.full_name}</td><td>{classMap[s.class_id] || "Not assigned"}</td><td><span className={`status-pill ${s.status === "inactive" ? "rejected" : "completed"}`}>{s.status || "active"}</span></td>{canEdit && <td className="row-actions"><button className="icon-btn" title="Edit" onClick={() => { setEditingStudent({ ...s }); setShowForm(false); setShowImport(false); window.scrollTo({ top: 0, behavior: "smooth" }); }}><Pencil size={14} /></button>{canDelete && <button className="icon-btn danger" title="Delete" onClick={() => deleteStudent(s)}><Trash2 size={14} /></button>}</td>}</tr>)}</tbody></table></div>}
      </section>
    </>}

    {tab === "classes" && <>
      <div className="student-toolbar"><div className="student-count"><span className="module-icon"><Users size={20} /></span><div><strong>{classes.length}</strong><span>Classes / streams</span></div></div>
        <div className="student-actions">
          <button className="refresh-button" onClick={loadData} disabled={loading}><RefreshCw size={15} /> Refresh</button>
          <button className="refresh-button" onClick={() => { setShowClassImport(v => !v); setShowClassForm(false); }}><Upload size={15} /> Import file</button>
          <button className="primary-button student-add" onClick={() => { setShowClassForm(v => !v); setShowClassImport(false); setError(""); }}><Plus size={16} /> Add class</button>
        </div></div>

      {showClassImport && <ImportPanel
        title="Import classes from a file"
        hint="Upload a CSV with: class_name, curriculum, stream. Classes that already exist are skipped."
        templateName="classes-template.csv"
        templateText={"class_name,curriculum,stream\nGrade 10,CBC,A\nGrade 10,CBC,B\nForm 4,8-4-4,North\n"}
        aliases={classAliases} required={["class_name"]}
        buildPlan={buildClassPlan} runImport={importClasses}
        columns={[{ key: "class_name", label: "Class" }, { key: "curriculum", label: "Curriculum" }, { key: "stream", label: "Stream" }]}
        onClose={() => setShowClassImport(false)} onDone={loadData} />}

      {showClassForm && <section className="finance-panel"><div className="panel-heading"><div><h2>Add a class</h2><p>Create one class or stream.</p></div><button className="icon-close" onClick={() => setShowClassForm(false)} aria-label="Close"><X size={18} /></button></div>
        <form className="student-form" onSubmit={addClass}>
          <div className="field"><label>Class name *</label><input required value={classForm.class_name} onChange={e => setClassForm({ ...classForm, class_name: e.target.value })} placeholder="e.g. Grade 10" /></div>
          <div className="field"><label>Stream</label><input value={classForm.stream} onChange={e => setClassForm({ ...classForm, stream: e.target.value })} placeholder="e.g. A (optional)" /></div>
          <div className="field"><label>Curriculum</label><select value={classForm.curriculum} onChange={e => setClassForm({ ...classForm, curriculum: e.target.value })}>{CURRICULA.map(c => <option key={c}>{c}</option>)}</select></div>
          <button className="primary-button" disabled={saving}>{saving ? "Saving class…" : "Save class"}</button>
        </form></section>}

      {editingClass && <section className="finance-panel"><div className="panel-heading"><div><h2>Edit class</h2><p>Rename a class or change its stream or curriculum.</p></div><button className="icon-close" onClick={() => setEditingClass(null)} aria-label="Close"><X size={18} /></button></div>
        <form className="student-form" onSubmit={saveClassEdit}>
          <div className="field"><label>Class name *</label><input required value={editingClass.class_name} onChange={e => setEditingClass({ ...editingClass, class_name: e.target.value })} /></div>
          <div className="field"><label>Stream</label><input value={editingClass.stream || ""} onChange={e => setEditingClass({ ...editingClass, stream: e.target.value })} /></div>
          <div className="field"><label>Curriculum</label><select value={editingClass.curriculum || "CBC"} onChange={e => setEditingClass({ ...editingClass, curriculum: e.target.value })}>{CURRICULA.map(c => <option key={c}>{c}</option>)}</select></div>
          <button className="primary-button" disabled={saving}>{saving ? "Saving…" : "Save changes"}</button>
        </form></section>}

      <section className="finance-panel"><div className="panel-heading"><div><h2>Classes</h2><p>{classes.length} class(es) / stream(s)</p></div></div>
        {loading ? <div className="table-empty">Loading classes…</div> : classes.length === 0 ? <div className="table-empty">No classes yet. Add one or import a file.</div> :
          <div className="table-wrap"><table><thead><tr><th>Class</th><th>Stream</th><th>Curriculum</th><th>Students</th>{canEdit && <th>Actions</th>}</tr></thead><tbody>{classes.map(c => <tr key={c.id}><td>{c.class_name}</td><td>{c.stream || "—"}</td><td>{c.curriculum || "—"}</td><td className="amount-cell">{countByClass[c.id] || 0}</td>{canEdit && <td className="row-actions"><button className="icon-btn" title="Edit" onClick={() => { setEditingClass({ ...c }); setShowClassForm(false); setShowClassImport(false); window.scrollTo({ top: 0, behavior: "smooth" }); }}><Pencil size={14} /></button>{canDelete && <button className="icon-btn danger" title="Delete" onClick={() => deleteClass(c)}><Trash2 size={14} /></button>}</td>}</tr>)}</tbody></table></div>}
      </section>
    </>}
  </>;
}
