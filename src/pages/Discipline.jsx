import { useCallback, useEffect, useState } from "react";
import { supabase, SCHOOL_ID } from "../lib/supabase";
import { useAuth } from "../auth/AuthContext";

const offences = ["Lateness", "Absconding", "Noise making", "Bullying", "Fighting", "Damage to property", "Other"];
const actions = ["Verbal warning", "Written warning", "Manual work", "Parent invited", "Suspension"];
const today = () => new Date().toLocaleDateString("en-CA");
const blank = () => ({ student_id: "", incident_date: today(), offence: "", action: "", details: "" });

export default function Discipline() {
  const { role } = useAuth();
  const [students, setStudents] = useState([]);
  const [cases, setCases] = useState([]);
  const [form, setForm] = useState(blank);
  const [search, setSearch] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const [s, c] = await Promise.all([
      supabase.from("students").select("id, full_name, admission_number, status").eq("school_id", SCHOOL_ID).order("full_name"),
      supabase.from("discipline_cases").select("*").eq("school_id", SCHOOL_ID).order("incident_date", { ascending: false }).limit(200)
    ]);
    if (s.error || c.error) setError((s.error || c.error).message);
    setStudents(s.data || []);
    setCases(c.data || []);
  }, []);
  useEffect(() => { load(); }, [load]);

  async function run(request, done) {
    setBusy(true); setError("");
    const { error: e } = await request;
    if (e) setError(e.message);
    else { done?.(); await load(); }
    setBusy(false);
  }

  function save(event) {
    event.preventDefault();
    run(supabase.from("discipline_cases").insert({ ...form, details: form.details.trim(), school_id: SCHOOL_ID }), () => setForm(blank()));
  }

  const studentOf = id => students.find(s => s.id === id);
  const shown = cases.filter(c => `${studentOf(c.student_id)?.full_name} ${studentOf(c.student_id)?.admission_number}`
    .toLowerCase().includes(search.toLowerCase()));
  const field = key => ({ required: true, value: form[key], onChange: e => setForm({ ...form, [key]: e.target.value }) });
  const options = list => <><option value="">Choose…</option>{list.map(x => <option key={x}>{x}</option>)}</>;

  return <div className="finance-page">
    <div className="welcome-row"><div><h1>Discipline</h1>
      <p className="muted">{cases.filter(c => !c.resolved).length} open cases out of {cases.length} shown.</p></div></div>
    {error && <div className="error-message" role="alert">{error}</div>}

    <div className="finance-panel"><form className="deposit-form" onSubmit={save}>
      <label className="field">Student<select {...field("student_id")}><option value="">Choose…</option>
        {students.filter(s => s.status === "active").map(s => <option key={s.id} value={s.id}>{s.full_name} ({s.admission_number})</option>)}</select></label>
      <label className="field">Date<input type="date" max={today()} {...field("incident_date")} /></label>
      <label className="field">Offence<select {...field("offence")}>{options(offences)}</select></label>
      <label className="field">Action taken<select {...field("action")}>{options(actions)}</select></label>
      <label className="field field-wide">What happened<input {...field("details")} /></label>
      <button className="primary-button" disabled={busy}>Record case</button>
    </form></div>

    <div className="finance-panel">
      <label className="field">Search by name or admission number<input value={search} onChange={e => setSearch(e.target.value)} /></label>
      {shown.length ? <div className="table-wrap"><table>
        <thead><tr>{["Date", "Student", "Offence", "Action", "Details", "Status"].map(h => <th key={h}>{h}</th>)}</tr></thead>
        <tbody>{shown.map(c => <tr key={c.id}>
          <td>{c.incident_date}</td><td>{studentOf(c.student_id)?.full_name}</td><td>{c.offence}</td><td>{c.action}</td>
          <td style={{ whiteSpace: "normal" }}>{c.details}</td>
          <td>{c.resolved ? "Resolved" : role === "admin"
            ? <button className="mini-button approve" disabled={busy} onClick={() => run(supabase.from("discipline_cases").update({ resolved: true }).eq("id", c.id))}>Mark resolved</button>
            : "Open"}</td>
        </tr>)}</tbody></table></div> : <p className="table-empty">No cases found.</p>}
    </div>
  </div>;
}
