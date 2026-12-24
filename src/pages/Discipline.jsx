import { useEffect, useState } from "react";
import {
  ShieldAlert,
  Plus,
  RefreshCw,
  Search,
  Save,
  X,
  ClipboardList,
  Printer
} from "lucide-react";

import { supabase, SCHOOL_ID } from "../lib/supabase";
import { useAuth } from "../auth/AuthContext";
import { printHTML, esc, SCHOOL_NAME } from "../lib/print";

const categories = [
  "Lateness",
  "Absenteeism",
  "Fighting",
  "Bullying",
  "Disrespect",
  "Substance Abuse",
  "Property Damage",
  "Uniform Violation",
  "Cheating",
  "Other"
];

const statuses = [
  "pending",
  "under_investigation",
  "resolved",
  "referred"
];

const CSS = `
.dc{display:grid;gap:18px}.dc .welcome-row{margin:0;gap:14px;flex-wrap:wrap}.dc h1,.dc h2,.dc h3{margin-top:0}
.dc .primary-button{margin:0;padding:11px 16px;font-size:12px}
.dc-stats{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px}
.dc-stats .finance-stat{border-top:3px solid #174f91}.dc-stats .finance-stat.pending{border-top-color:#d99a1b}.dc-stats .finance-stat.done{border-top-color:#208653}
.dc-stats .pending .stat-icon{background:#fff6df;color:#8c6814}.dc-stats .done .stat-icon{background:#e7f7ef;color:#208653}
.dc .finance-panel{margin:0}.dc .panel-heading{gap:12px;flex-wrap:wrap}
.dc-search{display:flex;align-items:center;gap:8px;border:1px solid #dce4ee;border-radius:8px;padding:0 12px;color:#8a98a8;min-width:240px}
.dc-search input{border:0;outline:0;padding:10px 0;width:100%;font-size:12px}
.dc-search:focus-within{border-color:#3974ba}
.dc-person{display:flex;align-items:center;gap:11px}.dc-person strong{display:block;font-size:12px;color:#203b5a}.dc-person small{color:#8a98a8}
.dc .status-pill.under_investigation{background:#e9f1ff;color:#2861a2}.dc .status-pill.resolved{background:#e7f7ef;color:#208653}.dc .status-pill.referred{background:#f1ebff;color:#6340a8}
.dc .mini-button{padding:8px 12px}
.dc-form{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px}
.dc-wide{grid-column:1/-1}
.dc .field textarea{width:100%;border:1px solid #dce4ee;border-radius:8px;padding:11px 12px;font:inherit;font-size:12px;color:#233c59;resize:vertical;outline:none}
.dc .field textarea:focus{border-color:#3974ba}
.dc-close{border:0;background:#f1f5f9;border-radius:8px;width:32px;height:32px;display:grid;place-items:center;color:#50647c;flex:none}
.dc-actions{display:flex;justify-content:flex-end;gap:10px}
.dc-overlay{position:fixed;inset:0;z-index:50;background:rgba(16,42,67,.55);display:grid;place-items:center;padding:16px}
.dc-modal{background:#fff;border-radius:14px;padding:22px;width:min(640px,100%);max-height:90vh;overflow-y:auto}
.dc-case{background:#f4f8fc;border-left:4px solid #174f91;border-radius:8px;padding:14px;margin-bottom:14px;font-size:12px;line-height:1.6}.dc-case p{margin:6px 0 0}
.dc-check{display:flex;align-items:center;gap:8px;font-size:12px;color:#34516f}
@media(max-width:640px){.dc-stats,.dc-form{grid-template-columns:1fr}.dc-search{width:100%}}
`;

// Black-and-white A4 printouts.
function printPage(title, body) {
  const today = new Date().toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
  printHTML(`<!doctype html><html><head><meta charset="utf-8"><title>${esc(title)}</title><style>
    @page{size:A4;margin:14mm}
    body{margin:0;font:12.5px/1.45 Arial,Helvetica,sans-serif;color:#000}
    header{text-align:center;border-bottom:4px double #000;padding-bottom:10px;margin-bottom:14px}
    h1{margin:0;font-size:20px;text-transform:uppercase}
    h2{margin:6px 0 0;font-size:14px;letter-spacing:3px;text-transform:uppercase}
    table{width:100%;border-collapse:collapse}
    thead{display:table-header-group}tr{break-inside:avoid}
    th,td{border:1px solid #000;padding:7px 8px;text-align:left;vertical-align:top;text-transform:none}
    th{font-size:11px;border-bottom-width:2px}
    .info th{width:32%;border-bottom-width:1px}
    .list td{height:9mm}
    h3{margin:14px 0 4px;font-size:11px;text-transform:uppercase}
    .box{border:1px solid #000;padding:8px 10px;min-height:16mm;white-space:pre-wrap;overflow-wrap:anywhere}
    .sign{display:flex;gap:26px;margin-top:52px;break-inside:avoid}
    .sign div{flex:1;border-top:1px solid #000;padding-top:4px;text-align:center;font-size:11px}
    footer{margin-top:18px;text-align:center;font-size:10px}
  </style></head><body>
    <header><h1>${esc(SCHOOL_NAME)}</h1><h2>${esc(title)}</h2></header>
    ${body}
    <footer>Confidential student record. Printed on ${today}.</footer>
  </body></html>`);
}

const words = status => (status || "").replaceAll("_", " ");

function printCase(item) {
  const info = [
    ["Student", item.student?.full_name],
    ["Admission number", item.student?.admission_number],
    ["Category", item.category],
    ["Incident date", item.incident_date],
    ["Location", item.incident_location],
    ["Case status", words(item.status)],
    ["Parent / guardian contacted", item.parent_contacted ? "Yes" : "No"]
  ];
  const sections = [
    ["What happened", item.description],
    ["Disciplinary action taken", item.action_taken],
    ["Parent / guardian response", item.parent_response]
  ];
  printPage("Discipline case record", `
    <table class="info">${info.map(([label, value]) => `<tr><th>${label}</th><td>${esc(value || "-")}</td></tr>`).join("")}</table>
    ${sections.map(([label, value]) => `<h3>${label}</h3><div class="box">${esc(value || "")}</div>`).join("")}
    <div class="sign"><div>Boarding teacher</div><div>Student signature</div><div>Parent / guardian</div></div>`);
}

function printCases(list) {
  printPage("Discipline cases", `
    <table class="list"><thead><tr><th>No.</th><th>Adm. no.</th><th>Student</th><th>Category</th><th>Date</th><th>Status</th><th style="width:22%">Student signature</th></tr></thead>
    <tbody>${list.map((item, i) => `<tr><td>${i + 1}</td><td>${esc(item.student?.admission_number || "-")}</td><td>${esc(item.student?.full_name || "Unknown student")}</td><td>${esc(item.category)}</td><td>${esc(item.incident_date)}</td><td>${esc(words(item.status))}</td><td></td></tr>`).join("")}</tbody></table>
    <div class="sign"><div>Boarding teacher</div></div>`);
}

const initials = name => (name || "?").split(/\s+/).slice(0, 2).map(part => part[0]).join("").toUpperCase();

export default function Discipline() {
  const { user, role } = useAuth();

  const isManager = [
    "admin",
    "deputy_principal",
    "discipline"
  ].includes(role);

  const [students, setStudents] = useState([]);
  const [incidents, setIncidents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [search, setSearch] = useState("");
  const [selectedIncident, setSelectedIncident] = useState(null);
  const [message, setMessage] = useState("");

  const [form, setForm] = useState({
    student_id: "",
    category: "",
    incident_date: new Date().toISOString().slice(0, 10),
    incident_location: "",
    description: ""
  });

  async function loadStudents() {
    const { data, error } = await supabase
      .from("students")
      .select("id, full_name, admission_number, class_id")
      .eq("school_id", SCHOOL_ID)
      .order("full_name");

    if (error) throw error;

    setStudents(data || []);
  }

  async function loadIncidents() {
    if (!isManager) return;

    const { data, error } = await supabase
      .from("discipline_incidents")
      .select("*")
      .eq("school_id", SCHOOL_ID)
      .order("created_at", { ascending: false });

    if (error) throw error;

    const studentIds = [...new Set((data || []).map(item => item.student_id))];

    let studentMap = {};

    if (studentIds.length) {
      const { data: studentData } = await supabase
        .from("students")
        .select("id, full_name, admission_number")
        .in("id", studentIds);

      (studentData || []).forEach(student => {
        studentMap[student.id] = student;
      });
    }

    setIncidents(
      (data || []).map(item => ({
        ...item,
        student: studentMap[item.student_id]
      }))
    );
  }

  async function loadData() {
    try {
      setLoading(true);
      setMessage("");

      await loadStudents();

      if (isManager) {
        await loadIncidents();
      }
    } catch (error) {
      setMessage(error.message || "Unable to load discipline information.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadData();
  }, [role]);

  function updateForm(field, value) {
    setForm(previous => ({
      ...previous,
      [field]: value
    }));
  }

  async function submitIncident(e) {
    e.preventDefault();

    if (!user?.id) {
      setMessage("Your session has expired. Please sign in again.");
      return;
    }

    if (
      !form.student_id ||
      !form.category ||
      !form.description.trim()
    ) {
      setMessage("Please complete all required fields.");
      return;
    }

    try {
      setSaving(true);
      setMessage("");

      const { error } = await supabase
        .from("discipline_incidents")
        .insert({
          school_id: SCHOOL_ID,
          student_id: form.student_id,
          reported_by: user.id,
          category: form.category,
          incident_date: form.incident_date,
          incident_location: form.incident_location,
          description: form.description
        });

      if (error) throw error;

      setMessage("Discipline incident reported successfully.");

      setForm({
        student_id: "",
        category: "",
        incident_date: new Date().toISOString().slice(0, 10),
        incident_location: "",
        description: ""
      });

      setShowForm(false);

      if (isManager) {
        await loadIncidents();
      }
    } catch (error) {
      setMessage(error.message || "Failed to submit incident.");
    } finally {
      setSaving(false);
    }
  }

  async function updateIncident() {
    if (!selectedIncident) return;

    try {
      setSaving(true);
      setMessage("");

      const { error } = await supabase
        .from("discipline_incidents")
        .update({
          status: selectedIncident.status,
          action_taken: selectedIncident.action_taken,
          investigation_notes: selectedIncident.investigation_notes,
          parent_contacted: selectedIncident.parent_contacted,
          parent_response: selectedIncident.parent_response,
          updated_at: new Date().toISOString()
        })
        .eq("id", selectedIncident.id)
        .eq("school_id", SCHOOL_ID);

      if (error) throw error;

      setMessage("Discipline case updated successfully.");
      setSelectedIncident(null);

      await loadIncidents();
    } catch (error) {
      setMessage(error.message || "Unable to update case.");
    } finally {
      setSaving(false);
    }
  }

  const filteredIncidents = incidents.filter(item => {
    const studentName = item.student?.full_name || "";
    const admission = item.student?.admission_number || "";

    const text = [
      studentName,
      admission,
      item.category,
      item.status
    ].join(" ").toLowerCase();

    return text.includes(search.toLowerCase());
  });

  function statusLabel(status) {
    return (status || "").replaceAll("_", " ");
  }

  if (loading) {
    return <p className="table-empty">Loading discipline records…</p>;
  }

  const count = status => incidents.filter(i => i.status === status).length;

  return (
    <div className="dc">
      <style>{CSS}</style>

      <div className="welcome-row">
        <div>
          <p className="eyebrow">STUDENT CONDUCT</p>
          <h1>Discipline Management</h1>
          <p className="muted">Report, investigate and manage student discipline cases.</p>
        </div>
        <div className="action-row">
          <button className="refresh-button" onClick={loadData}>
            <RefreshCw size={15} /> Refresh
          </button>
          <button className="primary-button" onClick={() => setShowForm(true)}>
            <Plus size={16} /> Report incident
          </button>
        </div>
      </div>

      {message && <div className="success-message" role="status">{message}</div>}

      {isManager && (
        <div className="dc-stats">
          <div className="finance-stat">
            <span className="stat-icon"><ClipboardList size={19} /></span>
            <span className="stat-label">Total cases</span>
            <strong>{incidents.length}</strong>
          </div>
          <div className="finance-stat pending">
            <span className="stat-icon"><ShieldAlert size={19} /></span>
            <span className="stat-label">Pending cases</span>
            <strong>{count("pending")}</strong>
          </div>
          <div className="finance-stat done">
            <span className="stat-icon"><Save size={19} /></span>
            <span className="stat-label">Resolved cases</span>
            <strong>{count("resolved")}</strong>
          </div>
        </div>
      )}

      {showForm && (
        <section className="finance-panel">
          <div className="panel-heading">
            <div>
              <h2>Report a discipline incident</h2>
              <p>Fields marked * are required.</p>
            </div>
            <button type="button" className="dc-close" aria-label="Close form" onClick={() => setShowForm(false)}>
              <X size={16} />
            </button>
          </div>

          <form onSubmit={submitIncident} className="dc-form">
            <div className="field dc-wide">
              <label>Student *</label>
              <select required value={form.student_id} onChange={e => updateForm("student_id", e.target.value)}>
                <option value="">Select student</option>
                {students.map(student => (
                  <option key={student.id} value={student.id}>
                    {student.full_name} — {student.admission_number || "No admission number"}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label>Category *</label>
              <select required value={form.category} onChange={e => updateForm("category", e.target.value)}>
                <option value="">Select category</option>
                {categories.map(category => <option key={category} value={category}>{category}</option>)}
              </select>
            </div>
            <div className="field">
              <label>Incident date *</label>
              <input type="date" required value={form.incident_date} onChange={e => updateForm("incident_date", e.target.value)} />
            </div>
            <div className="field dc-wide">
              <label>Location</label>
              <input type="text" value={form.incident_location} placeholder="e.g. Classroom, playground, dormitory"
                onChange={e => updateForm("incident_location", e.target.value)} />
            </div>
            <div className="field dc-wide">
              <label>What happened *</label>
              <textarea required rows={4} value={form.description} placeholder="Describe what happened objectively…"
                onChange={e => updateForm("description", e.target.value)} />
            </div>
            <div className="dc-wide dc-actions">
              <button type="submit" className="primary-button" disabled={saving}>
                <Save size={16} /> {saving ? "Submitting…" : "Submit report"}
              </button>
            </div>
          </form>
        </section>
      )}

      {isManager ? (
        <section className="finance-panel">
          <div className="panel-heading">
            <div>
              <h2>Discipline cases</h2>
              <p>{filteredIncidents.length} shown</p>
            </div>
            <button className="refresh-button" disabled={!filteredIncidents.length} onClick={() => printCases(filteredIncidents)}>
              <Printer size={15} /> Print list
            </button>
            <label className="dc-search">
              <Search size={15} />
              <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search name, number, category…" aria-label="Search cases" />
            </label>
          </div>

          {filteredIncidents.length ? (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr><th>Student</th><th>Category</th><th>Date</th><th>Status</th><th>Action</th></tr>
                </thead>
                <tbody>
                  {filteredIncidents.map(item => (
                    <tr key={item.id}>
                      <td>
                        <div className="dc-person">
                          <span className="avatar">{initials(item.student?.full_name)}</span>
                          <div>
                            <strong>{item.student?.full_name || "Unknown student"}</strong>
                            <small>{item.student?.admission_number || ""}</small>
                          </div>
                        </div>
                      </td>
                      <td>{item.category}</td>
                      <td>{item.incident_date}</td>
                      <td><span className={`status-pill ${item.status}`}>{statusLabel(item.status)}</span></td>
                      <td>
                        <div className="action-row">
                          <button className="mini-button approve" onClick={() => setSelectedIncident({ ...item })}>
                            Manage case
                          </button>
                          <button className="mini-button approve" onClick={() => printCase(item)}>
                            Print
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="table-empty">No discipline cases found.</p>
          )}
        </section>
      ) : (
        <section className="finance-panel">
          <div className="panel-heading">
            <div>
              <h2>Incident reporting</h2>
              <p>Use “Report incident” above. Discipline officers and school administrators will review and manage the case.</p>
            </div>
          </div>
        </section>
      )}

      {selectedIncident && isManager && (
        <div className="dc-overlay">
          <div className="dc-modal" role="dialog" aria-modal="true" aria-label="Manage discipline case">
            <div className="panel-heading">
              <h2>Manage discipline case</h2>
              <button type="button" className="dc-close" aria-label="Close" onClick={() => setSelectedIncident(null)}>
                <X size={16} />
              </button>
            </div>

            <div className="dc-case">
              <strong>{selectedIncident.student?.full_name}</strong>
              <div>{selectedIncident.category} · {selectedIncident.incident_date}</div>
              <p>{selectedIncident.description}</p>
              {selectedIncident.incident_location && <p>Location: {selectedIncident.incident_location}</p>}
            </div>

            <div className="dc-form">
              <div className="field dc-wide">
                <label>Case status</label>
                <select value={selectedIncident.status}
                  onChange={e => setSelectedIncident({ ...selectedIncident, status: e.target.value })}>
                  {statuses.map(status => <option key={status} value={status}>{statusLabel(status)}</option>)}
                </select>
              </div>
              <div className="field dc-wide">
                <label>Disciplinary action taken</label>
                <textarea rows={3} value={selectedIncident.action_taken || ""} placeholder="e.g. Verbal warning, counselling, parent meeting…"
                  onChange={e => setSelectedIncident({ ...selectedIncident, action_taken: e.target.value })} />
              </div>
              <div className="field dc-wide">
                <label>Investigation notes</label>
                <textarea rows={3} value={selectedIncident.investigation_notes || ""} placeholder="Record investigation findings…"
                  onChange={e => setSelectedIncident({ ...selectedIncident, investigation_notes: e.target.value })} />
              </div>
              <label className="dc-check dc-wide">
                <input type="checkbox" checked={selectedIncident.parent_contacted || false}
                  onChange={e => setSelectedIncident({ ...selectedIncident, parent_contacted: e.target.checked })} />
                Parent or guardian contacted
              </label>
              <div className="field dc-wide">
                <label>Parent / guardian response</label>
                <textarea rows={2} value={selectedIncident.parent_response || ""}
                  onChange={e => setSelectedIncident({ ...selectedIncident, parent_response: e.target.value })} />
              </div>
              <div className="dc-wide dc-actions">
                <button type="button" className="refresh-button" onClick={() => setSelectedIncident(null)}>Cancel</button>
                <button type="button" className="primary-button" onClick={updateIncident} disabled={saving}>
                  <Save size={16} /> {saving ? "Saving…" : "Save changes"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
