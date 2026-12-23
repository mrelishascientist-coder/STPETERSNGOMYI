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
  const [printing, setPrinting] = useState(false);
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

    try {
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

      if (error) throw error;

      alert("Applicant registered successfully.");
      setForm(emptyForm);
      setShowForm(false);
      await loadData();
    } catch (error) {
      alert("Could not register applicant: " + error.message);
    } finally {
      setSaving(false);
    }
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

  function escapeHtml(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;"
    })[char]);
  }

  function money(amount) {
    return `KSh ${Number(amount || 0).toLocaleString("en-KE", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    })}`;
  }

  // Retrieves the approved fee structure and boarding requirements.
  async function getAdmissionLetterData(application) {
    const result = {
      admissionNumber: application.application_number || "Pending",
      academicYear: null,
      term: null,
      feeStructure: null,
      feeItems: [],
      feeTotal: 0,
      boardingItems: [],
      feeMessage: "",
      boardingMessage: ""
    };

    // Get the actual admission number from the Students register.
    if (application.linked_student_id) {
      const { data: student, error } = await supabase
        .from("students")
        .select("admission_number")
        .eq("id", application.linked_student_id)
        .eq("school_id", SCHOOL_ID)
        .maybeSingle();

      if (error) {
        console.error("Could not retrieve student admission number:", error);
      } else if (student?.admission_number) {
        result.admissionNumber = student.admission_number;
      }
    }

    // Get the current academic year.
    const { data: year, error: yearError } = await supabase
      .from("academic_years")
      .select("id, year_name")
      .eq("school_id", SCHOOL_ID)
      .eq("is_current", true)
      .maybeSingle();

    if (yearError) {
      throw new Error("Could not retrieve the current academic year: " + yearError.message);
    }

    // Get the current term.
    const { data: term, error: termError } = await supabase
      .from("academic_terms")
      .select("id, term_name")
      .eq("school_id", SCHOOL_ID)
      .eq("is_current", true)
      .maybeSingle();

    if (termError) {
      throw new Error("Could not retrieve the current academic term: " + termError.message);
    }

    result.academicYear = year;
    result.term = term;

    if (!year || !term) {
      result.feeMessage =
        "The current academic year or term has not been configured. Please contact the school administration for the approved fee schedule.";
    } else {
      // Only published new-student fee structures are included.
      const { data: structure, error: structureError } = await supabase
        .from("school_fee_structures")
        .select("id, structure_name, status, student_category, residence_type")
        .eq("school_id", SCHOOL_ID)
        .eq("class_id", application.requested_class_id)
        .eq("academic_year_id", year.id)
        .eq("term_id", term.id)
        .eq("student_category", "new")
        .eq("residence_type", application.residence_type)
        .eq("status", "published")
        .maybeSingle();

      if (structureError) {
        throw new Error("Could not retrieve the fee structure: " + structureError.message);
      }

      if (structure) {
        result.feeStructure = structure;

        const { data: items, error: itemsError } = await supabase
          .from("school_fee_items")
          .select("item_name, amount, is_one_off, sort_order")
          .eq("school_id", SCHOOL_ID)
          .eq("fee_structure_id", structure.id)
          .order("sort_order", { ascending: true });

        if (itemsError) {
          throw new Error("Could not retrieve fee items: " + itemsError.message);
        }

        result.feeItems = items || [];
        result.feeTotal = result.feeItems.reduce(
          (sum, item) => sum + Number(item.amount || 0),
          0
        );
      } else {
        result.feeMessage =
          "The approved fee structure for this class and residence category has not yet been published. Please contact the school administration for the official fee schedule.";
      }
    }

    // Boarding requirements are only included for boarding students.
    if (application.residence_type === "boarding") {
      const { data: template, error: templateError } = await supabase
        .from("boarding_requirement_templates")
        .select("id, template_name")
        .eq("school_id", SCHOOL_ID)
        .eq("student_category", "new")
        .eq("is_active", true)
        .order("sort_order", { ascending: true })
        .limit(1)
        .maybeSingle();

      if (templateError) {
        throw new Error("Could not retrieve boarding requirements: " + templateError.message);
      }

      if (template) {
        const { data: requirements, error: requirementError } = await supabase
          .from("boarding_requirement_items")
          .select("item_name, description, is_required, sort_order")
          .eq("school_id", SCHOOL_ID)
          .eq("template_id", template.id)
          .order("sort_order", { ascending: true });

        if (requirementError) {
          throw new Error("Could not retrieve boarding checklist: " + requirementError.message);
        }

        result.boardingItems = requirements || [];
      } else {
        result.boardingMessage =
          "The boarding requirements checklist has not yet been configured.";
      }
    }

    return result;
  }

  async function printLetter(application) {
    if (application.status !== "approved") {
      alert("Only approved applicants can receive an admission letter.");
      return;
    }

    setPrinting(true);

    try {
      const letterData = await getAdmissionLetterData(application);

      const assignedClass = className(application.requested_class_id);
      const printWindow = window.open("", "_blank");

      if (!printWindow) {
        alert("Please allow pop-ups to print the admission letter.");
        return;
      }

      const feeRows = letterData.feeItems.length
        ? letterData.feeItems.map(item => `
            <tr>
              <td>
                ${escapeHtml(item.item_name)}
                ${item.is_one_off ? '<small class="one-off"> (One-off charge)</small>' : ""}
              </td>
              <td class="amount">${money(item.amount)}</td>
            </tr>
          `).join("")
        : `
            <tr>
              <td colspan="2" class="notice">
                ${escapeHtml(letterData.feeMessage || "Fee schedule not available.")}
              </td>
            </tr>
          `;

      const boardingSection = application.residence_type === "boarding"
        ? `
          <h3>BOARDING REQUIREMENTS CHECKLIST</h3>
          <p>Please prepare the following items before reporting to school:</p>

          ${
            letterData.boardingItems.length
              ? `
                <table>
                  <thead>
                    <tr>
                      <th style="width: 55px;">No.</th>
                      <th>Required item</th>
                      <th>Description</th>
                    </tr>
                  </thead>
                  <tbody>
                    ${letterData.boardingItems.map((item, index) => `
                      <tr>
                        <td>${index + 1}</td>
                        <td>
                          <strong>${escapeHtml(item.item_name)}</strong>
                          ${item.is_required ? '<small class="required">Required</small>' : ""}
                        </td>
                        <td>${escapeHtml(item.description || "-")}</td>
                      </tr>
                    `).join("")}
                  </tbody>
                </table>
              `
              : `<p class="notice">${escapeHtml(letterData.boardingMessage || "Boarding checklist not available. Please contact the school.")}</p>`
          }
        `
        : "";

      const academicPeriod = [
        letterData.academicYear?.year_name,
        letterData.term?.term_name
      ].filter(Boolean).join(" - ");

      printWindow.document.write(`
        <!DOCTYPE html>
        <html>
        <head>
          <meta charset="UTF-8">
          <title>Admission Letter - ${escapeHtml(application.application_number)}</title>

          <style>
            body {
              font-family: Arial, sans-serif;
              margin: 45px;
              color: #222;
              line-height: 1.6;
              font-size: 13px;
            }

            .header {
              text-align: center;
              border-bottom: 3px solid #174b35;
              padding-bottom: 18px;
            }

            .header h1 {
              color: #174b35;
              margin: 0 0 5px;
              font-size: 25px;
            }

            .header h2 {
              margin: 3px;
              font-size: 18px;
            }

            .header p {
              margin: 5px;
              font-weight: bold;
              letter-spacing: 1px;
            }

            .reference {
              text-align: right;
              margin-top: 22px;
            }

            .content {
              margin-top: 30px;
            }

            .details {
              margin: 22px 0;
              padding: 15px;
              background: #f5f8f6;
              border-left: 4px solid #176b48;
            }

            .details p {
              margin: 6px 0;
            }

            h3 {
              margin-top: 28px;
              margin-bottom: 10px;
              color: #174b35;
              border-bottom: 1px solid #d7e2da;
              padding-bottom: 6px;
            }

            table {
              width: 100%;
              border-collapse: collapse;
              margin: 12px 0 22px;
            }

            th, td {
              border: 1px solid #d8dfda;
              padding: 9px;
              text-align: left;
            }

            th {
              background: #edf4ef;
            }

            .amount {
              text-align: right;
              white-space: nowrap;
            }

            .total-row {
              background: #edf4ef;
              font-weight: bold;
              font-size: 14px;
            }

            .notice {
              padding: 12px;
              background: #fff7e6;
              color: #795400;
            }

            .one-off, .required {
              display: inline-block;
              font-size: 10px;
              color: #795400;
              font-weight: bold;
            }

            .required {
              margin-left: 5px;
            }

            .signature {
              margin-top: 55px;
            }

            .footer {
              margin-top: 50px;
              border-top: 1px solid #aaa;
              padding-top: 12px;
              font-size: 11px;
              text-align: center;
              color: #666;
            }

            @media print {
              body { margin: 25px; }
              table { page-break-inside: auto; }
              tr { page-break-inside: avoid; }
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
            <strong>Date:</strong> ${new Date().toLocaleDateString()}<br>
            <strong>Academic Period:</strong> ${escapeHtml(academicPeriod || "To be confirmed")}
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
              <p><strong>Admission Number:</strong> ${escapeHtml(letterData.admissionNumber)}</p>
              <p><strong>Assigned Class:</strong> ${escapeHtml(assignedClass)}</p>
              <p><strong>Residence Category:</strong> ${escapeHtml(residenceLabel(application.residence_type))}</p>
              <p><strong>Previous School:</strong> ${escapeHtml(application.previous_school || "Not provided")}</p>
            </div>

            <p>
              We welcome the student to our school community and look forward
              to working together to support their academic growth and development.
            </p>

            <h3>FEE STRUCTURE</h3>

            ${
              letterData.feeStructure
                ? `
                  <p>
                    <strong>Fee Structure:</strong> ${escapeHtml(letterData.feeStructure.structure_name)}<br>
                    <strong>Academic Period:</strong> ${escapeHtml(academicPeriod)}
                  </p>

                  <table>
                    <thead>
                      <tr>
                        <th>Fee Item</th>
                        <th class="amount">Amount</th>
                      </tr>
                    </thead>

                    <tbody>
                      ${feeRows}

                      <tr class="total-row">
                        <td>TOTAL PAYABLE</td>
                        <td class="amount">${money(letterData.feeTotal)}</td>
                      </tr>
                    </tbody>
                  </table>

                  <p>
                    Please confirm payment procedures and payment references
                    with the school administration before making payment.
                  </p>
                `
                : `<p class="notice">${escapeHtml(letterData.feeMessage)}</p>`
            }

            ${boardingSection}

            <p>
              Please report to the school administration for any further
              admission arrangements and clarification.
            </p>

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
            <br>
            Fee schedule reflects the published school fee structure for the stated academic period.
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
    } catch (error) {
      console.error("Admission letter error:", error);
      alert("Could not prepare admission letter: " + error.message);
    } finally {
      setPrinting(false);
    }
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

        .adm-toolbar select,
        .adm-field select,
        .adm-field input,
        .adm-field textarea {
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

        .adm-table-wrap {
          overflow-x: auto;
        }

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

        .adm-table tr:hover td {
          background: #fbfdfb;
        }

        .admission-status {
          display: inline-block;
          padding: 5px 9px;
          border-radius: 20px;
          text-transform: capitalize;
          font-size: 11px;
          font-weight: 700;
        }

        .admission-status.pending {
          background: #fff4d9;
          color: #9a6800;
        }

        .admission-status.approved {
          background: #e4f6eb;
          color: #187343;
        }

        .admission-status.rejected {
          background: #fdeaea;
          color: #b42323;
        }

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

        .adm-modal-head h2 {
          margin: 0;
        }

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

        .adm-field.full {
          grid-column: 1 / -1;
        }

        .adm-field textarea {
          min-height: 75px;
          resize: vertical;
        }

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

        .adm-detail strong {
          font-size: 14px;
          overflow-wrap: anywhere;
        }

        @media(max-width: 700px) {
          .adm-stats {
            grid-template-columns: repeat(2, minmax(0, 1fr));
          }

          .adm-form-grid,
          .adm-detail-grid {
            grid-template-columns: 1fr;
          }

          .adm-heading h1 {
            font-size: 23px;
          }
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
                  <input
                    name="full_name"
                    value={form.full_name}
                    onChange={updateForm}
                    required
                  />
                </label>

                <label className="adm-field">
                  Date of birth
                  <input
                    type="date"
                    name="date_of_birth"
                    value={form.date_of_birth}
                    onChange={updateForm}
                  />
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
                  <input
                    name="residential_address"
                    value={form.residential_address}
                    onChange={updateForm}
                  />
                </label>

                <label className="adm-field">
                  Guardian's full name *
                  <input
                    name="guardian_name"
                    value={form.guardian_name}
                    onChange={updateForm}
                    required
                  />
                </label>

                <label className="adm-field">
                  Guardian's phone *
                  <input
                    name="guardian_phone"
                    value={form.guardian_phone}
                    onChange={updateForm}
                    required
                  />
                </label>

                <label className="adm-field full">
                  Guardian's email
                  <input
                    type="email"
                    name="guardian_email"
                    value={form.guardian_email}
                    onChange={updateForm}
                  />
                </label>

                <label className="adm-field">
                  Previous school
                  <input
                    name="previous_school"
                    value={form.previous_school}
                    onChange={updateForm}
                  />
                </label>

                <label className="adm-field">
                  Previous class
                  <input
                    name="previous_class"
                    value={form.previous_class}
                    onChange={updateForm}
                  />
                </label>

                <label className="adm-field full">
                  Requested admission class *
                  <select
                    name="requested_class_id"
                    value={form.requested_class_id}
                    onChange={updateForm}
                    required
                  >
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
                  <textarea
                    name="administrator_notes"
                    value={form.administrator_notes}
                    onChange={updateForm}
                  />
                </label>
              </div>

              <div className="adm-actions">
                <button className="adm-primary" type="submit" disabled={saving}>
                  {saving ? "Saving..." : "Register Applicant"}
                </button>

                <button
                  type="button"
                  className="adm-secondary"
                  onClick={() => setShowForm(false)}
                >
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
                <span>Full name</span>
                <strong>{selected.full_name}</strong>
              </div>

              <div className="adm-detail">
                <span>Date of birth</span>
                <strong>{selected.date_of_birth || "Not provided"}</strong>
              </div>

              <div className="adm-detail">
                <span>Gender</span>
                <strong>{selected.gender || "Not provided"}</strong>
              </div>

              <div className="adm-detail">
                <span>Requested class</span>
                <strong>{className(selected.requested_class_id)}</strong>
              </div>

              <div className="adm-detail">
                <span>Residence category</span>
                <strong>{residenceLabel(selected.residence_type)}</strong>
              </div>

              <div className="adm-detail">
                <span>Previous school</span>
                <strong>{selected.previous_school || "Not provided"}</strong>
              </div>

              <div className="adm-detail">
                <span>Previous class</span>
                <strong>{selected.previous_class || "Not provided"}</strong>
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
                <span>Guardian name</span>
                <strong>{selected.guardian_name}</strong>
              </div>

              <div className="adm-detail">
                <span>Phone number</span>
                <strong>{selected.guardian_phone}</strong>
              </div>

              <div className="adm-detail">
                <span>Email</span>
                <strong>{selected.guardian_email || "Not provided"}</strong>
              </div>

              <div className="adm-detail">
                <span>Address</span>
                <strong>{selected.residential_address || "Not provided"}</strong>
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

                  <button
                    className="adm-danger"
                    disabled={saving}
                    onClick={() => setRejecting(selected)}
                  >
                    <XCircle size={17} /> Reject
                  </button>
                </>
              )}

              {selected.status === "approved" && (
                <button
                  className="adm-primary"
                  disabled={printing}
                  onClick={() => printLetter(selected)}
                >
                  <Printer size={17} />
                  {printing ? "Preparing Letter..." : "Print Admission Letter"}
                </button>
              )}

              <button
                className="adm-secondary"
                onClick={() => setSelected(null)}
              >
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

              <button
                className="adm-icon-btn"
                onClick={() => setRejecting(null)}
              >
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
              <button
                className="adm-danger"
                disabled={saving}
                onClick={rejectApplication}
              >
                {saving ? "Processing..." : "Confirm Rejection"}
              </button>

              <button
                className="adm-secondary"
                onClick={() => setRejecting(null)}
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
