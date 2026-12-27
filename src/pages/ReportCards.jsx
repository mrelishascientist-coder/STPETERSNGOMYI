import { fetchAll } from "../lib/fetchAll";
import { buildMeritList } from "../lib/merit";
import { printReportCards, autoComments } from "../lib/reportCard";
import { gradeFor, gradesFor } from "../lib/grading";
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

const REMARKS = {
  A: "Excellent", "A-": "Very Good", "B+": "Very Good", B: "Good", "B-": "Good",
  "C+": "Above Average", C: "Average", "C-": "Below Average", "D+": "Fair",
  D: "Weak", "D-": "Very Weak", E: "Poor",
  EE: "Exceeding Expectations", ME: "Meeting Expectations",
  AE: "Approaching Expectations", BE: "Below Expectations",
  "—": "Incomplete: needs Maths, a language and five other subjects"
};

// Same scale as transcripts and merit lists (lib/grading.js).
const describe = (grade) => ({ grade, description: REMARKS[grade] || REMARKS[grade.slice(0, 2)] });
const getGrade = (percentage, curriculum) => describe(gradeFor(percentage, curriculum));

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

  // Only the seven graded subjects count, as on the merit list.
  const totals = useMemo(() => {
    const row = buildMeritList({
      students: [{ id: studentId, full_name: "" }],
      subjects,
      marks,
      maxMarks: selectedExam?.max_marks,
      curriculum: selectedClass?.curriculum
    }).rows[0];

    return {
      totalScore: row.total,
      totalMaximum: 7 * Number(selectedExam?.max_marks || 100),
      average: row.mean || 0,
      ...describe(row.grade)
    };
  }, [studentId, subjects, marks, selectedExam, selectedClass]);

  // Same positions as the merit list: stream (class) and whole form.
  const form = useMemo(() => {
    const ids = new Set(classes.filter((c) => c.class_name === selectedClass?.class_name).map((c) => c.id));
    return students.filter((s) => ids.has(s.class_id) && s.status !== "inactive");
  }, [classes, students, selectedClass]);

  const merit = useMemo(() => buildMeritList({
    students: form,
    subjects,
    marks,
    maxMarks: selectedExam?.max_marks,
    curriculum: selectedClass?.curriculum
  }), [form, subjects, marks, selectedExam, selectedClass]);

  const studentPosition = {
    position: merit.rows.find((r) => r.student.id === studentId)?.streamPosition
  };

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

  function buildCard(student, comments) {
    const curriculum = selectedClass?.curriculum;
    const max = Number(selectedExam.max_marks || 100);
    const row = merit.rows.find((r) => r.student.id === student.id);
    const inClass = merit.rows.filter((r) => r.student.class_id === student.class_id);
    const taken = subjects.filter((s) => row?.scores[s.id] !== undefined);
    if (!taken.length) return null;

    const lines = taken.map((subject) => {
      const score = row.scores[subject.id];
      const others = inClass.map((r) => r.scores[subject.id]).filter((v) => v !== undefined);
      const grade = getGrade((score / max) * 100, curriculum);
      return {
        name: subject.name, score, max, grade: grade.grade, remark: grade.description,
        counted: !row.dropped.has(subject.id),
        position: `${1 + others.filter((v) => v > score).length} / ${others.length}`
      };
    });

    const counted = lines.filter((l) => l.counted);
    const scale = gradesFor(curriculum);
    const points = counted.reduce((sum, l) => sum + scale.length - scale.indexOf(l.grade), 0);
    const isCBC = String(curriculum || "").toUpperCase().includes("CBC");
    const ranked = (list) => list.filter((r) => r.complete).length;
    const streams = new Set(merit.rows.map((r) => r.student.class_id)).size;
    const stats = [
      ["Total marks (7 subjects)", `${row.total} / ${max * 7}`],
      ...(isCBC ? [] : [["Total points", row.complete ? `${points} / 84` : "—"]]),
      ["Mean grade", row.grade],
      ["Class position", row.streamPosition ? `${row.streamPosition} / ${ranked(inClass)}` : "—"],
      streams > 1
        ? ["Form position", row.position ? `${row.position} / ${merit.rankedCount}` : "—"]
        : ["Average", `${(row.mean || 0).toFixed(1)}%`]
    ];

    const auto = autoComments(student.full_name, counted, row.complete);

    return {
      student: { full_name: student.full_name, admission_number: student.admission_number },
      student_id: student.id, curriculum, stats, subjects: lines,
      className: `${selectedClass?.class_name || ""} ${selectedClass?.stream || ""}`.trim(),
      teacher: comments?.class_teacher_comment || auto.teacher,
      principal: comments?.principal_comment || auto.principal
    };
  }

  function printReport() {
    const card = selectedStudent && selectedExam && buildCard(selectedStudent, {
      class_teacher_comment: classTeacherComment,
      principal_comment: principalComment
    });
    if (!card) {
      notify("Select a student with examination marks before printing.");
      return;
    }
    printReportCards(selectedExam, [card]);
  }

  async function classCards() {
    if (!selectedExam) return notify("Select an examination first.");
    const { data, error } = await fetchAll(() => supabase
      .from("report_comments")
      .select("*")
      .eq("school_id", SCHOOL_ID)
      .eq("exam_id", examId));
    if (error) return notify(error.message);
    const cards = classStudents
      .map((student) => buildCard(student, data.find((c) => c.student_id === student.id)))
      .filter(Boolean);
    if (!cards.length) return notify("No learner in this class has marks for this exam.");
    return cards;
  }

  async function printClass() {
    const cards = await classCards();
    if (cards) printReportCards(selectedExam, cards);
  }

  async function publishClass() {
    const cards = await classCards();
    if (!cards || !window.confirm(`Publish ${cards.length} report cards to students?`)) return;
    const { name, term, year } = selectedExam;
    const { error } = await supabase.from("published_report_cards").upsert(
      cards.map((card) => ({
        school_id: SCHOOL_ID, student_id: card.student_id, exam_id: examId,
        exam: { name, term, year }, card, published_at: new Date().toISOString()
      })),
      { onConflict: "student_id,exam_id" }
    );
    notify(error ? error.message : `${cards.length} report cards published.`);
  }

  async function withdrawClass() {
    if (!selectedExam || !window.confirm("Hide this class's report cards for this exam from students?")) return;
    const { error } = await supabase.from("published_report_cards").delete()
      .eq("exam_id", examId).in("student_id", classStudents.map((s) => s.id));
    notify(error ? error.message : "Report cards withdrawn.");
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

                      <button
                        onClick={printClass}
                        className="border border-blue-600 text-blue-700 rounded-lg px-4 py-2"
                      >
                        Print whole class
                      </button>

                      <button onClick={publishClass} className="bg-green-600 text-white rounded-lg px-4 py-2">
                        Publish to students
                      </button>

                      <button onClick={withdrawClass} className="border rounded-lg px-4 py-2">
                        Withdraw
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
