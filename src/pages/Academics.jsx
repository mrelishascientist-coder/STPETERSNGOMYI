import { useCallback, useEffect, useMemo, useState } from "react";
import {
  LayoutDashboard, BookOpen, GraduationCap, Users, CalendarDays,
  ClipboardList, Clock, FileText, Plus, RefreshCw, Search,
  Download, Upload, Trash2, Save, Printer, X, Pencil,
  School, UserCheck, BarChart3, Calendar, ChevronRight
} from "lucide-react";

import { supabase, SCHOOL_ID } from "../lib/supabase";
import { useAuth } from "../auth/AuthContext";
import ReportCards from "./ReportCards";
import MyReportCard from "./MyReportCard";
import MeritList from "./MeritList";
import SubjectAnalysis from "./SubjectAnalysis";
import ClassMarksImport from "./ClassMarksImport";
import { fetchAll } from "../lib/fetchAll";
import { CatsManager, StudentCats, Transcript } from "./AcademicExtras";
import { printDocument } from "../lib/document";
import "./Academics.css";

const tabs = [
  { id: "overview", label: "Overview", icon: LayoutDashboard },
  { id: "classes", label: "Classes", icon: School },
  { id: "subjects", label: "Subjects", icon: BookOpen },
  { id: "teachers", label: "Teachers", icon: Users },
  { id: "assignments", label: "Assignments", icon: UserCheck },
  { id: "years", label: "Academic Calendar", icon: CalendarDays },
  { id: "timetable", label: "Timetables", icon: Clock },
  { id: "exams", label: "Examinations", icon: ClipboardList },
  { id: "marks", label: "Marks Entry", icon: BarChart3 },
  { id: "merit", label: "Merit List", icon: BarChart3 },
  { id: "analytics", label: "Academic Analytics", icon: BarChart3 },
  { id: "analysis", label: "Subject Analysis", icon: BarChart3 },
  { id: "cats", label: "CATs", icon: ClipboardList },
  { id: "transcripts", label: "Transcripts", icon: GraduationCap },
  { id: "reports", label: "Report Cards", icon: FileText }
];

const days = [
  "Monday", "Tuesday", "Wednesday", "Thursday",
  "Friday", "Saturday", "Sunday"
];

const empty = {
  classes: [],
  subjects: [],
  teachers: [],
  students: [],
  exams: [],
  marks: [],
  years: [],
  terms: [],
  assignments: [],
  timetable: [],
  cats: [],
  cat_marks: []
};

const inputClass =
  "w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-800 shadow-sm outline-none transition placeholder:text-slate-400 hover:border-slate-300 focus:border-blue-500 focus:ring-4 focus:ring-blue-100/70";

const buttonClass =
  "inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-blue-700 to-indigo-700 px-4 py-3 text-sm font-semibold text-white shadow-md shadow-blue-900/10 transition hover:-translate-y-0.5 hover:from-blue-800 hover:to-indigo-800 hover:shadow-lg disabled:translate-y-0 disabled:opacity-50";

const secondaryButton =
  "inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-700 shadow-sm transition hover:-translate-y-0.5 hover:border-blue-200 hover:bg-blue-50/60 hover:text-blue-800";

function Field({ label, children }) {
  return (
    <label className="block space-y-1.5">
      <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
        {label}
      </span>
      {children}
    </label>
  );
}

function Card({ title, value, icon: Icon, color = "blue", subtitle }) {
  const colors = {
    blue: "bg-blue-50 text-blue-700",
    green: "bg-emerald-50 text-emerald-700",
    purple: "bg-purple-50 text-purple-700",
    orange: "bg-orange-50 text-orange-700"
  };

  return (
    <div className="group rounded-2xl border border-slate-200/80 bg-white p-5 shadow-[0_8px_30px_rgba(15,23,42,0.04)] transition duration-200 hover:-translate-y-0.5 hover:shadow-lg">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm font-medium text-slate-500">{title}</p>
          <h3 className="mt-2 text-3xl font-bold text-slate-900">{value}</h3>
          {subtitle && <p className="mt-1 text-xs text-slate-500">{subtitle}</p>}
        </div>
        <div className={`rounded-xl p-3 ${colors[color]}`}>
          <Icon size={23} />
        </div>
      </div>
    </div>
  );
}

function Modal({ title, onClose, children }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm">
      <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-[28px] border border-white/60 bg-white shadow-2xl">
        <div className="sticky top-0 flex items-center justify-between border-b bg-white p-5">
          <h2 className="text-lg font-bold text-slate-900">{title}</h2>
          <button onClick={onClose} className="rounded-lg p-2 hover:bg-slate-100">
            <X size={20} />
          </button>
        </div>
        <div className="p-5">{children}</div>
      </div>
    </div>
  );
}

function EmptyState({ message }) {
  return (
    <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50/80 px-5 py-14 text-center text-sm text-slate-500">
      {message}
    </div>
  );
}

function csvRows(text) {
  const lines = text.trim().split(/\r?\n/);
  if (lines.length < 2) return [];

  return lines.slice(1).map(line => {
    const values = line.split(",").map(v => v.trim().replace(/^"|"$/g, ""));
    return values;
  });
}

function downloadCSV(filename, rows) {
  const csv = rows.map(row =>
    row.map(value =>
      `"${(/^[=+@\t\r]|^-(?!\d)/.test(String(value ?? "")) ? "'" : "") + String(value ?? "").replace(/"/g, '""')}"`
    ).join(",")
  ).join("\n");

  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function StudentResults({ student, exams, subjects, marks }) {
  const [examId, setExamId] = useState("");
  const taken = exams.filter(e => marks.some(m => m.exam_id === e.id));
  const exam = taken.find(e => e.id === examId) || taken[0];

  if (!exam) return <EmptyState message="No examination results have been published for you yet." />;

  const rows = marks.filter(m => m.exam_id === exam.id).map(m => ({
    subject: subjects.find(s => s.id === m.subject_id)?.name || "Subject",
    score: Number(m.score),
    max: Number(exam.max_marks)
  }));
  const total = rows.reduce((sum, r) => sum + r.score, 0);
  const outOf = rows.reduce((sum, r) => sum + r.max, 0);
  const percent = outOf ? ((total / outOf) * 100).toFixed(1) : "0";

  const print = () => printDocument({
    title: "Student report card",
    details: [["Student", student.full_name], ["Admission number", student.admission_number],
      ["Examination", `${exam.name}, ${exam.term} ${exam.year}`]],
    head: ["Subject", "Score", "Out of", "Percent"],
    rows: rows.map(r => [r.subject, r.score, r.max, `${((r.score / r.max) * 100).toFixed(0)}%`]),
    note: `Total: ${total} out of ${outOf} (${percent}%).`,
    signers: ["Class teacher", "Principal", "Parent / guardian"]
  });

  return (
    <section className="space-y-5 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-[0_8px_30px_rgba(15,23,42,0.04)] sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold">My results</h2>
          <p className="text-sm text-slate-500">{student.full_name} · {student.admission_number}</p>
        </div>
        <button className={buttonClass} onClick={print}><Printer size={16} /> Print report card</button>
      </div>
      <select className={`${inputClass} max-w-sm`} value={exam.id} onChange={e => setExamId(e.target.value)}>
        {taken.map(e => <option key={e.id} value={e.id}>{e.name} — {e.term} {e.year}</option>)}
      </select>
      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 text-xs uppercase text-slate-500">
            <tr><th className="p-3">Subject</th><th className="p-3">Score</th><th className="p-3">Out of</th></tr>
          </thead>
          <tbody>
            {rows.map(r => <tr key={r.subject} className="border-t">
              <td className="p-3 font-semibold">{r.subject}</td><td className="p-3 font-bold">{r.score}</td><td className="p-3">{r.max}</td></tr>)}
          </tbody>
        </table>
      </div>
      <p className="text-sm font-semibold">Total {total} out of {outOf} ({percent}%)</p>
    </section>
  );
}

function Academics() {
  const auth = useAuth();
  const user = auth?.user;
  const role = auth?.role || auth?.profile?.role || "";

  const isStudent = role === "student";
  const isAdmin = role === "admin";
  const canEdit = ["admin", "teacher"].includes(role);

  const [requestedTab, setActiveTab] = useState("overview");
  const [data, setData] = useState(empty);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [search, setSearch] = useState("");
  const [modalState, setModal] = useState("");
  const [editing, setEditing] = useState(null);
  const [selectedExam, setSelectedExam] = useState("");
  const [selectedClass, setSelectedClass] = useState("");
  const [selectedSubject, setSelectedSubject] = useState("");
  const [analyticsExam, setAnalyticsExam] = useState("");
  const [analyticsClass, setAnalyticsClass] = useState("");
  const [studentId, setStudentId] = useState("");
  const [form, setForm] = useState({});

  // Access rules: students see only their own results; only staff can open edit forms.
  const allowedTabs = tabs.filter(t => isStudent ? ["reports", "cats", "transcripts"].includes(t.id) : canEdit || ["overview", "reports"].includes(t.id));
  const fallbackTab = isStudent ? "reports" : "overview";
  const activeTab = allowedTabs.some(t => t.id === requestedTab) ? requestedTab : fallbackTab;
  const modal = canEdit ? modalState : "";
  const adminTables = ["classes", "subjects", "academic_teachers", "academic_years", "academic_terms", "teacher_assignments", "academic_timetables"];
  const denied = () => notify("You do not have permission to do this.");

  const notify = text => {
    setMessage(text);
    setTimeout(() => setMessage(""), 4500);
  };

  const loadData = useCallback(async () => {
    setLoading(true);

    try {
      if (!role) {
        setData(empty);
        return;
      }

      const table = (name, order, ascending = true) =>
        supabase.from(name).select("*").eq("school_id", SCHOOL_ID).order(order, { ascending });
      let requests;
      let student = null;

      if (isStudent) {
        const { data: ownStudent, error } = await supabase
          .from("students").select("*").eq("school_id", SCHOOL_ID)
          .eq("auth_user_id", user?.id).maybeSingle();
        if (error) throw error;
        student = ownStudent;

        if (!student) {
          setStudentId("");
          setData(empty);
          return;
        }

        // A student's browser never downloads other students' marks or staff details.
        requests = [
          ["classes", table("classes", "class_name")],
          ["subjects", table("subjects", "name")],
          ["exams", table("exams", "created_at", false)],
          ["marks", supabase.from("marks").select("*").eq("school_id", SCHOOL_ID).eq("student_id", student.id)],
          ["years", table("academic_years", "year_name", false)],
          ["terms", supabase.from("academic_terms").select("*").eq("school_id", SCHOOL_ID)],
          ["cats", table("cats", "created_at", false)],
          ["cat_marks", supabase.from("cat_marks").select("*").eq("school_id", SCHOOL_ID).eq("student_id", student.id)]
        ];
      } else {
        requests = [
          ["classes", table("classes", "class_name")],
          ["subjects", table("subjects", "name")],
          ["exams", table("exams", "created_at", false)],
          ["students", table("students", "full_name")],
          ["marks", fetchAll(() => supabase.from("marks").select("*").eq("school_id", SCHOOL_ID))],
          ["teachers", table("academic_teachers", "full_name")],
          ["years", table("academic_years", "year_name", false)],
          ["terms", supabase.from("academic_terms").select("*").eq("school_id", SCHOOL_ID)],
          ["cats", table("cats", "created_at", false)],
          ["cat_marks", fetchAll(() => supabase.from("cat_marks").select("*").eq("school_id", SCHOOL_ID))],
          ["assignments", supabase.from("teacher_assignments").select("*").eq("school_id", SCHOOL_ID)],
          ["timetable", supabase.from("academic_timetables").select("*").eq("school_id", SCHOOL_ID)]
        ];
      }

      const results = await Promise.all(requests.map(async ([key, query]) => [key, await query]));
      const next = { ...empty };

      for (const [key, result] of results) {
        if (result.error) {
          console.warn(`Could not load ${key}:`, result.error.message);
        } else {
          next[key] = result.data || [];
        }
      }

      if (isStudent) {
        next.students = [student];
        setStudentId(student.id);
      }

      setData(next);
    } catch (error) {
      notify(error.message || "Unable to load academic information.");
    } finally {
      setLoading(false);
    }
  }, [isStudent, role, user?.id]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const updateForm = (key, value) => {
    setForm(old => ({ ...old, [key]: value }));
  };

  const openModal = (name, record = null) => {
    setEditing(record);
    setForm(record ? { ...record } : {});
    setModal(name);
  };

  const closeModal = () => {
    setModal("");
    setEditing(null);
    setForm({});
  };

  const saveRecord = async (table, payload, id = null) => {
    if (adminTables.includes(table) ? !isAdmin : !canEdit) return denied();
    setSaving(true);

    try {
      const result = id
        ? await supabase.from(table).update(payload).eq("id", id).eq("school_id", SCHOOL_ID)
        : await supabase.from(table).insert({ ...payload, school_id: SCHOOL_ID });

      if (result.error) throw result.error;

      notify("Saved successfully.");
      closeModal();
      await loadData();
    } catch (error) {
      notify(error.message || "Could not save record.");
    } finally {
      setSaving(false);
    }
  };

  const removeRecord = async (table, id) => {
    if (!isAdmin) return denied();
    if (!window.confirm("Are you sure you want to delete this record?")) return;

    const { error } = await supabase
      .from(table)
      .delete()
      .eq("id", id)
      .eq("school_id", SCHOOL_ID);

    if (error) {
      notify(error.message);
      return;
    }

    notify("Record deleted.");
    loadData();
  };

  const getClass = id => data.classes.find(c => c.id === id);
  const getSubject = id => data.subjects.find(s => s.id === id);
  const getTeacher = id => data.teachers.find(t => t.id === id);
  const getStudent = id => data.students.find(s => s.id === id);

  const currentYear = data.years.find(y => y.is_current);

  const currentTerm = data.terms.find(t => t.is_current);

  const filtered = (items, fields) => {
    const q = search.toLowerCase().trim();
    if (!q) return items;

    return items.filter(item =>
      fields.some(field =>
        String(item[field] || "").toLowerCase().includes(q)
      )
    );
  };

  const saveClass = () => {
    if (!form.class_name) return notify("Enter the class name.");

    saveRecord("classes", {
      class_name: form.class_name,
      curriculum: form.curriculum || "CBC",
      stream: form.stream || ""
    }, editing?.id);
  };

  const saveSubject = () => {
    if (!form.name) return notify("Enter the subject name.");

    saveRecord("subjects", {
      name: form.name,
      code: form.code || null
    }, editing?.id);
  };

  const saveTeacher = () => {
    if (!form.full_name) return notify("Enter the teacher's name.");

    saveRecord("academic_teachers", {
      full_name: form.full_name,
      staff_number: form.staff_number || null,
      email: form.email || null,
      phone: form.phone || null,
      employment_status: form.employment_status || "active"
    }, editing?.id);
  };

  const saveYear = () => {
    if (!form.year_name) return notify("Enter the academic year.");

    saveRecord("academic_years", {
      year_name: form.year_name,
      start_date: form.start_date || null,
      end_date: form.end_date || null,
      is_current: !!form.is_current
    }, editing?.id);
  };

  const saveTerm = () => {
    if (!form.academic_year_id || !form.term_name) {
      return notify("Select an academic year and enter the term.");
    }

    saveRecord("academic_terms", {
      academic_year_id: form.academic_year_id,
      term_name: form.term_name,
      start_date: form.start_date || null,
      end_date: form.end_date || null,
      is_current: !!form.is_current
    }, editing?.id);
  };

  const saveAssignment = () => {
    if (!form.teacher_id || !form.class_id) {
      return notify("Select a teacher and class.");
    }

    if (!form.subject_id && !form.is_class_teacher) {
      return notify("Choose a subject or appoint the teacher as class teacher.");
    }

    saveRecord("teacher_assignments", {
      teacher_id: form.teacher_id,
      class_id: form.class_id,
      subject_id: form.subject_id || null,
      academic_year_id: form.academic_year_id || null,
      is_class_teacher: !!form.is_class_teacher
    }, editing?.id);
  };

  const saveTimetable = () => {
    const required = [
      "class_id", "day_of_week", "start_time", "end_time"
    ];

    if (required.some(key => !form[key])) {
      return notify("Complete the required timetable fields.");
    }

    saveRecord("academic_timetables", {
      class_id: form.class_id,
      subject_id: form.subject_id || null,
      teacher_id: form.teacher_id || null,
      academic_year_id: form.academic_year_id || null,
      term_id: form.term_id || null,
      day_of_week: form.day_of_week,
      start_time: form.start_time,
      end_time: form.end_time,
      room: form.room || null,
      lesson_type: form.lesson_type || "Lesson"
    }, editing?.id);
  };

  const saveExam = () => {
    if (!form.name || !form.year || !form.term) {
      return notify("Enter the examination name, year and term.");
    }

    saveRecord("exams", {
      name: form.name,
      year: Number(form.year),
      term: form.term,
      max_marks: Number(form.max_marks || 100)
    }, editing?.id);
  };

  const saveMark = async () => {
    if (!canEdit) return denied();
    if (!form.student_id || !form.exam_id || !form.subject_id) {
      return notify("Select a student, examination and subject.");
    }

    const score = Number(form.score);

    if (!Number.isFinite(score) || score < 0) {
      return notify("Enter a valid mark.");
    }

    const exam = data.exams.find(e => e.id === form.exam_id);

    if (exam && score > Number(exam.max_marks)) {
      return notify(`The maximum mark for this exam is ${exam.max_marks}.`);
    }

    setSaving(true);

    try {
      const { data: existing, error: searchError } = await supabase
        .from("marks")
        .select("id")
        .eq("school_id", SCHOOL_ID)
        .eq("student_id", form.student_id)
        .eq("exam_id", form.exam_id)
        .eq("subject_id", form.subject_id)
        .maybeSingle();

      if (searchError) throw searchError;

      const result = existing
        ? await supabase.from("marks")
            .update({ score })
            .eq("id", existing.id)
            .eq("school_id", SCHOOL_ID)
        : await supabase.from("marks").insert({
            school_id: SCHOOL_ID,
            student_id: form.student_id,
            exam_id: form.exam_id,
            subject_id: form.subject_id,
            score
          });

      if (result.error) throw result.error;

      notify("Mark saved successfully.");
      closeModal();
      loadData();
    } catch (error) {
      notify(error.message);
    } finally {
      setSaving(false);
    }
  };

  const importSubjects = async event => {
    if (!isAdmin) return denied();
    const file = event.target.files?.[0];
    if (!file) return;

    try {
      const text = await file.text();
      const rows = csvRows(text);

      const records = rows
        .filter(row => row[0])
        .map(row => ({
          school_id: SCHOOL_ID,
          name: row[0],
          code: row[1] || null
        }));

      if (!records.length) return notify("No subjects found in the file.");

      const { error } = await supabase.from("subjects").insert(records);
      if (error) throw error;

      notify(`${records.length} subjects imported successfully.`);
      loadData();
    } catch (error) {
      notify(error.message);
    }

    event.target.value = "";
  };

  const importMarks = async event => {
    if (!canEdit) return denied();
    const file = event.target.files?.[0];
    if (!file) return;

    try {
      const rows = csvRows(await file.text());
      let imported = 0;
      let failed = 0;

      for (const row of rows) {
        const [admission, subjectCode, scoreText] = row;

        const student = data.students.find(
          s => s.admission_number === admission
        );

        const subject = data.subjects.find(
          s => s.code === subjectCode || s.name === subjectCode
        );

        const score = Number(scoreText);

        if (!student || !subject || !Number.isFinite(score) || !selectedExam) {
          failed++;
          continue;
        }

        const exam = data.exams.find(e => e.id === selectedExam);

        if (exam && (score < 0 || score > Number(exam.max_marks))) {
          failed++;
          continue;
        }

        const { data: existing, error: findError } = await supabase
          .from("marks")
          .select("id")
          .eq("school_id", SCHOOL_ID)
          .eq("student_id", student.id)
          .eq("exam_id", selectedExam)
          .eq("subject_id", subject.id)
          .maybeSingle();

        if (findError) {
          failed++;
          continue;
        }

        const result = existing
          ? await supabase.from("marks").update({ score }).eq("id", existing.id)
          : await supabase.from("marks").insert({
              school_id: SCHOOL_ID,
              student_id: student.id,
              exam_id: selectedExam,
              subject_id: subject.id,
              score
            });

        if (result.error) failed++;
        else imported++;
      }

      notify(`Imported: ${imported}. Skipped: ${failed}.`);
      loadData();
    } catch (error) {
      notify(error.message);
    }

    event.target.value = "";
  };

  const exportMarks = () => {
    const rows = [
      ["Admission Number", "Student", "Subject", "Examination", "Score"]
    ];

    data.marks.forEach(mark => {
      const student = getStudent(mark.student_id);
      const subject = getSubject(mark.subject_id);
      const exam = data.exams.find(e => e.id === mark.exam_id);

      rows.push([
        student?.admission_number || "",
        student?.full_name || "",
        subject?.name || "",
        exam?.name || "",
        mark.score
      ]);
    });

    downloadCSV("school-marks.csv", rows);
  };

  const classPerformance = useMemo(() => {
    return data.classes.map(cls => {
      const students = data.students.filter(s => s.class_id === cls.id);
      const studentIds = students.map(s => s.id);

      const marks = data.marks.filter(m =>
        studentIds.includes(m.student_id)
      );

      const average = marks.length
        ? marks.reduce((sum, m) => sum + Number(m.score || 0), 0) / marks.length
        : 0;

      return {
        ...cls,
        studentCount: students.length,
        average: average.toFixed(1)
      };
    });
  }, [data]);

  const analyticsRows = useMemo(() => {
    return data.marks.map(mark => {
      const student = data.students.find(s => s.id === mark.student_id);
      const subject = data.subjects.find(s => s.id === mark.subject_id);
      const exam = data.exams.find(e => e.id === mark.exam_id);
      const cls = data.classes.find(c => c.id === student?.class_id);
      const maximum = Number(exam?.max_marks) > 0 ? Number(exam.max_marks) : 100;
      const percentage = (Number(mark.score || 0) / maximum) * 100;
      return { ...mark, student, subject, exam, cls, percentage };
    }).filter(row => row.student && row.subject && row.exam)
      .filter(row => !analyticsExam || row.exam_id === analyticsExam)
      .filter(row => !analyticsClass || row.student.class_id === analyticsClass);
  }, [data, analyticsExam, analyticsClass]);

  const analyticsSummary = useMemo(() => {
    const count = analyticsRows.length;
    const average = count ? analyticsRows.reduce((sum, row) => sum + row.percentage, 0) / count : 0;
    const passed = analyticsRows.filter(row => row.percentage >= 50).length;
    const studentMap = new Map();
    const subjectMap = new Map();
    const classMap = new Map();
    analyticsRows.forEach(row => {
      const sid = row.student.id;
      if (!studentMap.has(sid)) studentMap.set(sid, { student: row.student, total: 0, count: 0 });
      const studentEntry = studentMap.get(sid);
      studentEntry.total += row.percentage;
      studentEntry.count += 1;
      const subjectId = row.subject.id;
      if (!subjectMap.has(subjectId)) subjectMap.set(subjectId, { subject: row.subject, total: 0, count: 0 });
      const subjectEntry = subjectMap.get(subjectId);
      subjectEntry.total += row.percentage;
      subjectEntry.count += 1;
      const classId = row.student.class_id || "unassigned";
      if (!classMap.has(classId)) classMap.set(classId, { name: row.cls?.class_name || "Unassigned", total: 0, count: 0 });
      const classEntry = classMap.get(classId);
      classEntry.total += row.percentage;
      classEntry.count += 1;
    });
    const rankedStudents = [...studentMap.values()].map(item => ({ ...item, average: item.total / item.count })).sort((a, b) => b.average - a.average).slice(0, 8);
    const subjects = [...subjectMap.values()].map(item => ({ ...item, average: item.total / item.count })).sort((a, b) => b.average - a.average);
    const classes = [...classMap.values()].map(item => ({ ...item, average: item.total / item.count })).sort((a, b) => b.average - a.average);
    return { count, average, passRate: count ? (passed / count) * 100 : 0, students: studentMap.size, rankedStudents, subjects, classes };
  }, [analyticsRows]);

  const workload = useMemo(() => {
    return data.teachers.map(teacher => {
      const assignments = data.assignments.filter(
        a => a.teacher_id === teacher.id
      );

      const periods = data.timetable.filter(
        t => t.teacher_id === teacher.id
      );

      return {
        ...teacher,
        classes: new Set(assignments.map(a => a.class_id)).size,
        subjects: new Set(assignments.filter(a => a.subject_id).map(a => a.subject_id)).size,
        lessons: periods.length
      };
    });
  }, [data]);

  if (loading) {
    return (
      <div className="flex min-h-64 items-center justify-center gap-3 text-slate-500">
        <RefreshCw className="animate-spin" />
        Loading academic centre...
      </div>
    );
  }

  if (!role) {
    return <EmptyState message="Your account has no role yet. Please contact the school administrator." />;
  }

  if (isStudent && !studentId) {
    return (
      <div className="rounded-2xl border bg-white p-8 text-center">
        <GraduationCap className="mx-auto mb-3 text-blue-700" size={36} />
        <h2 className="font-bold">Student academic portal</h2>
        <p className="mt-2 text-sm text-slate-500">
          Your student account has not yet been linked to an admission record.
          Please contact the school administrator.
        </p>
      </div>
    );
  }

  return (
    <div className="min-h-full space-y-6 rounded-[28px] bg-slate-50/80 p-3 pb-10 sm:p-5 lg:p-6">
      {message && (
        <div className="fixed right-5 top-5 z-[60] max-w-md rounded-xl bg-slate-900 px-5 py-3 text-sm text-white shadow-xl">
          {message}
        </div>
      )}

      <div className="relative isolate overflow-hidden rounded-[28px] bg-gradient-to-br from-slate-950 via-blue-950 to-indigo-900 p-6 text-white shadow-xl shadow-blue-950/15 md:p-8">
        <div aria-hidden="true" className="pointer-events-none absolute -right-16 -top-24 h-72 w-72 rounded-full border-[36px] border-white/[0.04]" />
        <div aria-hidden="true" className="pointer-events-none absolute -bottom-28 right-1/3 h-56 w-56 rounded-full bg-cyan-400/[0.07] blur-3xl" />
        <div className="relative flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="inline-flex items-center rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.22em] text-blue-100">
              St. Peters Ngonyi Senior Hybrid School
            </p>
            <h1 className="mt-4 text-2xl font-extrabold tracking-tight md:text-4xl">
              {isStudent ? "My Academic Results" : "Academic Management Centre"}
            </h1>
            <p className="mt-3 max-w-2xl text-sm leading-6 text-blue-100/90 md:text-base">
              {isStudent
                ? "Your examination results and report cards."
                : "Manage classes, teachers, subjects, academic calendars, examinations, timetables and student performance."}
            </p>
          </div>

          <button
            onClick={loadData}
            className="rounded-xl border border-white/30 bg-white/10 p-3 hover:bg-white/20"
            title="Refresh data"
          >
            <RefreshCw size={20} />
          </button>
        </div>

        <div className="relative mt-6 flex flex-wrap gap-2.5 text-xs text-blue-100">
          <span className="rounded-full bg-white/10 px-3 py-2">
            Academic year: {currentYear?.year_name || "Not set"}
          </span>
          <span className="rounded-full bg-white/10 px-3 py-2">
            Current term: {currentTerm?.term_name || "Not set"}
          </span>
          <span className="rounded-full bg-white/10 px-3 py-2">
            Access: {role || "User"}
          </span>
        </div>
      </div>

      <div className="flex gap-2 overflow-x-auto rounded-2xl border border-slate-200/80 bg-white p-2 shadow-sm">
        {allowedTabs.map(tab => {
            const Icon = tab.icon;

            return (
              <button
                key={tab.id}
                onClick={() => {
                  setActiveTab(tab.id);
                  setSearch("");
                }}
                className={`flex shrink-0 items-center gap-2 rounded-xl px-4 py-3 text-sm font-semibold transition duration-200 ${
                  activeTab === tab.id
                    ? "bg-gradient-to-r from-blue-700 to-indigo-700 text-white shadow-md shadow-blue-900/15"
                    : "text-slate-600 hover:bg-blue-50 hover:text-blue-800"
                }`}
              >
                <Icon size={17} />
                {tab.label}
              </button>
            );
          })}
      </div>

      {/* OVERVIEW */}
      {activeTab === "overview" && (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <Card title="Classes" value={data.classes.length} icon={School} />
            <Card title="Subjects" value={data.subjects.length} icon={BookOpen} color="green" />
            <Card title="Teachers" value={data.teachers.length} icon={Users} color="purple" />
            <Card title="Students" value={data.students.length} icon={GraduationCap} color="orange" />
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-[0_8px_30px_rgba(15,23,42,0.04)]">
              <h2 className="mb-4 font-bold text-slate-900">Academic operations</h2>

              <div className="grid gap-3 sm:grid-cols-2">
                {[
                  ["Manage classes", "classes", School],
                  ["Manage subjects", "subjects", BookOpen],
                  ["Teacher directory", "teachers", Users],
                  ["Teacher assignments", "assignments", UserCheck],
                  ["Academic calendar", "years", CalendarDays],
                  ["Class timetables", "timetable", Clock],
                  ["Examinations", "exams", ClipboardList],
                  ["Marks entry", "marks", BarChart3]
                ].map(([label, id, Icon]) => (
                  <button
                    key={id}
                    onClick={() => setActiveTab(id)}
                    className="flex items-center justify-between rounded-xl border border-slate-200 p-4 text-left hover:border-blue-300 hover:bg-blue-50"
                  >
                    <span className="flex items-center gap-3 text-sm font-semibold text-slate-700">
                      <Icon size={19} className="text-blue-700" />
                      {label}
                    </span>
                    <ChevronRight size={17} className="text-slate-400" />
                  </button>
                ))}
              </div>
            </section>

            <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-[0_8px_30px_rgba(15,23,42,0.04)]">
              <h2 className="mb-4 font-bold text-slate-900">Class performance overview</h2>

              {classPerformance.length === 0 ? (
                <EmptyState message="No classes have been registered yet." />
              ) : (
                <div className="space-y-4">
                  {classPerformance.map(cls => (
                    <div key={cls.id}>
                      <div className="mb-1 flex justify-between text-sm">
                        <span className="font-semibold text-slate-700">
                          {cls.class_name} {cls.stream || ""}
                        </span>
                        <span className="text-slate-500">
                          {cls.studentCount} students · {cls.average} average
                        </span>
                      </div>
                      <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                        <div
                          className="h-full rounded-full bg-blue-600"
                          style={{ width: `${Math.min(Number(cls.average), 100)}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>

          <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-[0_8px_30px_rgba(15,23,42,0.04)]">
            <h2 className="mb-4 font-bold text-slate-900">Recent examinations</h2>
            {data.exams.length === 0 ? (
              <EmptyState message="No examinations have been created." />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                    <tr>
                      <th className="p-3">Examination</th>
                      <th className="p-3">Year</th>
                      <th className="p-3">Term</th>
                      <th className="p-3">Maximum marks</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.exams.slice(0, 5).map(exam => (
                      <tr key={exam.id} className="border-t">
                        <td className="p-3 font-semibold">{exam.name}</td>
                        <td className="p-3">{exam.year}</td>
                        <td className="p-3">{exam.term}</td>
                        <td className="p-3">{exam.max_marks}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      )}

      {/* CLASSES */}
      {activeTab === "classes" && (
        <section className="space-y-5 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-[0_8px_30px_rgba(15,23,42,0.04)] sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold">Class and stream management</h2>
              <p className="text-sm text-slate-500">Manage CBC and 8-4-4 classes.</p>
            </div>
            {isAdmin && (
              <button className={buttonClass} onClick={() => openModal("class")}>
                <Plus size={17} /> Add class
              </button>
            )}
          </div>

          <input className={inputClass} placeholder="Search classes..." value={search} onChange={e => setSearch(e.target.value)} />

          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {filtered(data.classes, ["class_name", "stream", "curriculum"]).map(cls => (
              <div key={cls.id} className="rounded-xl border p-5">
                <div className="flex items-start justify-between">
                  <School className="text-blue-700" size={24} />
                  {isAdmin && (
                    <div className="flex gap-1">
                      <button onClick={() => openModal("class", cls)} className="rounded-lg p-2 hover:bg-slate-100"><Pencil size={16} /></button>
                      <button onClick={() => removeRecord("classes", cls.id)} className="rounded-lg p-2 text-red-600 hover:bg-red-50"><Trash2 size={16} /></button>
                    </div>
                  )}
                </div>
                <h3 className="mt-3 text-lg font-bold">{cls.class_name}</h3>
                <p className="text-sm text-slate-500">Stream: {cls.stream || "Not specified"}</p>
                <span className="mt-3 inline-block rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700">
                  {cls.curriculum || "Not specified"}
                </span>
              </div>
            ))}
          </div>

          {data.classes.length === 0 && <EmptyState message="No classes registered." />}
        </section>
      )}

      {/* SUBJECTS */}
      {activeTab === "subjects" && (
        <section className="space-y-5 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-[0_8px_30px_rgba(15,23,42,0.04)] sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold">Subject management</h2>
              <p className="text-sm text-slate-500">Register and maintain the school's subjects.</p>
            </div>

            <div className="flex flex-wrap gap-2">
              {isAdmin && (
                <>
                  <label className={secondaryButton}>
                    <Upload size={16} /> Import CSV
                    <input type="file" accept=".csv" className="hidden" onChange={importSubjects} />
                  </label>
                  <button className={buttonClass} onClick={() => openModal("subject")}>
                    <Plus size={17} /> Add subject
                  </button>
                </>
              )}
              <button className={secondaryButton} onClick={() => downloadCSV("subjects-template.csv", [["Subject Name", "Subject Code"], ["Biology", "BIO"], ["Chemistry", "CHEM"]])}>
                <Download size={16} /> Template
              </button>
            </div>
          </div>

          <input className={inputClass} placeholder="Search subjects..." value={search} onChange={e => setSearch(e.target.value)} />

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th className="p-3">Subject</th>
                  <th className="p-3">Code</th>
                  <th className="p-3">Assigned teachers</th>
                  {isAdmin && <th className="p-3">Actions</th>}
                </tr>
              </thead>
              <tbody>
                {filtered(data.subjects, ["name", "code"]).map(subject => (
                  <tr key={subject.id} className="border-t hover:bg-slate-50">
                    <td className="p-3 font-semibold">{subject.name}</td>
                    <td className="p-3">{subject.code || "—"}</td>
                    <td className="p-3">
                      {data.assignments.filter(a => a.subject_id === subject.id).length}
                    </td>
                    {isAdmin && (
                      <td className="p-3">
                        <div className="flex gap-2">
                          <button onClick={() => openModal("subject", subject)} className="text-blue-700"><Pencil size={16} /></button>
                          <button onClick={() => removeRecord("subjects", subject.id)} className="text-red-600"><Trash2 size={16} /></button>
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {data.subjects.length === 0 && <EmptyState message="No subjects registered." />}
        </section>
      )}

      {/* TEACHERS */}
      {activeTab === "teachers" && (
        <section className="space-y-5 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-[0_8px_30px_rgba(15,23,42,0.04)] sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold">Teacher directory</h2>
              <p className="text-sm text-slate-500">Manage teaching staff and their information.</p>
            </div>
            {isAdmin && (
              <button className={buttonClass} onClick={() => openModal("teacher")}>
                <Plus size={17} /> Add teacher
              </button>
            )}
          </div>

          <input className={inputClass} placeholder="Search teachers..." value={search} onChange={e => setSearch(e.target.value)} />

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th className="p-3">Teacher</th>
                  <th className="p-3">Staff number</th>
                  <th className="p-3">Phone</th>
                  <th className="p-3">Email</th>
                  <th className="p-3">Status</th>
                  {isAdmin && <th className="p-3">Actions</th>}
                </tr>
              </thead>
              <tbody>
                {filtered(data.teachers, ["full_name", "staff_number", "email", "phone"]).map(teacher => (
                  <tr key={teacher.id} className="border-t">
                    <td className="p-3 font-semibold">{teacher.full_name}</td>
                    <td className="p-3">{teacher.staff_number || "—"}</td>
                    <td className="p-3">{teacher.phone || "—"}</td>
                    <td className="p-3">{teacher.email || "—"}</td>
                    <td className="p-3">{teacher.employment_status || "Active"}</td>
                    {isAdmin && (
                      <td className="p-3">
                        <div className="flex gap-2">
                          <button onClick={() => openModal("teacher", teacher)} className="text-blue-700"><Pencil size={16} /></button>
                          <button onClick={() => removeRecord("academic_teachers", teacher.id)} className="text-red-600"><Trash2 size={16} /></button>
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {data.teachers.length === 0 && <EmptyState message="No teachers have been added to the directory." />}
        </section>
      )}

      {/* ASSIGNMENTS */}
      {activeTab === "assignments" && (
        <section className="space-y-5 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-[0_8px_30px_rgba(15,23,42,0.04)] sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold">Teacher assignments and workload</h2>
              <p className="text-sm text-slate-500">Assign teachers to classes and subjects.</p>
            </div>
            {isAdmin && (
              <button className={buttonClass} onClick={() => openModal("assignment")}>
                <Plus size={17} /> New assignment
              </button>
            )}
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th className="p-3">Teacher</th>
                  <th className="p-3">Class</th>
                  <th className="p-3">Subject</th>
                  <th className="p-3">Academic year</th>
                  <th className="p-3">Appointment</th>
                  {isAdmin && <th className="p-3">Action</th>}
                </tr>
              </thead>
              <tbody>
                {data.assignments.map(a => (
                  <tr key={a.id} className="border-t">
                    <td className="p-3 font-semibold">{getTeacher(a.teacher_id)?.full_name || "Unknown teacher"}</td>
                    <td className="p-3">{getClass(a.class_id)?.class_name || "Unknown class"}</td>
                    <td className="p-3">{getSubject(a.subject_id)?.name || "—"}</td>
                    <td className="p-3">{data.years.find(y => y.id === a.academic_year_id)?.year_name || "—"}</td>
                    <td className="p-3">
                      {a.is_class_teacher ? (
                        <span className="rounded-full bg-green-50 px-2 py-1 text-xs font-semibold text-green-700">Class teacher</span>
                      ) : "Subject teacher"}
                    </td>
                    {isAdmin && (
                      <td className="p-3">
                        <button onClick={() => removeRecord("teacher_assignments", a.id)} className="text-red-600"><Trash2 size={16} /></button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <h3 className="pt-5 font-bold">Teacher workload summary</h3>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {workload.map(t => (
              <div key={t.id} className="rounded-xl border p-4">
                <p className="font-bold">{t.full_name}</p>
                <div className="mt-3 grid grid-cols-3 gap-2 text-center">
                  <div className="rounded-lg bg-blue-50 p-2">
                    <p className="text-xl font-bold text-blue-700">{t.classes}</p>
                    <p className="text-xs text-slate-500">Classes</p>
                  </div>
                  <div className="rounded-lg bg-purple-50 p-2">
                    <p className="text-xl font-bold text-purple-700">{t.subjects}</p>
                    <p className="text-xs text-slate-500">Subjects</p>
                  </div>
                  <div className="rounded-lg bg-emerald-50 p-2">
                    <p className="text-xl font-bold text-emerald-700">{t.lessons}</p>
                    <p className="text-xs text-slate-500">Lessons</p>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {data.assignments.length === 0 && <EmptyState message="No teacher assignments have been created." />}
        </section>
      )}

      {/* ACADEMIC YEARS AND TERMS */}
      {activeTab === "years" && (
        <div className="grid gap-5 lg:grid-cols-2">
          <section className="space-y-5 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-[0_8px_30px_rgba(15,23,42,0.04)] sm:p-6">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="font-bold">Academic years</h2>
                <p className="text-xs text-slate-500">Create and activate academic years.</p>
              </div>
              {isAdmin && (
                <button className={buttonClass} onClick={() => openModal("year")}>
                  <Plus size={16} /> Add year
                </button>
              )}
            </div>

            {data.years.map(year => (
              <div key={year.id} className="flex items-center justify-between rounded-xl border p-4">
                <div>
                  <p className="font-bold">{year.year_name}</p>
                  <p className="text-xs text-slate-500">{year.start_date || "—"} to {year.end_date || "—"}</p>
                  {year.is_current && <span className="mt-2 inline-block rounded-full bg-green-50 px-2 py-1 text-xs text-green-700">Current year</span>}
                </div>
                {isAdmin && (
                  <div className="flex gap-2">
                    <button onClick={() => openModal("year", year)} className="text-blue-700"><Pencil size={16} /></button>
                    <button onClick={() => removeRecord("academic_years", year.id)} className="text-red-600"><Trash2 size={16} /></button>
                  </div>
                )}
              </div>
            ))}
            {data.years.length === 0 && <EmptyState message="No academic years configured." />}
          </section>

          <section className="space-y-5 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-[0_8px_30px_rgba(15,23,42,0.04)] sm:p-6">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="font-bold">Academic terms</h2>
                <p className="text-xs text-slate-500">Configure terms within each academic year.</p>
              </div>
              {isAdmin && (
                <button className={buttonClass} onClick={() => openModal("term")}>
                  <Plus size={16} /> Add term
                </button>
              )}
            </div>

            {data.terms.map(term => (
              <div key={term.id} className="flex items-center justify-between rounded-xl border p-4">
                <div>
                  <p className="font-bold">{term.term_name}</p>
                  <p className="text-xs text-slate-500">
                    {data.years.find(y => y.id === term.academic_year_id)?.year_name || "Unknown year"}
                  </p>
                  <p className="text-xs text-slate-500">{term.start_date || "—"} to {term.end_date || "—"}</p>
                  {term.is_current && <span className="mt-2 inline-block rounded-full bg-green-50 px-2 py-1 text-xs text-green-700">Current term</span>}
                </div>
                {isAdmin && (
                  <div className="flex gap-2">
                    <button onClick={() => openModal("term", term)} className="text-blue-700"><Pencil size={16} /></button>
                    <button onClick={() => removeRecord("academic_terms", term.id)} className="text-red-600"><Trash2 size={16} /></button>
                  </div>
                )}
              </div>
            ))}
            {data.terms.length === 0 && <EmptyState message="No academic terms configured." />}
          </section>
        </div>
      )}

      {/* TIMETABLE */}
      {activeTab === "timetable" && (
        <section className="space-y-5 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-[0_8px_30px_rgba(15,23,42,0.04)] sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold">School timetable management</h2>
              <p className="text-sm text-slate-500">Create class and teacher lesson schedules.</p>
            </div>
            {isAdmin && (
              <button className={buttonClass} onClick={() => openModal("timetable")}>
                <Plus size={17} /> Add lesson
              </button>
            )}
          </div>

          <div className="flex flex-wrap gap-3">
            <select className={`${inputClass} max-w-xs`} value={selectedClass} onChange={e => setSelectedClass(e.target.value)}>
              <option value="">All classes</option>
              {data.classes.map(c => <option key={c.id} value={c.id}>{c.class_name} {c.stream}</option>)}
            </select>
            <select className={`${inputClass} max-w-xs`} value={search} onChange={e => setSearch(e.target.value)}>
              <option value="">All days</option>
              {days.map(d => <option key={d} value={d}>{d}</option>)}
            </select>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th className="p-3">Day</th>
                  <th className="p-3">Time</th>
                  <th className="p-3">Class</th>
                  <th className="p-3">Subject</th>
                  <th className="p-3">Teacher</th>
                  <th className="p-3">Room</th>
                  {isAdmin && <th className="p-3">Action</th>}
                </tr>
              </thead>
              <tbody>
                {data.timetable
                  .filter(t => !selectedClass || t.class_id === selectedClass)
                  .filter(t => !search || t.day_of_week === search)
                  .sort((a, b) => days.indexOf(a.day_of_week) - days.indexOf(b.day_of_week) || a.start_time.localeCompare(b.start_time))
                  .map(t => (
                    <tr key={t.id} className="border-t">
                      <td className="p-3 font-semibold">{t.day_of_week}</td>
                      <td className="p-3">{t.start_time?.slice(0, 5)} – {t.end_time?.slice(0, 5)}</td>
                      <td className="p-3">{getClass(t.class_id)?.class_name || "—"}</td>
                      <td className="p-3">{getSubject(t.subject_id)?.name || "—"}</td>
                      <td className="p-3">{getTeacher(t.teacher_id)?.full_name || "—"}</td>
                      <td className="p-3">{t.room || "—"}</td>
                      {isAdmin && (
                        <td className="p-3">
                          <div className="flex gap-2">
                            <button onClick={() => openModal("timetable", t)} className="text-blue-700"><Pencil size={16} /></button>
                            <button onClick={() => removeRecord("academic_timetables", t.id)} className="text-red-600"><Trash2 size={16} /></button>
                          </div>
                        </td>
                      )}
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>

          {data.timetable.length === 0 && <EmptyState message="No timetable lessons have been created." />}
        </section>
      )}

      {/* EXAMINATIONS */}
      {activeTab === "exams" && (
        <section className="space-y-5 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-[0_8px_30px_rgba(15,23,42,0.04)] sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold">Examination management</h2>
              <p className="text-sm text-slate-500">Create and manage school examinations.</p>
            </div>
            {canEdit && (
              <button className={buttonClass} onClick={() => openModal("exam")}>
                <Plus size={17} /> Create examination
              </button>
            )}
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th className="p-3">Examination</th>
                  <th className="p-3">Year</th>
                  <th className="p-3">Term</th>
                  <th className="p-3">Maximum marks</th>
                  <th className="p-3">Marks recorded</th>
                  {isAdmin && <th className="p-3">Actions</th>}
                </tr>
              </thead>
              <tbody>
                {data.exams.map(exam => (
                  <tr key={exam.id} className="border-t">
                    <td className="p-3 font-semibold">{exam.name}</td>
                    <td className="p-3">{exam.year}</td>
                    <td className="p-3">{exam.term}</td>
                    <td className="p-3">{exam.max_marks}</td>
                    <td className="p-3">{data.marks.filter(m => m.exam_id === exam.id).length}</td>
                    {isAdmin && (
                      <td className="p-3">
                        <div className="flex gap-2">
                          <button onClick={() => openModal("exam", exam)} className="text-blue-700"><Pencil size={16} /></button>
                          <button onClick={() => removeRecord("exams", exam.id)} className="text-red-600"><Trash2 size={16} /></button>
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {data.exams.length === 0 && <EmptyState message="No examinations created yet." />}
        </section>
      )}

      {/* MARKS */}
      {activeTab === "marks" && (
        <section className="space-y-5 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-[0_8px_30px_rgba(15,23,42,0.04)] sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold">Student marks management</h2>
              <p className="text-sm text-slate-500">Enter marks, import CSV records and export results.</p>
            </div>
            {canEdit && (
              <button className={buttonClass} onClick={() => openModal("mark")}>
                <Plus size={17} /> Enter mark
              </button>
            )}
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <select className={inputClass} value={selectedExam} onChange={e => setSelectedExam(e.target.value)}>
              <option value="">Select examination for import</option>
              {data.exams.map(exam => <option key={exam.id} value={exam.id}>{exam.name} — {exam.year} {exam.term}</option>)}
            </select>

            <div className="flex flex-wrap gap-2">
              {canEdit && (
                <label className={secondaryButton}>
                  <Upload size={16} /> Import marks CSV
                  <input type="file" accept=".csv" className="hidden" onChange={importMarks} />
                </label>
              )}
              <button className={secondaryButton} onClick={exportMarks}>
                <Download size={16} /> Export marks
              </button>
              <button className={secondaryButton} onClick={() => downloadCSV("marks-template.csv", [["Admission Number", "Subject Code", "Score"], ["SPN/001/2027", "BIO", "75"]])}>
                <FileText size={16} /> Template
              </button>
            </div>
          </div>

          {canEdit && <ClassMarksImport data={data} notify={notify} reload={loadData} />}

          <input className={inputClass} placeholder="Search student, admission number or subject..." value={search} onChange={e => setSearch(e.target.value)} />

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th className="p-3">Student</th>
                  <th className="p-3">Admission number</th>
                  <th className="p-3">Subject</th>
                  <th className="p-3">Examination</th>
                  <th className="p-3">Score</th>
                </tr>
              </thead>
              <tbody>
                {data.marks
                  .filter(m => {
                    const student = getStudent(m.student_id);
                    const subject = getSubject(m.subject_id);
                    return `${student?.full_name} ${student?.admission_number} ${subject?.name}`
                      .toLowerCase().includes(search.toLowerCase());
                  })
                  .map(mark => (
                    <tr key={mark.id} className="border-t">
                      <td className="p-3 font-semibold">{getStudent(mark.student_id)?.full_name || "—"}</td>
                      <td className="p-3">{getStudent(mark.student_id)?.admission_number || "—"}</td>
                      <td className="p-3">{getSubject(mark.subject_id)?.name || "—"}</td>
                      <td className="p-3">{data.exams.find(e => e.id === mark.exam_id)?.name || "—"}</td>
                      <td className="p-3 font-bold">{mark.score}</td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>

          {data.marks.length === 0 && <EmptyState message="No marks have been entered yet." />}
        </section>
      )}

      {/* REPORT CARDS */}
      {activeTab === "reports" && isStudent && <MyReportCard />}
      {activeTab === "reports" && (isStudent
        ? <StudentResults student={data.students[0]} exams={data.exams} subjects={data.subjects} marks={data.marks} />
        : <div className="rounded-2xl border bg-white p-4 shadow-sm"><ReportCards /></div>)}

      {activeTab === "merit" && canEdit && <MeritList data={data} />}
      {activeTab === "analytics" && canEdit && (
        <div className="space-y-6">
          <section className="rounded-2xl bg-gradient-to-r from-slate-950 via-blue-950 to-indigo-900 p-6 text-white shadow-lg">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.2em] text-blue-200">Academic intelligence</p>
                <h2 className="mt-2 text-2xl font-extrabold">Performance at a glance</h2>
                <p className="mt-2 max-w-2xl text-sm text-blue-100">Review examination outcomes, compare classes and subjects, and identify students who may need additional support.</p>
              </div>
              <button onClick={loadData} className="rounded-xl border border-white/20 bg-white/10 px-4 py-2 text-sm font-semibold hover:bg-white/20"><RefreshCw size={15} className="mr-2 inline" />Refresh data</button>
            </div>
            <div className="mt-5 grid gap-3 sm:grid-cols-2">
              <Field label="Examination"><select className={`${inputClass} text-slate-800`} value={analyticsExam} onChange={e => setAnalyticsExam(e.target.value)}><option value="">All examinations</option>{data.exams.map(exam => <option key={exam.id} value={exam.id}>{exam.name} — {exam.year || ""}</option>)}</select></Field>
              <Field label="Class"><select className={`${inputClass} text-slate-800`} value={analyticsClass} onChange={e => setAnalyticsClass(e.target.value)}><option value="">All classes</option>{data.classes.map(cls => <option key={cls.id} value={cls.id}>{cls.class_name} {cls.stream || ""}</option>)}</select></Field>
            </div>
          </section>

          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <Card title="Average performance" value={`${analyticsSummary.average.toFixed(1)}%`} icon={BarChart3} color="blue" subtitle="Across recorded marks" />
            <Card title="Pass rate" value={`${analyticsSummary.passRate.toFixed(1)}%`} icon={GraduationCap} color="green" subtitle="50% and above" />
            <Card title="Students assessed" value={analyticsSummary.students} icon={Users} color="purple" subtitle="With at least one mark" />
            <Card title="Marks recorded" value={analyticsSummary.count} icon={ClipboardList} color="orange" subtitle="Within selected filters" />
          </div>

          {analyticsSummary.count === 0 ? <EmptyState message="No marks match these filters yet. Enter examination marks or change the filters to view analytics." /> : (
            <div className="grid gap-5 xl:grid-cols-2">
              <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <h3 className="text-lg font-bold text-slate-900">Class performance</h3>
                <p className="mb-5 mt-1 text-sm text-slate-500">Average percentage by class.</p>
                <div className="space-y-5">{analyticsSummary.classes.map(item => <div key={item.name}>
                  <div className="mb-1.5 flex justify-between gap-3 text-sm"><span className="font-semibold text-slate-700">{item.name}</span><span className="font-bold text-slate-900">{item.average.toFixed(1)}%</span></div>
                  <div className="h-3 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-gradient-to-r from-blue-600 to-indigo-500" style={{ width: `${Math.max(0, Math.min(100, item.average))}%` }} /></div>
                </div>)}</div>
              </section>
              <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <h3 className="text-lg font-bold text-slate-900">Subject performance</h3>
                <p className="mb-5 mt-1 text-sm text-slate-500">Identify strong subjects and areas needing attention.</p>
                <div className="space-y-5">{analyticsSummary.subjects.map(item => <div key={item.subject.id}>
                  <div className="mb-1.5 flex justify-between gap-3 text-sm"><span className="font-semibold text-slate-700">{item.subject.name}</span><span className="font-bold text-slate-900">{item.average.toFixed(1)}%</span></div>
                  <div className="h-3 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-teal-500" style={{ width: `${Math.max(0, Math.min(100, item.average))}%` }} /></div>
                </div>)}</div>
              </section>
              <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm xl:col-span-2">
                <div className="mb-4"><h3 className="text-lg font-bold text-slate-900">Top-performing students</h3><p className="mt-1 text-sm text-slate-500">Ranked by average percentage across their available marks in the selected view.</p></div>
                <div className="overflow-x-auto"><table className="w-full text-left text-sm"><thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500"><tr><th className="rounded-l-lg p-3">Rank</th><th className="p-3">Student</th><th className="p-3">Admission no.</th><th className="rounded-r-lg p-3 text-right">Average</th></tr></thead><tbody>{analyticsSummary.rankedStudents.map((item, index) => <tr key={item.student.id} className="border-b border-slate-100"><td className="p-3 font-bold text-blue-700">#{index + 1}</td><td className="p-3 font-semibold text-slate-800">{item.student.full_name}</td><td className="p-3 text-slate-500">{item.student.admission_number || "—"}</td><td className="p-3 text-right font-bold text-slate-900">{item.average.toFixed(1)}%</td></tr>)}</tbody></table></div>
              </section>
            </div>
          )}
          <p className="text-xs text-slate-500">Note: Percentages are calculated using each examination's maximum marks. Pass rate currently uses 50% as the reporting threshold.</p>
        </div>
      )}

      {activeTab === "analysis" && canEdit && <SubjectAnalysis data={data} />}
      {activeTab === "cats" && (isStudent ? <StudentCats data={data} /> : <CatsManager data={data} isAdmin={isAdmin} notify={notify} reload={loadData} />)}
      {activeTab === "transcripts" && <Transcript data={data} isStudent={isStudent} />}

      {/* MODALS */}
      {modal === "class" && (
        <Modal title={editing ? "Edit class" : "Register class"} onClose={closeModal}>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Class name">
              <input className={inputClass} placeholder="Grade 10 / Form 1" value={form.class_name || ""} onChange={e => updateForm("class_name", e.target.value)} />
            </Field>
            <Field label="Stream">
              <input className={inputClass} placeholder="East / West / A / B" value={form.stream || ""} onChange={e => updateForm("stream", e.target.value)} />
            </Field>
            <Field label="Curriculum">
              <select className={inputClass} value={form.curriculum || "CBC"} onChange={e => updateForm("curriculum", e.target.value)}>
                <option>CBC</option>
                <option>8-4-4</option>
                <option>Other</option>
              </select>
            </Field>
          </div>
          <button className={`${buttonClass} mt-5 w-full`} disabled={saving} onClick={saveClass}><Save size={16} /> Save class</button>
        </Modal>
      )}

      {modal === "subject" && (
        <Modal title={editing ? "Edit subject" : "Register subject"} onClose={closeModal}>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Subject name">
              <input className={inputClass} value={form.name || ""} onChange={e => updateForm("name", e.target.value)} />
            </Field>
            <Field label="Subject code">
              <input className={inputClass} value={form.code || ""} onChange={e => updateForm("code", e.target.value)} />
            </Field>
          </div>
          <button className={`${buttonClass} mt-5 w-full`} disabled={saving} onClick={saveSubject}><Save size={16} /> Save subject</button>
        </Modal>
      )}

      {modal === "teacher" && (
        <Modal title={editing ? "Edit teacher" : "Register teacher"} onClose={closeModal}>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Full name">
              <input className={inputClass} value={form.full_name || ""} onChange={e => updateForm("full_name", e.target.value)} />
            </Field>
            <Field label="Staff number">
              <input className={inputClass} value={form.staff_number || ""} onChange={e => updateForm("staff_number", e.target.value)} />
            </Field>
            <Field label="Email">
              <input type="email" className={inputClass} value={form.email || ""} onChange={e => updateForm("email", e.target.value)} />
            </Field>
            <Field label="Phone">
              <input className={inputClass} value={form.phone || ""} onChange={e => updateForm("phone", e.target.value)} />
            </Field>
            <Field label="Employment status">
              <select className={inputClass} value={form.employment_status || "active"} onChange={e => updateForm("employment_status", e.target.value)}>
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
                <option value="on_leave">On leave</option>
              </select>
            </Field>
          </div>
          <button className={`${buttonClass} mt-5 w-full`} disabled={saving} onClick={saveTeacher}><Save size={16} /> Save teacher</button>
        </Modal>
      )}

      {modal === "year" && (
        <Modal title={editing ? "Edit academic year" : "Create academic year"} onClose={closeModal}>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Year name">
              <input className={inputClass} placeholder="2027" value={form.year_name || ""} onChange={e => updateForm("year_name", e.target.value)} />
            </Field>
            <Field label="Start date">
              <input type="date" className={inputClass} value={form.start_date || ""} onChange={e => updateForm("start_date", e.target.value)} />
            </Field>
            <Field label="End date">
              <input type="date" className={inputClass} value={form.end_date || ""} onChange={e => updateForm("end_date", e.target.value)} />
            </Field>
            <Field label="Current academic year">
              <select className={inputClass} value={form.is_current ? "yes" : "no"} onChange={e => updateForm("is_current", e.target.value === "yes")}>
                <option value="no">No</option>
                <option value="yes">Yes</option>
              </select>
            </Field>
          </div>
          <button className={`${buttonClass} mt-5 w-full`} disabled={saving} onClick={saveYear}><Save size={16} /> Save academic year</button>
        </Modal>
      )}

      {modal === "term" && (
        <Modal title={editing ? "Edit term" : "Create academic term"} onClose={closeModal}>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Academic year">
              <select className={inputClass} value={form.academic_year_id || ""} onChange={e => updateForm("academic_year_id", e.target.value)}>
                <option value="">Select year</option>
                {data.years.map(y => <option key={y.id} value={y.id}>{y.year_name}</option>)}
              </select>
            </Field>
            <Field label="Term">
              <select className={inputClass} value={form.term_name || ""} onChange={e => updateForm("term_name", e.target.value)}>
                <option value="">Select term</option>
                <option>Term 1</option>
                <option>Term 2</option>
                <option>Term 3</option>
                <option>Semester 1</option>
                <option>Semester 2</option>
              </select>
            </Field>
            <Field label="Start date">
              <input type="date" className={inputClass} value={form.start_date || ""} onChange={e => updateForm("start_date", e.target.value)} />
            </Field>
            <Field label="End date">
              <input type="date" className={inputClass} value={form.end_date || ""} onChange={e => updateForm("end_date", e.target.value)} />
            </Field>
            <Field label="Current term">
              <select className={inputClass} value={form.is_current ? "yes" : "no"} onChange={e => updateForm("is_current", e.target.value === "yes")}>
                <option value="no">No</option>
                <option value="yes">Yes</option>
              </select>
            </Field>
          </div>
          <button className={`${buttonClass} mt-5 w-full`} disabled={saving} onClick={saveTerm}><Save size={16} /> Save term</button>
        </Modal>
      )}

      {modal === "assignment" && (
        <Modal title="Assign teacher" onClose={closeModal}>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Teacher">
              <select className={inputClass} value={form.teacher_id || ""} onChange={e => updateForm("teacher_id", e.target.value)}>
                <option value="">Select teacher</option>
                {data.teachers.map(t => <option key={t.id} value={t.id}>{t.full_name}</option>)}
              </select>
            </Field>
            <Field label="Class">
              <select className={inputClass} value={form.class_id || ""} onChange={e => updateForm("class_id", e.target.value)}>
                <option value="">Select class</option>
                {data.classes.map(c => <option key={c.id} value={c.id}>{c.class_name} {c.stream}</option>)}
              </select>
            </Field>
            <Field label="Subject (optional for class teacher)">
              <select className={inputClass} value={form.subject_id || ""} onChange={e => updateForm("subject_id", e.target.value)}>
                <option value="">No subject selected</option>
                {data.subjects.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            </Field>
            <Field label="Academic year">
              <select className={inputClass} value={form.academic_year_id || currentYear?.id || ""} onChange={e => updateForm("academic_year_id", e.target.value)}>
                <option value="">Select year</option>
                {data.years.map(y => <option key={y.id} value={y.id}>{y.year_name}</option>)}
              </select>
            </Field>
            <Field label="Class teacher appointment">
              <select className={inputClass} value={form.is_class_teacher ? "yes" : "no"} onChange={e => updateForm("is_class_teacher", e.target.value === "yes")}>
                <option value="no">No</option>
                <option value="yes">Yes</option>
              </select>
            </Field>
          </div>
          <button className={`${buttonClass} mt-5 w-full`} disabled={saving} onClick={saveAssignment}><Save size={16} /> Save assignment</button>
        </Modal>
      )}

      {modal === "timetable" && (
        <Modal title={editing ? "Edit timetable lesson" : "Add timetable lesson"} onClose={closeModal}>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Class">
              <select className={inputClass} value={form.class_id || ""} onChange={e => updateForm("class_id", e.target.value)}>
                <option value="">Select class</option>
                {data.classes.map(c => <option key={c.id} value={c.id}>{c.class_name} {c.stream}</option>)}
              </select>
            </Field>
            <Field label="Day">
              <select className={inputClass} value={form.day_of_week || ""} onChange={e => updateForm("day_of_week", e.target.value)}>
                <option value="">Select day</option>
                {days.map(d => <option key={d}>{d}</option>)}
              </select>
            </Field>
            <Field label="Subject">
              <select className={inputClass} value={form.subject_id || ""} onChange={e => updateForm("subject_id", e.target.value)}>
                <option value="">Select subject</option>
                {data.subjects.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            </Field>
            <Field label="Teacher">
              <select className={inputClass} value={form.teacher_id || ""} onChange={e => updateForm("teacher_id", e.target.value)}>
                <option value="">Select teacher</option>
                {data.teachers.map(t => <option key={t.id} value={t.id}>{t.full_name}</option>)}
              </select>
            </Field>
            <Field label="Start time">
              <input type="time" className={inputClass} value={form.start_time || ""} onChange={e => updateForm("start_time", e.target.value)} />
            </Field>
            <Field label="End time">
              <input type="time" className={inputClass} value={form.end_time || ""} onChange={e => updateForm("end_time", e.target.value)} />
            </Field>
            <Field label="Academic year">
              <select className={inputClass} value={form.academic_year_id || currentYear?.id || ""} onChange={e => updateForm("academic_year_id", e.target.value)}>
                <option value="">Select year</option>
                {data.years.map(y => <option key={y.id} value={y.id}>{y.year_name}</option>)}
              </select>
            </Field>
            <Field label="Term">
              <select className={inputClass} value={form.term_id || ""} onChange={e => updateForm("term_id", e.target.value)}>
                <option value="">Select term</option>
                {data.terms.map(t => <option key={t.id} value={t.id}>{t.term_name}</option>)}
              </select>
            </Field>
            <Field label="Room">
              <input className={inputClass} value={form.room || ""} onChange={e => updateForm("room", e.target.value)} />
            </Field>
            <Field label="Lesson type">
              <select className={inputClass} value={form.lesson_type || "Lesson"} onChange={e => updateForm("lesson_type", e.target.value)}>
                <option>Lesson</option>
                <option>Practical</option>
                <option>Double lesson</option>
                <option>Games</option>
                <option>Study</option>
                <option>Examination</option>
              </select>
            </Field>
          </div>
          <button className={`${buttonClass} mt-5 w-full`} disabled={saving} onClick={saveTimetable}><Save size={16} /> Save timetable lesson</button>
        </Modal>
      )}

      {modal === "exam" && (
        <Modal title={editing ? "Edit examination" : "Create examination"} onClose={closeModal}>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Examination name">
              <input className={inputClass} placeholder="End of Term Examination" value={form.name || ""} onChange={e => updateForm("name", e.target.value)} />
            </Field>
            <Field label="Academic year">
              <input type="number" className={inputClass} value={form.year || new Date().getFullYear()} onChange={e => updateForm("year", e.target.value)} />
            </Field>
            <Field label="Term">
              <select className={inputClass} value={form.term || ""} onChange={e => updateForm("term", e.target.value)}>
                <option value="">Select term</option>
                <option>Term 1</option>
                <option>Term 2</option>
                <option>Term 3</option>
                <option>Semester 1</option>
                <option>Semester 2</option>
              </select>
            </Field>
            <Field label="Maximum marks">
              <input type="number" min="1" className={inputClass} value={form.max_marks ?? 100} onChange={e => updateForm("max_marks", e.target.value)} />
            </Field>
          </div>
          <button className={`${buttonClass} mt-5 w-full`} disabled={saving} onClick={saveExam}><Save size={16} /> Save examination</button>
        </Modal>
      )}

      {modal === "mark" && (
        <Modal title="Enter student mark" onClose={closeModal}>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Student">
              <select className={inputClass} value={form.student_id || ""} onChange={e => updateForm("student_id", e.target.value)}>
                <option value="">Select student</option>
                {data.students.map(s => <option key={s.id} value={s.id}>{s.admission_number} — {s.full_name}</option>)}
              </select>
            </Field>
            <Field label="Examination">
              <select className={inputClass} value={form.exam_id || ""} onChange={e => updateForm("exam_id", e.target.value)}>
                <option value="">Select examination</option>
                {data.exams.map(e => <option key={e.id} value={e.id}>{e.name} — {e.year}</option>)}
              </select>
            </Field>
            <Field label="Subject">
              <select className={inputClass} value={form.subject_id || ""} onChange={e => updateForm("subject_id", e.target.value)}>
                <option value="">Select subject</option>
                {data.subjects.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            </Field>
            <Field label="Score">
              <input type="number" min="0" className={inputClass} value={form.score ?? ""} onChange={e => updateForm("score", e.target.value)} />
            </Field>
          </div>
          <button className={`${buttonClass} mt-5 w-full`} disabled={saving} onClick={saveMark}><Save size={16} /> Save mark</button>
        </Modal>
      )}
    </div>
  );
}

export default function AcademicsPage() {
  return (
    <div className="acad-ui">
      <Academics />
    </div>
  );
}
