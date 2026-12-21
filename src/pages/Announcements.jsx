import { useCallback, useEffect, useState } from "react";
import { supabase, SCHOOL_ID } from "../lib/supabase";
import { useAuth } from "../auth/AuthContext";

const audiences = { everyone: "Everyone", staff: "Staff only", students: "Students" };
const blank = { title: "", message: "", audience: "everyone" };

export default function Announcements() {
  const { role } = useAuth();
  const isAdmin = role === "admin";
  const [items, setItems] = useState([]);
  const [form, setForm] = useState(blank);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    const { data, error: e } = await supabase.from("announcements").select("*")
      .eq("school_id", SCHOOL_ID).order("created_at", { ascending: false }).limit(50);
    if (e) setError(e.message);
    setItems(data || []);
    setLoading(false);
  }, []);
  useEffect(() => { load(); }, [load]);

  async function run(request, done) {
    setBusy(true); setError("");
    const { error: e } = await request;
    if (e) setError(e.message);
    else { done?.(); await load(); }
    setBusy(false);
  }

  function post(event) {
    event.preventDefault();
    run(supabase.from("announcements").insert({
      school_id: SCHOOL_ID, title: form.title.trim(), message: form.message.trim(), audience: form.audience
    }), () => setForm(blank));
  }

  const field = key => ({ required: true, value: form[key], onChange: e => setForm({ ...form, [key]: e.target.value }) });

  return <div className="finance-page">
    <div className="welcome-row"><div><h1>Announcements</h1><p className="muted">School notices, newest first.</p></div></div>
    {error && <div className="error-message" role="alert">{error}</div>}

    {isAdmin && <div className="finance-panel"><form className="deposit-form" onSubmit={post}>
      <label className="field">Title<input maxLength={120} {...field("title")} /></label>
      <label className="field">Who should see it<select {...field("audience")}>
        {Object.entries(audiences).map(([value, text]) => <option key={value} value={value}>{text}</option>)}</select></label>
      <label className="field field-wide">Message<textarea rows={4} style={{ font: "inherit" }} {...field("message")} /></label>
      <button className="primary-button" disabled={busy}>Post announcement</button>
    </form></div>}

    {loading ? <p className="muted">Loading announcements…</p>
      : items.length === 0 ? <p className="table-empty">No announcements yet.</p>
      : items.map(a => <article className="finance-panel" key={a.id}>
        <div className="panel-heading"><div><h2>{a.title}</h2>
          <p>{new Date(a.created_at).toLocaleDateString("en-KE", { dateStyle: "medium" })}, {audiences[a.audience]}</p></div>
          {isAdmin && <button className="mini-button reject" disabled={busy} onClick={() => {
            if (window.confirm(`Delete "${a.title}"?`)) run(supabase.from("announcements").delete().eq("id", a.id));
          }}>Delete</button>}</div>
        <p style={{ whiteSpace: "pre-wrap", lineHeight: 1.6, fontSize: 14, margin: 0 }}>{a.message}</p>
      </article>)}
  </div>;
}
