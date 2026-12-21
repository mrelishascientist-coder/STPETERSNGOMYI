import { useEffect, useMemo, useState } from "react";
import {
  Printer,
  RefreshCw,
  Search,
  FileText,
  Save,
  GraduationCap,
  Award
} from "lucide-react";

import { supabase, SCHOOL_ID } from "../lib/supabase";
import { useAuth } from "../auth/AuthContext";

const SCHOOL_NAME = "St. Peters Ngonyi Senior Hybrid School";

function grade844(mark) {
  if (mark >= 80) return "A";
  if (mark >= 75) return "A-";
  if (mark >= 70) return "B+";
  if (mark >= 65) return "B";
  if (mark >= 60) return "B-";
  if (mark >= 55) return "C+";
  if (mark >= 50) return "C";
  if (mark >= 45) return "C-";
  if (mark >= 40) return "D+";
  if (mark >= 35) return "D";
  if (mark >= 30) return "D-";
  return "E";
}

function gradeCBC(mark) {
  if (mark >= 80) return "EE";
  if (mark >= 60) return "ME";
  if (mark >= 40) return "AE";
  return "BE";
}

function gradeDescription(grade, curriculum) {
  if (curriculum === "CBC") {
    return {
      EE: "Exceeding Expectations",
      ME: "Meeting Expectations",
      AE: "Approaching Expectations",
      BE: "Below Expectations"
    }[grade] || "";
  }

  return "";
}

export default function ReportCards() {
  const { role, student } = useAuth();

  const canEdit =
    !student && ["admin", "teacher"].includes(role);

  const [classes, setClasses] = useState([]);
  const [students, setStudents] = useState([]);
  const [exams, setExams] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [marks, setMarks] = useState([]);

  const [classId, setClassId] = useState("");
  const [examId, setExamId] = useState("");
  const [studentId, setStudentId] = useState("");

  const [comments, setComments] = useState({
    class_teacher_comment: "",
    principal_comment: ""
  });

  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const selectedClass = classes.find(c => c.id === classId);
  const selectedExam = exams.find(e => e.id === examId);

  const curriculum = String(
    selectedClass?.curriculum || ""
  ).toUpperCase();

  const isCBC = curriculum.includes("CBC");

  const classStudents = useMemo(() => {
    return students.filter(s =>
      s.class_id === classId &&
      s.status !== "inactive"
    );
  }, [students, classId]);

  const selectedStudent = students.find(
    s => s.id === studentId
  );

  const studentMarks = useMemo(() => {
    if (!studentId || !examId) return [];

    return marks
      .filter(m =>
        m.student_id === studentId &&
        m.exam_id === examId
      )
      .map(m => {
        const subject = subjects.find(
          s => s.id === m.subject_id
        );

        const maximum = Number(
          selectedExam?.max_marks || 100
        );

        const score = Number(m.score);

        const percentage = maximum > 0
          ? score / maximum * 100
          : 0;

        const grade = isCBC
          ? gradeCBC(percentage)
          : grade844(percentage);

        return {
          ...m,
          subjectName: subject?.name || "Unknown subject",
          maximum,
          percentage,
          grade,
          description: gradeDescription(grade, "CBC")
        };
      })
      .sort((a, b) =>
        a.subjectName.localeCompare(b.subjectName)
      );
  }, [
    marks,
    subjects,
    studentId,
    examId,
    selectedExam,
    isCBC
  ]);

  const totalMarks = studentMarks.reduce(
    (sum, m) => sum + Number(m.score),
    0
  );

  const totalMaximum = studentMarks.reduce(
    (sum, m) => sum + Number(m.maximum),
    0
  );

  const average = totalMaximum > 0
    ? totalMarks / totalMaximum * 100
    : 0;

  const ranking = useMemo(() => {
    if (!studentId || !examId) return [];

    return classStudents.map(s => {
      const studentScores = marks.filter(
        m => m.student_id === s.id &&
             m.exam_id === examId
      );

      const total = studentScores.reduce(
        (sum, m) => sum + Number(m.score),
        0
      );

      const maximum = studentScores.reduce(
        (sum, m) =>
          sum + Number(selectedExam?.max_marks || 100),
        0
      );

      return {
        student_id: s.id,
        total,
        percentage: maximum > 0
          ? total / maximum * 100
          : 0,
        count: studentScores.length
      };
    })
      .filter(s => s.count > 0)
      .sort((a, b) => b.percentage - a.percentage);
  }, [
    classStudents,
    marks,
    examId,
    studentId,
    selectedExam
  ]);

  const position = ranking.findIndex(
    r => r.student_id === studentId
  ) + 1;

  const filteredStudents = classStudents.filter(s =>
    `${s.full_name} ${s.admission_number}`
      .toLowerCase()
      .includes(search.toLowerCase())
  );

  async function loadInitialData() {
    if (!canEdit) return;

    setLoading(true);
    setError("");

    try {
      const results = await Promise.all([
        supabase
          .from("classes")
          .select("*")
          .eq("school_id", SCHOOL_ID)
          .order("class_name"),

        supabase
          .from("students")
          .select("id,full_name,admission_number,class_id,status")
          .eq("school_id", SCHOOL_ID)
          .order("full_name"),

        supabase
          .from("exams")
          .select("*")
          .eq("school_id", SCHOOL_ID)
          .order("created_at", { ascending: false }),

        supabase
          .from("subjects")
          .select("*")
          .eq("school_id", SCHOOL_ID)
          .order("name")
      ]);

      for (const result of results) {
        if (result.error) throw result.error;
      }

      setClasses(results[0].data || []);
      setStudents(results[1].data || []);
      setExams(results[2].data || []);
      setSubjects(results[3].data || []);

    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function loadExaminationMarks() {
    if (!classId || !examId) {
      setMarks([]);
      return;
    }

    setLoading(true);
    setError("");

    try {
      const { data, error } = await supabase
        .from("marks")
        .select("*")
        .eq("school_id", SCHOOL_ID)
        .eq("exam_id", examId);

      if (error) throw error;

      const studentIds = new Set(
        classStudents.map(s => s.id)
      );

      setMarks(
        (data || []).filter(m =>
          studentIds.has(m.student_id)
        )
      );

    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function loadComments() {
    if (!studentId || !examId) return;

    const { data, error } = await supabase
      .from("report_comments")
      .select("*")
      .eq("school_id", SCHOOL_ID)
      .eq("student_id", studentId)
      .eq("exam_id", examId)
      .maybeSingle();

    if (error) {
      setError(error.message);
      return;
    }

    setComments({
      class_teacher_comment:
        data?.class_teacher_comment || "",
      principal_comment:
        data?.principal_comment || ""
    });
  }

  async function saveComments() {
    if (!canEdit || !studentId || !examId) return;

    setSaving(true);
    setError("");
    setSuccess("");

    const { error } = await supabase
      .from("report_comments")
      .upsert({
        school_id: SCHOOL_ID,
        student_id: studentId,
        exam_id: examId,
        class_teacher_comment:
          comments.class_teacher_comment,
        principal_comment:
          comments.principal_comment
      }, {
        onConflict: "student_id,exam_id"
      });

    setSaving(false);

    if (error) {
      setError(error.message);
      return;
    }

    setSuccess("Report comments saved successfully.");
  }

  useEffect(() => {
    loadInitialData();
  }, []);

  useEffect(() => {
    setStudentId("");
    setMarks([]);
  }, [classId]);

  useEffect(() => {
    loadExaminationMarks();
  }, [classId, examId]);

  useEffect(() => {
    loadComments();
  }, [studentId, examId]);

  function printReport() {
    if (!selectedStudent || !selectedExam) {
      setError("Select a student and examination first.");
      return;
    }

    if (!studentMarks.length) {
      setError("This student has no marks for this examination.");
      return;
    }

    const rows = studentMarks.map(m => `
      <tr>
        <td>${m.subjectName}</td>
        <td>${m.score}</td>
        <td>${m.maximum}</td>
        <td>${m.percentage.toFixed(1)}%</td>
        <td>${m.grade}</td>
        <td>${isCBC ? m.description : ""}</td>
      </tr>
    `).join("");

    const win = window.open("", "_blank");

    if (!win) {
      setError("Allow pop-ups to print the report card.");
      return;
    }

    win.document.write(`
      <!DOCTYPE html>
      <html>
      <head>
        <title>Student Report Card</title>

        <style>
          @page {
            size: A4;
            margin: 15mm;
          }

          body {
            font-family: Arial, sans-serif;
            color: #222;
            font-size: 12px;
          }

          h1, h2, h3 {
            text-align: center;
          }

          h1 {
            color: #174f91;
            margin-bottom: 5px;
          }

          .subtitle {
            text-align: center;
            margin-bottom: 25px;
          }

          .details {
            display: grid;
            grid-template-columns: 1fr 1fr;
            gap: 10px;
            margin: 20px 0;
            border: 1px solid #ccc;
            padding: 12px;
          }

          table {
            width: 100%;
            border-collapse: collapse;
            margin-top: 20px;
          }

          th, td {
            border: 1px solid #aaa;
            padding: 9px;
            text-align: left;
          }

          th {
            background: #174f91;
            color: white;
          }

          .summary {
            margin-top: 20px;
            padding: 12px;
            border: 1px solid #ccc;
          }

          .comments {
            margin-top: 25px;
            line-height: 1.7;
          }

          .signatures {
            display: flex;
            justify-content: space-between;
            margin-top: 65px;
          }

          .signature {
            width: 40%;
            border-top: 1px solid #222;
            padding-top: 8px;
          }

          footer {
            text-align: center;
            margin-top: 40px;
            font-size: 10px;
          }
        </style>
      </head>

      <body>

        <h1>${SCHOOL_NAME}</h1>

        <div class="subtitle">
          STUDENT ACADEMIC REPORT CARD
        </div>

        <div class="details">
          <div>
            <strong>Student:</strong>
            ${selectedStudent.full_name}
          </div>

          <div>
            <strong>Admission:</strong>
            ${selectedStudent.admission_number}
          </div>

          <div>
            <strong>Class:</strong>
            ${selectedClass?.class_name || ""}
          </div>

          <div>
            <strong>Curriculum:</strong>
            ${curriculum}
          </div>

          <div>
            <strong>Examination:</strong>
            ${selectedExam.name}
          </div>

          <div>
            <strong>Period:</strong>
            ${selectedExam.term} ${selectedExam.year}
          </div>
        </div>

        <h3>SUBJECT PERFORMANCE</h3>

        <table>
          <thead>
            <tr>
              <th>Subject</th>
              <th>Marks</th>
              <th>Maximum</th>
              <th>Percentage</th>
              <th>Grade</th>
              ${isCBC ? "<th>Achievement</th>" : ""}
            </tr>
          </thead>

          <tbody>
            ${rows}
          </tbody>
        </table>

        <div class="summary">
          <p>
            <strong>Total Marks:</strong>
            ${totalMarks.toFixed(1)} / ${totalMaximum.toFixed(1)}
          </p>

          <p>
            <strong>Average:</strong>
            ${average.toFixed(1)}%
          </p>

          <p>
            <strong>Class Position:</strong>
            ${position || "Not available"} / ${ranking.length}
          </p>

          <p>
            <strong>Overall Grade:</strong>
            ${isCBC ? gradeCBC(average) : grade844(average)}
          </p>
        </div>

        <div class="comments">
          <p>
            <strong>Class Teacher's Comments:</strong><br>
            ${comments.class_teacher_comment || " "}
          </p>

          <p>
            <strong>Principal's Remarks:</strong><br>
            ${comments.principal_comment || " "}
          </p>
        </div>

        <div class="signatures">
          <div class="signature">
            Class Teacher's Signature
          </div>

          <div class="signature">
            Principal's Signature
          </div>
        </div>

        <footer>
          ${SCHOOL_NAME} · Academic Report
        </footer>

        <script>
          window.onload = () => window.print();
        </script>

      </body>
      </html>
    `);

    win.document.close();
  }

  if (!canEdit) {
    return (
      <section className="finance-panel">
        <h2>Access restricted</h2>
        <p>
          Report card management is available to authorised school staff.
        </p>
      </section>
    );
  }

  return (
    <div>

      <div className="welcome-row">
        <div>
          <p className="eyebrow">ACADEMIC MANAGEMENT</p>
          <h1>Report Cards</h1>
          <p className="muted">
            Generate individual student performance reports.
          </p>
        </div>

        <span className="role-pill">REPORT GENERATOR</span>
      </div>

      <div className="module-grid">

        <div className="module-card">
          <GraduationCap />
          <strong>{students.length}</strong>
          <span>Registered students</span>
        </div>

        <div className="module-card">
          <FileText />
          <strong>{exams.length}</strong>
          <span>Examinations</span>
        </div>

        <div className="module-card">
          <Award />
          <strong>{subjects.length}</strong>
          <span>Available subjects</span>
        </div>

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

      <section className="finance-panel">

        <div className="panel-heading">
          <div>
            <h2>Report selection</h2>
            <p>Select the examination and student.</p>
          </div>

          <button
            className="refresh-button"
            onClick={loadInitialData}
            disabled={loading}
          >
            <RefreshCw size={15} />
            Refresh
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
                  {c.class_name} {c.stream || ""}
                  ({c.curriculum})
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
            <label>Student *</label>

            <select
              value={studentId}
              onChange={e => setStudentId(e.target.value)}
              disabled={!classId}
            >
              <option value="">Select student</option>

              {filteredStudents.map(s => (
                <option key={s.id} value={s.id}>
                  {s.full_name} ({s.admission_number})
                </option>
              ))}
            </select>
          </div>

        </div>

        <label className="student-search">
          <Search size={16} />

          <input
            placeholder="Search students..."
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
        </label>

      </section>

      {studentId && examId && (
        <>
          <section className="finance-panel">

            <div className="panel-heading">
              <div>
                <h2>Student performance</h2>
                <p>
                  {selectedStudent?.full_name}
                </p>
              </div>

              <button
                className="primary-button"
                onClick={printReport}
                disabled={!studentMarks.length}
              >
                <Printer size={16} />
                Print report card
              </button>
            </div>

            {loading ? (
              <div className="table-empty">
                Loading marks...
              </div>
            ) : studentMarks.length === 0 ? (
              <div className="placeholder-card">
                <FileText size={35} />
                <h2>No marks available</h2>
                <p>
                  No examination marks have been recorded for this student.
                </p>
              </div>
            ) : (
              <>
                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>Subject</th>
                        <th>Marks</th>
                        <th>Maximum</th>
                        <th>Percentage</th>
                        <th>Grade</th>
                        {isCBC && <th>Achievement</th>}
                      </tr>
                    </thead>

                    <tbody>
                      {studentMarks.map(m => (
                        <tr key={m.id}>
                          <td>{m.subjectName}</td>
                          <td>{m.score}</td>
                          <td>{m.maximum}</td>
                          <td>
                            {m.percentage.toFixed(1)}%
                          </td>
                          <td>
                            <strong>{m.grade}</strong>
                          </td>
                          {isCBC && (
                            <td>{m.description}</td>
                          )}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="module-grid">
                  <div className="module-card">
                    <strong>{totalMarks.toFixed(1)}</strong>
                    <span>Total marks</span>
                  </div>

                  <div className="module-card">
                    <strong>{average.toFixed(1)}%</strong>
                    <span>Average</span>
                  </div>

                  <div className="module-card">
                    <strong>
                      {position || "—"} / {ranking.length}
                    </strong>
                    <span>Class position</span>
                  </div>

                  <div className="module-card">
                    <strong>
                      {isCBC
                        ? gradeCBC(average)
                        : grade844(average)}
                    </strong>
                    <span>Overall grade</span>
                  </div>
                </div>
              </>
            )}

          </section>

          <section className="finance-panel">

            <div className="panel-heading">
              <div>
                <h2>Teacher and principal comments</h2>
                <p>
                  Save comments to this student's report card.
                </p>
              </div>
            </div>

            <div className="field">
              <label>Class teacher's comments</label>

              <textarea
                rows="4"
                value={comments.class_teacher_comment}
                onChange={e =>
                  setComments(prev => ({
                    ...prev,
                    class_teacher_comment: e.target.value
                  }))
                }
                placeholder="Enter class teacher's comments..."
              />
            </div>

            <div className="field">
              <label>Principal's remarks</label>

              <textarea
                rows="4"
                value={comments.principal_comment}
                onChange={e =>
                  setComments(prev => ({
                    ...prev,
                    principal_comment: e.target.value
                  }))
                }
                placeholder="Enter principal's remarks..."
              />
            </div>

            <button
              className="primary-button"
              onClick={saveComments}
              disabled={saving}
            >
              <Save size={16} />
              {saving ? "Saving..." : "Save comments"}
            </button>

          </section>
        </>
      )}

    </div>
  );
}
