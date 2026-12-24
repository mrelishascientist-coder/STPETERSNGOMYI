import { useEffect, useMemo, useState } from "react";
import {
  BedDouble,
  Users,
  Search,
  RefreshCw,
  Plus,
  X,
  CheckCircle,
  Clock,
  ClipboardList,
  AlertCircle,
  Eye,
  Save,
  Printer,
  PackageCheck,
  ChevronRight,
} from "lucide-react";

import { supabase, SCHOOL_ID } from "../lib/supabase";
import { printHTML, esc, SCHOOL_NAME } from "../lib/print";
import "./Fees.css"; // the utility classes used on this page are defined there, under .fees-ui

// Utility classes this page uses that Fees.css does not define.
const EXTRA_CSS = String.raw`
.fees-ui .col-span-full{grid-column:1/-1}
.fees-ui .h-2{height:8px}.fees-ui .h-4{height:16px}.fees-ui .w-4{width:16px}.fees-ui .h-full{height:100%}.fees-ui .w-32{width:128px}
.fees-ui .items-start{align-items:flex-start}
.fees-ui .mt-4{margin-top:16px}.fees-ui .mt-5{margin-top:20px}.fees-ui .p-10{padding:40px}
.fees-ui .space-y-1>*+*{margin-top:4px}.fees-ui .space-y-2>*+*{margin-top:8px}.fees-ui .space-y-3>*+*{margin-top:12px}
.fees-ui .max-h-\[94vh\]{max-height:94vh}
.fees-ui .bg-amber-100{background:#fef3c7}.fees-ui .bg-green-100{background:#dcfce7}.fees-ui .bg-green-50\/50{background:#f0fdf480}
@media(min-width:640px){.fees-ui .sm\:flex-row{flex-direction:row}.fees-ui .sm\:items-center{align-items:center}.fees-ui .sm\:items-start{align-items:flex-start}}
@media(min-width:768px){.fees-ui .md\:grid-cols-2{grid-template-columns:repeat(2,minmax(0,1fr))}.fees-ui .md\:flex-row>select{width:190px;flex:none}}
@media(min-width:1024px){.fees-ui .lg\:grid-cols-2{grid-template-columns:repeat(2,minmax(0,1fr))}}
@media(min-width:1280px){.fees-ui .xl\:grid-cols-3{grid-template-columns:repeat(3,minmax(0,1fr))}}
`;

// Black-and-white A4 printouts.
function printPage(title, body) {
  const today = new Date().toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
  printHTML(`<!doctype html><html><head><meta charset="utf-8"><title>${esc(title)}</title><style>
    @page{size:A4;margin:14mm}
    body{margin:0;font:12px/1.45 Arial,Helvetica,sans-serif;color:#000}
    header{text-align:center;border-bottom:4px double #000;padding-bottom:10px;margin-bottom:14px}
    h1{margin:0;font-size:20px;text-transform:uppercase}
    h2{margin:6px 0 0;font-size:14px;letter-spacing:3px;text-transform:uppercase}
    .info{display:grid;grid-template-columns:1fr 1fr;gap:0 24px;margin-bottom:14px}
    .info div{display:flex;justify-content:space-between;gap:10px;border-bottom:1px solid #000;padding:5px 0}
    .info b{text-align:right;text-transform:capitalize}
    table{width:100%;border-collapse:collapse}
    thead{display:table-header-group}tr{break-inside:avoid}
    th,td{border:1px solid #000;padding:6px 8px;text-align:left;vertical-align:top}
    th{font-size:10.5px;text-transform:uppercase;border-bottom-width:2px}
    .list td{height:8mm}
    .sign{display:flex;gap:26px;margin-top:50px;break-inside:avoid}
    .sign div{flex:1;border-top:1px solid #000;padding-top:4px;text-align:center;font-size:11px}
    footer{margin-top:18px;text-align:center;font-size:10px}
  </style></head><body>
    <header><h1>${esc(SCHOOL_NAME)}</h1><h2>${esc(title)}</h2></header>
    ${body}
    <footer>Printed on ${today}</footer>
  </body></html>`);
}

const inputClass =
  "w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100";

const primaryButton =
  "inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50";

const secondaryButton =
  "inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50";

export default function BoardingRequirements() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [templates, setTemplates] = useState([]);
  const [templateItems, setTemplateItems] = useState([]);
  const [students, setStudents] = useState([]);
  const [classes, setClasses] = useState([]);
  const [years, setYears] = useState([]);
  const [checklists, setChecklists] = useState([]);
  const [checklistItems, setChecklistItems] = useState([]);

  const [tab, setTab] = useState("checklists");
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");

  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showDetailsModal, setShowDetailsModal] = useState(false);
  const [showTemplateModal, setShowTemplateModal] = useState(false);

  const [selectedChecklist, setSelectedChecklist] = useState(null);
  const [selectedTemplate, setSelectedTemplate] = useState(null);
  const [editingChecklistItems, setEditingChecklistItems] = useState([]);

  const [createForm, setCreateForm] = useState({
    student_id: "",
    academic_year_id: "",
    template_id: "",
  });

  const [templateForm, setTemplateForm] = useState({
    template_name: "",
    student_category: "new",
    items: [],
  });

  const [newRequirement, setNewRequirement] = useState({
    item_name: "",
    description: "",
  });

  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    loadData();
  }, []);

  function notify(text) {
    setNotice(text);
    setError("");
    window.setTimeout(() => setNotice(""), 4500);
  }

  function fail(text) {
    setError(text);
    setNotice("");
  }

  async function loadData() {
    setLoading(true);
    setError("");

    try {
      const [
        templateResult,
        templateItemResult,
        studentResult,
        classResult,
        yearResult,
        checklistResult,
        checklistItemResult,
      ] = await Promise.all([
        supabase
          .from("boarding_requirement_templates")
          .select("*")
          .eq("school_id", SCHOOL_ID)
          .order("sort_order"),

        supabase
          .from("boarding_requirement_items")
          .select("*")
          .eq("school_id", SCHOOL_ID)
          .order("sort_order"),

        supabase
          .from("students")
          .select("*")
          .eq("school_id", SCHOOL_ID)
          .eq("residence_type", "boarding")
          .order("full_name"),

        supabase
          .from("classes")
          .select("*")
          .eq("school_id", SCHOOL_ID),

        supabase
          .from("academic_years")
          .select("*")
          .eq("school_id", SCHOOL_ID)
          .order("year_name", { ascending: false }),

        supabase
          .from("student_boarding_checklists")
          .select("*")
          .eq("school_id", SCHOOL_ID)
          .order("created_at", { ascending: false }),

        supabase
          .from("student_boarding_checklist_items")
          .select("*")
          .eq("school_id", SCHOOL_ID)
          .order("sort_order"),
      ]);

      const results = [
        templateResult,
        templateItemResult,
        studentResult,
        classResult,
        yearResult,
        checklistResult,
        checklistItemResult,
      ];

      const failed = results.find((result) => result.error);
      if (failed) throw failed.error;

      setTemplates(templateResult.data || []);
      setTemplateItems(templateItemResult.data || []);
      setStudents(studentResult.data || []);
      setClasses(classResult.data || []);
      setYears(yearResult.data || []);
      setChecklists(checklistResult.data || []);
      setChecklistItems(checklistItemResult.data || []);
    } catch (err) {
      console.error("Boarding requirements error:", err);
      fail(err.message || "Unable to load boarding requirements.");
    } finally {
      setLoading(false);
    }
  }

  const getStudent = (id) => students.find((student) => student.id === id);

  const getStudentName = (id) =>
    getStudent(id)?.full_name || "Unknown student";

  const getClassName = (id) =>
    classes.find((entry) => entry.id === id)?.class_name || "Unknown class";

  const getYearName = (id) =>
    years.find((entry) => entry.id === id)?.year_name || "Unknown year";

  const getTemplate = (id) =>
    templates.find((template) => template.id === id);

  const getItemsForChecklist = (checklistId) =>
    checklistItems.filter((item) => item.checklist_id === checklistId);

  const getCompletion = (checklistId) => {
    const entries = getItemsForChecklist(checklistId);
    const required = entries.filter((item) => item.is_required);
    const submitted = required.filter((item) => item.is_submitted);

    if (required.length === 0) return 100;

    return Math.round((submitted.length / required.length) * 100);
  };

  const stats = useMemo(() => {
    const total = checklists.length;
    const complete = checklists.filter(
      (entry) => entry.status === "complete"
    ).length;

    const incomplete = total - complete;

    const outstanding = checklistItems.filter(
      (item) => item.is_required && !item.is_submitted
    ).length;

    return {
      boarders: students.length,
      total,
      complete,
      incomplete,
      outstanding,
    };
  }, [students, checklists, checklistItems]);

  const filteredChecklists = checklists.filter((checklist) => {
    const student = getStudent(checklist.student_id);

    const studentName = (student?.full_name || "").toLowerCase();
    const admissionNumber = (
      student?.admission_number || ""
    ).toLowerCase();

    const query = search.toLowerCase();

    const matchesSearch =
      studentName.includes(query) || admissionNumber.includes(query);

    const matchesCategory =
      categoryFilter === "all" ||
      checklist.student_category === categoryFilter;

    const matchesStatus =
      statusFilter === "all" || checklist.status === statusFilter;

    return matchesSearch && matchesCategory && matchesStatus;
  });

  const filteredStudents = students.filter((student) => {
    const query = search.toLowerCase();

    return (
      student.full_name.toLowerCase().includes(query) ||
      (student.admission_number || "").toLowerCase().includes(query)
    );
  });

  function openCreateModal() {
    const currentYear = years.find((year) => year.is_current);

    setCreateForm({
      student_id: "",
      academic_year_id: currentYear?.id || "",
      template_id: "",
    });

    setShowCreateModal(true);
  }

  const selectedStudent = getStudent(createForm.student_id);
  const selectedYear = years.find(
    (year) => year.id === createForm.academic_year_id
  );

  const availableTemplates = templates.filter(
    (template) =>
      template.is_active &&
      (!selectedStudent ||
        template.student_category ===
          (selectedStudent.status === "continuing" ? "continuing" : "new"))
  );

  async function createChecklist(event) {
    event.preventDefault();

    if (
      !createForm.student_id ||
      !createForm.academic_year_id ||
      !createForm.template_id
    ) {
      fail("Select a student, academic year and checklist template.");
      return;
    }

    const student = getStudent(createForm.student_id);
    const template = getTemplate(createForm.template_id);

    if (!student || !template) {
      fail("The selected student or template could not be found.");
      return;
    }

    if (student.residence_type !== "boarding") {
      fail("Only boarding students can have boarding checklists.");
      return;
    }

    if (
      template.student_category !==
      (student.status === "continuing" ? "continuing" : "new")
    ) {
      fail("The selected template does not match the student's category.");
      return;
    }

    const sourceItems = templateItems.filter(
      (item) => item.template_id === template.id
    );

    if (sourceItems.length === 0) {
      fail("This template has no requirements.");
      return;
    }

    setSaving(true);

    try {
      const { data: existing, error: existingError } = await supabase
        .from("student_boarding_checklists")
        .select("id")
        .eq("school_id", SCHOOL_ID)
        .eq("student_id", student.id)
        .eq("academic_year_id", createForm.academic_year_id)
        .maybeSingle();

      if (existingError) throw existingError;

      if (existing) {
        throw new Error(
          "This student already has a boarding checklist for this academic year."
        );
      }

      const userResult = await supabase.auth.getUser();

      const { data: checklist, error: checklistError } = await supabase
        .from("student_boarding_checklists")
        .insert({
          school_id: SCHOOL_ID,
          student_id: student.id,
          academic_year_id: createForm.academic_year_id,
          template_id: template.id,
          student_category: template.student_category,
          status: "incomplete",
          created_by: userResult.data.user?.id,
        })
        .select()
        .single();

      if (checklistError) throw checklistError;

      const snapshots = sourceItems.map((item) => ({
        school_id: SCHOOL_ID,
        checklist_id: checklist.id,
        source_requirement_id: item.id,
        item_name: item.item_name,
        description: item.description,
        is_required: item.is_required,
        is_submitted: false,
        sort_order: item.sort_order,
      }));

      const { error: itemError } = await supabase
        .from("student_boarding_checklist_items")
        .insert(snapshots);

      if (itemError) {
        await supabase
          .from("student_boarding_checklists")
          .delete()
          .eq("id", checklist.id)
          .eq("school_id", SCHOOL_ID);

        throw itemError;
      }

      setShowCreateModal(false);
      notify("Student boarding checklist created.");
      await loadData();
    } catch (err) {
      console.error(err);
      fail(err.message || "Could not create the boarding checklist.");
    } finally {
      setSaving(false);
    }
  }

  function openDetails(checklist) {
    setSelectedChecklist(checklist);

    setEditingChecklistItems(
      getItemsForChecklist(checklist.id).map((item) => ({ ...item }))
    );

    setShowDetailsModal(true);
  }

  async function saveChecklistProgress() {
    if (!selectedChecklist) return;

    setSaving(true);

    try {
      for (const item of editingChecklistItems) {
        const original = checklistItems.find(
          (entry) => entry.id === item.id
        );

        if (
          original &&
          (original.is_submitted !== item.is_submitted ||
            original.notes !== item.notes)
        ) {
          const userResult = await supabase.auth.getUser();

          const updateData = {
            is_submitted: Boolean(item.is_submitted),
            notes: item.notes?.trim() || null,
            received_by: item.is_submitted
              ? userResult.data.user?.id
              : null,
            received_at: item.is_submitted
              ? original.is_submitted
                ? original.received_at
                : new Date().toISOString()
              : null,
          };

          const { error: updateError } = await supabase
            .from("student_boarding_checklist_items")
            .update(updateData)
            .eq("id", item.id)
            .eq("school_id", SCHOOL_ID);

          if (updateError) throw updateError;
        }
      }

      const allRequiredSubmitted = editingChecklistItems
        .filter((item) => item.is_required)
        .every((item) => item.is_submitted);

      const newStatus = allRequiredSubmitted ? "complete" : "incomplete";

      const { error: statusError } = await supabase
        .from("student_boarding_checklists")
        .update({ status: newStatus })
        .eq("id", selectedChecklist.id)
        .eq("school_id", SCHOOL_ID);

      if (statusError) throw statusError;

      setShowDetailsModal(false);
      notify("Boarding checklist updated successfully.");
      await loadData();
    } catch (err) {
      console.error(err);
      fail(err.message || "Could not update the checklist.");
    } finally {
      setSaving(false);
    }
  }

  function printChecklist(checklist) {
    const student = getStudent(checklist.student_id);
    const info = [
      ["Student", student?.full_name],
      ["Admission number", student?.admission_number],
      ["Class", getClassName(student?.class_id)],
      ["Academic year", getYearName(checklist.academic_year_id)],
      ["Category", checklist.student_category],
      ["Status", checklist.status],
    ];
    printPage("Boarding requirements checklist", `
      <div class="info">${info.map(([label, value]) => `<div><span>${label}</span><b>${esc(value || "-")}</b></div>`).join("")}</div>
      <table><thead><tr><th>Requirement</th><th>Description</th><th>Type</th><th>Received?</th><th>Notes</th></tr></thead>
      <tbody>${getItemsForChecklist(checklist.id).map((item) => `<tr><td>${esc(item.item_name)}</td><td>${esc(item.description || "-")}</td><td>${item.is_required ? "Required" : "Optional"}</td><td>${item.is_submitted ? "Yes" : "No"}</td><td>${esc(item.notes || "")}</td></tr>`).join("")}</tbody></table>
      <div class="sign"><div>Boarding teacher</div><div>Student signature</div><div>Parent / guardian</div></div>`);
  }

  function printBoarders() {
    printPage("Boarding students", `
      <table class="list"><thead><tr><th>No.</th><th>Adm. no.</th><th>Student</th><th>Class</th><th>Checklist</th><th style="width:25%">Student signature</th></tr></thead>
      <tbody>${filteredStudents.map((student, index) => {
        const entry = checklists.find((item) => item.student_id === student.id);
        return `<tr><td>${index + 1}</td><td>${esc(student.admission_number || "-")}</td><td>${esc(student.full_name)}</td><td>${esc(getClassName(student.class_id))}</td><td>${esc(entry?.status || "not created")}</td><td></td></tr>`;
      }).join("")}</tbody></table>
      <div class="sign"><div>Boarding teacher</div></div>`);
  }

  function openTemplateEditor(template = null) {
    setSelectedTemplate(template);

    setTemplateForm({
      template_name: template?.template_name || "",
      student_category: template?.student_category || "new",
      items: template
        ? templateItems
            .filter((item) => item.template_id === template.id)
            .map((item) => ({ ...item }))
        : [],
    });

    setNewRequirement({ item_name: "", description: "" });
    setShowTemplateModal(true);
  }

  function addTemplateRequirement() {
    if (!newRequirement.item_name.trim()) {
      fail("Enter a requirement name.");
      return;
    }

    setTemplateForm((previous) => ({
      ...previous,
      items: [
        ...previous.items,
        {
          item_name: newRequirement.item_name.trim(),
          description: newRequirement.description.trim(),
          is_required: true,
          sort_order: previous.items.length + 1,
          local_id: crypto.randomUUID(),
        },
      ],
    }));

    setNewRequirement({ item_name: "", description: "" });
  }

  async function saveTemplate(event) {
    event.preventDefault();

    if (!templateForm.template_name.trim()) {
      fail("Enter a template name.");
      return;
    }

    if (templateForm.items.length === 0) {
      fail("Add at least one requirement.");
      return;
    }

    setSaving(true);

    try {
      let templateId = selectedTemplate?.id;

      if (selectedTemplate) {
        const { error: updateError } = await supabase
          .from("boarding_requirement_templates")
          .update({
            template_name: templateForm.template_name.trim(),
            student_category: templateForm.student_category,
          })
          .eq("id", templateId)
          .eq("school_id", SCHOOL_ID);

        if (updateError) throw updateError;

        // Do not change existing student checklist snapshots.
        // Only future checklists will use the updated template.
        const { error: deleteError } = await supabase
          .from("boarding_requirement_items")
          .delete()
          .eq("template_id", templateId)
          .eq("school_id", SCHOOL_ID);

        if (deleteError) throw deleteError;
      } else {
        const { data, error: insertError } = await supabase
          .from("boarding_requirement_templates")
          .insert({
            school_id: SCHOOL_ID,
            template_name: templateForm.template_name.trim(),
            student_category: templateForm.student_category,
            is_active: true,
            sort_order: templates.length + 1,
            created_by: (await supabase.auth.getUser()).data.user?.id,
          })
          .select()
          .single();

        if (insertError) throw insertError;

        templateId = data.id;
      }

      const rows = templateForm.items.map((item, index) => ({
        school_id: SCHOOL_ID,
        template_id: templateId,
        item_name: item.item_name.trim(),
        description: item.description?.trim() || null,
        is_required: Boolean(item.is_required),
        sort_order: index + 1,
      }));

      const { error: itemsError } = await supabase
        .from("boarding_requirement_items")
        .insert(rows);

      if (itemsError) throw itemsError;

      setShowTemplateModal(false);
      notify("Boarding requirements template saved.");
      await loadData();
    } catch (err) {
      console.error(err);
      fail(err.message || "Could not save the template.");
    } finally {
      setSaving(false);
    }
  }

  async function toggleTemplate(template) {
    const { error: updateError } = await supabase
      .from("boarding_requirement_templates")
      .update({ is_active: !template.is_active })
      .eq("id", template.id)
      .eq("school_id", SCHOOL_ID);

    if (updateError) {
      fail(updateError.message);
      return;
    }

    notify(
      template.is_active
        ? "Template deactivated."
        : "Template activated."
    );

    await loadData();
  }

  if (loading) {
    return (
      <div className="fees-ui flex min-h-[350px] items-center justify-center">
        <RefreshCw className="animate-spin text-blue-600" size={28} />
        <span className="ml-3 text-sm text-slate-500">
          Loading boarding requirements...
        </span>
      </div>
    );
  }

  return (
    <div className="fees-ui space-y-6 pb-10">
      <style>{EXTRA_CSS}</style>
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
        <div>
          <div className="flex items-center gap-2 text-blue-600">
            <BedDouble size={23} />
            <span className="text-sm font-semibold uppercase tracking-wide">
              Boarding Administration
            </span>
          </div>

          <h1 className="mt-2 text-2xl font-bold text-slate-900">
            Boarding Requirements
          </h1>

          <p className="mt-1 text-sm text-slate-500">
            Track boarding items and documents submitted by each student.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            onClick={loadData}
            className={secondaryButton}
          >
            <RefreshCw size={16} />
            Refresh
          </button>

          <button onClick={printBoarders} disabled={!filteredStudents.length} className={secondaryButton}>
            <Printer size={16} />
            Print boarders
          </button>

          <button
            onClick={openCreateModal}
            className={primaryButton}
          >
            <Plus size={17} />
            Create Checklist
          </button>
        </div>
      </div>

      {notice && (
        <div className="flex items-center gap-2 rounded-xl border border-green-200 bg-green-50 p-3 text-sm text-green-700">
          <CheckCircle size={18} />
          {notice}
        </div>
      )}

      {error && (
        <div className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          <AlertCircle size={18} />
          {error}
        </div>
      )}

      {/* Statistics */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[
          {
            label: "Boarding Students",
            value: stats.boarders,
            icon: Users,
            color: "blue",
          },
          {
            label: "Total Checklists",
            value: stats.total,
            icon: ClipboardList,
            color: "indigo",
          },
          {
            label: "Completed",
            value: stats.complete,
            icon: CheckCircle,
            color: "green",
          },
          {
            label: "Outstanding Items",
            value: stats.outstanding,
            icon: Clock,
            color: "amber",
          },
        ].map((stat) => {
          const Icon = stat.icon;

          return (
            <div
              key={stat.label}
              className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
            >
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-slate-500">{stat.label}</p>
                  <h3 className="mt-2 text-2xl font-bold text-slate-900">
                    {stat.value}
                  </h3>
                </div>

                <div className="rounded-xl bg-slate-100 p-3 text-slate-700">
                  <Icon size={22} />
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
        <button
          onClick={() => setTab("checklists")}
          className={`rounded-xl px-4 py-2.5 text-sm font-semibold ${
            tab === "checklists"
              ? "bg-blue-600 text-white"
              : "bg-slate-100 text-slate-600 hover:bg-slate-200"
          }`}
        >
          Student Checklists
        </button>

        <button
          onClick={() => setTab("students")}
          className={`rounded-xl px-4 py-2.5 text-sm font-semibold ${
            tab === "students"
              ? "bg-blue-600 text-white"
              : "bg-slate-100 text-slate-600 hover:bg-slate-200"
          }`}
        >
          Boarding Students
        </button>

        <button
          onClick={() => setTab("templates")}
          className={`rounded-xl px-4 py-2.5 text-sm font-semibold ${
            tab === "templates"
              ? "bg-blue-600 text-white"
              : "bg-slate-100 text-slate-600 hover:bg-slate-200"
          }`}
        >
          Requirement Templates
        </button>
      </div>

      {/* Checklists */}
      {tab === "checklists" && (
        <div className="space-y-4">
          <div className="flex flex-col gap-3 md:flex-row">
            <div className="relative flex-1">
              <Search
                size={17}
                className="absolute left-3 top-3 text-slate-400"
              />
              <input
                className={`${inputClass} pl-9`}
                placeholder="Search student name or admission number..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>

            <select
              className={inputClass}
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
            >
              <option value="all">All categories</option>
              <option value="new">New boarders</option>
              <option value="continuing">Returning boarders</option>
            </select>

            <select
              className={inputClass}
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="all">All statuses</option>
              <option value="incomplete">Incomplete</option>
              <option value="complete">Complete</option>
            </select>
          </div>

          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[850px] text-left text-sm">
                <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                  <tr>
                    <th className="px-5 py-4">Student</th>
                    <th className="px-5 py-4">Class</th>
                    <th className="px-5 py-4">Category</th>
                    <th className="px-5 py-4">Academic Year</th>
                    <th className="px-5 py-4">Progress</th>
                    <th className="px-5 py-4">Status</th>
                    <th className="px-5 py-4">Actions</th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-slate-100">
                  {filteredChecklists.map((checklist) => {
                    const progress = getCompletion(checklist.id);
                    const student = getStudent(checklist.student_id);

                    return (
                      <tr
                        key={checklist.id}
                        className="hover:bg-slate-50"
                      >
                        <td className="px-5 py-4">
                          <p className="font-semibold text-slate-900">
                            {getStudentName(checklist.student_id)}
                          </p>
                          <p className="mt-1 text-xs text-slate-500">
                            {student?.admission_number}
                          </p>
                        </td>

                        <td className="px-5 py-4">
                          {getClassName(student?.class_id)}
                        </td>

                        <td className="px-5 py-4 capitalize">
                          {checklist.student_category}
                        </td>

                        <td className="px-5 py-4">
                          {getYearName(checklist.academic_year_id)}
                        </td>

                        <td className="px-5 py-4">
                          <div className="w-32">
                            <div className="mb-1 flex justify-between text-xs">
                              <span>{progress}%</span>
                            </div>
                            <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                              <div
                                className="h-full rounded-full bg-blue-600"
                                style={{ width: `${progress}%` }}
                              />
                            </div>
                          </div>
                        </td>

                        <td className="px-5 py-4">
                          <span
                            className={`rounded-full px-3 py-1 text-xs font-semibold ${
                              checklist.status === "complete"
                                ? "bg-green-50 text-green-700"
                                : "bg-amber-50 text-amber-700"
                            }`}
                          >
                            {checklist.status}
                          </span>
                        </td>

                        <td className="px-5 py-4">
                          <div className="flex gap-2">
                            <button
                              onClick={() => openDetails(checklist)}
                              className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-100"
                              title="View checklist"
                            >
                              <Eye size={16} />
                            </button>

                            <button
                              onClick={() => printChecklist(checklist)}
                              className="rounded-lg bg-blue-50 p-2 text-blue-700 hover:bg-blue-100"
                              title="Print checklist"
                            >
                              <Printer size={16} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}

                  {filteredChecklists.length === 0 && (
                    <tr>
                      <td
                        colSpan="7"
                        className="px-5 py-12 text-center text-slate-500"
                      >
                        No student checklists found. Create one to get started.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Boarding Students */}
      {tab === "students" && (
        <div className="space-y-4">
          <div>
            <h2 className="text-lg font-bold text-slate-900">
              Registered Boarding Students
            </h2>
            <p className="text-sm text-slate-500">
              Students whose residence category is recorded as boarding.
            </p>
          </div>

          <div className="relative">
            <Search
              size={17}
              className="absolute left-3 top-3 text-slate-400"
            />
            <input
              className={`${inputClass} pl-9`}
              placeholder="Search boarding students..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {filteredStudents.map((student) => {
              const hasChecklist = checklists.some(
                (entry) => entry.student_id === student.id
              );

              return (
                <div
                  key={student.id}
                  className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="font-bold text-slate-900">
                        {student.full_name}
                      </h3>
                      <p className="mt-1 text-xs text-slate-500">
                        {student.admission_number}
                      </p>
                    </div>

                    <span className="rounded-lg bg-blue-50 p-2 text-blue-700">
                      <BedDouble size={18} />
                    </span>
                  </div>

                  <div className="mt-4 space-y-1 text-sm text-slate-600">
                    <p>
                      <strong>Class:</strong>{" "}
                      {getClassName(student.class_id)}
                    </p>
                    <p>
                      <strong>Residence:</strong> Boarding
                    </p>
                    <p>
                      <strong>Checklist:</strong>{" "}
                      {hasChecklist ? "Created" : "Not created"}
                    </p>
                  </div>

                  {!hasChecklist && (
                    <button
                      onClick={() => {
                        setCreateForm((previous) => ({
                          ...previous,
                          student_id: student.id,
                        }));
                        setShowCreateModal(true);
                      }}
                      className={`${secondaryButton} mt-4 w-full`}
                    >
                      <Plus size={15} />
                      Create Checklist
                    </button>
                  )}
                </div>
              );
            })}

            {filteredStudents.length === 0 && (
              <div className="col-span-full rounded-2xl border border-dashed p-10 text-center text-sm text-slate-500">
                No boarding students found.
              </div>
            )}
          </div>
        </div>
      )}

      {/* Templates */}
      {tab === "templates" && (
        <div className="space-y-4">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <div>
              <h2 className="text-lg font-bold text-slate-900">
                Boarding Requirement Templates
              </h2>
              <p className="text-sm text-slate-500">
                Configure standard requirements for new and returning boarders.
              </p>
            </div>

            <button
              onClick={() => openTemplateEditor()}
              className={primaryButton}
            >
              <Plus size={17} />
              New Template
            </button>
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            {templates.map((template) => {
              const entries = templateItems.filter(
                (item) => item.template_id === template.id
              );

              return (
                <div
                  key={template.id}
                  className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="font-bold text-slate-900">
                        {template.template_name}
                      </h3>
                      <p className="mt-1 text-xs capitalize text-slate-500">
                        {template.student_category} boarders ·{" "}
                        {entries.length} requirements
                      </p>
                    </div>

                    <span
                      className={`rounded-full px-3 py-1 text-xs font-semibold ${
                        template.is_active
                          ? "bg-green-50 text-green-700"
                          : "bg-slate-100 text-slate-600"
                      }`}
                    >
                      {template.is_active ? "Active" : "Inactive"}
                    </span>
                  </div>

                  <div className="mt-4 space-y-2">
                    {entries.map((item) => (
                      <div
                        key={item.id}
                        className="flex items-center gap-2 text-sm text-slate-700"
                      >
                        <CheckCircle
                          size={15}
                          className="shrink-0 text-blue-600"
                        />
                        {item.item_name}
                        {!item.is_required && (
                          <span className="text-xs text-slate-400">
                            Optional
                          </span>
                        )}
                      </div>
                    ))}
                  </div>

                  <div className="mt-5 flex flex-wrap gap-2 border-t pt-4">
                    <button
                      onClick={() => openTemplateEditor(template)}
                      className={secondaryButton}
                    >
                      <Eye size={15} />
                      Edit Template
                    </button>

                    <button
                      onClick={() => toggleTemplate(template)}
                      className={secondaryButton}
                    >
                      {template.is_active ? "Deactivate" : "Activate"}
                    </button>
                  </div>
                </div>
              );
            })}

            {templates.length === 0 && (
              <div className="col-span-full rounded-2xl border border-dashed p-10 text-center text-sm text-slate-500">
                No templates found.
              </div>
            )}
          </div>
        </div>
      )}

      {/* Create Checklist Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3">
          <form
            onSubmit={createChecklist}
            className="max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-2xl bg-white shadow-xl"
          >
            <div className="flex items-center justify-between border-b p-5">
              <div>
                <h3 className="font-bold text-slate-900">
                  Create Student Checklist
                </h3>
                <p className="mt-1 text-xs text-slate-500">
                  Generate an individual checklist from a template.
                </p>
              </div>

              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                className="rounded-lg p-2 hover:bg-slate-100"
              >
                <X size={20} />
              </button>
            </div>

            <div className="space-y-4 p-5">
              <div>
                <label className="mb-1.5 block text-sm font-semibold">
                  Boarding Student
                </label>

                <select
                  required
                  className={inputClass}
                  value={createForm.student_id}
                  onChange={(e) =>
                    setCreateForm((previous) => ({
                      ...previous,
                      student_id: e.target.value,
                      template_id: "",
                    }))
                  }
                >
                  <option value="">Select boarding student</option>
                  {students.map((student) => (
                    <option key={student.id} value={student.id}>
                      {student.full_name} — {student.admission_number}
                    </option>
                  ))}
                </select>
              </div>

              {selectedStudent && (
                <div className="rounded-xl bg-slate-50 p-3 text-sm">
                  <p>
                    <strong>Class:</strong>{" "}
                    {getClassName(selectedStudent.class_id)}
                  </p>
                  <p className="mt-1">
                    <strong>Admission Number:</strong>{" "}
                    {selectedStudent.admission_number}
                  </p>
                </div>
              )}

              <div>
                <label className="mb-1.5 block text-sm font-semibold">
                  Academic Year
                </label>

                <select
                  required
                  className={inputClass}
                  value={createForm.academic_year_id}
                  onChange={(e) =>
                    setCreateForm((previous) => ({
                      ...previous,
                      academic_year_id: e.target.value,
                    }))
                  }
                >
                  <option value="">Select academic year</option>
                  {years.map((year) => (
                    <option key={year.id} value={year.id}>
                      {year.year_name}
                      {year.is_current ? " (Current)" : ""}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-semibold">
                  Requirement Template
                </label>

                <select
                  required
                  className={inputClass}
                  value={createForm.template_id}
                  onChange={(e) =>
                    setCreateForm((previous) => ({
                      ...previous,
                      template_id: e.target.value,
                    }))
                  }
                >
                  <option value="">Select template</option>
                  {availableTemplates.map((template) => (
                    <option key={template.id} value={template.id}>
                      {template.template_name}
                    </option>
                  ))}
                </select>
              </div>

              {createForm.template_id && (
                <div className="rounded-xl border border-blue-100 bg-blue-50 p-4">
                  <p className="text-sm font-bold text-blue-900">
                    Requirements included
                  </p>

                  <div className="mt-2 space-y-2">
                    {templateItems
                      .filter(
                        (item) =>
                          item.template_id === createForm.template_id
                      )
                      .map((item) => (
                        <p
                          key={item.id}
                          className="flex items-center gap-2 text-xs text-blue-800"
                        >
                          <CheckCircle size={14} />
                          {item.item_name}
                        </p>
                      ))}
                  </div>
                </div>
              )}

              <div className="flex justify-end gap-2 border-t pt-4">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className={secondaryButton}
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={saving}
                  className={primaryButton}
                >
                  <ClipboardList size={16} />
                  {saving ? "Creating..." : "Create Checklist"}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* Checklist Details Modal */}
      {showDetailsModal && selectedChecklist && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3">
          <div className="max-h-[94vh] w-full max-w-3xl overflow-y-auto rounded-2xl bg-white shadow-xl">
            <div className="sticky top-0 flex items-center justify-between border-b bg-white p-5">
              <div>
                <h3 className="font-bold text-slate-900">
                  Student Boarding Checklist
                </h3>
                <p className="mt-1 text-xs text-slate-500">
                  {getStudentName(selectedChecklist.student_id)}
                </p>
              </div>

              <button
                onClick={() => setShowDetailsModal(false)}
                className="rounded-lg p-2 hover:bg-slate-100"
              >
                <X size={20} />
              </button>
            </div>

            <div className="space-y-5 p-5">
              <div className="grid gap-3 sm:grid-cols-3">
                <div className="rounded-xl bg-slate-50 p-3">
                  <p className="text-xs text-slate-500">Class</p>
                  <p className="mt-1 font-bold">
                    {getClassName(
                      getStudent(selectedChecklist.student_id)?.class_id
                    )}
                  </p>
                </div>

                <div className="rounded-xl bg-slate-50 p-3">
                  <p className="text-xs text-slate-500">Academic Year</p>
                  <p className="mt-1 font-bold">
                    {getYearName(selectedChecklist.academic_year_id)}
                  </p>
                </div>

                <div className="rounded-xl bg-slate-50 p-3">
                  <p className="text-xs text-slate-500">Completion</p>
                  <p className="mt-1 font-bold">
                    {getCompletion(selectedChecklist.id)}%
                  </p>
                </div>
              </div>

              <div className="space-y-3">
                {editingChecklistItems.map((item) => (
                  <div
                    key={item.id}
                    className={`rounded-xl border p-4 ${
                      item.is_submitted
                        ? "border-green-200 bg-green-50/50"
                        : "border-slate-200 bg-white"
                    }`}
                  >
                    <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                      <div className="flex items-start gap-3">
                        <input
                          type="checkbox"
                          className="mt-1 h-4 w-4"
                          checked={Boolean(item.is_submitted)}
                          onChange={(e) =>
                            setEditingChecklistItems((previous) =>
                              previous.map((entry) =>
                                entry.id === item.id
                                  ? {
                                      ...entry,
                                      is_submitted: e.target.checked,
                                    }
                                  : entry
                              )
                            )
                          }
                        />

                        <div>
                          <p className="font-semibold text-slate-900">
                            {item.item_name}
                          </p>

                          {item.description && (
                            <p className="mt-1 text-xs text-slate-500">
                              {item.description}
                            </p>
                          )}

                          <p className="mt-1 text-xs text-slate-400">
                            {item.is_required ? "Required" : "Optional"}
                          </p>
                        </div>
                      </div>

                      <span
                        className={`rounded-full px-3 py-1 text-xs font-semibold ${
                          item.is_submitted
                            ? "bg-green-100 text-green-700"
                            : "bg-amber-100 text-amber-700"
                        }`}
                      >
                        {item.is_submitted ? "Received" : "Outstanding"}
                      </span>
                    </div>

                    <input
                      className={`${inputClass} mt-3`}
                      placeholder="Notes (optional)"
                      value={item.notes || ""}
                      onChange={(e) =>
                        setEditingChecklistItems((previous) =>
                          previous.map((entry) =>
                            entry.id === item.id
                              ? { ...entry, notes: e.target.value }
                              : entry
                          )
                        )
                      }
                    />
                  </div>
                ))}
              </div>

              <div className="flex flex-wrap justify-between gap-2 border-t pt-4">
                <button
                  onClick={() => printChecklist(selectedChecklist)}
                  className={secondaryButton}
                >
                  <Printer size={16} />
                  Print Checklist
                </button>

                <div className="flex gap-2">
                  <button
                    onClick={() => setShowDetailsModal(false)}
                    className={secondaryButton}
                  >
                    Close
                  </button>

                  <button
                    onClick={saveChecklistProgress}
                    disabled={saving}
                    className={primaryButton}
                  >
                    <Save size={16} />
                    {saving ? "Saving..." : "Save Progress"}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Template Editor Modal */}
      {showTemplateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3">
          <form
            onSubmit={saveTemplate}
            className="max-h-[94vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white shadow-xl"
          >
            <div className="flex items-center justify-between border-b p-5">
              <div>
                <h3 className="font-bold text-slate-900">
                  {selectedTemplate ? "Edit Template" : "Create Template"}
                </h3>
                <p className="mt-1 text-xs text-slate-500">
                  Configure the standard boarding requirements.
                </p>
              </div>

              <button
                type="button"
                onClick={() => setShowTemplateModal(false)}
                className="rounded-lg p-2 hover:bg-slate-100"
              >
                <X size={20} />
              </button>
            </div>

            <div className="space-y-4 p-5">
              <div>
                <label className="mb-1.5 block text-sm font-semibold">
                  Template Name
                </label>
                <input
                  required
                  className={inputClass}
                  value={templateForm.template_name}
                  onChange={(e) =>
                    setTemplateForm((previous) => ({
                      ...previous,
                      template_name: e.target.value,
                    }))
                  }
                  placeholder="e.g. New Boarders"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-semibold">
                  Student Category
                </label>
                <select
                  className={inputClass}
                  value={templateForm.student_category}
                  onChange={(e) =>
                    setTemplateForm((previous) => ({
                      ...previous,
                      student_category: e.target.value,
                    }))
                  }
                >
                  <option value="new">New boarders</option>
                  <option value="continuing">Returning boarders</option>
                </select>
              </div>

              <div className="rounded-xl border border-slate-200 p-4">
                <h4 className="font-bold text-slate-800">
                  Requirements
                </h4>

                <div className="mt-3 space-y-2">
                  {templateForm.items.map((item, index) => (
                    <div
                      key={item.id || item.local_id}
                      className="flex items-start justify-between gap-3 rounded-xl bg-slate-50 p-3"
                    >
                      <div>
                        <p className="text-sm font-semibold text-slate-800">
                          {index + 1}. {item.item_name}
                        </p>
                        {item.description && (
                          <p className="mt-1 text-xs text-slate-500">
                            {item.description}
                          </p>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() =>
                          setTemplateForm((previous) => ({
                            ...previous,
                            items: previous.items.filter(
                              (_, itemIndex) => itemIndex !== index
                            ),
                          }))
                        }
                        className="rounded-lg p-2 text-red-600 hover:bg-red-50"
                      >
                        <X size={16} />
                      </button>
                    </div>
                  ))}

                  {templateForm.items.length === 0 && (
                    <p className="py-4 text-center text-sm text-slate-500">
                      No requirements added yet.
                    </p>
                  )}
                </div>

                <div className="mt-4 grid gap-2">
                  <input
                    className={inputClass}
                    placeholder="Requirement name"
                    value={newRequirement.item_name}
                    onChange={(e) =>
                      setNewRequirement((previous) => ({
                        ...previous,
                        item_name: e.target.value,
                      }))
                    }
                  />

                  <input
                    className={inputClass}
                    placeholder="Description (optional)"
                    value={newRequirement.description}
                    onChange={(e) =>
                      setNewRequirement((previous) => ({
                        ...previous,
                        description: e.target.value,
                      }))
                    }
                  />

                  <button
                    type="button"
                    onClick={addTemplateRequirement}
                    className={secondaryButton}
                  >
                    <Plus size={15} />
                    Add Requirement
                  </button>
                </div>
              </div>

              <div className="flex justify-end gap-2 border-t pt-4">
                <button
                  type="button"
                  onClick={() => setShowTemplateModal(false)}
                  className={secondaryButton}
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={saving}
                  className={primaryButton}
                >
                  <Save size={16} />
                  {saving ? "Saving..." : "Save Template"}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
