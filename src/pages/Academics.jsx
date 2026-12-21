import { useEffect, useMemo, useState } from "react";
import {
  BookOpen, ClipboardList, GraduationCap, FileText,
  Plus, RefreshCw, Save, Search, Download, Upload,
  Trash2, Pencil, Printer
} from "lucide-react";

import { supabase, SCHOOL_ID } from "../lib/supabase";
import { useAuth } from "../auth/AuthContext";
import ReportCards from "./ReportCards";

export default function Academics() {
  const auth = useAuth();
  const user = auth?.user;
  const role = auth?.role || auth?.profile?.role || "";
  const isStudent = role === "student";
  const canEdit = ["admin", "teacher"].includes(role);

  const [tab, setTab] = useState("overview");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");

  const [subjects, setSubjects] = useState([]);
  const [exams, setExams] = useState([]);
  const [students, setStudents] = useState([]);
  const [marks, setMarks] = useState([]);
  const [classes, setClasses] = useState([]);

  const [selectedExam, setSelectedExam] = useState("");
  const [selectedSubject, setSelectedSubject] = useState("");
  const [search, setSearch] = useState("");

  const [subjectName, setSubjectName] = useState("");
  const [subjectCode, setSubjectCode] = useState("");

  const [examName, setExamName] = useState("");
  const [examTerm, setExamTerm] = useState("Term 1");
  const [examYear, setExamYear] = useState(new Date().getFullYear());
  const [maxMarks, setMaxMarks] = useState(100);

  const [editingMarks, setEditingMarks] = useState({});

  const [studentId, setStudentId] = useState(null);
  const [studentInfo, setStudentInfo] = useState(null);

  const notify = (text) => {
    setMessage(text);
    setTimeout(() => setMessage(""), 4000);
  };

  async function loadData() {
    setLoading(true);

    try {
      const [
        subjectsResult,
        examsResult,
        classesResult
      ] = await Promise.all([
        supabase.from("subjects")
          .select("*")
          .eq("school_id", SCHOOL_ID)
          .order("name"),

        supabase.from("exams")
          .select("*")
          .eq("school_id", SCHOOL_ID)
          .order("created_at", { ascending: false }),

        supabase.from("classes")
          .select("*")
          .eq("school_id", SCHOOL_ID)
          .order("class_name")
      ]);

      if (subjectsResult.error) throw subjectsResult.error;
      if (examsResult.error) throw examsResult.error;
      if (classesResult.error) throw classesResult.error;

      setSubjects(subjectsResult.data || []);
      setExams(examsResult.data || []);
      setClasses(classesResult.data || []);

      if (isStudent && user?.id) {
        const { data: student, error } = await supabase
          .from("students")
          .select("*")
          .eq("school_id", SCHOOL_ID)
          .eq("auth_user_id", user.id)
          .maybeSingle();

        if (error) throw error;

        if (student) {
          setStudentId(student.id);
          setStudentInfo(student);

          const { data: ownMarks, error: marksError } = await supabase
            .from("marks")
            .select("*")
            .eq("school_id", SCHOOL_ID)
            .eq("student_id", student.id);

          if (marksError) throw marksError;

          setMarks(ownMarks || []);
        }
      } else if (canEdit) {
        const { data: studentData, error } = await supabase
          .from("students")
          .select("*")
          .eq("school_id", SCHOOL_ID)
          .order("full_name");

        if (error) throw error;

        setStudents(studentData || []);

        const { data: marksData, error: marksError } = await supabase
          .from("marks")
          .select("*")
          .eq("school_id", SCHOOL_ID);

        if (marksError) throw marksError;

        setMarks(marksData || []);
      }
    } catch (error) {
      console.error("Academics loading error:", error);
      notify(error.message || "Could not load academic records.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadData();
  }, [user?.id, role]);

  const filteredStudents = useMemo(() => {
    return students.filter((student) => {
      const text = `${student.full_name} ${student.admission_number}`.toLowerCase();
      return text.includes(search.toLowerCase());
    });
  }, [students, search]);

  const addSubject = async (e) => {
    e.preventDefault();

    if (!subjectName.trim()) {
      notify("Enter a subject name.");
      return;
    }

    const { error } = await supabase.from("subjects").insert({
      school_id: SCHOOL_ID,
      name: subjectName.trim(),
      code: subjectCode.trim() || null
    });

    if (error) {
      notify(error.message);
      return;
    }

    setSubjectName("");
    setSubjectCode("");
    notify("Subject added successfully.");
    loadData();
  };

  const deleteSubject = async (id) => {
    if (!window.confirm("Delete this subject?")) return;

    const { error } = await supabase
      .from("subjects")
      .delete()
      .eq("id", id)
      .eq("school_id", SCHOOL_ID);

    if (error) {
      notify(error.message);
      return;
    }

    notify("Subject deleted.");
    loadData();
  };

  const addExam = async (e) => {
    e.preventDefault();

    if (!examName.trim()) {
      notify("Enter an examination name.");
      return;
    }

    const { error } = await supabase.from("exams").insert({
      school_id: SCHOOL_ID,
      name: examName.trim(),
      term: examTerm,
      year: Number(examYear),
      max_marks: Number(maxMarks)
    });

    if (error) {
      notify(error.message);
      return;
    }

    setExamName("");
    notify("Examination created successfully.");
    loadData();
  };

  const deleteExam = async (id) => {
    if (!window.confirm("Delete this examination?")) return;

    const { error } = await supabase
      .from("exams")
      .delete()
      .eq("id", id)
      .eq("school_id", SCHOOL_ID);

    if (error) {
      notify(error.message);
      return;
    }

    notify("Examination deleted.");
    loadData();
  };

  const saveMark = async (student) => {
    const score = Number(editingMarks[student.id]);

    if (
      editingMarks[student.id] === undefined ||
      editingMarks[student.id] === ""
    ) {
      notify("Enter a mark first.");
      return;
    }

    const exam = exams.find((item) => item.id === selectedExam);

    if (!exam || !selectedSubject) {
      notify("Select an examination and subject.");
      return;
    }

    if (!Number.isFinite(score) || score < 0 || score > Number(exam.max_marks)) {
      notify(`Marks must be between 0 and ${exam.max_marks}.`);
      return;
    }

    const { data: existing, error: searchError } = await supabase
      .from("marks")
      .select("id")
      .eq("school_id", SCHOOL_ID)
      .eq("student_id", student.id)
      .eq("exam_id", selectedExam)
      .eq("subject_id", selectedSubject)
      .maybeSingle();

    if (searchError) {
      notify(searchError.message);
      return;
    }

    let result;

    if (existing) {
      result = await supabase
        .from("marks")
        .update({ score })
        .eq("id", existing.id)
        .eq("school_id", SCHOOL_ID);
    } else {
      result = await supabase.from("marks").insert({
        school_id: SCHOOL_ID,
        student_id: student.id,
        exam_id: selectedExam,
        subject_id: selectedSubject,
        score
      });
    }

    if (result.error) {
      notify(result.error.message);
      return;
    }

    notify(`Marks saved for ${student.full_name}.`);
    loadData();
  };

  const importCSV = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;

    if (!selectedExam || !selectedSubject) {
      notify("Select an examination and subject first.");
      event.target.value = "";
      return;
    }

    try {
      const text = await file.text();
      const lines = text.trim().split(/\r?\n/);

      const records = lines.slice(1).map((line) => {
        const columns = line.split(",").map((value) => value.trim());

        const admission = columns[0];
        const score = Number(columns[1]);

        const student = students.find(
          (item) => item.admission_number === admission
        );

        return student && Number.isFinite(score)
          ? {
              school_id: SCHOOL_ID,
              student_id: student.id,
              exam_id: selectedExam,
              subject_id: selectedSubject,
              score
            }
          : null;
      }).filter(Boolean);

      if (!records.length) {
        notify("No valid student records found in the CSV.");
        return;
      }

      const exam = exams.find((item) => item.id === selectedExam);

      if (records.some((item) => item.score < 0 || item.score > Number(exam.max_marks))) {
        notify(`Some marks are outside the allowed range of 0-${exam.max_marks}.`);
        return;
      }

      for (const record of records) {
        const { data: existing, error } = await supabase
          .from("marks")
          .select("id")
          .eq("school_id", SCHOOL_ID)
          .eq("student_id", record.student_id)
          .eq("exam_id", selectedExam)
          .eq("subject_id", selectedSubject)
          .maybeSingle();

        if (error) throw error;

        if (existing) {
          const { error: updateError } = await supabase
            .from("marks")
            .update({ score: record.score })
            .eq("id", existing.id)
            .eq("school_id", SCHOOL_ID);

          if (updateError) throw updateError;
        } else {
          const { error: insertError } = await supabase
            .from("marks")
            .insert(record);

          if (insertError) throw insertError;
        }
      }

      notify(`${records.length} student marks imported.`);
      loadData();
    } catch (error) {
      notify(error.message || "CSV import failed.");
    } finally {
      event.target.value = "";
    }
  };

  const exportCSV = () => {
    const rows = [
      ["Admission Number", "Student Name", "Score"]
    ];

    const examMarks = marks.filter(
      (mark) =>
        mark.exam_id === selectedExam &&
        mark.subject_id === selectedSubject
    );

    examMarks.forEach((mark) => {
      const student = students.find((s) => s.id === mark.student_id);

      if (student) {
        rows.push([
          student.admission_number,
          student.full_name,
          mark.score
        ]);
      }
    });

    const csv = rows.map((row) =>
      row.map((value) => `"${String(value ?? "").replace(/"/g, '""')}"`).join(",")
    ).join("\n");

    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = "academic-marks.csv";
    link.click();

    URL.revokeObjectURL(url);
  };

  const studentResults = useMemo(() => {
    return marks.map((mark) => {
      const subject = subjects.find((s) => s.id === mark.subject_id);
      const exam = exams.find((e) => e.id === mark.exam_id);

      return {
        ...mark,
        subjectName: subject?.name || "Subject",
        examName: exam?.name || "Examination",
        term: exam?.term || "",
        year: exam?.year || "",
        maximum: exam?.max_marks || 100
      };
    });
  }, [marks, subjects, exams]);

  const tabs = [
    { id: "overview", label: "Overview", icon: GraduationCap },
    { id: "subjects", label: "Subjects", icon: BookOpen },
    { id: "exams", label: "Examinations", icon: ClipboardList },
    { id: "marks", label: "Marks Entry", icon: Pencil },
    { id: "reports", label: "Report Cards", icon: FileText }
  ];

  if (isStudent) {
    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold">My Academic Results</h1>
            <p className="text-gray-500">
              {studentInfo?.full_name || "Student"} 
              {studentInfo?.admission_number
                ? ` • ${studentInfo.admission_number}`
                : ""}
            </p>
          </div>

          <button
            onClick={loadData}
            className="rounded-lg border px-4 py-2 flex items-center gap-2"
          >
            <RefreshCw size={17} /> Refresh
          </button>
        </div>

        <div className="rounded-xl border bg-white p-5">
          <h2 className="font-semibold text-lg mb-4">My Results</h2>

          {loading ? (
            <p>Loading results...</p>
          ) : studentResults.length === 0 ? (
            <p className="text-gray-500">No results are available yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b text-left">
                    <th className="p-3">Examination</th>
                    <th className="p-3">Term</th>
                    <th className="p-3">Subject</th>
                    <th className="p-3">Marks</th>
                    <th className="p-3">Percentage</th>
                  </tr>
                </thead>

                <tbody>
                  {studentResults.map((result) => (
                    <tr key={result.id} className="border-b">
                      <td className="p-3">{result.examName}</td>
                      <td className="p-3">{result.term} {result.year}</td>
                      <td className="p-3">{result.subjectName}</td>
                      <td className="p-3">
                        {result.score}/{result.maximum}
                      </td>
                      <td className="p-3">
                        {((Number(result.score) / Number(result.maximum)) * 100).toFixed(1)}%
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap justify-between items-center gap-3">
        <div>
          <h1 className="text-2xl font-bold">Academics Management</h1>
          <p className="text-gray-500">
            Manage subjects, examinations, marks and report cards.
          </p>
        </div>

        <button
          onClick={loadData}
          className="flex items-center gap-2 rounded-lg border px-4 py-2"
        >
          <RefreshCw size={17} /> Refresh
        </button>
      </div>

      {message && (
        <div className="rounded-lg bg-blue-50 text-blue-800 p-3">
          {message}
        </div>
      )}

      <div className="flex flex-wrap gap-2 border-b pb-3">
        {tabs.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            onClick={() => setTab(id)}
            className={`flex items-center gap-2 rounded-lg px-4 py-2 ${
              tab === id
                ? "bg-blue-600 text-white"
                : "bg-gray-100 text-gray-700"
            }`}
          >
            <Icon size={17} />
            {label}
          </button>
        ))}
      </div>

      {loading && (
        <p className="text-gray-500">Loading academic records...</p>
      )}

      {tab === "overview" && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="rounded-xl border bg-white p-5">
            <BookOpen className="text-blue-600 mb-3" />
            <p className="text-gray-500">Subjects</p>
            <h2 className="text-3xl font-bold">{subjects.length}</h2>
          </div>

          <div className="rounded-xl border bg-white p-5">
            <ClipboardList className="text-green-600 mb-3" />
            <p className="text-gray-500">Examinations</p>
            <h2 className="text-3xl font-bold">{exams.length}</h2>
          </div>

          <div className="rounded-xl border bg-white p-5">
            <GraduationCap className="text-purple-600 mb-3" />
            <p className="text-gray-500">Students</p>
            <h2 className="text-3xl font-bold">{students.length}</h2>
          </div>
        </div>
      )}

      {tab === "subjects" && (
        <div className="space-y-5">
          {canEdit && (
            <form
              onSubmit={addSubject}
              className="rounded-xl border bg-white p-5 flex flex-wrap gap-3"
            >
              <input
                value={subjectName}
                onChange={(e) => setSubjectName(e.target.value)}
                placeholder="Subject name"
                className="border rounded-lg p-3 flex-1 min-w-40"
                required
              />

              <input
                value={subjectCode}
                onChange={(e) => setSubjectCode(e.target.value)}
                placeholder="Subject code"
                className="border rounded-lg p-3 w-40"
              />

              <button className="bg-blue-600 text-white rounded-lg px-5 py-3 flex items-center gap-2">
                <Plus size={17} /> Add Subject
              </button>
            </form>
          )}

          <div className="rounded-xl border bg-white p-5">
            <h2 className="font-semibold text-lg mb-4">School Subjects</h2>

            {subjects.length === 0 ? (
              <p className="text-gray-500">No subjects added.</p>
            ) : (
              <div className="space-y-2">
                {subjects.map((subject) => (
                  <div
                    key={subject.id}
                    className="flex justify-between items-center border-b py-3"
                  >
                    <div>
                      <p className="font-medium">{subject.name}</p>
                      <p className="text-sm text-gray-500">
                        {subject.code || "No code"}
                      </p>
                    </div>

                    {canEdit && role === "admin" && (
                      <button
                        onClick={() => deleteSubject(subject.id)}
                        className="text-red-600 p-2"
                        title="Delete subject"
                      >
                        <Trash2 size={18} />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {tab === "exams" && (
        <div className="space-y-5">
          {canEdit && (
            <form
              onSubmit={addExam}
              className="rounded-xl border bg-white p-5 grid grid-cols-1 md:grid-cols-2 gap-3"
            >
              <input
                value={examName}
                onChange={(e) => setExamName(e.target.value)}
                placeholder="Examination name"
                className="border rounded-lg p-3"
                required
              />

              <select
                value={examTerm}
                onChange={(e) => setExamTerm(e.target.value)}
                className="border rounded-lg p-3"
              >
                <option>Term 1</option>
                <option>Term 2</option>
                <option>Term 3</option>
              </select>

              <input
                type="number"
                value={examYear}
                onChange={(e) => setExamYear(e.target.value)}
                className="border rounded-lg p-3"
                placeholder="Year"
              />

              <input
                type="number"
                min="1"
                value={maxMarks}
                onChange={(e) => setMaxMarks(e.target.value)}
                className="border rounded-lg p-3"
                placeholder="Maximum marks"
              />

              <button className="bg-blue-600 text-white rounded-lg px-5 py-3 flex items-center justify-center gap-2 md:col-span-2">
                <Plus size={17} /> Create Examination
              </button>
            </form>
          )}

          <div className="rounded-xl border bg-white p-5">
            <h2 className="font-semibold text-lg mb-4">Examinations</h2>

            {exams.map((exam) => (
              <div
                key={exam.id}
                className="flex justify-between items-center border-b py-3"
              >
                <div>
                  <p className="font-medium">{exam.name}</p>
                  <p className="text-sm text-gray-500">
                    {exam.term} • {exam.year} • Maximum: {exam.max_marks}
                  </p>
                </div>

                {canEdit && role === "admin" && (
                  <button
                    onClick={() => deleteExam(exam.id)}
                    className="text-red-600 p-2"
                    title="Delete examination"
                  >
                    <Trash2 size={18} />
                  </button>
                )}
              </div>
            ))}

            {exams.length === 0 && (
              <p className="text-gray-500">No examinations created.</p>
            )}
          </div>
        </div>
      )}

      {tab === "marks" && canEdit && (
        <div className="space-y-5">
          <div className="rounded-xl border bg-white p-5 grid grid-cols-1 md:grid-cols-2 gap-3">
            <select
              value={selectedExam}
              onChange={(e) => setSelectedExam(e.target.value)}
              className="border rounded-lg p-3"
            >
              <option value="">Select examination</option>
              {exams.map((exam) => (
                <option key={exam.id} value={exam.id}>
                  {exam.name} - {exam.term} {exam.year}
                </option>
              ))}
            </select>

            <select
              value={selectedSubject}
              onChange={(e) => setSelectedSubject(e.target.value)}
              className="border rounded-lg p-3"
            >
              <option value="">Select subject</option>
              {subjects.map((subject) => (
                <option key={subject.id} value={subject.id}>
                  {subject.name}
                </option>
              ))}
            </select>

            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search student or admission number"
              className="border rounded-lg p-3 md:col-span-2"
            />
          </div>

          <div className="flex flex-wrap gap-3">
            <label className="cursor-pointer bg-green-600 text-white rounded-lg px-4 py-3 flex items-center gap-2">
              <Upload size={17} /> Import CSV
              <input
                type="file"
                accept=".csv"
                onChange={importCSV}
                className="hidden"
              />
            </label>

            <button
              onClick={exportCSV}
              className="bg-gray-800 text-white rounded-lg px-4 py-3 flex items-center gap-2"
            >
              <Download size={17} /> Export CSV
            </button>
          </div>

          <div className="rounded-xl border bg-white p-5 overflow-x-auto">
            <h2 className="font-semibold text-lg mb-4">Enter Student Marks</h2>

            {!selectedExam || !selectedSubject ? (
              <p className="text-gray-500">
                Select an examination and subject to enter marks.
              </p>
            ) : (
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b text-left">
                    <th className="p-3">Admission No.</th>
                    <th className="p-3">Student Name</th>
                    <th className="p-3">Marks</th>
                    <th className="p-3">Action</th>
                  </tr>
                </thead>

                <tbody>
                  {filteredStudents.map((student) => {
                    const existing = marks.find(
                      (mark) =>
                        mark.student_id === student.id &&
                        mark.exam_id === selectedExam &&
                        mark.subject_id === selectedSubject
                    );

                    return (
                      <tr key={student.id} className="border-b">
                        <td className="p-3">{student.admission_number}</td>
                        <td className="p-3">{student.full_name}</td>
                        <td className="p-3">
                          <input
                            type="number"
                            min="0"
                            max={exams.find((e) => e.id === selectedExam)?.max_marks || 100}
                            value={
                              editingMarks[student.id] ??
                              existing?.score ??
                              ""
                            }
                            onChange={(e) =>
                              setEditingMarks((previous) => ({
                                ...previous,
                                [student.id]: e.target.value
                              }))
                            }
                            className="border rounded-lg p-2 w-24"
                          />
                        </td>
                        <td className="p-3">
                          <button
                            onClick={() => saveMark(student)}
                            className="bg-blue-600 text-white rounded-lg px-3 py-2 flex items-center gap-2"
                          >
                            <Save size={15} /> Save
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}

            {filteredStudents.length === 0 && selectedExam && selectedSubject && (
              <p className="text-gray-500 mt-4">No students found.</p>
            )}
          </div>
        </div>
      )}

      {tab === "reports" && canEdit && <ReportCards />}
    </div>
  );
}
