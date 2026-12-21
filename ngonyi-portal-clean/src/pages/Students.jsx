import { useCallback, useEffect, useMemo, useState } from "react";
import { Search, UserPlus, RefreshCw, Users, X } from "lucide-react";
import { supabase, SCHOOL_ID } from "../lib/supabase";

export default function Students() {
  const [students, setStudents] = useState([]);
  const [classes, setClasses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [search, setSearch] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ admission_number: "", full_name: "", class_id: "", status: "active" });

  const loadData = useCallback(async () => {
    setLoading(true); setError("");
    const [studentResult, classResult] = await Promise.all([
      supabase.from("students").select("id, admission_number, full_name, status, class_id, created_at")
        .eq("school_id", SCHOOL_ID).order("created_at", { ascending: false }),
      supabase.from("classes").select("id, class_name, curriculum, stream")
        .eq("school_id", SCHOOL_ID).order("class_name", { ascending: true })
    ]);
    if (studentResult.error) setError(studentResult.error.message);
    else setStudents(studentResult.data || []);
    if (classResult.error) setError(current => current ? `${current} | Classes: ${classResult.error.message}` : classResult.error.message);
    else setClasses(classResult.data || []);
    setLoading(false);
  }, []);

  useEffect(() => { loadData(); }, [loadData]);

  const classMap = useMemo(() => Object.fromEntries(classes.map(c => [c.id, `${c.class_name}${c.stream ? ` - ${c.stream}` : ""}`])), [classes]);
  const filtered = students.filter(s => `${s.full_name} ${s.admission_number} ${classMap[s.class_id] || ""}`.toLowerCase().includes(search.toLowerCase()));

  async function registerStudent(event) {
    event.preventDefault(); setError(""); setSuccess("");
    const admission = form.admission_number.trim();
    const name = form.full_name.trim();
    if (!admission || !name) { setError("Enter the student's full name and admission number."); return; }
    setSaving(true);
    const { error: insertError } = await supabase.from("students").insert({
      school_id: SCHOOL_ID,
      admission_number: admission,
      full_name: name,
      class_id: form.class_id || null,
      status: form.status
    });
    setSaving(false);
    if (insertError) { setError(insertError.code === "23505" ? "That admission number is already in use." : insertError.message); return; }
    setSuccess(`${name} has been registered successfully.`);
    setForm({ admission_number: "", full_name: "", class_id: "", status: "active" });
    setShowForm(false);
    await loadData();
  }

  return <>
    <div className="welcome-row"><div><p className="eyebrow">SCHOOL MANAGEMENT</p><h1>Students</h1><p className="muted">Register learners and manage student records.</p></div><span className="role-pill">STUDENT RECORDS</span></div>
    <div className="student-toolbar"><div className="student-count"><span className="module-icon"><Users size={20}/></span><div><strong>{students.length}</strong><span>Registered students</span></div></div><div className="student-actions"><label className="student-search"><Search size={16}/><input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search name or admission no." /></label><button className="refresh-button" onClick={loadData} disabled={loading}><RefreshCw size={15}/> Refresh</button><button className="primary-button student-add" onClick={() => { setShowForm(v => !v); setError(""); }}><UserPlus size={16}/> Register student</button></div></div>
    {error && <div className="error-message finance-alert">{error}</div>}{success && <div className="success-message">{success}</div>}
    {showForm && <section className="finance-panel"><div className="panel-heading"><div><h2>Register a student</h2><p>Enter the learner's basic school details.</p></div><button className="icon-close" onClick={() => setShowForm(false)} aria-label="Close"><X size={18}/></button></div>
      <form className="student-form" onSubmit={registerStudent}>
        <div className="field"><label>Admission number *</label><input required value={form.admission_number} onChange={e => setForm({...form, admission_number:e.target.value})} placeholder="e.g. SPN/001/2027" /></div>
        <div className="field"><label>Full name *</label><input required value={form.full_name} onChange={e => setForm({...form, full_name:e.target.value})} placeholder="Student's full name" /></div>
        <div className="field"><label>Class / stream</label><select value={form.class_id} onChange={e => setForm({...form, class_id:e.target.value})}><option value="">Not yet assigned</option>{classes.map(c => <option key={c.id} value={c.id}>{c.class_name}{c.stream ? ` - ${c.stream}` : ""} ({c.curriculum})</option>)}</select></div>
        <div className="field"><label>Status</label><select value={form.status} onChange={e => setForm({...form, status:e.target.value})}><option value="active">Active</option><option value="inactive">Inactive</option></select></div>
        <button className="primary-button" disabled={saving}>{saving ? "Saving student…" : "Save student"}</button>
      </form>
    </section>}
    <section className="finance-panel"><div className="panel-heading"><div><h2>Student register</h2><p>{filtered.length} record(s) shown</p></div></div>
      {loading ? <div className="table-empty">Loading student records…</div> : filtered.length === 0 ? <div className="table-empty">{students.length ? "No students match your search." : "No students have been registered yet."}</div> :
      <div className="table-wrap"><table><thead><tr><th>Admission no.</th><th>Student name</th><th>Class / stream</th><th>Status</th></tr></thead><tbody>{filtered.map(s => <tr key={s.id}><td className="amount-cell">{s.admission_number}</td><td>{s.full_name}</td><td>{classMap[s.class_id] || "Not assigned"}</td><td><span className={`status-pill ${s.status === "inactive" ? "rejected" : "completed"}`}>{s.status || "active"}</span></td></tr>)}</tbody></table></div>}
    </section>
  </>;
}
