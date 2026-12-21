import { useCallback, useEffect, useMemo, useState } from "react";

import {
  GraduationCap,
  BookOpen,
  ClipboardList,
  Upload,
  Download,
  RefreshCw,
  Plus,
  Save,
  Search,
  Printer,
  Award
} from "lucide-react";

import { supabase, SCHOOL_ID } from "../lib/supabase";
import { readTable, downloadCSV } from "../lib/csv";
import { useAuth } from "../auth/AuthContext";

const SCHOOL_NAME = "St. Peters Ngonyi Senior Hybrid School";

const norm = value =>
  String(value || "").toLowerCase().trim().replace(/\s+/g, " ");

export default function Academics() {
  const { role, student } = useAuth();

  // A linked student record always takes priority over a staff membership.
  const isStudent = Boolean(student) || role === "student";

  const canEdit =
    !isStudent && ["admin", "teacher"].includes(role);

  const [tab, setTab] = useState("marks");

  const [classes, setClasses] = useState([]);
  const [students, setStudents] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [exams, setExams] = useState([]);
  const [marks, setMarks] = useState([]);

  const [classId, setClassId] = useState("");
  const [subjectId, setSubjectId] = useState("");
  const [examId, setExamId] = useState("");

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [search, setSearch] = useState("");

  const [showSubjectForm, setShowSubjectForm] = useState(false);
  const [showExamForm, setShowExamForm] = useState(false);

  const [subjectName, setSubjectName] = useState("");
  const [subjectCode, setSubjectCode] = useState("");

  const [examForm, setExamForm] = useState({
    name: "",
    term: "Term 1",
    year: new Date().getFullYear(),
    max_marks: 100
  });

  const [scores, setScores] = useState({});

  const [csvFile, setCsvFile] = useState(null);
  const [csvRecords, setCsvRecords] = useState([]);
  const [csvProblem, setCsvProblem] = useState("");

  const selectedClass = classes.find(c => c.id === classId);
  const selectedExam = exams.find(e => e.id === examId);

  // ------------------------------------------------
  // LOAD DATA
  // ------------------------------------------------

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      // STUDENT: retrieve only their own marks.
      if (isStudent) {
        if (!student?.id) {
          setMarks([]);
          setExams([]);
          setSubjects([]);
          setClasses([]);
          setStudents([]);

          setError(
            "Your student account is not linked to a student record. Contact the school administrator."
          );

          return;
        }

        const { data: ownMarks, error: marksError } = await supabase
          .from("marks")
          .select("id, school_id, exam_id, subject_id, student_id, score")
          .eq("school_id", SCHOOL_ID)
          .eq("student_id", student.id);

        if (marksError) throw marksError;

        const studentMarks = ownMarks || [];

        setMarks(studentMarks);

        // Never load the school's student list or class list for students.
        setClasses([]);
        setStudents([]);

        const examIds = [
          ...new Set(
            studentMarks.map(m => m.exam_id).filter(Boolean)
          )
        ];

        const subjectIds = [
          ...new Set(
            studentMarks.map(m => m.subject_id).filter(Boolean)
          )
        ];

        if (examIds.length > 0) {
          const { data, error } = await supabase
            .from("exams")
            .select("id, name, term, year, max_marks")
            .eq("school_id", SCHOOL_ID)
            .in("id", examIds);

          if (error) throw error;

          setExams(data || []);
        } else {
          setExams([]);
        }

        if (subjectIds.length > 0) {
          const { data, error } = await supabase
            .from("subjects")
            .select("id, name, code")
            .eq("school_id", SCHOOL_ID)
            .in("id", subjectIds);

          if (error) throw error;

          setSubjects(data || []);
        } else {
          setSubjects([]);
        }

        return;
      }

      // STAFF: load school academic data.
      const results = await Promise.all([
        supabase
          .from("classes")
          .select("*")
          .eq("school_id", SCHOOL_ID)
          .order("class_name"),

        supabase
          .from("students")
          .select("id, admission_number, full_name, class_id, status")
          .eq("school_id", SCHOOL_ID)
          .order("full_name"),

        supabase
          .from("subjects")
          .select("*")
          .eq("school_id", SCHOOL_ID)
          .order("name"),

        supabase
          .from("exams")
          .select("*")
          .eq("school_id", SCHOOL_ID)
          .order("created_at", { ascending: false })
      ]);

      const errors = results.filter(r => r.error);

      if (errors.length) {
        throw new Error(
          errors.map(r => r.error.message).join(" | ")
        );
      }

      setClasses(results[0].data || []);
      setStudents(results[1].data || []);
      setSubjects(results[2].data || []);
      setExams(results[3].data || []);

    } catch (err) {
      setError(err.message || "Unable to load academic records.");
    } finally {
      setLoading(false);
    }
  }, [isStudent, student?.id]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // ------------------------------------------------
  // STUDENT RESULTS
  // ------------------------------------------------

  const studentResults = useMemo(() => {
    if (!isStudent) return [];

    return marks
      .filter(mark => mark.student_id === student?.id)
      .map(mark => {
        const exam = exams.find(e => e.id === mark.exam_id);
        const subject = subjects.find(s => s.id === mark.subject_id);

        const maximum = Number(exam?.max_marks || 100);
        const score = Number(mark.score);

        return {
          ...mark,
          examName: exam?.name || "Examination",
          term: exam?.term || "",
          year: exam?.year || "",
          subjectName: subject?.name || "Subject",
          maximum,
          percentage: maximum > 0
            ? (score / maximum) * 100
            : 0
        };
      })
      .sort((a, b) => {
        if (Number(b.year) !== Number(a.year)) {
          return Number(b.year) - Number(a.year);
        }

        return String(a.term).localeCompare(String(b.term));
      });
  }, [isStudent, marks, exams, subjects, student?.id]);

  const averagePercentage = useMemo(() => {
    if (!studentResults.length) return 0;

    const total = studentResults.reduce(
      (sum, result) => sum + result.percentage,
      0
    );

    return total / studentResults.length;
  }, [studentResults]);

  const studentExamCount = useMemo(() => {
    return new Set(
      studentResults.map(result => result.exam_id)
    ).size;
  }, [studentResults]);

  const studentSubjectCount = useMemo(() => {
    return new Set(
      studentResults.map(result => result.subject_id)
    ).size;
  }, [studentResults]);

  // ------------------------------------------------
  // STAFF MARKS MANAGEMENT
  // ------------------------------------------------

  const classStudents = useMemo(() => {
    if (!canEdit) return [];

    return students.filter(s =>
      s.class_id === classId && s.status !== "inactive"
    );
  }, [students, classId, canEdit]);

  const filteredStudents = useMemo(() => {
    return classStudents.filter(s =>
      `${s.full_name} ${s.admission_number}`
        .toLowerCase()
        .includes(search.toLowerCase())
    );
  }, [classStudents, search]);

  const classLabel = c =>
    `${c.class_name}${c.stream ? " - " + c.stream : ""}`;

  async function loadMarks(exam, subject) {
    if (!canEdit) return;

    if (!exam || !subject) {
      setMarks([]);
      setScores({});
      return;
    }

    const { data, error } = await supabase
      .from("marks")
      .select("*")
      .eq("school_id", SCHOOL_ID)
      .eq("exam_id", exam)
      .eq("subject_id", subject);

    if (error) {
      setError(error.message);
      return;
    }

    setMarks(data || []);

    const scoreMap = {};

    (data || []).forEach(m => {
      scoreMap[m.student_id] = m.score;
    });

    setScores(scoreMap);
  }

  useEffect(() => {
    if (canEdit) {
      loadMarks(examId, subjectId);
    }
  }, [examId, subjectId, canEdit]);

  // ------------------------------------------------
  // SUBJECT REGISTRATION
  // ------------------------------------------------

  async function addSubject(e) {
    e.preventDefault();

    if (!canEdit) {
      setError("You are not authorised to register subjects.");
      return;
    }

    if (!subjectName.trim()) {
      setError("Enter a subject name.");
      return;
    }

    setSaving(true);
    setError("");
    setSuccess("");

    const { error } = await supabase
      .from("subjects")
      .insert({
        school_id: SCHOOL_ID,
        name: subjectName.trim(),
        code: subjectCode.trim() || null
      });

    setSaving(false);

    if (error) {
      setError(error.message);
      return;
    }

    setSubjectName("");
    setSubjectCode("");
    setShowSubjectForm(false);

    setSuccess("Subject registered successfully.");

    await loadData();
  }

  // ------------------------------------------------
  // EXAMINATION CREATION
  // ------------------------------------------------

  async function addExam(e) {
    e.preventDefault();

    if (!canEdit) {
      setError("You are not authorised to create examinations.");
      return;
    }

    if (!examForm.name.trim()) {
      setError("Enter an examination name.");
      return;
    }

    setSaving(true);
    setError("");
    setSuccess("");

    const { error } = await supabase
      .from("exams")
      .insert({
        school_id: SCHOOL_ID,
        name: examForm.name.trim(),
        term: examForm.term,
        year: Number(examForm.year),
        max_marks: Number(examForm.max_marks)
      });

    setSaving(false);

    if (error) {
      setError(error.message);
      return;
    }

    setExamForm({
      name: "",
      term: "Term 1",
      year: new Date().getFullYear(),
      max_marks: 100
    });

    setShowExamForm(false);
    setSuccess("Examination created successfully.");

    await loadData();
  }

  // ------------------------------------------------
  // SAVE MARKS
  // ------------------------------------------------

  async function saveMarks() {
    if (!canEdit) {
      setError("You are not authorised to edit marks.");
      return;
    }

    if (!examId || !subjectId || !classId) {
      setError("Select a class, examination and subject first.");
      return;
    }

    if (!selectedExam) return;

    setSaving(true);
    setError("");
    setSuccess("");

    const payload = Object.entries(scores)
      .filter(([studentId, score]) =>
        classStudents.some(s => s.id === studentId) &&
        score !== "" &&
        score !== null &&
        score !== undefined
      )
      .map(([studentId, score]) => ({
        school_id: SCHOOL_ID,
        exam_id: examId,
        subject_id: subjectId,
        student_id: studentId,
        score: Number(score)
      }));

    const invalid = payload.find(m =>
      !Number.isFinite(m.score) ||
      m.score < 0 ||
      m.score > Number(selectedExam.max_marks)
    );

    if (invalid) {
      setSaving(false);
      setError(
        `Marks must be between 0 and ${selectedExam.max_marks}.`
      );
      return;
    }

    if (!payload.length) {
      setSaving(false);
      setError("Enter at least one student's marks.");
      return;
    }

    const { error } = await supabase
      .from("marks")
      .upsert(payload, {
        onConflict: "exam_id,student_id,subject_id"
      });

    setSaving(false);

    if (error) {
      setError(error.message);
      return;
    }

    setSuccess(
      `${payload.length} student mark(s) saved successfully.`
    );

    await loadMarks(examId, subjectId);
  }

  // ------------------------------------------------
  // CSV IMPORT
  // ------------------------------------------------

  function handleCSV(event) {
    if (!canEdit) return;

    const file = event.target.files?.[0];

    setCsvFile(file || null);
    setCsvRecords([]);
    setCsvProblem("");

    if (!file) return;

    if (!file.name.toLowerCase().endsWith(".csv")) {
      setCsvProblem(
        "Please upload a CSV file. In Excel, use Save As → CSV."
      );
      return;
    }

    const reader = new FileReader();

    reader.onload = () => {
      if (!canEdit) return;

      const parsed = readTable(String(reader.result), {
        admission_number: [
          "admission",
          "admno",
          "admissionno",
          "admnumber",
          "regno"
        ],
        score: ["marks", "mark", "score", "points"]
      });

      if (parsed.empty) {
        setCsvProblem("The CSV file has no student records.");
        return;
      }

      const missing = ["admission_number", "score"]
        .filter(f => parsed.index[f] === undefined);

      if (missing.length) {
        setCsvProblem(
          `Missing columns: ${missing.join(", ")}`
        );
        return;
      }

      setCsvRecords(parsed.records);
    };

    reader.readAsText(file);
  }

  async function importMarks() {
    if (!canEdit) {
      setError("You are not authorised to import marks.");
      return;
    }

    if (!classId || !examId || !subjectId) {
      setError("Select the class, examination and subject first.");
      return;
    }

    if (!selectedExam) return;

    setSaving(true);
    setError("");
    setSuccess("");

    const byAdmission = new Map(
      classStudents.map(s => [
        norm(s.admission_number),
        s
      ])
    );

    const seen = new Set();
    const payload = [];
    const problems = [];

    csvRecords.forEach((r, index) => {
      const student = byAdmission.get(norm(r.admission_number));
      const score = Number(r.score);

      if (!student) {
        problems.push(
          `Row ${index + 2}: Student not found in selected class.`
        );
        return;
      }

      if (seen.has(student.id)) {
        problems.push(
          `Row ${index + 2}: Duplicate admission number.`
        );
        return;
      }

      if (
        r.score === "" ||
        !Number.isFinite(score) ||
        score < 0 ||
        score > Number(selectedExam.max_marks)
      ) {
        problems.push(`Row ${index + 2}: Invalid mark.`);
        return;
      }

      seen.add(student.id);

      payload.push({
        school_id: SCHOOL_ID,
        exam_id: examId,
        subject_id: subjectId,
        student_id: student.id,
        score
      });
    });

    if (!payload.length) {
      setSaving(false);
      setError(
        problems.join(" ") || "No valid marks found."
      );
      return;
    }

    const { error } = await supabase
      .from("marks")
      .upsert(payload, {
        onConflict: "exam_id,student_id,subject_id"
      });

    setSaving(false);

    if (error) {
      setError(error.message);
      return;
    }

    setCsvRecords([]);
    setCsvFile(null);

    setSuccess(
      `${payload.length} marks imported successfully.` +
      (problems.length
        ? ` ${problems.length} row(s) were rejected. ${problems.slice(0, 3).join(" ")}`
        : "")
    );

    await loadMarks(examId, subjectId);
  }

  // ------------------------------------------------
  // EXPORT AND PRINT
  // ------------------------------------------------

  function exportMarks() {
    if (!canEdit) return;

    const rows = [
      "admission_number,full_name,score,max_marks,percentage"
    ];

    classStudents.forEach(s => {
      const score = marks.find(m => m.student_id === s.id);

      if (score) {
        rows.push([
          s.admission_number,
          `"${s.full_name.replace(/"/g, '""')}"`,
          score.score,
          selectedExam?.max_marks || 100,
          (
            Number(score.score) /
            Number(selectedExam?.max_marks || 100) *
            100
          ).toFixed(2)
        ].join(","));
      }
    });

    downloadCSV("academic-marks.csv", rows.join("\n"));
  }

  function printResults() {
    if (!canEdit || !selectedExam || !selectedClass) return;

    const rows = classStudents.map((s, i) => {
      const mark = marks.find(m => m.student_id === s.id);
      const score = mark ? Number(mark.score) : null;

      return `<tr>
        <td>${i + 1}</td>
        <td>${s.admission_number}</td>
        <td>${s.full_name}</td>
        <td>${score === null ? "—" : score}</td>
        <td>${score === null ? "—" : (score / selectedExam.max_marks * 100).toFixed(1) + "%"}</td>
      </tr>`;
    }).join("");

    const win = window.open("", "_blank");

    if (!win) {
      setError("Allow pop-ups to print results.");
      return;
    }

    win.document.write(`
      <html>
      <head>
        <title>Academic Results</title>
        <style>
          body{font-family:Arial;padding:25px;color:#222}
          h1{text-align:center;color:#174f91}
          p{text-align:center}
          table{width:100%;border-collapse:collapse;margin-top:25px}
          th,td{border:1px solid #ccc;padding:9px;text-align:left}
          th{background:#174f91;color:white}
        </style>
      </head>
      <body>
        <h1>${SCHOOL_NAME}</h1>
        <p>ACADEMIC RESULTS</p>
        <p>${classLabel(selectedClass)} | ${selectedExam.name}</p>
        <p>${selectedExam.term} ${selectedExam.year} | ${subjects.find(s => s.id === subjectId)?.name || ""}</p>
        <table>
          <thead>
            <tr>
              <th>No.</th>
              <th>Admission</th>
              <th>Student</th>
              <th>Marks</th>
              <th>Percentage</th>
            </tr>
          </thead>
          <tbody>${rows}</tbody>
        </table>
        <script>window.onload=()=>window.print()</script>
      </body>
      </html>
    `);

    win.document.close();
  }

  // ------------------------------------------------
  // STUDENT DASHBOARD
  // ------------------------------------------------

  if (isStudent) {
    return (
      <div className="student-academics">

        <div className="welcome-row">
          <div>
            <p className="eyebrow">STUDENT ACADEMIC PORTAL</p>
            <h1>My Academic Results</h1>
            <p className="muted">
              View your personal examination performance.
            </p>
          </div>

          <span className="role-pill">STUDENT ACCESS</span>
        </div>

        <div className="welcome-card">
          <div>
            <span className="card-kicker">MY ACADEMIC PROFILE</span>
            <h2>{student?.full_name || "Student"}</h2>
            <p>
              Admission Number: {student?.admission_number || "Unavailable"}
            </p>
          </div>

          <div className="welcome-icon">
            <GraduationCap size={48} />
          </div>
        </div>

        {error && (
          <div className="error-message finance-alert">
            {error}
          </div>
        )}

        <div className="module-grid">

          <div className="module-card">
            <div className="module-icon">
              <ClipboardList />
            </div>
            <strong>{studentExamCount}</strong>
            <span>Examinations with results</span>
          </div>

          <div className="module-card">
            <div className="module-icon">
              <BookOpen />
            </div>
            <strong>{studentSubjectCount}</strong>
            <span>Subjects with results</span>
          </div>

          <div className="module-card">
            <div className="module-icon">
              <Award />
            </div>
            <strong>
              {studentResults.length
                ? `${averagePercentage.toFixed(1)}%`
                : "—"}
            </strong>
            <span>Average percentage</span>
          </div>

        </div>

        <section className="finance-panel">

          <div className="panel-heading">
            <div>
              <h2>My Examination Results</h2>
              <p>
                These results belong to your student account only.
              </p>
            </div>

            <button
              className="refresh-button"
              onClick={loadData}
              disabled={loading}
            >
              <RefreshCw size={15} />
              Refresh
            </button>
          </div>

          {loading ? (
            <div className="table-empty">
              Loading your academic results...
            </div>
          ) : studentResults.length === 0 ? (
            <div className="placeholder-card">
              <BookOpen size={35} />
              <h2>No results available yet</h2>
              <p>
                Your examination results will appear here once your teachers
                have entered your marks.
              </p>
            </div>
          ) : (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Examination</th>
                    <th>Term</th>
                    <th>Subject</th>
                    <th>Marks</th>
                    <th>Maximum</th>
                    <th>Percentage</th>
                  </tr>
                </thead>

                <tbody>
                  {studentResults.map(result => (
                    <tr key={result.id}>
                      <td>{result.examName}</td>
                      <td>{result.term} {result.year}</td>
                      <td>{result.subjectName}</td>
                      <td>{result.score}</td>
                      <td>{result.maximum}</td>
                      <td>
                        <strong>
                          {result.percentage.toFixed(1)}%
                        </strong>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

        </section>

        <div className="student-notice">
          <GraduationCap size={21} />
          <div>
            <strong>Academic information</strong>
            <p>
              If you notice an error in your marks, contact your subject
              teacher or school administrator. Students cannot modify
              academic records.
            </p>
          </div>
        </div>

        <footer>
          © {new Date().getFullYear()} {SCHOOL_NAME} · Student Academic Portal
        </footer>

      </div>
    );
  }

  // ------------------------------------------------
  // STAFF DASHBOARD
  // ------------------------------------------------

  return (
    <>
      <div className="welcome-row">
        <div>
          <p className="eyebrow">SCHOOL MANAGEMENT</p>
          <h1>Academics</h1>
          <p className="muted">
            Manage examinations, subjects, marks and student performance.
          </p>
        </div>

        <span className="role-pill">ACADEMIC RECORDS</span>
      </div>

      <div className="module-grid">

        <div className="module-card">
          <div className="module-icon">
            <GraduationCap />
          </div>
          <strong>{students.length}</strong>
          <span>Registered students</span>
        </div>

        <div className="module-card">
          <div className="module-icon">
            <BookOpen />
          </div>
          <strong>{subjects.length}</strong>
          <span>Subjects</span>
        </div>

        <div className="module-card">
          <div className="module-icon">
            <ClipboardList />
          </div>
          <strong>{exams.length}</strong>
          <span>Examinations</span>
        </div>

        <div className="module-card">
          <div className="module-icon">
            <GraduationCap />
          </div>
          <strong>{classes.length}</strong>
          <span>Classes</span>
        </div>

      </div>

      {canEdit ? (
        <>
          <div className="tab-row">

            <button
              className={`tab-button ${tab === "marks" ? "active" : ""}`}
              onClick={() => setTab("marks")}
            >
              Marks entry
            </button>

            <button
              className={`tab-button ${tab === "subjects" ? "active" : ""}`}
              onClick={() => setTab("subjects")}
            >
              Subjects
            </button>

            <button
              className={`tab-button ${tab === "exams" ? "active" : ""}`}
              onClick={() => setTab("exams")}
            >
              Examinations
            </button>

          </div>

          {error && (
            <div className="error-message finance-alert">
              {error}
            </div>
          )}

          {success && (
            <div className="success-message">
              {success}
            </div>
          )}

          {tab === "marks" && (
            <>
              <section className="finance-panel">

                <div className="panel-heading">
                  <div>
                    <h2>Marks management</h2>
                    <p>Select a class, examination and subject.</p>
                  </div>

                  <button
                    className="refresh-button"
                    onClick={loadData}
                    disabled={loading}
                  >
                    <RefreshCw size={15} /> Refresh
                  </button>
                </div>

                <div className="student-form">

                  <div className="field">
                    <label>Class *</label>

                    <select
                      value={classId}
                      onChange={e => setClassId(e.target.value)}
                    >
                      <option value="">Select class</option>

                      {classes.map(c => (
                        <option key={c.id} value={c.id}>
                          {classLabel(c)} ({c.curriculum})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="field">
                    <label>Examination *</label>

                    <select
                      value={examId}
                      onChange={e => setExamId(e.target.value)}
                    >
                      <option value="">Select examination</option>

                      {exams.map(e => (
                        <option key={e.id} value={e.id}>
                          {e.name} - {e.term} {e.year}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="field">
                    <label>Subject *</label>

                    <select
                      value={subjectId}
                      onChange={e => setSubjectId(e.target.value)}
                    >
                      <option value="">Select subject</option>

                      {subjects.map(s => (
                        <option key={s.id} value={s.id}>
                          {s.name}
                        </option>
                      ))}
                    </select>
                  </div>

                </div>

                {selectedExam && (
                  <p className="muted">
                    Maximum marks: {selectedExam.max_marks}
                  </p>
                )}

              </section>

              {classId && examId && subjectId && (
                <section className="finance-panel">

                  <div className="panel-heading">
                    <div>
                      <h2>Enter student marks</h2>
                      <p>
                        {classStudents.length} students in{" "}
                        {selectedClass ? classLabel(selectedClass) : ""}
                      </p>
                    </div>
                  </div>

                  <div className="student-toolbar">

                    <label className="student-search">
                      <Search size={16} />

                      <input
                        placeholder="Search student..."
                        value={search}
                        onChange={e => setSearch(e.target.value)}
                      />
                    </label>

                    <button
                      className="refresh-button"
                      onClick={() =>
                        downloadCSV(
                          "marks-template.csv",
                          "admission_number,score\nSPN/001/2027,75\nSPN/002/2027,82\n"
                        )
                      }
                    >
                      <Download size={15} /> CSV template
                    </button>

                    <button
                      className="refresh-button"
                      onClick={exportMarks}
                    >
                      <Download size={15} /> Export results
                    </button>

                    <button
                      className="refresh-button"
                      onClick={printResults}
                    >
                      <Printer size={15} /> Print
                    </button>

                  </div>

                  {loading ? (
                    <div className="table-empty">Loading...</div>
                  ) : filteredStudents.length === 0 ? (
                    <div className="table-empty">
                      No students found.
                    </div>
                  ) : (
                    <div className="table-wrap">

                      <table>
                        <thead>
                          <tr>
                            <th>No.</th>
                            <th>Admission number</th>
                            <th>Student name</th>
                            <th>Marks</th>
                            <th>Percentage</th>
                          </tr>
                        </thead>

                        <tbody>
                          {filteredStudents.map((s, i) => {
                            const value = scores[s.id] ?? "";

                            const percentage = value === ""
                              ? "—"
                              : `${(
                                  Number(value) /
                                  Number(selectedExam.max_marks) *
                                  100
                                ).toFixed(1)}%`;

                            return (
                              <tr key={s.id}>
                                <td>{i + 1}</td>
                                <td>{s.admission_number}</td>
                                <td>{s.full_name}</td>

                                <td>
                                  <input
                                    type="number"
                                    min="0"
                                    max={selectedExam.max_marks}
                                    step="0.01"
                                    value={value}
                                    onChange={e =>
                                      setScores(prev => ({
                                        ...prev,
                                        [s.id]: e.target.value
                                      }))
                                    }
                                    style={{ width: 90 }}
                                  />
                                </td>

                                <td>{percentage}</td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>

                    </div>
                  )}

                  <button
                    className="primary-button import-go"
                    disabled={saving || !classStudents.length}
                    onClick={saveMarks}
                  >
                    <Save size={16} />
                    {saving ? "Saving marks..." : "Save marks"}
                  </button>

                </section>
              )}

              <section className="finance-panel">

                <div className="panel-heading">
                  <div>
                    <h2>Import marks from Excel / CSV</h2>
                    <p>
                      Match students using their admission numbers.
                    </p>
                  </div>
                </div>

                <div className="import-bar">
                  <label className="file-drop">
                    <Upload size={18} />

                    <span>
                      {csvFile?.name || "Choose CSV file..."}
                    </span>

                    <input
                      type="file"
                      accept=".csv,text/csv"
                      onChange={handleCSV}
                    />
                  </label>
                </div>

                {csvProblem && (
                  <div className="error-message">
                    {csvProblem}
                  </div>
                )}

                {csvRecords.length > 0 && (
                  <>
                    <p className="muted">
                      {csvRecords.length} rows loaded.
                    </p>

                    <div className="table-wrap">
                      <table>
                        <thead>
                          <tr>
                            <th>Admission number</th>
                            <th>Marks</th>
                          </tr>
                        </thead>

                        <tbody>
                          {csvRecords.slice(0, 10).map((r, i) => (
                            <tr key={i}>
                              <td>{r.admission_number}</td>
                              <td>{r.score}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>

                    <button
                      className="primary-button import-go"
                      disabled={saving}
                      onClick={importMarks}
                    >
                      <Upload size={16} />
                      {saving ? "Importing..." : "Import marks"}
                    </button>
                  </>
                )}

              </section>
            </>
          )}

          {tab === "subjects" && (
            <section className="finance-panel">

              <div className="panel-heading">
                <div>
                  <h2>Subject management</h2>
                  <p>Manage the school's academic subjects.</p>
                </div>

                <button
                  className="primary-button"
                  onClick={() => setShowSubjectForm(!showSubjectForm)}
                >
                  <Plus size={16} /> Add subject
                </button>
              </div>

              {showSubjectForm && (
                <form className="student-form" onSubmit={addSubject}>

                  <div className="field">
                    <label>Subject name *</label>

                    <input
                      required
                      value={subjectName}
                      onChange={e => setSubjectName(e.target.value)}
                      placeholder="e.g. Biology"
                    />
                  </div>

                  <div className="field">
                    <label>Subject code</label>

                    <input
                      value={subjectCode}
                      onChange={e => setSubjectCode(e.target.value)}
                      placeholder="e.g. BIO"
                    />
                  </div>

                  <button
                    className="primary-button"
                    disabled={saving}
                  >
                    {saving ? "Saving..." : "Save subject"}
                  </button>

                </form>
              )}

              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Subject</th>
                      <th>Code</th>
                    </tr>
                  </thead>

                  <tbody>
                    {subjects.map(s => (
                      <tr key={s.id}>
                        <td>{s.name}</td>
                        <td>{s.code || "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

            </section>
          )}

          {tab === "exams" && (
            <section className="finance-panel">

              <div className="panel-heading">
                <div>
                  <h2>Examination management</h2>
                  <p>Create examinations and assessment periods.</p>
                </div>

                <button
                  className="primary-button"
                  onClick={() => setShowExamForm(!showExamForm)}
                >
                  <Plus size={16} /> Create examination
                </button>
              </div>

              {showExamForm && (
                <form className="student-form" onSubmit={addExam}>

                  <div className="field">
                    <label>Examination name *</label>

                    <input
                      required
                      value={examForm.name}
                      onChange={e =>
                        setExamForm({
                          ...examForm,
                          name: e.target.value
                        })
                      }
                      placeholder="e.g. End Term Examination"
                    />
                  </div>

                  <div className="field">
                    <label>Term</label>

                    <select
                      value={examForm.term}
                      onChange={e =>
                        setExamForm({
                          ...examForm,
                          term: e.target.value
                        })
                      }
                    >
                      <option>Term 1</option>
                      <option>Term 2</option>
                      <option>Term 3</option>
                    </select>
                  </div>

                  <div className="field">
                    <label>Year</label>

                    <input
                      type="number"
                      required
                      value={examForm.year}
                      onChange={e =>
                        setExamForm({
                          ...examForm,
                          year: e.target.value
                        })
                      }
                    />
                  </div>

                  <div className="field">
                    <label>Maximum marks</label>

                    <input
                      type="number"
                      required
                      min="1"
                      value={examForm.max_marks}
                      onChange={e =>
                        setExamForm({
                          ...examForm,
                          max_marks: e.target.value
                        })
                      }
                    />
                  </div>

                  <button
                    className="primary-button"
                    disabled={saving}
                  >
                    {saving ? "Creating..." : "Create examination"}
                  </button>

                </form>
              )}

              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Examination</th>
                      <th>Term</th>
                      <th>Year</th>
                      <th>Maximum marks</th>
                    </tr>
                  </thead>

                  <tbody>
                    {exams.map(e => (
                      <tr key={e.id}>
                        <td>{e.name}</td>
                        <td>{e.term}</td>
                        <td>{e.year}</td>
                        <td>{e.max_marks}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

            </section>
          )}
        </>
      ) : (
        <section className="finance-panel">
          <h2>Access restricted</h2>
          <p>
            Your account does not have permission to manage academic records.
            Contact the school administrator if you believe this is an error.
          </p>
        </section>
      )}

      <footer>
        © {new Date().getFullYear()} {SCHOOL_NAME} · Academic Management
      </footer>
    </>
  );
}
