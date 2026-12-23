import { useEffect, useMemo, useState } from "react";
import {
  Users, UserPlus, Search, RefreshCw, CheckCircle,
  XCircle, Clock, Printer, Eye, X, FileText
} from "lucide-react";

import { supabase, SCHOOL_ID } from "../lib/supabase";

export default function Admissions() {
  const [applications, setApplications] = useState([]);
  const [classes, setClasses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");
  const [showForm, setShowForm] = useState(false);
  const [selected, setSelected] = useState(null);
  const [rejecting, setRejecting] = useState(null);
  const [rejectReason, setRejectReason] = useState("");

  const emptyForm = {
    full_name: "",
    date_of_birth: "",
    gender: "",
    residential_address: "",
    guardian_name: "",
    guardian_phone: "",
    guardian_email: "",
    previous_school: "",
    previous_class: "",
    requested_class_id: "",
    residence_type: "",
    administrator_notes: ""
  };

  const [form, setForm] = useState(emptyForm);

  useEffect(() => {
    loadData();
  }, []);

  async function loadData() {
    setLoading(true);

    const [applicationResult, classResult] = await Promise.all([
      supabase
        .from("admission_applications")
        .select("*")
        .eq("school_id", SCHOOL_ID)
        .order("created_at", { ascending: false }),

      supabase
        .from("classes")
        .select("id, class_name, curriculum, stream")
        .eq("school_id", SCHOOL_ID)
        .order("class_name")
    ]);

    if (applicationResult.error) {
      alert("Could not load applications: " + applicationResult.error.message);
    } else {
      setApplications(applicationResult.data || []);
    }

    if (classResult.error) {
      alert("Could not load classes: " + classResult.error.message);
    } else {
      setClasses(classResult.data || []);
    }

    setLoading(false);
  }

  function updateForm(e) {
    setForm(previous => ({
      ...previous,
      [e.target.name]: e.target.value
    }));
  }

  async function submitApplication(e) {
    e.preventDefault();

    if (
      !form.full_name.trim() ||
      !form.guardian_name.trim() ||
      !form.guardian_phone.trim() ||
      !form.residence_type ||
      !form.requested_class_id
    ) {
      alert("Please complete the required fields, including class and residence category.");
      return;
    }

    setSaving(true);

    const { data: userData } = await supabase.auth.getUser();

    const payload = {
      school_id: SCHOOL_ID,
      full_name: form.full_name.trim(),
      date_of_birth: form.date_of_birth || null,
      gender: form.gender || null,
      residential_address: form.residential_address.trim() || null,
      guardian_name: form.guardian_name.trim(),
      guardian_phone: form.guardian_phone.trim(),
      guardian_email: form.guardian_email.trim() || null,
      previous_school: form.previous_school.trim() || null,
      previous_class: form.previous_class.trim() || null,
      requested_class_id: form.requested_class_id,
      residence_type: form.residence_type,
      administrator_notes: form.administrator_notes.trim() || null,
      created_by: userData?.user?.id || null
    };

    const { error } = await supabase
      .from("admission_applications")
      .insert(payload);

    setSaving(false);

    if (error) {
      alert("Could not register applicant: " + error.message);
      return;
    }

    alert("Applicant registered successfully.");
    setForm(emptyForm);
    setShowForm(false);
    await loadData();
  }

  async function updateResidenceType() {
    if (!selected || !selected.residence_type) {
      alert("Please select Day or Boarding.");
      return;
    }

    if (selected.status !== "pending") {
      alert("Only pending applications can be updated.");
      return;
    }

    setSaving(true);

    const { error } = await supabase
      .from("admission_applications")
      .update({
        residence_type: selected.residence_type,
        updated_at: new Date().toISOString()
      })
      .eq("id", selected.id)
      .eq("school_id", SCHOOL_ID)
      .eq("status", "pending");

    setSaving(false);

    if (error) {
      alert("Could not update residence category: " + error.message);
      return;
    }

    alert("Residence category updated successfully.");

    await loadData();

    setSelected(previous => previous
      ? { ...previous, residence_type: selected.residence_type }
      : null
    );
  }

  async function approveApplication(application) {
    if (!application.residence_type) {
      alert("Select and save Day or Boarding before approving this application.");
      return;
    }

    const confirmed = window.confirm(
      `Approve ${application.full_name}?\n\nThis will create a student record in the existing Students register.`
    );

    if (!confirmed) return;

    setSaving(true);

    const { error } = await supabase.rpc(
      "approve_admission_application",
      { application_id: application.id }
    );

    setSaving(false);

    if (error) {
      alert("Approval failed: " + error.message);
      return;
    }

    alert("Application approved. Student record created successfully.");
    setSelected(null);
    await loadData();
  }

  async function rejectApplication() {
    if (!rejecting) return;

    setSaving(true);

    const { error } = await supabase.rpc(
      "reject_admission_application",
      {
        application_id: rejecting.id,
        reason: rejectReason.trim() || null
      }
    );

    setSaving(false);

    if (error) {
      alert("Rejection failed: " + error.message);
      return;
    }

    alert("Application rejected.");
    setRejecting(null);
    setRejectReason("");
    setSelected(null);
    await loadData();
  }

  const filtered = useMemo(() => {
    return applications.filter(application => {
      const term = search.toLowerCase();

      const matchesSearch =
        application.full_name?.toLowerCase().includes(term) ||
        application.application_number?.toLowerCase().includes(term) ||
        application.guardian_phone?.toLowerCase().includes(term);

      const matchesStatus =
        filter === "all" || application.status === filter;

      return matchesSearch && matchesStatus;
    });
  }, [applications, search, filter]);

  const stats = {
    total: applications.length,
    pending: applications.filter(a => a.status === "pending").length,
    approved: applications.filter(a => a.status === "approved").length,
    rejected: applications.filter(a => a.status === "rejected").length
  };

  function className(id) {
    return classes.find(c => c.id === id)?.class_name || "Not assigned";
  }

  function residenceLabel(value) {
    if (value === "day") return "Day";
    if (value === "boarding") return "Boarding";
    return "Not selected";
  }

  function printLetter(application) {
    const assignedClass = className(application.requested_class_id);
    const printWindow = window.open("", "_blank");

    if (!printWindow) {
      alert("Please allow pop-ups to print the admission letter.");
      return;
    }

    printWindow.document.write(`
      <!DOCTYPE html>
      <html>
      <head>
        <title>Admission Letter - ${escapeHtml(application.application_number)}</title>
        <style>
          body {
            font-family: Arial, sans-serif;
            margin: 55px;
            color: #222;
            line-height: 1.7;
          }
          .header {
            text-align: center;
            border-bottom: 3px solid #174b35;
            padding-bottom: 18px;
          }
          .header h1 { color: #174b35; margin-bottom: 4px; }
          .header p { margin: 3px; }
          .reference { text-align: right; margin-top: 25px; }
          .content { margin-top: 35px; }
          .details { margin: 25px 0; }
          .details p { margin: 8px 0; }
          .signature { margin-top: 65px; }
          .footer {
            margin-top: 60px;
            border-top: 1px solid #aaa;
            padding-top: 12px;
            font-size: 12px;
            text-align: center;
          }
          @media print {
            body { margin: 35px; }
          }
        </style>
      </head>
      <body>
        <div class="header">
          <h1>ST. PETERS NGONYI</h1>
          <h2>SENIOR HYBRID SCHOOL</h2>
          <p>OFFICIAL ADMISSION LETTER</p>
        </div>

        <div class="reference">
          <strong>Reference:</strong> ${escapeHtml(application.application_number)}<br>
          <strong>Date:</strong> ${new Date().toLocaleDateString()}
        </div>

        <div class="content">
          <p>Dear ${escapeHtml(application.guardian_name)},</p>

          <p>
            We are pleased to inform you that
            <strong>${escapeHtml(application.full_name)}</strong>
            has been admitted to St. Peters Ngonyi Senior Hybrid School.
          </p>

          <div class="details">
            <p><strong>Student Name:</strong> ${escapeHtml(application.full_name)}</p>
            <p><strong>Admission Number:</strong> ${escapeHtml(application.application_number)}</p>
            <p><strong>Assigned Class:</strong> ${escapeHtml(assignedClass)}</p>
            <p><strong>Residence Category:</strong> ${escapeHtml(residenceLabel(application.residence_type))}</p>
            <p><strong>Previous School:</strong> ${escapeHtml(application.previous_school || "Not provided")}</p>
          </div>

          <p>
            We welcome the student to our school community and look forward
            to working together to support their academic growth and development.
          </p>

          <p>Please contact the school administration for further admission arrangements.</p>

          <div class="signature">
            <p>Yours faithfully,</p>
            <br><br>
            <p>____________________________</p>
            <strong>Principal / School Administrator</strong><br>
            St. Peters Ngonyi Senior Hybrid School
          </div>
        </div>

        <div class="footer">
          Official school admission document.
        </div>
        <script>
          window.onload = function() {
            window.print();
          };
        </script>
      </body>
      </html>
    `);

    printWindow.document.close();
  }

  function escapeHtml(value) {
    return String(value || "").replace(/[&<>"']/g, char => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;"
    })[char]);
  }

  const statusBadge = status => (
    <span className={`admission-status ${status}`}>
      {status}
    </span>
  );

  return (
    <div className="admissions-page">
      <style>{`
        .admissions-page {
          color: #172b25;
          padding: 4px;
        }
        .adm-heading {
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 15px;
          flex-wrap: wrap;
          margin-bottom: 25px;
        }
        .adm-heading h1 {
          margin: 0 0 6px;
          font-size: 27px;
        }
        .adm-heading p {
          color: #718078;
          margin: 0;
        }
        .adm-primary {
          background: #176b48;
          color: white;
          border: 0;
          padding: 11px 17px;
          border-radius: 9px;
          display: inline-flex;
          align-items: center;
          gap: 8px;
          cursor: pointer;
          font-weight: 600;
        }
        .adm-primary:disabled {
          opacity: .6;
          cursor: not-allowed;
        }
        .adm-stats {
          display: grid;
          grid-template-columns: repeat(4, minmax(0, 1fr));
          gap: 15px;
          margin-bottom: 24px;
        }
        .adm-stat {
          background: white;
          border: 1px solid #e6ece8;
          border-radius: 13px;
          padding: 18px;
          display: flex;
          align-items: center;
          gap: 13px;
          box-shadow: 0 3px 12px #102e1b08;
        }
        .adm-stat-icon {
          width: 43px;
          height: 43px;
          display: grid;
          place-items: center;
          border-radius: 11px;
          background: #eaf5ef;
          color: #176b48;
        }
        .adm-stat strong {
          display: block;
          font-size: 23px;
        }
        .adm-stat span {
          color: #718078;
          font-size: 12px;
        }
        .adm-panel {
          background: white;
          border: 1px solid #e6ece8;
          border-radius: 13px;
          overflow: hidden;
        }
        .adm-toolbar {
          display: flex;
          justify-content: space-between;
          gap: 12px;
          padding: 17px;
          flex-wrap: wrap;
          border-bottom: 1px solid #edf0ee;
        }
        .adm-search {
          display: flex;
          align-items: center;
          gap: 9px;
          border: 1px solid #dfe7e1;
          border-radius: 9px;
          padding: 9px 12px;
          min-width: 230px;
        }
        .adm-search input {
          border: 0;
          outline: 0;
          width: 100%;
          min-width: 0;
        }
        .adm-toolbar select, .adm-field select,
        .adm-field input, .adm-field textarea {
          border: 1px solid #dfe7e1;
          border-radius: 8px;
          padding: 10px;
          width: 100%;
          background: white;
          color: #263b31;
          box-sizing: border-box;
        }
        .adm-toolbar select {
          width: auto;
          min-width: 140px;
        }
        .adm-table-wrap { overflow-x: auto; }
        .adm-table {
          width: 100%;
          border-collapse: collapse;
          min-width: 850px;
        }
        .adm-table th {
          text-align: left;
          background: #f8faf8;
          color: #718078;
          font-size: 11px;
          text-transform: uppercase;
          letter-spacing: .5px;
          padding: 13px 16px;
        }
        .adm-table td {
          padding: 14px 16px;
          border-top: 1px solid #edf0ee;
          font-size: 13px;
        }
        .adm-table tr:hover td { background: #fbfdfb; }
        .admission-status {
          display: inline-block;
          padding: 5px 9px;
          border-radius: 20px;
          text-transform: capitalize;
          font-size: 11px;
          font-weight: 700;
        }
        .admission-status.pending { background: #fff4d9; color: #9a6800; }
        .admission-status.approved { background: #e4f6eb; color: #187343; }
        .admission-status.rejected { background: #fdeaea; color: #b42323; }
        .adm-residence {
          display: inline-block;
          background: #eaf5ef;
          color: #176b48;
          border-radius: 20px;
          padding: 5px 10px;
          font-size: 11px;
          font-weight: 700;
        }
        .adm-residence.missing {
          background: #fff4d9;
          color: #9a6800;
        }
        .adm-icon-btn {
          border: 1px solid #e1e9e3;
          background: white;
          border-radius: 7px;
          padding: 7px;
          cursor: pointer;
          color: #315d45;
        }
        .adm-empty {
          text-align: center;
          padding: 50px 15px;
          color: #718078;
        }
        .adm-modal-backdrop {
          position: fixed;
          inset: 0;
          background: #10251dcc;
          z-index: 1000;
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 15px;
          overflow-y: auto;
        }
        .adm-modal {
          width: min(760px, 100%);
          max-height: 92vh;
          overflow-y: auto;
          background: white;
          border-radius: 15px;
          padding: 24px;
          box-sizing: border-box;
        }
        .adm-modal-head {
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 12px;
          margin-bottom: 20px;
        }
        .adm-modal-head h2 { margin: 0; }
        .adm-form-grid {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 15px;
        }
        .adm-field {
          display: flex;
          flex-direction: column;
          gap: 7px;
          font-size: 13px;
          font-weight: 600;
        }
        .adm-field.full { grid-column: 1 / -1; }
        .adm-field textarea { min-height: 75px; resize: vertical; }
        .adm-actions {
          display: flex;
          gap: 9px;
          flex-wrap: wrap;
          margin-top: 22px;
        }
        .adm-secondary {
          border: 1px solid #dfe7e1;
          background: white;
          color: #315d45;
          border-radius: 8px;
          padding: 10px 14px;
          cursor: pointer;
        }
        .adm-danger {
          border: 0;
          background: #b83232;
          color: white;
          border-radius: 8px;
          padding: 10px 14px;
          cursor: pointer;
        }
        .adm-detail-grid {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 15px;
        }
        .adm-detail {
          background: #f7faf8;
          border-radius: 9px;
          padding: 12px;
        }
        .adm-detail span {
          display: block;
          color: #718078;
          font-size: 11px;
          margin-bottom: 5px;
        }
        .adm-detail strong { font-size: 14px; overflow-wrap: anywhere; }
        @media(max-width: 700px) {
          .adm-stats { grid-template-columns: repeat(2, minmax(0, 1fr)); }
          .adm-form-grid, .adm-detail-grid { grid-template-columns: 1fr; }
          .adm-heading h1 { font-size: 23px; }
        }
      `}</style>

      <div className="adm-heading">
        <div>
          <h1>Admissions Management</h1>
          <p>Register applicants, manage applications and admit new students.</p>
        </div>

        <button className="adm-primary" onClick={() => setShowForm(true)}>
          <UserPlus size={18} /> Register Applicant
        </button>
      </div>

      <div className="adm-stats">
        <div className="adm-stat">
          <div className="adm-stat-icon"><Users size={21} /></div>
          <div><strong>{stats.total}</strong><span>Total applications</span></div>
        </div>
        <div className="adm-stat">
          <div className="adm-stat-icon"><Clock size={21} /></div>
          <div><strong>{stats.pending}</strong><span>Pending review</span></div>
        </div>
        <div className="adm-stat">
          <div className="adm-stat-icon"><CheckCircle size={21} /></div>
          <div><strong>{stats.approved}</strong><span>Approved</span></div>
        </div>
        <div className="adm-stat">
          <div className="adm-stat-icon"><XCircle size={21} /></div>
          <div><strong>{stats.rejected}</strong><span>Rejected</span></div>
        </div>
      </div>

      <div className="adm-panel">
        <div className="adm-toolbar">
          <div className="adm-search">
            <Search size={17} />
            <input
              placeholder="Search name, reference or phone..."
              value={search}
              onChange={e => setSearch(e.target.value)}
            />
          </div>

          <div style={{ display: "flex", gap: 9 }}>
            <select value={filter} onChange={e => setFilter(e.target.value)}>
              <option value="all">All applications</option>
              <option value="pending">Pending</option>
              <option value="approved">Approved</option>
              <option value="rejected">Rejected</option>
            </select>

            <button className="adm-icon-btn" onClick={loadData} title="Refresh">
              <RefreshCw size={17} />
            </button>
          </div>
        </div>

        {loading ? (
          <div className="adm-empty">Loading applications...</div>
        ) : filtered.length === 0 ? (
          <div className="adm-empty">
            <FileText size={35} />
            <h3>No applications found</h3>
            <p>Register your first applicant to get started.</p>
          </div>
        ) : (
          <div className="adm-table-wrap">
            <table className="adm-table">
              <thead>
                <tr>
                  <th>Applicant</th>
                  <th>Application Reference</th>
                  <th>Requested Class</th>
                  <th>Residence</th>
                  <th>Date Registered</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map(application => (
                  <tr key={application.id}>
                    <td>
                      <strong>{application.full_name}</strong>
                      <div style={{ color: "#718078", fontSize: 11 }}>
                        {application.guardian_phone}
                      </div>
                    </td>
                    <td>{application.application_number}</td>
                    <td>{className(application.requested_class_id)}</td>
                    <td>
                      <span className={`adm-residence ${application.residence_type ? "" : "missing"}`}>
                        {residenceLabel(application.residence_type)}
                      </span>
                    </td>
                    <td>{new Date(application.created_at).toLocaleDateString()}</td>
                    <td>{statusBadge(application.status)}</td>
                    <td>
                      <button
                        className="adm-icon-btn"
                        onClick={() => setSelected(application)}
                        title="View application"
                      >
                        <Eye size={17} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {showForm && (
        <div className="adm-modal-backdrop">
          <div className="adm-modal">
            <div className="adm-modal-head">
              <div>
                <h2>Register Applicant</h2>
                <p style={{ color: "#718078", margin: "5px 0 0", fontSize: 13 }}>
                  Enter the prospective student's information.
                </p>
              </div>
              <button className="adm-icon-btn" onClick={() => setShowForm(false)}>
                <X size={19} />
              </button>
            </div>

            <form onSubmit={submitApplication}>
              <div className="adm-form-grid">
                <label className="adm-field full">
                  Student's full name *
                  <input name="full_name" value={form.full_name}
                    onChange={updateForm} required />
                </label>

                <label className="adm-field">
                  Date of birth
                  <input type="date" name="date_of_birth"
                    value={form.date_of_birth} onChange={updateForm} />
                </label>

                <label className="adm-field">
                  Gender
                  <select name="gender" value={form.gender} onChange={updateForm}>
                    <option value="">Select gender</option>
                    <option value="Male">Male</option>
                    <option value="Female">Female</option>
                    <option value="Other">Other</option>
                  </select>
                </label>

                <label className="adm-field full">
                  Residence category *
                  <select
                    name="residence_type"
                    value={form.residence_type}
                    onChange={updateForm}
                    required
                  >
                    <option value="">Select residence category</option>
                    <option value="day">Day Student</option>
                    <option value="boarding">Boarding Student</option>
                  </select>
                </label>

                <label className="adm-field full">
                  Residential address
                  <input name="residential_address"
                    value={form.residential_address} onChange={updateForm} />
                </label>

                <label className="adm-field">
                  Guardian's full name *
                  <input name="guardian_name" value={form.guardian_name}
                    onChange={updateForm} required />
                </label>

                <label className="adm-field">
                  Guardian's phone *
                  <input name="guardian_phone" value={form.guardian_phone}
                    onChange={updateForm} required />
                </label>

                <label className="adm-field full">
                  Guardian's email
                  <input type="email" name="guardian_email"
                    value={form.guardian_email} onChange={updateForm} />
                </label>

                <label className="adm-field">
                  Previous school
                  <input name="previous_school" value={form.previous_school}
                    onChange={updateForm} />
                </label>

                <label className="adm-field">
                  Previous class
                  <input name="previous_class" value={form.previous_class}
                    onChange={updateForm} />
                </label>

                <label className="adm-field full">
                  Requested admission class *
                  <select name="requested_class_id"
                    value={form.requested_class_id} onChange={updateForm} required>
                    <option value="">Select class</option>
                    {classes.map(c => (
                      <option key={c.id} value={c.id}>
                        {c.class_name} {c.stream ? `- ${c.stream}` : ""}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="adm-field full">
                  Administrator notes
                  <textarea name="administrator_notes"
                    value={form.administrator_notes} onChange={updateForm} />
                </label>
              </div>

              <div className="adm-actions">
                <button className="adm-primary" type="submit" disabled={saving}>
                  {saving ? "Saving..." : "Register Applicant"}
                </button>
                <button type="button" className="adm-secondary"
                  onClick={() => setShowForm(false)}>
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {selected && (
        <div className="adm-modal-backdrop">
          <div className="adm-modal">
            <div className="adm-modal-head">
              <div>
                <h2>Application Details</h2>
                <p style={{ color: "#718078", margin: "5px 0 0", fontSize: 13 }}>
                  {selected.application_number}
                </p>
              </div>
              <button className="adm-icon-btn" onClick={() => setSelected(null)}>
                <X size={19} />
              </button>
            </div>

            <div style={{ marginBottom: 18 }}>
              {statusBadge(selected.status)}
            </div>

            <h3>Student information</h3>
            <div className="adm-detail-grid">
              <div className="adm-detail">
                <span>Full name</span><strong>{selected.full_name}</strong>
              </div>
              <div className="adm-detail">
                <span>Date of birth</span><strong>{selected.date_of_birth || "Not provided"}</strong>
              </div>
              <div className="adm-detail">
                <span>Gender</span><strong>{selected.gender || "Not provided"}</strong>
              </div>
              <div className="adm-detail">
                <span>Requested class</span><strong>{className(selected.requested_class_id)}</strong>
              </div>
              <div className="adm-detail">
                <span>Residence category</span>
                <strong>{residenceLabel(selected.residence_type)}</strong>
              </div>
              <div className="adm-detail">
                <span>Previous school</span><strong>{selected.previous_school || "Not provided"}</strong>
              </div>
              <div className="adm-detail">
                <span>Previous class</span><strong>{selected.previous_class || "Not provided"}</strong>
              </div>
            </div>

            {selected.status === "pending" && (
              <div style={{
                background: "#f7faf8",
                padding: 16,
                borderRadius: 10,
                marginTop: 20
              }}>
                <h3 style={{ marginTop: 0 }}>Residence category</h3>
                <p style={{ color: "#718078", fontSize: 13 }}>
                  Confirm whether this applicant will be a day or boarding student.
                  Save the selection before approval.
                </p>

                <label className="adm-field">
                  Select residence category
                  <select
                    value={selected.residence_type || ""}
                    onChange={e => setSelected(previous => ({
                      ...previous,
                      residence_type: e.target.value
                    }))}
                  >
                    <option value="">Select residence category</option>
                    <option value="day">Day Student</option>
                    <option value="boarding">Boarding Student</option>
                  </select>
                </label>

                <div className="adm-actions">
                  <button
                    className="adm-primary"
                    disabled={saving || !selected.residence_type}
                    onClick={updateResidenceType}
                  >
                    {saving ? "Saving..." : "Save Residence Category"}
                  </button>
                </div>
              </div>
            )}

            <h3 style={{ marginTop: 22 }}>Guardian information</h3>
            <div className="adm-detail-grid">
              <div className="adm-detail">
                <span>Guardian name</span><strong>{selected.guardian_name}</strong>
              </div>
              <div className="adm-detail">
                <span>Phone number</span><strong>{selected.guardian_phone}</strong>
              </div>
              <div className="adm-detail">
                <span>Email</span><strong>{selected.guardian_email || "Not provided"}</strong>
              </div>
              <div className="adm-detail">
                <span>Address</span><strong>{selected.residential_address || "Not provided"}</strong>
              </div>
            </div>

            {selected.administrator_notes && (
              <>
                <h3>Administrator notes</h3>
                <p>{selected.administrator_notes}</p>
              </>
            )}

            {selected.rejection_reason && (
              <>
                <h3>Rejection reason</h3>
                <p>{selected.rejection_reason}</p>
              </>
            )}

            {selected.linked_student_id && (
              <div className="adm-detail" style={{ marginTop: 15 }}>
                <span>Linked student record</span>
                <strong>{selected.linked_student_id}</strong>
              </div>
            )}

            <div className="adm-actions">
              {selected.status === "pending" && (
                <>
                  <button
                    className="adm-primary"
                    disabled={saving || !selected.residence_type}
                    onClick={() => approveApplication(selected)}
                  >
                    <CheckCircle size={17} /> Approve & Admit
                  </button>

                  <button className="adm-danger"
                    disabled={saving}
                    onClick={() => setRejecting(selected)}>
                    <XCircle size={17} /> Reject
                  </button>
                </>
              )}

              {selected.status === "approved" && (
                <button className="adm-primary"
                  onClick={() => printLetter(selected)}>
                  <Printer size={17} /> Print Admission Letter
                </button>
              )}

              <button className="adm-secondary"
                onClick={() => setSelected(null)}>
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {rejecting && (
        <div className="adm-modal-backdrop">
          <div className="adm-modal" style={{ maxWidth: 480 }}>
            <div className="adm-modal-head">
              <h2>Reject Application</h2>
              <button className="adm-icon-btn" onClick={() => setRejecting(null)}>
                <X size={19} />
              </button>
            </div>

            <p>
              You are rejecting the application for
              <strong> {rejecting.full_name}</strong>.
            </p>

            <label className="adm-field">
              Reason for rejection
              <textarea
                value={rejectReason}
                onChange={e => setRejectReason(e.target.value)}
                placeholder="Enter the reason..."
              />
            </label>

            <div className="adm-actions">
              <button className="adm-danger" disabled={saving}
                onClick={rejectApplication}>
                {saving ? "Processing..." : "Confirm Rejection"}
              </button>
              <button className="adm-secondary"
                onClick={() => setRejecting(null)}>
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
