import { useCallback, useEffect, useMemo, useState } from "react";
import { Search, RefreshCw, Save, CheckCheck, Eraser, Download } from "lucide-react";
import { supabase, SCHOOL_ID } from "../lib/supabase";
import { downloadCSV } from "../lib/csv";
import { useAuth } from "../auth/AuthContext";

/* ---------- constants & helpers ---------- */
const STATUSES = [
  { code: "present", short: "P", label: "Present" },
  { code: "absent", short: "A", label: "Absent" },
  { code: "late", short: "L", label: "Late" },
  { code: "excused", short: "E", label: "Excused" }
];
const classLabel = (c) => `${c.class_name}${c.stream ? ` - ${c.stream}` : ""}`;
const todayISO = () => {
  const d = new Date();
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
};
const prettyDate = (iso) =>
  new Date(`${iso}T00:00:00`).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
const csvCell = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;

const friendly = (message) =>
  /row-level security|permission denied/i.test(message || "")
    ? `${message} — you may not have permission to take attendance, or the attendance SQL file has not been run in Supabase.`
    : /relation .* does not exist|could not find the table/i.test(message || "")
      ? "The attendance table is missing. Run supabase/attendance.sql in the Supabase SQL editor first."
      : message;

/* ---------- main page ---------- */
export default function Attendance() {
  const { role, session } = useAuth();
  const canEdit = ["admin", "teacher", "boarding"].includes(role);

  const [classes, setClasses] = useState([]);
  const [students, setStudents] = useState([]);
  const [classId, setClassId] = useState("");
  const [date, setDate] = useState(todayISO());
  const [marks, setMarks] = useState({});        // student_id -> status code (what is on screen)
  const [saved, setSaved] = useState({});        // student_id -> status code (what is in the database)
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [loadingMarks, setLoadingMarks] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [recent, setRecent] = useState([]);

  /* ----- load classes + students once ----- */
  const loadBase = useCallback(async () => {
    setLoading(true); setError("");
    const [c, s] = await Promise.all([
      supabase.from("classes").select("id, class_name, stream, curriculum").eq("school_id", SCHOOL_ID).order("class_name").order("stream"),
      supabase.from("students").select("id, admission_number, full_name, class_id, status").eq("school_id", SCHOOL_ID).eq("status", "active").order("full_name").limit(5000)
    ]);
    const errs = [];
    if (c.error) errs.push(`Classes: ${c.error.message}`); else {
      setClasses(c.data);
      setClassId(prev => prev || c.data[0]?.id || "");
    }
    if (s.error) errs.push(s.error.message); else setStudents(s.data);
    if (errs.length) setError(friendly(errs.join(" | ")));
    setLoading(false);
  }, []);

  useEffect(() => { loadBase(); }, [loadBase]);

  const roster = useMemo(() => students.filter(s => s.class_id === classId), [students, classId]);
  const shown = roster.filter(s => `${s.full_name} ${s.admission_number}`.toLowerCase().includes(search.toLowerCase()));

  /* ----- load saved marks for the chosen class + date ----- */
  const loadMarks = useCallback(async () => {
    if (!classId || !date) return;
    setLoadingMarks(true); setError(""); setSuccess("");
    const { data, error: e } = await supabase.from("attendance_records").select("student_id, status")
      .eq("school_id", SCHOOL_ID).eq("class_id", classId).eq("attendance_date", date).limit(5000);
    setLoadingMarks(false);
    if (e) { setError(friendly(e.message)); setMarks({}); setSaved({}); return; }
    const map = Object.fromEntries(data.map(r => [r.student_id, r.status]));
    setMarks(map); setSaved(map);
  }, [classId, date]);

  useEffect(() => { loadMarks(); }, [loadMarks]);

  /* ----- recent registers for this class (last 8 days with data) ----- */
  const loadRecent = useCallback(async () => {
    if (!classId) { setRecent([]); return; }
    const { data, error: e } = await supabase.from("attendance_records").select("attendance_date, status")
      .eq("school_id", SCHOOL_ID).eq("class_id", classId).order("attendance_date", { ascending: false }).limit(1000);
    if (e) return;
    const byDay = new Map();
    data.forEach(r => {
      const d = byDay.get(r.attendance_date) || { date: r.attendance_date, present: 0, late: 0, total: 0 };
      d.total++; if (r.status === "present") d.present++; if (r.status === "late") d.late++;
      byDay.set(r.attendance_date, d);
    });
    setRecent([...byDay.values()].slice(0, 8));
  }, [classId]);

  useEffect(() => { loadRecent(); }, [loadRecent, saved]);

  /* ----- totals ----- */
  const totals = useMemo(() => {
    const t = { present: 0, absent: 0, late: 0, excused: 0, unmarked: 0 };
    roster.forEach(s => { t[marks[s.id] || "unmarked"]++; });
    const marked = roster.length - t.unmarked;
    return { ...t, marked, rate: marked ? Math.round(((t.present + t.late) / marked) * 100) : null };
  }, [roster, marks]);

  const changed = useMemo(() => {
    const ids = new Set([...Object.keys(marks), ...Object.keys(saved)]);
    return [...ids].filter(id => marks[id] !== saved[id]);
  }, [marks, saved]);
  const dirty = changed.length > 0;

  /* ----- actions ----- */
  function setMark(id, code) {
    setSuccess("");
    setMarks(prev => {
      const next = { ...prev };
      if (next[id] === code) delete next[id]; else next[id] = code;
      return next;
    });
  }
  const markAllPresent = () => { setSuccess(""); setMarks(prev => { const n = { ...prev }; roster.forEach(s => { if (!n[s.id]) n[s.id] = "present"; }); return n; }); };
  const clearAll = () => { setSuccess(""); setMarks({}); };

  async function saveRegister() {
    setError(""); setSuccess("");
    if (!dirty) return;
    const rosterIds = new Set(roster.map(s => s.id));
    const toSave = changed.filter(id => marks[id] && rosterIds.has(id));
    const toClear = changed.filter(id => !marks[id] && rosterIds.has(id));
    setSaving(true);
    if (toSave.length) {
      const payload = toSave.map(id => ({
        school_id: SCHOOL_ID, class_id: classId, student_id: id, attendance_date: date,
        status: marks[id], marked_by: session?.user?.id ?? null
      }));
      const { error: ue } = await supabase.from("attendance_records").upsert(payload, { onConflict: "student_id,attendance_date" });
      if (ue) { setSaving(false); setError(friendly(ue.message)); return; }
    }
    if (toClear.length) {
      const { error: de } = await supabase.from("attendance_records").delete()
        .eq("school_id", SCHOOL_ID).eq("attendance_date", date).in("student_id", toClear);
      if (de) { setSaving(false); setError(friendly(de.message)); return; }
    }
    setSaving(false);
    setSaved({ ...marks });
    setSuccess(`Register saved for ${classLabel(classes.find(c => c.id === classId) || {})} on ${prettyDate(date)}.`);
  }

  function exportCSV() {
    const cls = classes.find(c => c.id === classId);
    const label = (code) => STATUSES.find(s => s.code === code)?.label || "Not marked";
    const lines = ["Admission no.,Student name,Class,Date,Status"].concat(
      roster.map(s => [s.admission_number, s.full_name, classLabel(cls || {}), date, label(marks[s.id])].map(csvCell).join(","))
    );
    downloadCSV(`attendance-${(cls ? classLabel(cls) : "class").replace(/[^a-z0-9]+/gi, "-").toLowerCase()}-${date}.csv`, lines.join("\n"));
  }

  const cls = classes.find(c => c.id === classId);

  /* ---------- render ---------- */
  return <>
    <div className="welcome-row"><div><p className="eyebrow">SCHOOL MANAGEMENT</p><h1>Attendance</h1><p className="muted">Take the daily register for a class and review recent days.</p></div><span className="role-pill">DAILY REGISTER</span></div>

    {error && <div className="error-message finance-alert">{error}</div>}
    {success && <div className="success-message">{success}</div>}

    <section className="finance-panel">
      <div className="pick-row att-pick">
        <div className="field"><label htmlFor="att-class">Class / stream</label>
          <select id="att-class" value={classId} onChange={e => { setClassId(e.target.value); setSearch(""); }} disabled={loading || (dirty && !saving)}>
            {classes.length === 0 && <option value="">No classes yet</option>}
            {classes.map(c => <option key={c.id} value={c.id}>{classLabel(c)} ({c.curriculum})</option>)}
          </select></div>
        <div className="field"><label htmlFor="att-date">Date</label>
          <input id="att-date" type="date" value={date} max={todayISO()} onChange={e => e.target.value && setDate(e.target.value)} disabled={dirty && !saving} /></div>
        <div className="field"><label htmlFor="att-search">Find learner</label>
          <div className="student-search att-search"><Search size={16} /><input id="att-search" value={search} onChange={e => setSearch(e.target.value)} placeholder="Name or admission no." /></div></div>
      </div>
      {dirty && <p className="muted att-hint">You have unsaved changes. Save the register before switching class or date.</p>}
    </section>

    <div className="finance-stat-grid att-stats">
      <div className="finance-stat"><span className="stat-label">Attendance rate</span><strong>{totals.rate === null ? "–" : `${totals.rate}%`}</strong></div>
      <div className="finance-stat att-present"><span className="stat-label">Present</span><strong>{totals.present}</strong></div>
      <div className="finance-stat att-absent"><span className="stat-label">Absent</span><strong>{totals.absent}</strong></div>
      <div className="finance-stat att-late"><span className="stat-label">Late</span><strong>{totals.late}</strong></div>
      <div className="finance-stat att-excused"><span className="stat-label">Excused</span><strong>{totals.excused}</strong></div>
      <div className="finance-stat"><span className="stat-label">Not marked</span><strong>{totals.unmarked}</strong></div>
    </div>

    <div className="att-layout">
      <section className="finance-panel att-main">
        <div className="panel-heading">
          <div><h2>{cls ? classLabel(cls) : "Register"}</h2><p>{prettyDate(date)} · {roster.length} learner(s)</p></div>
          <div className="student-actions">
            <button className="refresh-button" onClick={() => { loadBase(); loadMarks(); }} disabled={loading || loadingMarks}><RefreshCw size={15} /> Refresh</button>
            <button className="refresh-button" onClick={exportCSV} disabled={!roster.length}><Download size={15} /> Export CSV</button>
            {canEdit && <>
              <button className="refresh-button" onClick={markAllPresent} disabled={!roster.length}><CheckCheck size={15} /> Mark rest present</button>
              <button className="refresh-button" onClick={clearAll} disabled={!roster.length}><Eraser size={15} /> Clear</button>
            </>}
          </div>
        </div>

        {loading || loadingMarks ? <div className="table-empty">Loading register…</div>
          : !classes.length ? <div className="table-empty">No classes exist yet. Add classes in the Students module first.</div>
          : !roster.length ? <div className="table-empty">No active students are assigned to this class.</div>
          : !shown.length ? <div className="table-empty">No learner matches your search.</div>
          : <div className="table-wrap"><table><thead><tr><th>No.</th><th>Admission no.</th><th>Student name</th><th>Status</th></tr></thead>
            <tbody>{shown.map((s, i) => <tr key={s.id}>
              <td>{i + 1}</td>
              <td className="amount-cell">{s.admission_number}</td>
              <td>{s.full_name}{marks[s.id] !== saved[s.id] && <span className="att-dot" title="Unsaved change" />}</td>
              <td><div className="att-seg" role="group" aria-label={`Status for ${s.full_name}`}>
                {STATUSES.map(st => <button key={st.code} type="button" disabled={!canEdit}
                  className={`att-${st.code}`} aria-pressed={marks[s.id] === st.code} title={st.label}
                  onClick={() => setMark(s.id, st.code)}>{st.short}</button>)}
              </div></td>
            </tr>)}</tbody></table></div>}

        <div className="att-foot">
          <span className="muted">P Present · A Absent · L Late · E Excused. Late learners count as attended in the rate.</span>
          {canEdit
            ? <button className="primary-button att-save" onClick={saveRegister} disabled={!dirty || saving}><Save size={16} /> {saving ? "Saving register…" : dirty ? `Save register (${changed.length} change${changed.length === 1 ? "" : "s"})` : "Register saved"}</button>
            : <span className="muted">You have view-only access to attendance.</span>}
        </div>
      </section>

      <aside className="finance-panel att-side">
        <div className="panel-heading"><div><h2>Recent registers</h2><p>{cls ? classLabel(cls) : "Select a class"}</p></div></div>
        {recent.length === 0 ? <div className="table-empty">Saved registers for this class will appear here.</div>
          : <ul className="att-hist">{recent.map(r => <li key={r.date}>
            <button type="button" onClick={() => !dirty && setDate(r.date)} disabled={dirty}>
              <span><strong>{new Date(`${r.date}T00:00:00`).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" })}</strong><small>{r.total} marked</small></span>
              <em>{Math.round(((r.present + r.late) / r.total) * 100)}%</em>
            </button></li>)}</ul>}
      </aside>
    </div>
  </>;
}
