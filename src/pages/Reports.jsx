import { useEffect, useMemo, useState } from "react";
import {
  BarChart3,
  Users,
  GraduationCap,
  BookOpen,
  RefreshCw,
  Download,
  Printer,
  Search,
  TrendingUp,
  FileText,
  AlertCircle,
} from "lucide-react";

import { supabase, SCHOOL_ID } from "../lib/supabase";

export default function Reports() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [students, setStudents] = useState([]);
  const [classes, setClasses] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [exams, setExams] = useState([]);
  const [marks, setMarks] = useState([]);

  const [activeTab, setActiveTab] = useState("overview");
  const [selectedClass, setSelectedClass] = useState("all");
  const [selectedExam, setSelectedExam] = useState("all");
  const [search, setSearch] = useState("");

  const loadReports = async () => {
    setLoading(true);
    setError("");

    try {
      const results = await Promise.all([
        supabase
          .from("students")
          .select("id, full_name, admission_number, class_id, status")
          .eq("school_id", SCHOOL_ID),

        supabase
          .from("classes")
          .select("id, class_name, curriculum, stream")
          .eq("school_id", SCHOOL_ID),

        supabase
          .from("subjects")
          .select("id, name, code")
          .eq("school_id", SCHOOL_ID),

        supabase
          .from("exams")
          .select("id, name, term, year, max_marks")
          .eq("school_id", SCHOOL_ID),

        supabase
          .from("marks")
          .select("id, student_id, subject_id, exam_id, score")
          .eq("school_id", SCHOOL_ID),
      ]);

      const labels = [
        "Students",
        "Classes",
        "Subjects",
        "Examinations",
        "Marks",
      ];

      results.forEach((result, index) => {
        if (result.error) {
          throw new Error(
            `${labels[index]}: ${result.error.message}`
          );
        }
      });

      setStudents(results[0].data || []);
      setClasses(results[1].data || []);
      setSubjects(results[2].data || []);
      setExams(results[3].data || []);
      setMarks(results[4].data || []);
    } catch (err) {
      setError(err.message || "Unable to load reports.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadReports();
  }, []);

  const getClassName = (classId) => {
    return (
      classes.find((item) => item.id === classId)?.class_name ||
      "Unassigned"
    );
  };

  const filteredStudents = useMemo(() => {
    return students.filter((student) => {
      const matchesClass =
        selectedClass === "all" ||
        student.class_id === selectedClass;

      const matchesSearch =
        student.full_name
          ?.toLowerCase()
          .includes(search.toLowerCase()) ||
        student.admission_number
          ?.toLowerCase()
          .includes(search.toLowerCase());

      return matchesClass && matchesSearch;
    });
  }, [students, selectedClass, search]);

  const filteredMarks = useMemo(() => {
    return marks.filter((mark) => {
      const matchesExam =
        selectedExam === "all" ||
        mark.exam_id === selectedExam;

      const student = students.find(
        (item) => item.id === mark.student_id
      );

      const matchesClass =
        selectedClass === "all" ||
        student?.class_id === selectedClass;

      return matchesExam && matchesClass;
    });
  }, [marks, selectedExam, selectedClass, students]);

  const average = useMemo(() => {
    if (!filteredMarks.length) return 0;

    const total = filteredMarks.reduce(
      (sum, item) => sum + Number(item.score || 0),
      0
    );

    return total / filteredMarks.length;
  }, [filteredMarks]);

  const studentResults = useMemo(() => {
    return filteredStudents.map((student) => {
      const studentMarks = filteredMarks.filter(
        (mark) => mark.student_id === student.id
      );

      const total = studentMarks.reduce(
        (sum, mark) => sum + Number(mark.score || 0),
        0
      );

      const average =
        studentMarks.length > 0
          ? total / studentMarks.length
          : 0;

      return {
        ...student,
        total,
        average,
        subjectsTaken: studentMarks.length,
      };
    });
  }, [filteredStudents, filteredMarks]);

  const topStudents = [...studentResults]
    .filter((student) => student.subjectsTaken > 0)
    .sort((a, b) => b.average - a.average)
    .slice(0, 10);

  const subjectPerformance = useMemo(() => {
    return subjects.map((subject) => {
      const subjectMarks = filteredMarks.filter(
        (mark) => mark.subject_id === subject.id
      );

      const total = subjectMarks.reduce(
        (sum, mark) => sum + Number(mark.score || 0),
        0
      );

      return {
        ...subject,
        entries: subjectMarks.length,
        average:
          subjectMarks.length > 0
            ? total / subjectMarks.length
            : 0,
      };
    });
  }, [subjects, filteredMarks]);

  const downloadCSV = (filename, rows) => {
    if (!rows.length) {
      alert("There is no data to export.");
      return;
    }

    const headers = Object.keys(rows[0]);

    const escape = (value) => {
      const text = String(value ?? "");
      return `"${text.replace(/"/g, '""')}"`;
    };

    const csv = [
      headers.map(escape).join(","),
      ...rows.map((row) =>
        headers.map((header) => escape(row[header])).join(",")
      ),
    ].join("\n");

    const blob = new Blob([csv], {
      type: "text/csv;charset=utf-8;",
    });

    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = filename;
    link.click();

    URL.revokeObjectURL(link.href);
  };

  const exportStudents = () => {
    downloadCSV(
      "student-report.csv",
      studentResults.map((student) => ({
        Admission_Number: student.admission_number,
        Student_Name: student.full_name,
        Class: getClassName(student.class_id),
        Subjects_Taken: student.subjectsTaken,
        Total_Marks: student.total,
        Average: student.average.toFixed(2),
      }))
    );
  };

  const exportSubjects = () => {
    downloadCSV(
      "subject-performance.csv",
      subjectPerformance.map((subject) => ({
        Subject: subject.name,
        Code: subject.code,
        Entries: subject.entries,
        Average: subject.average.toFixed(2),
      }))
    );
  };

  const printReport = () => {
    window.print();
  };

  const tabs = [
    { id: "overview", label: "Overview", icon: BarChart3 },
    { id: "students", label: "Student Reports", icon: Users },
    { id: "subjects", label: "Subject Analysis", icon: BookOpen },
    { id: "performance", label: "Top Performers", icon: TrendingUp },
  ];

  const StatCard = ({ title, value, icon: Icon, description }) => (
    <div className="bg-white border border-gray-200 rounded-xl p-5 shadow-sm">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm text-gray-500">{title}</p>
          <h3 className="text-2xl font-bold text-gray-900 mt-2">
            {value}
          </h3>
          <p className="text-xs text-gray-400 mt-1">
            {description}
          </p>
        </div>

        <div className="bg-blue-50 p-3 rounded-lg">
          <Icon className="text-blue-700" size={24} />
        </div>
      </div>
    </div>
  );

  if (loading) {
    return (
      <div className="p-8 flex items-center justify-center">
        <RefreshCw className="animate-spin mr-2" />
        Loading school reports...
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-6 bg-red-50 border border-red-200 rounded-xl">
        <div className="flex items-center gap-2 text-red-700 font-semibold">
          <AlertCircle size={20} />
          Report loading failed
        </div>

        <p className="text-sm text-red-600 mt-2">{error}</p>

        <button
          onClick={loadReports}
          className="mt-4 bg-red-700 text-white px-4 py-2 rounded-lg"
        >
          Try Again
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6 p-2 md:p-5">

      {/* HEADER */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">
            School Reports
          </h1>

          <p className="text-gray-500 text-sm mt-1">
            St. Peters Ngonyi Senior Hybrid School
          </p>
        </div>

        <div className="flex gap-2">
          <button
            onClick={loadReports}
            className="flex items-center gap-2 border px-4 py-2 rounded-lg hover:bg-gray-50"
          >
            <RefreshCw size={17} />
            Refresh
          </button>

          <button
            onClick={printReport}
            className="flex items-center gap-2 bg-blue-700 text-white px-4 py-2 rounded-lg hover:bg-blue-800"
          >
            <Printer size={17} />
            Print
          </button>
        </div>
      </div>

      {/* FILTERS */}
      <div className="bg-white border rounded-xl p-4 grid grid-cols-1 md:grid-cols-3 gap-3">
        <div>
          <label className="text-sm font-medium text-gray-600">
            Class
          </label>

          <select
            value={selectedClass}
            onChange={(e) => setSelectedClass(e.target.value)}
            className="w-full border rounded-lg p-2 mt-1"
          >
            <option value="all">All Classes</option>

            {classes.map((item) => (
              <option key={item.id} value={item.id}>
                {item.class_name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="text-sm font-medium text-gray-600">
            Examination
          </label>

          <select
            value={selectedExam}
            onChange={(e) => setSelectedExam(e.target.value)}
            className="w-full border rounded-lg p-2 mt-1"
          >
            <option value="all">All Examinations</option>

            {exams.map((exam) => (
              <option key={exam.id} value={exam.id}>
                {exam.name} - {exam.term} {exam.year}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="text-sm font-medium text-gray-600">
            Search Student
          </label>

          <div className="relative mt-1">
            <Search
              size={17}
              className="absolute left-3 top-3 text-gray-400"
            />

            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Name or admission number"
              className="w-full border rounded-lg p-2 pl-9"
            />
          </div>
        </div>
      </div>

      {/* NAVIGATION */}
      <div className="flex gap-2 overflow-x-auto border-b pb-2">
        {tabs.map((tab) => {
          const Icon = tab.icon;

          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-2 px-4 py-3 whitespace-nowrap rounded-lg text-sm font-medium ${
                activeTab === tab.id
                  ? "bg-blue-700 text-white"
                  : "bg-gray-100 text-gray-600 hover:bg-gray-200"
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

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <StatCard
              title="Total Students"
              value={filteredStudents.length}
              icon={Users}
              description="Students in selected class"
            />

            <StatCard
              title="Classes"
              value={classes.length}
              icon={GraduationCap}
              description="Registered school classes"
            />

            <StatCard
              title="Subjects"
              value={subjects.length}
              icon={BookOpen}
              description="Registered subjects"
            />

            <StatCard
              title="Average Performance"
              value={`${average.toFixed(1)}%`}
              icon={TrendingUp}
              description="Average of recorded marks"
            />
          </div>

          <div className="bg-white border rounded-xl p-5">
            <h2 className="font-bold text-lg mb-4">
              Academic Summary
            </h2>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="bg-gray-50 p-4 rounded-lg">
                <p className="text-gray-500 text-sm">
                  Recorded Mark Entries
                </p>

                <p className="text-2xl font-bold mt-2">
                  {filteredMarks.length}
                </p>
              </div>

              <div className="bg-gray-50 p-4 rounded-lg">
                <p className="text-gray-500 text-sm">
                  Registered Examinations
                </p>

                <p className="text-2xl font-bold mt-2">
                  {exams.length}
                </p>
              </div>

              <div className="bg-gray-50 p-4 rounded-lg">
                <p className="text-gray-500 text-sm">
                  Students With Results
                </p>

                <p className="text-2xl font-bold mt-2">
                  {studentResults.filter(
                    (student) => student.subjectsTaken > 0
                  ).length}
                </p>
              </div>
            </div>
          </div>

          <div className="bg-white border rounded-xl p-5">
            <div className="flex justify-between items-center mb-4">
              <h2 className="font-bold text-lg">
                Top Performing Students
              </h2>

              <button
                onClick={() => setActiveTab("performance")}
                className="text-blue-700 text-sm"
              >
                View all
              </button>
            </div>

            {topStudents.length === 0 ? (
              <p className="text-gray-500 text-sm">
                No examination results available.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-left border-b text-gray-500">
                      <th className="p-3">Student</th>
                      <th className="p-3">Admission No.</th>
                      <th className="p-3">Class</th>
                      <th className="p-3">Average</th>
                    </tr>
                  </thead>

                  <tbody>
                    {topStudents.slice(0, 5).map((student) => (
                      <tr key={student.id} className="border-b">
                        <td className="p-3 font-medium">
                          {student.full_name}
                        </td>

                        <td className="p-3">
                          {student.admission_number}
                        </td>

                        <td className="p-3">
                          {getClassName(student.class_id)}
                        </td>

                        <td className="p-3 font-bold text-blue-700">
                          {student.average.toFixed(1)}%
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* STUDENT REPORTS */}
      {activeTab === "students" && (
        <div className="bg-white border rounded-xl overflow-hidden">
          <div className="p-5 flex flex-col md:flex-row justify-between gap-3">
            <div>
              <h2 className="font-bold text-lg">
                Student Academic Reports
              </h2>

              <p className="text-sm text-gray-500">
                Individual student performance summaries
              </p>
            </div>

            <button
              onClick={exportStudents}
              className="flex items-center justify-center gap-2 bg-green-700 text-white px-4 py-2 rounded-lg"
            >
              <Download size={17} />
              Export CSV
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-gray-50">
                <tr className="text-left">
                  <th className="p-3">Admission No.</th>
                  <th className="p-3">Student Name</th>
                  <th className="p-3">Class</th>
                  <th className="p-3">Subjects</th>
                  <th className="p-3">Total Marks</th>
                  <th className="p-3">Average</th>
                </tr>
              </thead>

              <tbody>
                {studentResults.map((student) => (
                  <tr key={student.id} className="border-t">
                    <td className="p-3">
                      {student.admission_number}
                    </td>

                    <td className="p-3 font-medium">
                      {student.full_name}
                    </td>

                    <td className="p-3">
                      {getClassName(student.class_id)}
                    </td>

                    <td className="p-3">
                      {student.subjectsTaken}
                    </td>

                    <td className="p-3">
                      {student.total}
                    </td>

                    <td className="p-3 font-bold">
                      {student.subjectsTaken
                        ? `${student.average.toFixed(1)}%`
                        : "No results"}
                    </td>
                  </tr>
                ))}

                {studentResults.length === 0 && (
                  <tr>
                    <td colSpan="6" className="p-6 text-center text-gray-500">
                      No students found.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* SUBJECT ANALYSIS */}
      {activeTab === "subjects" && (
        <div className="bg-white border rounded-xl overflow-hidden">
          <div className="p-5 flex justify-between items-center gap-3">
            <div>
              <h2 className="font-bold text-lg">
                Subject Performance Analysis
              </h2>

              <p className="text-sm text-gray-500">
                Average marks recorded per subject
              </p>
            </div>

            <button
              onClick={exportSubjects}
              className="flex items-center gap-2 bg-green-700 text-white px-4 py-2 rounded-lg"
            >
              <Download size={17} />
              Export
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-gray-50">
                <tr className="text-left">
                  <th className="p-3">Subject</th>
                  <th className="p-3">Code</th>
                  <th className="p-3">Entries</th>
                  <th className="p-3">Average</th>
                  <th className="p-3">Performance</th>
                </tr>
              </thead>

              <tbody>
                {subjectPerformance.map((subject) => (
                  <tr key={subject.id} className="border-t">
                    <td className="p-3 font-medium">
                      {subject.name}
                    </td>

                    <td className="p-3">
                      {subject.code || "-"}
                    </td>

                    <td className="p-3">
                      {subject.entries}
                    </td>

                    <td className="p-3 font-bold">
                      {subject.entries
                        ? `${subject.average.toFixed(1)}%`
                        : "-"}
                    </td>

                    <td className="p-3">
                      <div className="w-full bg-gray-100 rounded-full h-2">
                        <div
                          className="bg-blue-600 h-2 rounded-full"
                          style={{
                            width: `${Math.min(
                              Math.max(subject.average, 0),
                              100
                            )}%`,
                          }}
                        />
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TOP PERFORMERS */}
      {activeTab === "performance" && (
        <div className="bg-white border rounded-xl overflow-hidden">
          <div className="p-5">
            <h2 className="font-bold text-lg">
              Student Performance Ranking
            </h2>

            <p className="text-sm text-gray-500">
              Ranked by average marks in the selected examination filter
            </p>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-gray-50">
                <tr className="text-left">
                  <th className="p-3">Position</th>
                  <th className="p-3">Student</th>
                  <th className="p-3">Admission No.</th>
                  <th className="p-3">Class</th>
                  <th className="p-3">Subjects</th>
                  <th className="p-3">Average</th>
                </tr>
              </thead>

              <tbody>
                {topStudents.map((student, index) => (
                  <tr key={student.id} className="border-t">
                    <td className="p-3 font-bold">
                      {index + 1}
                    </td>

                    <td className="p-3 font-medium">
                      {student.full_name}
                    </td>

                    <td className="p-3">
                      {student.admission_number}
                    </td>

                    <td className="p-3">
                      {getClassName(student.class_id)}
                    </td>

                    <td className="p-3">
                      {student.subjectsTaken}
                    </td>

                    <td className="p-3 font-bold text-green-700">
                      {student.average.toFixed(1)}%
                    </td>
                  </tr>
                ))}

                {topStudents.length === 0 && (
                  <tr>
                    <td colSpan="6" className="p-6 text-center text-gray-500">
                      No performance records available.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* FOOTER */}
      <div className="text-xs text-gray-400 flex items-center gap-2">
        <FileText size={14} />
        Reports generated from the school's recorded academic data.
      </div>
    </div>
  );
}
