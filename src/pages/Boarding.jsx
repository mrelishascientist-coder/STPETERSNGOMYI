import { useCallback, useEffect, useState } from "react";
import { supabase, SCHOOL_ID } from "../lib/supabase";
import { printDocument, longDate } from "../lib/document";
import { SCHOOL_NAME } from "../lib/print";

const tabs = ["Dormitories", "Leave-outs", "Welfare log"];
const date = value => value ? new Date(value).toLocaleDateString("en-KE", { dateStyle: "medium" }) : "";
const today = () => new Date().toLocaleDateString("en-CA");
const blank = { student_id: "", dorm_id: "", name: "", capacity: "", reason: "", due_back: "", category: "Health", note: "" };

export default function Boarding() {
  const [tab, setTab] = useState(tabs[0]);
  const [data, setData] = useState({ students: [], dorms: [], beds: [], leaves: [], notes: [] });
  const [form, setForm] = useState(blank);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    const q = (table, cols) => supabase.from(table).select(cols).eq("school_id", SCHOOL_ID);
    const results = await Promise.all([
      q("students", "id, full_name, admission_number").eq("status", "active").order("full_name"),
      q("dormitories", "id, name, capacity").order("name"),
      q("bed_allocations", "student_id, dorm_id"),
      q("leave_outs", "id, student_id, reason, due_back, returned_at, created_at").order("created_at", { ascending: false }).limit(100),
      q("welfare_notes", "id, student_id, category, note, created_at").order("created_at", { ascending: false }).limit(50)
    ]);
    const failed = results.find(r => r.error);
    if (failed) setError(failed.error.message);
    const [students, dorms, beds, leaves, notes] = results.map(r => r.data || []);
    setData({ students, dorms, beds, leaves, notes });
    setLoading(false);
  }, []);
  useEffect(() => { load(); }, [load]);

  async function run(request) {
    setBusy(true); setError("");
    const { error: e } = await request;
    if (e) setError(e.message);
    else { setForm(blank); await load(); }
    setBusy(false);
  }
  const insert = (table, row) => run(supabase.from(table).insert({ school_id: SCHOOL_ID, ...row }));
  const submit = action => event => { event.preventDefault(); action(); };

  const printPass = l => {
    const s = data.students.find(x => x.id === l.student_id);
    printDocument({ office: "Office of Boarding", title: "Student leave-out pass", qr: `${window.location.origin}/?verify=LO-${l.id}`, ref: `LO-${l.id.slice(0, 8).toUpperCase()}`,
      letter: [
        "**TO WHOM IT MAY CONCERN**",
        `This is to certify that **${s?.full_name || ""}**, admission number **${s?.admission_number || ""}**, is a student of ${SCHOOL_NAME}.`,
        `The student has been granted permission to leave on **${longDate(l.created_at)}** for the following purpose: **${l.reason}**.`,
        `The student is expected to report back to the Boarding Office on or before **${longDate(l.due_back)}** and to present this pass on arrival.`,
        "Time left school: ____________________        Time returned: ____________________",
        "Any assistance accorded to the student while on this permission is appreciated."
      ],
      signers: ["Boarding teacher", "Student signature", "Parent / guardian"] });
  };
  async function issue() {
    setBusy(true); setError("");
    const { data: made, error: e } = await supabase.from("leave_outs").insert({ school_id: SCHOOL_ID,
      student_id: form.student_id, reason: form.reason.trim(), due_back: form.due_back }).select().single();
    if (e) setError(e.message);
    else { printPass(made); setForm(blank); await load(); }
    setBusy(false);
  }
  const nameOf = id => data.students.find(s => s.id === id)?.full_name || "Inactive student";
  const occupants = id => data.beds.filter(b => b.dorm_id === id);
  const out = data.leaves.filter(l => !l.returned_at);
  const overdue = out.filter(l => l.due_back < today());

  const input = (key, label, props = {}) => <label className="field">{label}
    <input required value={form[key]} onChange={e => setForm({ ...form, [key]: e.target.value })} {...props} /></label>;
  const select = (key, label, options) => <label className="field">{label}
    <select required value={form[key]} onChange={e => setForm({ ...form, [key]: e.target.value })}>
      <option value="">Choose…</option>
      {options.map(([value, text]) => <option key={value} value={value}>{text}</option>)}
    </select></label>;
  const studentSelect = list => select("student_id", "Student", list.map(s => [s.id, `${s.full_name} (${s.admission_number})`]));
  const save = text => <button className="primary-button" disabled={busy}>{text}</button>;
  const table = (heads, rows, empty) => rows.length
    ? <div className="table-wrap"><table><thead><tr>{heads.map(h => <th key={h}>{h}</th>)}</tr></thead><tbody>{rows}</tbody></table></div>
    : <p className="table-empty">{empty}</p>;

  if (loading) return <p className="muted">Loading boarding records…</p>;

  return <div className="finance-page">
    <div className="welcome-row"><div><h1>Boarding & Welfare</h1>
      <p className="muted">{data.beds.length} boarders, {out.length} away, {overdue.length} overdue.</p></div></div>
    {error && <div className="error-message" role="alert">{error}</div>}
    <div className="tab-row">{tabs.map(t => <button key={t} className={`tab-button ${tab === t ? "active" : ""}`}
      onClick={() => { setTab(t); setForm(blank); setError(""); }}>{t}</button>)}</div>

    {tab === "Dormitories" && <>
      <div className="module-grid">{data.dorms.map(d => <div className="module-card" key={d.id}>
        <strong>{d.name}</strong><span>{occupants(d.id).length} of {d.capacity} beds filled</span>
        <progress max={d.capacity} value={occupants(d.id).length} style={{ width: "100%" }} /></div>)}</div>
      <div className="finance-panel"><form className="deposit-form" onSubmit={submit(() => insert("dormitories", { name: form.name.trim(), capacity: Number(form.capacity) }))}>
        {input("name", "New dormitory name")}{input("capacity", "Number of beds", { type: "number", min: 1 })}{save("Add dormitory")}</form></div>
      <div className="finance-panel"><form className="deposit-form" onSubmit={submit(() => insert("bed_allocations", { student_id: form.student_id, dorm_id: form.dorm_id }))}>
        {studentSelect(data.students.filter(s => !data.beds.some(b => b.student_id === s.id)))}
        {select("dorm_id", "Dormitory", data.dorms.filter(d => occupants(d.id).length < d.capacity).map(d => [d.id, d.name]))}
        {save("Assign bed")}</form>
        {table(["Student", "Dormitory", ""], data.beds.map(b => <tr key={b.student_id}><td>{nameOf(b.student_id)}</td>
          <td>{data.dorms.find(d => d.id === b.dorm_id)?.name}</td>
          <td><button className="mini-button reject" disabled={busy} onClick={() => run(supabase.from("bed_allocations").delete().eq("student_id", b.student_id))}>Remove</button></td></tr>),
          "No beds assigned yet. Add a dormitory, then assign students.")}</div>
    </>}

    {tab === "Leave-outs" && <div className="finance-panel">
      <form className="deposit-form" onSubmit={submit(issue)}>
        {studentSelect(data.students.filter(s => !out.some(l => l.student_id === s.id)))}
        {input("reason", "Purpose", { placeholder: "e.g. Going home, mending clothes" })}{input("due_back", "Due back", { type: "date", min: today() })}{save("Issue leave-out")}</form>
      {table(["Student", "Reason", "Due back", "Status", "Pass"], data.leaves.map(l => <tr key={l.id}><td>{nameOf(l.student_id)}</td><td>{l.reason}</td><td>{date(l.due_back)}</td>
        <td>{l.returned_at ? `Returned ${date(l.returned_at)}` : <>{l.due_back < today() && <strong style={{ color: "#b42318" }}>Overdue </strong>}
          <button className="mini-button approve" disabled={busy} onClick={() => run(supabase.from("leave_outs").update({ returned_at: new Date().toISOString() }).eq("id", l.id))}>Mark returned</button></>}</td><td><button className="mini-button approve" onClick={() => printPass(l)}>Print</button></td></tr>),
        "No leave-outs recorded.")}</div>}

    {tab === "Welfare log" && <div className="finance-panel">
      <form className="deposit-form" onSubmit={submit(() => insert("welfare_notes", { student_id: form.student_id, category: form.category, note: form.note.trim() }))}>
        {studentSelect(data.students)}
        {select("category", "Category", ["Health", "Counselling", "Family", "Other"].map(c => [c, c]))}
        {input("note", "Note")}{save("Save note")}</form>
      {table(["Date", "Student", "Category", "Note"], data.notes.map(n => <tr key={n.id}><td>{date(n.created_at)}</td><td>{nameOf(n.student_id)}</td><td>{n.category}</td>
        <td style={{ whiteSpace: "normal" }}>{n.note}</td></tr>), "No welfare notes yet.")}</div>}
  </div>;
}
