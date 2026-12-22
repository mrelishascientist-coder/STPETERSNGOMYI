import { fetchAll } from "../lib/fetchAll";
import { useEffect, useMemo, useState } from "react";
import {
  FileText,
  RefreshCw,
  Printer,
  Save,
  Search,
  GraduationCap
} from "lucide-react";

import { supabase, SCHOOL_ID } from "../lib/supabase";
import { useAuth } from "../auth/AuthContext";

const SCHOOL_NAME = "St. Peters Ngonyi Senior Hybrid School";

function getGrade(percentage, curriculum) {
  const isCBC = String(curriculum || "").toLowerCase().includes("cbc");

  if (isCBC) {
    if (percentage >= 80) return { grade: "EE", description: "Exceeding Expectations" };
    if (percentage >= 60) return { grade: "ME", description: "Meeting Expectations" };
    if (percentage >= 40) return { grade: "AE", description: "Approaching Expectations" };
    return { grade: "BE", description: "Below Expectations" };
  }

  if (percentage >= 80) return { grade: "A", description: "Excellent" };
  if (percentage >= 75) return { grade: "A-", description: "Very Good" };
  if (percentage >= 70) return { grade: "B+", description: "Very Good" };
  if (percentage >= 65) return { grade: "B", description: "Good" };
  if (percentage >= 60) return { grade: "B-", description: "Good" };
  if (percentage >= 55) return { grade: "C+", description: "Above Average" };
  if (percentage >= 50) return { grade: "C", description: "Average" };
  if (percentage >= 45) return { grade: "C-", description: "Below Average" };
  if (percentage >= 40) return { grade: "D+", description: "Fair" };
  if (percentage >= 35) return { grade: "D", description: "Weak" };
  if (percentage >= 30) return { grade: "D-", description: "Very Weak" };

  return { grade: "E", description: "Poor" };
}

function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  }[character]));
}

export default function ReportCards() {
  const { user, role, profile } = useAuth();

  const userRole = role || profile?.role || "";
  const canEdit = ["admin", "teacher"].includes(userRole);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");

  const [classes, setClasses] = useState([]);
  const [students, setStudents] = useState([]);
  const [exams, setExams] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [marks, setMarks] = useState([]);

  const [classId, setClassId] = useState("");
  const [examId, setExamId] = useState("");
  const [studentId, setStudentId] = useState("");
  const [search, setSearch] = useState("");

  const [classTeacherComment, setClassTeacherComment] = useState("");
  const [principalComment, setPrincipalComment] = useState("");

  const notify = (text) => {
    setMessage(text);
    setTimeout(() => setMessage(""), 4000);
  };

  async function loadData() {
    setLoading(true);

    try {
      const [
        classesResult,
        studentsResult,
        examsResult,
        subjectsResult
      ] = await Promise.all([
        supabase
          .from("classes")
          .select("*")
          .eq("school_id", SCHOOL_ID)
          .order("class_name"),

        supabase
          .from("students")
          .select("*")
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

      if (classesResult.error) throw classesResult.error;
      if (studentsResult.error) throw studentsResult.error;
      if (examsResult.error) throw examsResult.error;
      if (subjectsResult.error) throw subjectsResult.error;

      setClasses(classesResult.data || []);
      setStudents(studentsResult.data || []);
      setExams(examsResult.data || []);
      setSubjects(subjectsResult.data || []);

      if (!classId && classesResult.data?.length) {
        setClassId(classesResult.data[0].id);
      }

      if (!examId && examsResult.data?.length) {
        setExamId(examsResult.data[0].id);
      }
    } catch (error) {
      console.error(error);
      notify(error.message || "Could not load report card data.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadData();
  }, []);

  useEffect(() => {
    async function loadMarks() {
      if (!examId) {
        setMarks([]);
        return;
      }

      const { data, error } = await fetchAll(() => supabase
        .from("marks")
        .select("*")
        .eq("school_id", SCHOOL_ID)
        .eq("exam_id", examId));

      if (error) {
        notify(error.message);
        return;
      }

      setMarks(data || []);
    }

    loadMarks();
  }, [examId]);

  const selectedClass = classes.find((item) => item.id === classId);
  const selectedExam = exams.find((item) => item.id === examId);

  const classStudents = useMemo(() => {
    return students.filter((student) => student.class_id === classId);
  }, [students, classId]);

  const filteredStudents = useMemo(() => {
    return classStudents.filter((student) => {
      const value = `${student.full_name} ${student.admission_number}`.toLowerCase();
      return value.includes(search.toLowerCase());
    });
  }, [classStudents, search]);

  const selectedStudent = students.find(
    (student) => student.id === studentId
  );

  const studentMarks = useMemo(() => {
    if (!studentId) return [];

    return marks
      .filter((mark) => mark.student_id === studentId)
      .map((mark) => {
        const subject = subjects.find(
          (item) => item.id === mark.subject_id
        );

        return {
          ...mark,
          subjectName: subject?.name || "Unknown subject",
          maximum: Number(selectedExam?.max_marks || 100)
        };
      })
      .sort((a, b) => a.subjectName.localeCompare(b.subjectName));
  }, [marks, studentId, subjects, selectedExam]);

  const totals = useMemo(() => {
    const totalScore = studentMarks.reduce(
      (sum, item) => sum + Number(item.score || 0),
      0
    );

    const totalMaximum = studentMarks.reduce(
      (sum, item) => sum + Number(item.maximum || 0),
      0
    );

    const average = totalMaximum
      ? (totalScore / totalMaximum) * 100
      : 0;

    return {
      totalScore,
      totalMaximum,
      average,
      ...getGrade(average, selectedClass?.curriculum)
    };
  }, [studentMarks, selectedClass]);

  const ranking = useMemo(() => {
    const results = classStudents.map((student) => {
      const studentSubjectMarks = marks.filter(
        (mark) => mark.student_id === student.id
      );

      const score = studentSubjectMarks.reduce(
        (sum, mark) => sum + Number(mark.score || 0),
        0
      );

      const maximum = studentSubjectMarks.length *
        Number(selectedExam?.max_marks || 100);

      const average = maximum ? (score / maximum) * 100 : 0;

      return {
        studentId: student.id,
        score,
        average,
        count: studentSubjectMarks.length
      };
    }).filter((item) => item.count > 0);

    results.sort((a, b) => b.average - a.average);

    return results.map((item, index) => ({
      ...item,
      position: index + 1
    }));
  }, [classStudents, marks, selectedExam]);

  const studentPosition = ranking.find(
    (item) => item.studentId === studentId
  );

  useEffect(() => {
    async function loadComments() {
      if (!studentId || !examId) {
        setClassTeacherComment("");
        setPrincipalComment("");
        return;
      }

      const { data, error } = await supabase
        .from("report_comments")
        .select("*")
        .eq("school_id", SCHOOL_ID)
        .eq("student_id", studentId)
        .eq("exam_id", examId)
        .maybeSingle();

      if (error) {
        notify(error.message);
        return;
      }

      setClassTeacherComment(data?.class_teacher_comment || "");
      setPrincipalComment(data?.principal_comment || "");
    }

    loadComments();
  }, [studentId, examId]);

  async function saveComments() {
    if (!studentId || !examId) {
      notify("Select a student and examination first.");
      return;
    }

    if (!canEdit) {
      notify("You do not have permission to edit comments.");
      return;
    }

    setSaving(true);

    try {
      const { error } = await supabase
        .from("report_comments")
        .upsert({
          school_id: SCHOOL_ID,
          student_id: studentId,
          exam_id: examId,
          class_teacher_comment: classTeacherComment,
          principal_comment: principalComment,
          created_by: user?.id
        }, {
          onConflict: "student_id,exam_id"
        });

      if (error) throw error;

      notify("Report card comments saved successfully.");
    } catch (error) {
      notify(error.message || "Could not save comments.");
    } finally {
      setSaving(false);
    }
  }

  function printReport() {
    if (!selectedStudent || !selectedExam || !studentMarks.length) {
      notify("Select a student with examination marks before printing.");
      return;
    }

    const subjectRows = studentMarks.map((item) => {
      const percentage = item.maximum
        ? (Number(item.score) / item.maximum) * 100
        : 0;

      const grade = getGrade(
        percentage,
        selectedClass?.curriculum
      );

      return `
        <tr>
          <td>${escapeHTML(item.subjectName)}</td>
          <td>${item.score}</td>
          <td>${item.maximum}</td>
          <td>${percentage.toFixed(1)}%</td>
          <td>${grade.grade}</td>
          <td>${escapeHTML(grade.description)}</td>
        </tr>
      `;
    }).join("");

    const printWindow = window.open("", "_blank");

    if (!printWindow) {
      notify("Allow pop-ups in your browser to print report cards.");
      return;
    }

    printWindow.document.write(`
      <!DOCTYPE html>
      <html>
      <head>
        <title>Student Report Card</title>
        <style>
          body {
            font-family: Arial, sans-serif;
            margin: 35px;
            color: #222;
          }
          h1, h2, p {
            text-align: center;
          }
          h1 {
            margin-bottom: 5px;
          }
          .details {
            margin: 25px 0;
            line-height: 1.9;
          }
          table {
            width: 100%;
            border-collapse: collapse;
            margin-top: 20px;
          }
          th, td {
            border: 1px solid #444;
            padding: 9px;
            text-align: left;
          }
          th {
            background: #eee;
          }
          .summary {
            margin-top: 25px;
            line-height: 2;
          }
          .comments {
            margin-top: 35px;
            line-height: 2;
          }
          .signatures {
            display: flex;
            justify-content: space-between;
            margin-top: 70px;
          }
          @media print {
            body { margin: 15mm; }
          }
        </style>
      </head>
      <body>
        <h1>${escapeHTML(SCHOOL_NAME)}</h1>
        <h2>STUDENT ACADEMIC REPORT CARD</h2>
        <p>${escapeHTML(selectedExam.name)} - ${escapeHTML(selectedExam.term)} ${selectedExam.year}</p>

        <div class="details">
          <strong>Student:</strong> ${escapeHTML(selectedStudent.full_name)}<br>
          <strong>Admission Number:</strong> ${escapeHTML(selectedStudent.admission_number)}<br>
          <strong>Class:</strong> ${escapeHTML(selectedClass?.class_name)}<br>
          <strong>Curriculum:</strong> ${escapeHTML(selectedClass?.curriculum)}
        </div>

        <table>
          <thead>
            <tr>
              <th>Subject</th>
              <th>Score</th>
              <th>Maximum</th>
              <th>Percentage</th>
              <th>Grade</th>
              <th>Remarks</th>
            </tr>
          </thead>
          <tbody>
            ${subjectRows}
          </tbody>
        </table>

        <div class="summary">
          <strong>Total Marks:</strong> ${totals.totalScore} / ${totals.totalMaximum}<br>
          <strong>Average:</strong> ${totals.average.toFixed(2)}%<br>
          <strong>Overall Grade:</strong> ${totals.grade} - ${escapeHTML(totals.description)}<br>
          <strong>Class Position:</strong> ${studentPosition?.position || "Not available"}
        </div>

        <div class="comments">
          <strong>Class Teacher's Comment:</strong><br>
          ${escapeHTML(classTeacherComment || "No comment provided.")}
          <br><br>
          <strong>Principal's Comment:</strong><br>
          ${escapeHTML(principalComment || "No comment provided.")}
        </div>

        <div class="signatures">
          <div>________________________<br>Class Teacher</div>
          <div>________________________<br>Principal</div>
          <div>________________________<br>Parent/Guardian</div>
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

  if (!canEdit) {
    return (
      <div className="rounded-xl border bg-white p-6">
        <p>You do not have permission to manage report cards.</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold flex items-center gap-2">
            <GraduationCap />
            Report Card Generator
          </h2>
          <p className="text-gray-500">
            Generate, review and print student academic reports.
          </p>
        </div>

        <button
          onClick={loadData}
          className="border rounded-lg px-4 py-2 flex items-center gap-2"
        >
          <RefreshCw size={17} />
          Refresh
        </button>
      </div>

      {message && (
        <div className="bg-blue-50 text-blue-800 rounded-lg p-3">
          {message}
        </div>
      )}

      {loading ? (
        <div className="p-6 text-gray-500">Loading report card records...</div>
      ) : (
        <>
          <div className="bg-white border rounded-xl p-5 grid grid-cols-1 md:grid-cols-3 gap-4">

            <div>
              <label className="block text-sm font-medium mb-2">
                Select Class
              </label>

              <select
                value={classId}
                onChange={(e) => {
                  setClassId(e.target.value);
                  setStudentId("");
                }}
                className="w-full border rounded-lg p-3"
              >
                <option value="">Select class</option>
                {classes.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.class_name} {item.stream || ""}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium mb-2">
                Select Examination
              </label>

              <select
                value={examId}
                onChange={(e) => setExamId(e.target.value)}
                className="w-full border rounded-lg p-3"
              >
                <option value="">Select examination</option>
                {exams.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name} - {item.term} {item.year}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium mb-2">
                Search Student
              </label>

              <div className="relative">
                <Search
                  size={18}
                  className="absolute left-3 top-3.5 text-gray-400"
                />

                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Name or admission number"
                  className="w-full border rounded-lg p-3 pl-10"
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">

            <div className="md:col-span-1 bg-white border rounded-xl p-5">
              <h3 className="font-semibold mb-4">
                Students ({filteredStudents.length})
              </h3>

              <div className="space-y-2 max-h-[500px] overflow-y-auto">
                {filteredStudents.map((student) => (
                  <button
                    key={student.id}
                    onClick={() => setStudentId(student.id)}
                    className={`w-full text-left rounded-lg border p-3 ${
                      studentId === student.id
                        ? "border-blue-600 bg-blue-50"
                        : "hover:bg-gray-50"
                    }`}
                  >
                    <p className="font-medium">{student.full_name}</p>
                    <p className="text-xs text-gray-500">
                      {student.admission_number}
                    </p>
                  </button>
                ))}

                {filteredStudents.length === 0 && (
                  <p className="text-gray-500 text-sm">
                    No students found in this class.
                  </p>
                )}
              </div>
            </div>

            <div className="md:col-span-2 space-y-5">

              {!selectedStudent ? (
                <div className="bg-white border rounded-xl p-10 text-center">
                  <FileText
                    size={45}
                    className="mx-auto text-gray-400 mb-3"
                  />
                  <h3 className="font-semibold text-lg">
                    Select a Student
                  </h3>
                  <p className="text-gray-500">
                    Choose a student to generate their report card.
                  </p>
                </div>
              ) : (
                <>
                  <div className="bg-white border rounded-xl p-5">

                    <div className="flex flex-wrap justify-between items-start gap-3">
                      <div>
                        <h3 className="text-xl font-bold">
                          {selectedStudent.full_name}
                        </h3>

                        <p className="text-gray-500">
                          {selectedStudent.admission_number}
                        </p>

                        <p className="text-sm text-gray-500 mt-1">
                          {selectedClass?.class_name} • {selectedExam?.name}
                        </p>
                      </div>

                      <button
                        onClick={printReport}
                        className="bg-blue-600 text-white rounded-lg px-4 py-2 flex items-center gap-2"
                      >
                        <Printer size={17} />
                        Print Report
                      </button>
                    </div>

                    <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mt-6">

                      <div className="bg-gray-50 rounded-lg p-3">
                        <p className="text-xs text-gray-500">Total Marks</p>
                        <p className="text-xl font-bold">
                          {totals.totalScore}/{totals.totalMaximum}
                        </p>
                      </div>

                      <div className="bg-gray-50 rounded-lg p-3">
                        <p className="text-xs text-gray-500">Average</p>
                        <p className="text-xl font-bold">
                          {totals.average.toFixed(1)}%
                        </p>
                      </div>

                      <div className="bg-gray-50 rounded-lg p-3">
                        <p className="text-xs text-gray-500">Overall Grade</p>
                        <p className="text-xl font-bold">
                          {totals.grade}
                        </p>
                      </div>

                      <div className="bg-gray-50 rounded-lg p-3">
                        <p className="text-xs text-gray-500">Class Position</p>
                        <p className="text-xl font-bold">
                          {studentPosition?.position || "-"}
                        </p>
                      </div>

                    </div>
                  </div>

                  <div className="bg-white border rounded-xl p-5 overflow-x-auto">
                    <h3 className="font-semibold text-lg mb-4">
                      Subject Performance
                    </h3>

                    {studentMarks.length === 0 ? (
                      <p className="text-gray-500">
                        No marks have been entered for this student in this examination.
                      </p>
                    ) : (
                      <table className="w-full text-sm">
                        <thead>
                          <tr className="border-b text-left">
                            <th className="p-3">Subject</th>
                            <th className="p-3">Score</th>
                            <th className="p-3">Maximum</th>
                            <th className="p-3">Percentage</th>
                            <th className="p-3">Grade</th>
                          </tr>
                        </thead>

                        <tbody>
                          {studentMarks.map((item) => {
                            const percentage =
                              item.maximum > 0
                                ? (Number(item.score) / item.maximum) * 100
                                : 0;

                            const grade = getGrade(
                              percentage,
                              selectedClass?.curriculum
                            );

                            return (
                              <tr key={item.id} className="border-b">
                                <td className="p-3">{item.subjectName}</td>
                                <td className="p-3">{item.score}</td>
                                <td className="p-3">{item.maximum}</td>
                                <td className="p-3">
                                  {percentage.toFixed(1)}%
                                </td>
                                <td className="p-3 font-semibold">
                                  {grade.grade}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    )}
                  </div>

                  <div className="bg-white border rounded-xl p-5 space-y-4">
                    <h3 className="font-semibold text-lg">
                      Teacher and Principal Comments
                    </h3>

                    <div>
                      <label className="block text-sm font-medium mb-2">
                        Class Teacher's Comment
                      </label>

                      <textarea
                        value={classTeacherComment}
                        onChange={(e) => setClassTeacherComment(e.target.value)}
                        rows={3}
                        placeholder="Enter class teacher's comment..."
                        className="w-full border rounded-lg p-3"
                      />
                    </div>

                    <div>
                      <label className="block text-sm font-medium mb-2">
                        Principal's Comment
                      </label>

                      <textarea
                        value={principalComment}
                        onChange={(e) => setPrincipalComment(e.target.value)}
                        rows={3}
                        placeholder="Enter principal's comment..."
                        className="w-full border rounded-lg p-3"
                      />
                    </div>

                    <button
                      onClick={saveComments}
                      disabled={saving}
                      className="bg-green-600 text-white rounded-lg px-5 py-3 flex items-center gap-2 disabled:opacity-50"
                    >
                      <Save size={17} />
                      {saving ? "Saving..." : "Save Comments"}
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
