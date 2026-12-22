import { useCallback, useEffect, useMemo, useState } from "react";
import {
  BarChart3,
  BookOpen,
  CalendarDays,
  ClipboardCheck,
  Download,
  GraduationCap,
  RefreshCw,
  Search,
  Wallet,
  Printer,
  Users,
} from "lucide-react";

import { supabase, SCHOOL_ID } from "../lib/supabase";
import { downloadCSV } from "../lib/csv";

const TABS = [
  { id: "academic", label: "Academic", icon: GraduationCap },
  { id: "attendance", label: "Attendance", icon: ClipboardCheck },
  { id: "finance", label: "Finance", icon: Wallet },
];

const formatMoney = (value) =>
  Number(value || 0).toLocaleString("en-KE", {
    style: "currency",
    currency: "KES",
    maximumFractionDigits: 2,
  });

const formatDate = (value) => {
  if (!value) return "—";
  return new Date(value).toLocaleDateString("en-GB");
};

const percentage = (value, total) =>
  total ? `${((value / total) * 100).toFixed(1)}%` : "0%";

const grade844 = (score) => {
  if (score >= 80) return "A";
  if (score >= 75) return "A-";
  if (score >= 70) return "B+";
  if (score >= 65) return "B";
  if (score >= 60) return "B-";
  if (score >= 55) return "C+";
  if (score >= 50) return "C";
  if (score >= 45) return "C-";
  if (score >= 40) return "D+";
  if (score >= 35) return "D";
  if (score >= 30) return "D-";
  return "E";
};

const gradeCBC = (score) => {
  if (score >= 80) return "EE";
  if (score >= 60) return "ME";
  if (score >= 40) return "AE";
  return "BE";
};

const classLabel = (item) =>
  `${item.class_name || "Unassigned"}${item.stream ? ` - ${item.stream}` : ""}`;

function StatCard({ title, value, subtitle, icon: Icon }) {
  return (
    <div className="rounded-xl border bg-white p-5 shadow-sm">
      <div className="flex items-center justify-between">
        <p className="text-sm font-medium text-gray-500">{title}</p>
        <Icon size={21} className="text-blue-600" />
      </div>
      <p className="mt-3 text-2xl font-bold text-gray-900">{value}</p>
      {subtitle && (
        <p className="mt-1 text-xs text-gray-500">{subtitle}</p>
      )}
    </div>
  );
}

function EmptyState({ message }) {
  return (
    <div className="rounded-xl border border-dashed bg-gray-50 p-10 text-center text-sm text-gray-500">
      {message}
    </div>
  );
}

export default function Reports() {
  const [activeTab, setActiveTab] = useState("academic");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [students, setStudents] = useState([]);
  const [classes, setClasses] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [exams, setExams] = useState([]);
  const [marks, setMarks] = useState([]);
  const [attendance, setAttendance] = useState([]);
  const [transactions, setTransactions] = useState([]);
  const [withdrawals, setWithdrawals] = useState([]);

  const [classFilter, setClassFilter] = useState("all");
  const [examFilter, setExamFilter] = useState("all");
  const [search, setSearch] = useState("");

  const [attendanceFrom, setAttendanceFrom] = useState("");
  const [attendanceTo, setAttendanceTo] = useState("");

  const [financeFrom, setFinanceFrom] = useState("");
  const [financeTo, setFinanceTo] = useState("");

  const loadReports = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const results = await Promise.all([
        supabase
          .from("students")
          .select("id, admission_number, full_name, class_id, status")
          .eq("school_id", SCHOOL_ID)
          .order("full_name")
          .limit(5000),

        supabase
          .from("classes")
          .select("id, class_name, stream, curriculum")
          .eq("school_id", SCHOOL_ID)
          .order("class_name"),

        supabase
          .from("subjects")
          .select("id, name, code")
          .eq("school_id", SCHOOL_ID)
          .order("name"),

        supabase
          .from("exams")
          .select("id, name, term, year, max_marks, created_at")
          .eq("school_id", SCHOOL_ID)
          .order("year", { ascending: false })
          .order("created_at", { ascending: false }),

        supabase
          .from("marks")
          .select("id, exam_id, subject_id, student_id, score")
          .eq("school_id", SCHOOL_ID)
          .limit(10000),

        supabase
          .from("attendance_records")
          .select("student_id, class_id, attendance_date, status")
          .eq("school_id", SCHOOL_ID)
          .order("attendance_date", { ascending: false })
          .limit(10000),

        supabase
          .from("financial_transactions")
          .select(
            "id, amount, transaction_type, description, payment_method, reference_number, receipt_number, student_id, created_at"
          )
          .eq("school_id", SCHOOL_ID)
          .order("created_at", { ascending: false })
          .limit(10000),

        supabase
          .from("withdrawal_requests")
          .select(
            "id, amount, purpose, student_id, status, requested_at, processed_at"
          )
          .eq("school_id", SCHOOL_ID)
          .order("requested_at", { ascending: false })
          .limit(10000),
      ]);

      const [
        studentsResult,
        classesResult,
        subjectsResult,
        examsResult,
        marksResult,
        attendanceResult,
        transactionsResult,
        withdrawalsResult,
      ] = results;

      const firstError = results.find((result) => result.error);

      if (firstError) {
        throw firstError.error;
      }

      setStudents(studentsResult.data || []);
      setClasses(classesResult.data || []);
      setSubjects(subjectsResult.data || []);
      setExams(examsResult.data || []);
      setMarks(marksResult.data || []);
      setAttendance(attendanceResult.data || []);
      setTransactions(transactionsResult.data || []);
      setWithdrawals(withdrawalsResult.data || []);
    } catch (err) {
      console.error("Reports loading error:", err);
      setError(err.message || "Unable to load reports.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadReports();
  }, [loadReports]);

  const studentMap = useMemo(
    () => Object.fromEntries(students.map((s) => [s.id, s])),
    [students]
  );

  const classMap = useMemo(
    () => Object.fromEntries(classes.map((c) => [c.id, c])),
    [classes]
  );

  const subjectMap = useMemo(
    () => Object.fromEntries(subjects.map((s) => [s.id, s])),
    [subjects]
  );

  const examMap = useMemo(
    () => Object.fromEntries(exams.map((e) => [e.id, e])),
    [exams]
  );

  const filteredStudents = useMemo(() => {
    const query = search.trim().toLowerCase();

    return students.filter((student) => {
      const matchesClass =
        classFilter === "all" || student.class_id === classFilter;

      const matchesSearch =
        !query ||
        student.full_name?.toLowerCase().includes(query) ||
        student.admission_number?.toLowerCase().includes(query);

      return matchesClass && matchesSearch;
    });
  }, [students, classFilter, search]);

  const academicMarks = useMemo(() => {
    return marks.filter((mark) => {
      const student = studentMap[mark.student_id];

      if (!student) return false;

      const matchesClass =
        classFilter === "all" || student.class_id === classFilter;

      const matchesExam =
        examFilter === "all" || mark.exam_id === examFilter;

      return matchesClass && matchesExam;
    });
  }, [marks, studentMap, classFilter, examFilter]);

  const academicSummary = useMemo(() => {
    const validScores = academicMarks
      .map((m) => Number(m.score))
      .filter((score) => Number.isFinite(score));

    const total = validScores.reduce((sum, score) => sum + score, 0);

    return {
      totalMarks: academicMarks.length,
      average: validScores.length ? total / validScores.length : 0,
      highest: validScores.length ? Math.max(...validScores) : 0,
      lowest: validScores.length ? Math.min(...validScores) : 0,
    };
  }, [academicMarks]);

  const studentPerformance = useMemo(() => {
    const grouped = {};

    academicMarks.forEach((mark) => {
      if (!grouped[mark.student_id]) {
        grouped[mark.student_id] = [];
      }

      grouped[mark.student_id].push(Number(mark.score) || 0);
    });

    return Object.entries(grouped)
      .map(([studentId, scores]) => {
        const student = studentMap[studentId];
        const average =
          scores.reduce((sum, score) => sum + score, 0) / scores.length;

        return {
          student,
          count: scores.length,
          average,
        };
      })
      .filter((item) => item.student)
      .sort((a, b) => b.average - a.average);
  }, [academicMarks, studentMap]);

  const subjectPerformance = useMemo(() => {
    const grouped = {};

    academicMarks.forEach((mark) => {
      if (!grouped[mark.subject_id]) {
        grouped[mark.subject_id] = [];
      }

      grouped[mark.subject_id].push(Number(mark.score) || 0);
    });

    return Object.entries(grouped)
      .map(([subjectId, scores]) => ({
        subject: subjectMap[subjectId]?.name || "Unknown subject",
        count: scores.length,
        average:
          scores.reduce((sum, score) => sum + score, 0) / scores.length,
      }))
      .sort((a, b) => b.average - a.average);
  }, [academicMarks, subjectMap]);

  const attendanceFiltered = useMemo(() => {
    return attendance.filter((record) => {
      if (
        attendanceFrom &&
        record.attendance_date < attendanceFrom
      ) {
        return false;
      }

      if (
        attendanceTo &&
        record.attendance_date > attendanceTo
      ) {
        return false;
      }

      if (classFilter !== "all" && record.class_id !== classFilter) {
        return false;
      }

      return true;
    });
  }, [attendance, attendanceFrom, attendanceTo, classFilter]);

  const attendanceSummary = useMemo(() => {
    const counts = {
      present: 0,
      absent: 0,
      late: 0,
      excused: 0,
    };

    attendanceFiltered.forEach((record) => {
      if (counts[record.status] !== undefined) {
        counts[record.status] += 1;
      }
    });

    const marked = counts.present + counts.absent + counts.late;

    return {
      ...counts,
      marked,
      total: attendanceFiltered.length,
      rate: marked
        ? ((counts.present + counts.late) / marked) * 100
        : 0,
    };
  }, [attendanceFiltered]);

  const attendanceByClass = useMemo(() => {
    const grouped = {};

    attendanceFiltered.forEach((record) => {
      const id = record.class_id || "unassigned";

      if (!grouped[id]) {
        grouped[id] = {
          classId: id,
          present: 0,
          absent: 0,
          late: 0,
          excused: 0,
        };
      }

      if (grouped[id][record.status] !== undefined) {
        grouped[id][record.status] += 1;
      }
    });

    return Object.values(grouped).map((item) => {
      const marked = item.present + item.absent + item.late;

      return {
        ...item,
        className:
          classMap[item.classId]
            ? classLabel(classMap[item.classId])
            : "Unassigned",
        rate: marked
          ? ((item.present + item.late) / marked) * 100
          : 0,
      };
    });
  }, [attendanceFiltered, classMap]);

  const financeFiltered = useMemo(() => {
    return transactions.filter((transaction) => {
      const date = transaction.created_at?.slice(0, 10);

      if (financeFrom && date < financeFrom) return false;
      if (financeTo && date > financeTo) return false;

      return true;
    });
  }, [transactions, financeFrom, financeTo]);

  const financeSummary = useMemo(() => {
    const total = financeFiltered.reduce(
      (sum, item) => sum + Number(item.amount || 0),
      0
    );

    const types = {};

    financeFiltered.forEach((item) => {
      const type = item.transaction_type || "Unspecified";

      if (!types[type]) {
        types[type] = {
          type,
          count: 0,
          amount: 0,
        };
      }

      types[type].count += 1;
      types[type].amount += Number(item.amount || 0);
    });

    const pending = withdrawals.filter(
      (item) => item.status?.toLowerCase() === "pending"
    );

    const approved = withdrawals.filter(
      (item) => item.status?.toLowerCase() === "approved"
    );

    const rejected = withdrawals.filter(
      (item) => item.status?.toLowerCase() === "rejected"
    );

    return {
      total,
      count: financeFiltered.length,
      types: Object.values(types),
      pendingCount: pending.length,
      pendingAmount: pending.reduce(
        (sum, item) => sum + Number(item.amount || 0),
        0
      ),
      approvedCount: approved.length,
      rejectedCount: rejected.length,
    };
  }, [financeFiltered, withdrawals]);

  const exportAcademic = () => {
    const rows = academicMarks.map((mark) => {
      const student = studentMap[mark.student_id];

      return {
        Admission: student?.admission_number || "",
        Student: student?.full_name || "",
        Class: classMap[student?.class_id]
          ? classLabel(classMap[student.class_id])
          : "",
        Exam: examMap[mark.exam_id]?.name || "",
        Subject: subjectMap[mark.subject_id]?.name || "",
        Score: mark.score,
        Grade: grade844(Number(mark.score)),
      };
    });

    downloadCSV(rows, "academic-report.csv");
  };

  const exportAttendance = () => {
    const rows = attendanceFiltered.map((record) => ({
      Date: record.attendance_date,
      Admission:
        studentMap[record.student_id]?.admission_number || "",
      Student: studentMap[record.student_id]?.full_name || "",
      Class: classMap[record.class_id]
        ? classLabel(classMap[record.class_id])
        : "",
      Status: record.status,
    }));

    downloadCSV(rows, "attendance-report.csv");
  };

  const exportFinance = () => {
    const rows = financeFiltered.map((item) => ({
      Date: formatDate(item.created_at),
      Student: studentMap[item.student_id]?.full_name || "",
      Admission:
        studentMap[item.student_id]?.admission_number || "",
      TransactionType: item.transaction_type || "",
      Amount: item.amount,
      PaymentMethod: item.payment_method || "",
      Reference: item.reference_number || "",
      Receipt: item.receipt_number || "",
      Description: item.description || "",
    }));

    downloadCSV(rows, "financial-transactions-report.csv");
  };

  const exportWithdrawals = () => {
    const rows = withdrawals.map((item) => ({
      Student: studentMap[item.student_id]?.full_name || "",
      Admission:
        studentMap[item.student_id]?.admission_number || "",
      Amount: item.amount,
      Purpose: item.purpose || "",
      Status: item.status || "",
      Requested: formatDate(item.requested_at),
      Processed: formatDate(item.processed_at),
    }));

    downloadCSV(rows, "withdrawal-requests-report.csv");
  };

  const printReport = () => window.print();

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between print:hidden">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">
            School Reports
          </h1>
          <p className="mt-1 text-sm text-gray-500">
            Academic performance, attendance and financial records.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            onClick={loadReports}
            disabled={loading}
            className="flex items-center gap-2 rounded-lg border bg-white px-4 py-2 text-sm font-medium hover:bg-gray-50 disabled:opacity-50"
          >
            <RefreshCw size={16} />
            Refresh
          </button>

          <button
            onClick={printReport}
            className="flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
          >
            <Printer size={16} />
            Print
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {error}
        </div>
      )}

      <div className="flex flex-wrap gap-2 border-b print:hidden">
        {TABS.map((tab) => {
          const Icon = tab.icon;

          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-2 border-b-2 px-4 py-3 text-sm font-semibold ${
                activeTab === tab.id
                  ? "border-blue-600 text-blue-700"
                  : "border-transparent text-gray-500 hover:text-gray-800"
              }`}
            >
              <Icon size={17} />
              {tab.label}
            </button>
          );
        })}
      </div>

      {loading ? (
        <div className="rounded-xl border bg-white p-12 text-center text-gray-500">
          <RefreshCw className="mx-auto mb-3 animate-spin" size={25} />
          Loading school reports...
        </div>
      ) : (
        <>
          {activeTab === "academic" && (
            <section className="space-y-6">
              <div className="flex flex-col gap-3 rounded-xl border bg-white p-4 sm:flex-row print:hidden">
                <select
                  value={classFilter}
                  onChange={(e) => setClassFilter(e.target.value)}
                  className="rounded-lg border px-3 py-2 text-sm"
                >
                  <option value="all">All classes</option>
                  {classes.map((item) => (
                    <option key={item.id} value={item.id}>
                      {classLabel(item)}
                    </option>
                  ))}
                </select>

                <select
                  value={examFilter}
                  onChange={(e) => setExamFilter(e.target.value)}
                  className="rounded-lg border px-3 py-2 text-sm"
                >
                  <option value="all">All examinations</option>
                  {exams.map((exam) => (
                    <option key={exam.id} value={exam.id}>
                      {exam.name} — {exam.term || ""} {exam.year || ""}
                    </option>
                  ))}
                </select>

                <button
                  onClick={exportAcademic}
                  className="flex items-center justify-center gap-2 rounded-lg bg-green-600 px-4 py-2 text-sm font-semibold text-white hover:bg-green-700"
                >
                  <Download size={16} />
                  Export CSV
                </button>
              </div>

              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <StatCard
                  title="Students"
                  value={filteredStudents.length}
                  subtitle="Students matching filters"
                  icon={Users}
                />
                <StatCard
                  title="Marks recorded"
                  value={academicSummary.totalMarks}
                  icon={BookOpen}
                />
                <StatCard
                  title="Average score"
                  value={`${academicSummary.average.toFixed(1)}%`}
                  icon={BarChart3}
                />
                <StatCard
                  title="Highest score"
                  value={`${academicSummary.highest.toFixed(1)}%`}
                  icon={GraduationCap}
                />
              </div>

              <div className="grid gap-6 lg:grid-cols-2">
                <div className="rounded-xl border bg-white p-5">
                  <h2 className="mb-4 font-bold text-gray-900">
                    Student performance
                  </h2>

                  {studentPerformance.length === 0 ? (
                    <EmptyState message="No marks found for the selected filters." />
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-sm">
                        <thead className="border-b bg-gray-50 text-gray-600">
                          <tr>
                            <th className="p-3">Student</th>
                            <th className="p-3">Marks</th>
                            <th className="p-3">Average</th>
                            <th className="p-3">Grade</th>
                          </tr>
                        </thead>
                        <tbody>
                          {studentPerformance.slice(0, 20).map((item) => (
                            <tr
                              key={item.student.id}
                              className="border-b last:border-0"
                            >
                              <td className="p-3">
                                <p className="font-medium">
                                  {item.student.full_name}
                                </p>
                                <p className="text-xs text-gray-500">
                                  {item.student.admission_number}
                                </p>
                              </td>
                              <td className="p-3">{item.count}</td>
                              <td className="p-3 font-semibold">
                                {item.average.toFixed(1)}%
                              </td>
                              <td className="p-3">
                                {grade844(item.average)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>

                <div className="rounded-xl border bg-white p-5">
                  <h2 className="mb-4 font-bold text-gray-900">
                    Subject performance
                  </h2>

                  {subjectPerformance.length === 0 ? (
                    <EmptyState message="No subject marks found." />
                  ) : (
                    <div className="space-y-4">
                      {subjectPerformance.map((item) => (
                        <div key={item.subject}>
                          <div className="mb-1 flex justify-between text-sm">
                            <span className="font-medium">
                              {item.subject}
                            </span>
                            <span className="font-semibold">
                              {item.average.toFixed(1)}%
                            </span>
                          </div>
                          <div className="h-2 overflow-hidden rounded-full bg-gray-100">
                            <div
                              className="h-full rounded-full bg-blue-600"
                              style={{
                                width: `${Math.max(
                                  0,
                                  Math.min(100, item.average)
                                )}%`,
                              }}
                            />
                          </div>
                          <p className="mt-1 text-xs text-gray-400">
                            {item.count} marks recorded
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <div className="rounded-xl border bg-white p-5">
                <h2 className="mb-4 font-bold text-gray-900">
                  Academic records
                </h2>

                {academicMarks.length === 0 ? (
                  <EmptyState message="No academic records found." />
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead className="border-b bg-gray-50 text-gray-600">
                        <tr>
                          <th className="p-3">Admission No.</th>
                          <th className="p-3">Student</th>
                          <th className="p-3">Class</th>
                          <th className="p-3">Exam</th>
                          <th className="p-3">Subject</th>
                          <th className="p-3">Score</th>
                          <th className="p-3">Grade</th>
                        </tr>
                      </thead>
                      <tbody>
                        {academicMarks.slice(0, 200).map((mark) => {
                          const student = studentMap[mark.student_id];

                          return (
                            <tr key={mark.id} className="border-b">
                              <td className="p-3">
                                {student?.admission_number || "—"}
                              </td>
                              <td className="p-3">
                                {student?.full_name || "Unknown"}
                              </td>
                              <td className="p-3">
                                {classMap[student?.class_id]
                                  ? classLabel(classMap[student.class_id])
                                  : "—"}
                              </td>
                              <td className="p-3">
                                {examMap[mark.exam_id]?.name || "—"}
                              </td>
                              <td className="p-3">
                                {subjectMap[mark.subject_id]?.name || "—"}
                              </td>
                              <td className="p-3 font-semibold">
                                {mark.score}
                              </td>
                              <td className="p-3">
                                {grade844(Number(mark.score))}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                    {academicMarks.length > 200 && (
                      <p className="mt-3 text-xs text-gray-500">
                        Showing the first 200 records. Export CSV for all records.
                      </p>
                    )}
                  </div>
                )}
              </div>
            </section>
          )}

          {activeTab === "attendance" && (
            <section className="space-y-6">
              <div className="flex flex-wrap items-end gap-3 rounded-xl border bg-white p-4 print:hidden">
                <div>
                  <label className="mb-1 block text-xs text-gray-500">
                    From
                  </label>
                  <input
                    type="date"
                    value={attendanceFrom}
                    onChange={(e) => setAttendanceFrom(e.target.value)}
                    className="rounded-lg border px-3 py-2 text-sm"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs text-gray-500">
                    To
                  </label>
                  <input
                    type="date"
                    value={attendanceTo}
                    onChange={(e) => setAttendanceTo(e.target.value)}
                    className="rounded-lg border px-3 py-2 text-sm"
                  />
                </div>

                <button
                  onClick={exportAttendance}
                  className="flex items-center gap-2 rounded-lg bg-green-600 px-4 py-2 text-sm font-semibold text-white"
                >
                  <Download size={16} />
                  Export attendance
                </button>
              </div>

              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
                <StatCard
                  title="Attendance rate"
                  value={`${attendanceSummary.rate.toFixed(1)}%`}
                  subtitle="Present and late, excluding excused"
                  icon={ClipboardCheck}
                />
                <StatCard
                  title="Present"
                  value={attendanceSummary.present}
                  icon={Users}
                />
                <StatCard
                  title="Absent"
                  value={attendanceSummary.absent}
                  icon={CalendarDays}
                />
                <StatCard
                  title="Late"
                  value={attendanceSummary.late}
                  icon={CalendarDays}
                />
                <StatCard
                  title="Excused"
                  value={attendanceSummary.excused}
                  icon={ClipboardCheck}
                />
              </div>

              <div className="rounded-xl border bg-white p-5">
                <h2 className="mb-4 font-bold text-gray-900">
                  Attendance by class
                </h2>

                {attendanceByClass.length === 0 ? (
                  <EmptyState message="No attendance records found for this period." />
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead className="border-b bg-gray-50 text-gray-600">
                        <tr>
                          <th className="p-3">Class</th>
                          <th className="p-3">Present</th>
                          <th className="p-3">Absent</th>
                          <th className="p-3">Late</th>
                          <th className="p-3">Excused</th>
                          <th className="p-3">Attendance rate</th>
                        </tr>
                      </thead>
                      <tbody>
                        {attendanceByClass.map((item) => (
                          <tr key={item.classId} className="border-b">
                            <td className="p-3 font-medium">
                              {item.className}
                            </td>
                            <td className="p-3">{item.present}</td>
                            <td className="p-3">{item.absent}</td>
                            <td className="p-3">{item.late}</td>
                            <td className="p-3">{item.excused}</td>
                            <td className="p-3 font-semibold">
                              {item.rate.toFixed(1)}%
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              <div className="rounded-xl border bg-white p-5">
                <h2 className="mb-4 font-bold text-gray-900">
                  Attendance records
                </h2>

                {attendanceFiltered.length === 0 ? (
                  <EmptyState message="No attendance records available." />
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead className="border-b bg-gray-50 text-gray-600">
                        <tr>
                          <th className="p-3">Date</th>
                          <th className="p-3">Admission No.</th>
                          <th className="p-3">Student</th>
                          <th className="p-3">Class</th>
                          <th className="p-3">Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {attendanceFiltered.slice(0, 200).map((record, index) => (
                          <tr
                            key={`${record.student_id}-${record.attendance_date}-${index}`}
                            className="border-b"
                          >
                            <td className="p-3">
                              {formatDate(record.attendance_date)}
                            </td>
                            <td className="p-3">
                              {studentMap[record.student_id]?.admission_number || "—"}
                            </td>
                            <td className="p-3">
                              {studentMap[record.student_id]?.full_name || "Unknown"}
                            </td>
                            <td className="p-3">
                              {classMap[record.class_id]
                                ? classLabel(classMap[record.class_id])
                                : "—"}
                            </td>
                            <td className="p-3 capitalize">
                              {record.status}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                    {attendanceFiltered.length > 200 && (
                      <p className="mt-3 text-xs text-gray-500">
                        Showing the first 200 records. Export CSV for all records.
                      </p>
                    )}
                  </div>
                )}
              </div>
            </section>
          )}

          {activeTab === "finance" && (
            <section className="space-y-6">
              <div className="flex flex-wrap items-end gap-3 rounded-xl border bg-white p-4 print:hidden">
                <div>
                  <label className="mb-1 block text-xs text-gray-500">
                    From
                  </label>
                  <input
                    type="date"
                    value={financeFrom}
                    onChange={(e) => setFinanceFrom(e.target.value)}
                    className="rounded-lg border px-3 py-2 text-sm"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs text-gray-500">
                    To
                  </label>
                  <input
                    type="date"
                    value={financeTo}
                    onChange={(e) => setFinanceTo(e.target.value)}
                    className="rounded-lg border px-3 py-2 text-sm"
                  />
                </div>

                <button
                  onClick={exportFinance}
                  className="flex items-center gap-2 rounded-lg bg-green-600 px-4 py-2 text-sm font-semibold text-white"
                >
                  <Download size={16} />
                  Export transactions
                </button>

                <button
                  onClick={exportWithdrawals}
                  className="flex items-center gap-2 rounded-lg border px-4 py-2 text-sm font-semibold"
                >
                  <Download size={16} />
                  Export withdrawals
                </button>
              </div>

              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <StatCard
                  title="Transaction records"
                  value={financeSummary.count}
                  icon={Wallet}
                />
                <StatCard
                  title="Transaction amount"
                  value={formatMoney(financeSummary.total)}
                  subtitle="Total of displayed transaction records"
                  icon={BarChart3}
                />
                <StatCard
                  title="Pending withdrawals"
                  value={financeSummary.pendingCount}
                  subtitle={formatMoney(financeSummary.pendingAmount)}
                  icon={CalendarDays}
                />
                <StatCard
                  title="Approved withdrawals"
                  value={financeSummary.approvedCount}
                  subtitle={`${financeSummary.rejectedCount} rejected`}
                  icon={ClipboardCheck}
                />
              </div>

              <div className="rounded-xl border bg-white p-5">
                <h2 className="mb-4 font-bold text-gray-900">
                  Transactions by type
                </h2>

                {financeSummary.types.length === 0 ? (
                  <EmptyState message="No financial transactions found." />
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead className="border-b bg-gray-50 text-gray-600">
                        <tr>
                          <th className="p-3">Transaction type</th>
                          <th className="p-3">Number of records</th>
                          <th className="p-3">Total amount</th>
                        </tr>
                      </thead>
                      <tbody>
                        {financeSummary.types.map((item) => (
                          <tr key={item.type} className="border-b">
                            <td className="p-3 font-medium capitalize">
                              {item.type.replaceAll("_", " ")}
                            </td>
                            <td className="p-3">{item.count}</td>
                            <td className="p-3 font-semibold">
                              {formatMoney(item.amount)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              <div className="rounded-xl border bg-white p-5">
                <h2 className="mb-4 font-bold text-gray-900">
                  Financial transactions
                </h2>

                {financeFiltered.length === 0 ? (
                  <EmptyState message="No financial transactions found for this period." />
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead className="border-b bg-gray-50 text-gray-600">
                        <tr>
                          <th className="p-3">Date</th>
                          <th className="p-3">Student</th>
                          <th className="p-3">Admission No.</th>
                          <th className="p-3">Type</th>
                          <th className="p-3">Amount</th>
                          <th className="p-3">Method</th>
                          <th className="p-3">Receipt</th>
                        </tr>
                      </thead>
                      <tbody>
                        {financeFiltered.slice(0, 200).map((item) => (
                          <tr key={item.id} className="border-b">
                            <td className="p-3">
                              {formatDate(item.created_at)}
                            </td>
                            <td className="p-3">
                              {studentMap[item.student_id]?.full_name || "—"}
                            </td>
                            <td className="p-3">
                              {studentMap[item.student_id]?.admission_number || "—"}
                            </td>
                            <td className="p-3 capitalize">
                              {(item.transaction_type || "—").replaceAll("_", " ")}
                            </td>
                            <td className="p-3 font-semibold">
                              {formatMoney(item.amount)}
                            </td>
                            <td className="p-3">
                              {item.payment_method || "—"}
                            </td>
                            <td className="p-3">
                              {item.receipt_number || "—"}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                    {financeFiltered.length > 200 && (
                      <p className="mt-3 text-xs text-gray-500">
                        Showing the first 200 records. Export CSV for all records.
                      </p>
                    )}
                  </div>
                )}
              </div>

              <div className="rounded-xl border bg-white p-5">
                <h2 className="mb-4 font-bold text-gray-900">
                  Withdrawal requests
                </h2>

                {withdrawals.length === 0 ? (
                  <EmptyState message="No withdrawal requests found." />
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead className="border-b bg-gray-50 text-gray-600">
                        <tr>
                          <th className="p-3">Student</th>
                          <th className="p-3">Admission No.</th>
                          <th className="p-3">Amount</th>
                          <th className="p-3">Purpose</th>
                          <th className="p-3">Status</th>
                          <th className="p-3">Requested</th>
                          <th className="p-3">Processed</th>
                        </tr>
                      </thead>
                      <tbody>
                        {withdrawals.slice(0, 200).map((item) => (
                          <tr key={item.id} className="border-b">
                            <td className="p-3">
                              {studentMap[item.student_id]?.full_name || "—"}
                            </td>
                            <td className="p-3">
                              {studentMap[item.student_id]?.admission_number || "—"}
                            </td>
                            <td className="p-3 font-semibold">
                              {formatMoney(item.amount)}
                            </td>
                            <td className="p-3">{item.purpose || "—"}</td>
                            <td className="p-3 capitalize">
                              {item.status || "—"}
                            </td>
                            <td className="p-3">
                              {formatDate(item.requested_at)}
                            </td>
                            <td className="p-3">
                              {formatDate(item.processed_at)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              <p className="text-xs text-gray-500">
                Financial transaction totals represent recorded student-account
                transactions. They should not be interpreted as the school's
                complete income or expenditure statement.
              </p>
            </section>
          )}
        </>
      )}
    </div>
  );
}
