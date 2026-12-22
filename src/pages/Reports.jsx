import { useCallback, useEffect, useMemo, useState } from "react";
import {
  FileText,
  GraduationCap,
  BedDouble,
  Wallet,
  Building2,
  Printer,
  RefreshCw,
  Search,
  Download,
  ClipboardList,
  Users,
  CalendarDays,
  ShieldCheck,
  X,
  FileSpreadsheet,
} from "lucide-react";

import { supabase, SCHOOL_ID } from "../lib/supabase";
import { useAuth } from "../auth/AuthContext";

const SCHOOL_NAME = "St. Peters Ngonyi Senior Hybrid School";

const OFFICES = [
  {
    id: "academics",
    name: "Office of Academics",
    description: "Academic records, examination performance and class reports.",
    icon: GraduationCap,
  },
  {
    id: "boarding",
    name: "Office of Boarding",
    description: "Boarding records, welfare, leave-outs and student accounts.",
    icon: BedDouble,
  },
  {
    id: "finance",
    name: "Office of Finance",
    description: "Student financial statements, transactions and balances.",
    icon: Wallet,
  },
  {
    id: "administration",
    name: "Office of Administration",
    description: "Student registers, attendance and general school records.",
    icon: Building2,
  },
];

const REPORTS = {
  academics: [
    { id: "academic-performance", name: "Examination Performance Report" },
    { id: "student-transcript", name: "Student Academic Transcript" },
    { id: "class-register", name: "Class Student Register" },
  ],
  boarding: [
    { id: "boarding-overview", name: "Boarding Welfare Report" },
    { id: "leave-outs", name: "Student Leave-out Register" },
    { id: "health-welfare", name: "Health and Welfare Report" },
    { id: "boarding-financial", name: "Boarding Student Money Report" },
  ],
  finance: [
    { id: "financial-balances", name: "Student Account Balance Report" },
    { id: "financial-transactions", name: "Financial Transactions Report" },
    { id: "withdrawals", name: "Student Withdrawal Requests" },
    { id: "student-statement", name: "Individual Student Statement" },
  ],
  administration: [
    { id: "student-register", name: "Official Student Register" },
    { id: "attendance-report", name: "Attendance Report" },
  ],
};

const today = () => new Date().toISOString().slice(0, 10);

const formatDate = (value) => {
  if (!value) return "—";

  return new Date(value).toLocaleDateString("en-KE", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

const formatDateTime = (value) => {
  if (!value) return "—";

  return new Date(value).toLocaleString("en-KE", {
    dateStyle: "medium",
    timeStyle: "short",
  });
};

const money = (value) =>
  `KES ${Number(value || 0).toLocaleString("en-KE", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

const escapeHTML = (value) =>
  String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");

const gradeFor = (score, curriculum) => {
  const mark = Number(score);

  if (!Number.isFinite(mark)) return "—";

  if (String(curriculum || "").toLowerCase().includes("cbc")) {
    if (mark >= 80) return "EE";
    if (mark >= 60) return "ME";
    if (mark >= 40) return "AE";
    return "BE";
  }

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
};

const createReference = () => {
  const date = new Date();
  const stamp = date
    .toISOString()
    .replace(/[-:TZ.]/g, "")
    .slice(0, 14);

  return `SPN-${stamp}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
};

function QRCode({ reference }) {
  const qrText = `${SCHOOL_NAME} | Document Reference: ${reference}`;
  const imageUrl = `https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=${encodeURIComponent(
    qrText
  )}`;

  return (
    <div className="doc-qr">
      <img src={imageUrl} alt="Document reference QR code" />
      <small>DOCUMENT REFERENCE</small>
      <strong>{reference}</strong>
    </div>
  );
}

function OfficialDocument({
  title,
  office,
  reference,
  preparedBy,
  children,
}) {
  return (
    <div className="official-document">
      <div className="document-letterhead">
        <div className="school-emblem">SPN</div>

        <div className="school-heading">
          <h1>{SCHOOL_NAME}</h1>
          <p>OFFICIAL SCHOOL DOCUMENT</p>
          <span>{office}</span>
        </div>

        <div className="document-seal">OFFICIAL<br />RECORD</div>
      </div>

      <div className="document-divider" />

      <div className="document-heading">
        <h2>{title}</h2>
        <div className="document-meta">
          <span>
            <b>Reference:</b> {reference}
          </span>
          <span>
            <b>Date issued:</b> {formatDate(new Date())}
          </span>
        </div>
      </div>

      <div className="document-content">{children}</div>

      <div className="document-footer">
        <div className="signature-area">
          <div className="signature-line" />
          <strong>{preparedBy || "Issuing Officer"}</strong>
          <span>Prepared by / Designation</span>
        </div>

        <div className="signature-area">
          <div className="signature-line" />
          <strong>Head of Department</strong>
          <span>Signature</span>
        </div>

        <div className="signature-area">
          <div className="signature-line" />
          <strong>Principal</strong>
          <span>Official school stamp</span>
        </div>
      </div>

      <div className="document-bottom">
        <QRCode reference={reference} />
        <div className="document-disclaimer">
          <ShieldCheck size={16} />
          <span>
            This document is generated from the school's electronic records.
            Verify the information with the relevant school office.
          </span>
        </div>
      </div>
    </div>
  );
}

function DataTable({ columns, rows, emptyMessage = "No records found." }) {
  if (!rows?.length) {
    return <div className="empty-table">{emptyMessage}</div>;
  }

  return (
    <div className="document-table-wrap">
      <table className="document-table">
        <thead>
          <tr>
            {columns.map((column) => (
              <th key={column.key}>{column.label}</th>
            ))}
          </tr>
        </thead>

        <tbody>
          {rows.map((row, index) => (
            <tr key={row.id || index}>
              {columns.map((column) => (
                <td key={column.key}>
                  {column.render
                    ? column.render(row)
                    : row[column.key] ?? "—"}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function DocumentCentre() {
  const [office, setOffice] = useState("academics");
  const [reportType, setReportType] = useState("academic-performance");

  const [students, setStudents] = useState([]);
  const [classes, setClasses] = useState([]);
  const [exams, setExams] = useState([]);
  const [subjects, setSubjects] = useState([]);

  const [marks, setMarks] = useState([]);
  const [attendance, setAttendance] = useState([]);
  const [leaveOuts, setLeaveOuts] = useState([]);
  const [welfare, setWelfare] = useState([]);
  const [dormitories, setDormitories] = useState([]);
  const [allocations, setAllocations] = useState([]);

  const [balances, setBalances] = useState([]);
  const [transactions, setTransactions] = useState([]);
  const [withdrawals, setWithdrawals] = useState([]);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");

  const [selectedClass, setSelectedClass] = useState("");
  const [selectedStudent, setSelectedStudent] = useState("");
  const [selectedExam, setSelectedExam] = useState("");

  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");

  const [preparedBy, setPreparedBy] = useState("");
  const [preview, setPreview] = useState(false);
  const [reference, setReference] = useState("");

  const currentReport = useMemo(
    () => REPORTS[office]?.find((item) => item.id === reportType),
    [office, reportType]
  );

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const results = await Promise.all([
        supabase
          .from("students")
          .select(
            "id, admission_number, full_name, class_id, status, gender"
          )
          .eq("school_id", SCHOOL_ID)
          .eq("status", "active")
          .order("full_name"),

        supabase
          .from("classes")
          .select("id, class_name, stream, curriculum")
          .eq("school_id", SCHOOL_ID)
          .order("class_name"),

        supabase
          .from("exams")
          .select("id, name, term, year, max_marks")
          .eq("school_id", SCHOOL_ID)
          .order("created_at", { ascending: false }),

        supabase
          .from("subjects")
          .select("id, name, code")
          .eq("school_id", SCHOOL_ID)
          .order("name"),

        supabase
          .from("marks")
          .select("id, exam_id, subject_id, student_id, score")
          .eq("school_id", SCHOOL_ID),

        supabase
          .from("attendance_records")
          .select("student_id, class_id, attendance_date, status")
          .eq("school_id", SCHOOL_ID)
          .order("attendance_date", { ascending: false })
          .limit(5000),

        supabase
          .from("leave_outs")
          .select("id, student_id, reason, due_back, returned_at, created_at")
          .eq("school_id", SCHOOL_ID)
          .order("created_at", { ascending: false })
          .limit(1000),

        supabase
          .from("welfare_notes")
          .select("id, student_id, category, note, created_at")
          .eq("school_id", SCHOOL_ID)
          .order("created_at", { ascending: false })
          .limit(1000),

        supabase
          .from("dormitories")
          .select("id, name, capacity")
          .eq("school_id", SCHOOL_ID)
          .order("name"),

        supabase
          .from("bed_allocations")
          .select("student_id, dorm_id")
          .eq("school_id", SCHOOL_ID),

        supabase
          .from("student_financial_balances")
          .select(
            "student_id, school_id, admission_number, full_name, available_balance"
          )
          .eq("school_id", SCHOOL_ID)
          .order("full_name"),

        supabase
          .from("financial_transactions")
          .select(
            "id, student_id, transaction_type, payment_method, amount, receipt_number, reference_number, description, created_at"
          )
          .eq("school_id", SCHOOL_ID)
          .order("created_at", { ascending: false })
          .limit(2000),

        supabase
          .from("withdrawal_requests")
          .select(
            "id, student_id, amount, purpose, status, requested_at, rejection_reason"
          )
          .eq("school_id", SCHOOL_ID)
          .order("requested_at", { ascending: false })
          .limit(1000),
      ]);

      const [
        studentResult,
        classResult,
        examResult,
        subjectResult,
        markResult,
        attendanceResult,
        leaveResult,
        welfareResult,
        dormResult,
        allocationResult,
        balanceResult,
        transactionResult,
        withdrawalResult,
      ] = results;

      const allResults = results;

      const failed = allResults.find((result) => result.error);

      if (failed) {
        throw new Error(failed.error.message);
      }

      setStudents(studentResult.data || []);
      setClasses(classResult.data || []);
      setExams(examResult.data || []);
      setSubjects(subjectResult.data || []);

      setMarks(markResult.data || []);
      setAttendance(attendanceResult.data || []);
      setLeaveOuts(leaveResult.data || []);
      setWelfare(welfareResult.data || []);
      setDormitories(dormResult.data || []);
      setAllocations(allocationResult.data || []);

      setBalances(balanceResult.data || []);
      setTransactions(transactionResult.data || []);
      setWithdrawals(withdrawalResult.data || []);
    } catch (err) {
      setError(err.message || "Unable to load report data.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    const first = REPORTS[office]?.[0]?.id;
    setReportType(first || "");
    setPreview(false);
    setSearch("");
  }, [office]);

  const studentMap = useMemo(
    () => Object.fromEntries(students.map((student) => [student.id, student])),
    [students]
  );

  const classMap = useMemo(
    () => Object.fromEntries(classes.map((item) => [item.id, item])),
    [classes]
  );

  const subjectMap = useMemo(
    () => Object.fromEntries(subjects.map((item) => [item.id, item])),
    [subjects]
  );

  const examMap = useMemo(
    () => Object.fromEntries(exams.map((item) => [item.id, item])),
    [exams]
  );

  const dormMap = useMemo(
    () => Object.fromEntries(dormitories.map((item) => [item.id, item])),
    [dormitories]
  );

  const filteredStudents = useMemo(() => {
    return students.filter((student) => {
      const matchesClass =
        !selectedClass || student.class_id === selectedClass;

      const query = search.toLowerCase().trim();

      const matchesSearch =
        !query ||
        student.full_name?.toLowerCase().includes(query) ||
        student.admission_number?.toLowerCase().includes(query);

      return matchesClass && matchesSearch;
    });
  }, [students, selectedClass, search]);

  const selectedStudentData = studentMap[selectedStudent];

  const selectedExamData = examMap[selectedExam];

  const selectedStudentMarks = marks.filter(
    (mark) =>
      mark.student_id === selectedStudent &&
      (!selectedExam || mark.exam_id === selectedExam)
  );

  const classStudents = filteredStudents;

  const academicRows = marks
    .filter((mark) => {
      const student = studentMap[mark.student_id];

      return (
        (!selectedExam || mark.exam_id === selectedExam) &&
        (!selectedClass || student?.class_id === selectedClass)
      );
    })
    .map((mark) => ({
      ...mark,
      student: studentMap[mark.student_id],
      subject: subjectMap[mark.subject_id],
      exam: examMap[mark.exam_id],
    }))
    .filter((row) => row.student);

  const classAttendance = attendance.filter((record) => {
    const student = studentMap[record.student_id];

    const matchesClass =
      !selectedClass || student?.class_id === selectedClass;

    const matchesFrom =
      !dateFrom || record.attendance_date >= dateFrom;

    const matchesTo =
      !dateTo || record.attendance_date <= dateTo;

    return matchesClass && matchesFrom && matchesTo;
  });

  const filteredLeaveOuts = leaveOuts.filter((item) => {
    const student = studentMap[item.student_id];

    const query = search.toLowerCase().trim();

    const matchesSearch =
      !query ||
      student?.full_name?.toLowerCase().includes(query) ||
      student?.admission_number?.toLowerCase().includes(query);

    return matchesSearch;
  });

  const filteredWelfare = welfare.filter((item) => {
    const student = studentMap[item.student_id];

    const query = search.toLowerCase().trim();

    const matchesSearch =
      !query ||
      student?.full_name?.toLowerCase().includes(query) ||
      student?.admission_number?.toLowerCase().includes(query);

    return matchesSearch;
  });

  const filteredBalances = balances.filter((item) => {
    const query = search.toLowerCase().trim();

    return (
      !query ||
      item.full_name?.toLowerCase().includes(query) ||
      item.admission_number?.toLowerCase().includes(query)
    );
  });

  const filteredTransactions = transactions.filter((item) => {
    const student = studentMap[item.student_id];

    const query = search.toLowerCase().trim();

    const matchesSearch =
      !query ||
      student?.full_name?.toLowerCase().includes(query) ||
      student?.admission_number?.toLowerCase().includes(query) ||
      item.receipt_number?.toLowerCase().includes(query);

    const date = item.created_at?.slice(0, 10);

    return (
      matchesSearch &&
      (!dateFrom || date >= dateFrom) &&
      (!dateTo || date <= dateTo)
    );
  });

  const filteredWithdrawals = withdrawals.filter((item) => {
    const student = studentMap[item.student_id];

    const query = search.toLowerCase().trim();

    return (
      !query ||
      student?.full_name?.toLowerCase().includes(query) ||
      student?.admission_number?.toLowerCase().includes(query)
    );
  });

  const generateDocument = () => {
    setReference(createReference());
    setPreview(true);
  };

  const printReport = () => {
    window.print();
  };

  const exportCSV = () => {
    let rows = [];
    let filename = `${reportType}.csv`;

    if (reportType === "student-register" || reportType === "class-register") {
      rows = classStudents.map((student) => ({
        Admission: student.admission_number,
        Name: student.full_name,
        Class: classMap[student.class_id]?.class_name || "",
        Stream: classMap[student.class_id]?.stream || "",
        Gender: student.gender || "",
      }));
    }

    if (reportType === "financial-balances" || reportType === "boarding-financial") {
      rows = filteredBalances.map((item) => ({
        Admission: item.admission_number,
        Student: item.full_name,
        Balance: item.available_balance,
      }));
    }

    if (reportType === "leave-outs") {
      rows = filteredLeaveOuts.map((item) => ({
        Student: studentMap[item.student_id]?.full_name || "",
        Admission: studentMap[item.student_id]?.admission_number || "",
        Reason: item.reason,
        Date: formatDate(item.created_at),
        ExpectedReturn: formatDate(item.due_back),
        Returned: item.returned_at ? "Yes" : "No",
      }));
    }

    if (reportType === "financial-transactions") {
      rows = filteredTransactions.map((item) => ({
        Student: studentMap[item.student_id]?.full_name || "",
        Admission: studentMap[item.student_id]?.admission_number || "",
        Type: item.transaction_type,
        Method: item.payment_method,
        Amount: item.amount,
        Receipt: item.receipt_number,
        Date: formatDateTime(item.created_at),
      }));
    }

    if (reportType === "withdrawals") {
      rows = filteredWithdrawals.map((item) => ({
        Student: studentMap[item.student_id]?.full_name || "",
        Amount: item.amount,
        Purpose: item.purpose,
        Status: item.status,
        Requested: formatDateTime(item.requested_at),
      }));
    }

    if (reportType === "health-welfare" || reportType === "boarding-overview") {
      rows = filteredWelfare.map((item) => ({
        Student: studentMap[item.student_id]?.full_name || "",
        Admission: studentMap[item.student_id]?.admission_number || "",
        Category: item.category,
        Note: item.note,
        Date: formatDateTime(item.created_at),
      }));
    }

    if (reportType === "attendance-report") {
      rows = classAttendance.map((item) => ({
        Student: studentMap[item.student_id]?.full_name || "",
        Admission: studentMap[item.student_id]?.admission_number || "",
        Date: item.attendance_date,
        Status: item.status,
      }));
    }

    if (reportType === "academic-performance") {
      rows = academicRows.map((item) => ({
        Student: item.student?.full_name || "",
        Admission: item.student?.admission_number || "",
        Subject: item.subject?.name || "",
        Exam: item.exam?.name || "",
        Score: item.score,
      }));
    }

    if (reportType === "student-transcript") {
      rows = selectedStudentMarks.map((item) => ({
        Subject: subjectMap[item.subject_id]?.name || "",
        Examination: examMap[item.exam_id]?.name || "",
        Term: examMap[item.exam_id]?.term || "",
        Year: examMap[item.exam_id]?.year || "",
        Score: item.score,
        Grade: gradeFor(
          item.score,
          classMap[selectedStudentData?.class_id]?.curriculum
        ),
      }));
    }

    if (!rows.length) {
      alert("There is no data to export for this report.");
      return;
    }

    const headers = Object.keys(rows[0]);

    const csv = [
      headers.join(","),
      ...rows.map((row) =>
        headers
          .map((header) => `"${String(row[header] ?? "").replaceAll('"', '""')}"`)
          .join(",")
      ),
    ].join("\n");

    const blob = new Blob([csv], {
      type: "text/csv;charset=utf-8;",
    });

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = filename;
    link.click();

    URL.revokeObjectURL(url);
  };

  const renderDocumentBody = () => {
    switch (reportType) {
      case "student-register":
      case "class-register":
        return (
          <>
            <p className="document-intro">
              This register contains the active students recorded in the
              school's electronic student management system.
            </p>

            <DataTable
              columns={[
                { key: "number", label: "#" , render: (_, index) => index + 1 },
                { key: "admission_number", label: "Admission No." },
                { key: "full_name", label: "Student Name" },
                {
                  key: "class",
                  label: "Class",
                  render: (row) => {
                    const item = classMap[row.class_id];
                    return item
                      ? `${item.class_name}${item.stream ? ` - ${item.stream}` : ""}`
                      : "—";
                  },
                },
                { key: "gender", label: "Gender" },
              ]}
              rows={classStudents}
            />

            <div className="document-summary">
              Total registered students: <b>{classStudents.length}</b>
            </div>
          </>
        );

      case "academic-performance":
        return (
          <>
            <div className="document-info-grid">
              <span>
                <b>Examination:</b>{" "}
                {selectedExamData?.name || "All examinations"}
              </span>
              <span>
                <b>Class:</b>{" "}
                {selectedClass
                  ? classMap[selectedClass]?.class_name
                  : "All classes"}
              </span>
            </div>

            <DataTable
              columns={[
                { key: "student", label: "Student", render: (row) => row.student?.full_name },
                { key: "admission", label: "Admission No.", render: (row) => row.student?.admission_number },
                { key: "subject", label: "Subject", render: (row) => row.subject?.name },
                { key: "exam", label: "Examination", render: (row) => row.exam?.name },
                { key: "score", label: "Score", render: (row) => row.score },
                {
                  key: "grade",
                  label: "Grade",
                  render: (row) =>
                    gradeFor(
                      row.score,
                      classMap[row.student?.class_id]?.curriculum
                    ),
                },
              ]}
              rows={academicRows}
            />

            <div className="document-summary">
              Total examination records: <b>{academicRows.length}</b>
            </div>
          </>
        );

      case "student-transcript": {
        const curriculum =
          classMap[selectedStudentData?.class_id]?.curriculum;

        const total = selectedStudentMarks.reduce(
          (sum, item) => sum + Number(item.score || 0),
          0
        );

        const average = selectedStudentMarks.length
          ? total / selectedStudentMarks.length
          : 0;

        return (
          <>
            <div className="student-profile-document">
              <div>
                <span>Student Name</span>
                <strong>{selectedStudentData?.full_name || "—"}</strong>
              </div>
              <div>
                <span>Admission Number</span>
                <strong>{selectedStudentData?.admission_number || "—"}</strong>
              </div>
              <div>
                <span>Class</span>
                <strong>
                  {classMap[selectedStudentData?.class_id]?.class_name || "—"}
                </strong>
              </div>
              <div>
                <span>Curriculum</span>
                <strong>{curriculum || "—"}</strong>
              </div>
            </div>

            <DataTable
              columns={[
                { key: "subject", label: "Subject", render: (row) => subjectMap[row.subject_id]?.name },
                { key: "exam", label: "Examination", render: (row) => examMap[row.exam_id]?.name },
                { key: "term", label: "Term", render: (row) => examMap[row.exam_id]?.term },
                { key: "year", label: "Year", render: (row) => examMap[row.exam_id]?.year },
                { key: "score", label: "Score", render: (row) => row.score },
                {
                  key: "grade",
                  label: "Grade",
                  render: (row) => gradeFor(row.score, curriculum),
                },
              ]}
              rows={selectedStudentMarks}
            />

            <div className="document-summary">
              Subjects / examination records: <b>{selectedStudentMarks.length}</b>
              <br />
              Average score: <b>{average.toFixed(2)}%</b>
            </div>
          </>
        );
      }

      case "boarding-overview":
        return (
          <>
            <div className="document-info-grid">
              <span>
                <b>Prepared by:</b> {preparedBy || "Boarding Office"}
              </span>
              <span>
                <b>Report date:</b> {formatDate(new Date())}
              </span>
            </div>

            <h3>Boarding Allocation</h3>

            <DataTable
              columns={[
                { key: "admission_number", label: "Admission No." },
                { key: "full_name", label: "Student" },
                {
                  key: "dormitory",
                  label: "Dormitory",
                  render: (row) => {
                    const allocation = allocations.find(
                      (item) => item.student_id === row.id
                    );
                    return dormMap[allocation?.dorm_id]?.name || "Not allocated";
                  },
                },
              ]}
              rows={classStudents}
            />

            <h3>Recent Welfare Notes</h3>

            <DataTable
              columns={[
                { key: "student", label: "Student", render: (row) => studentMap[row.student_id]?.full_name },
                { key: "category", label: "Category" },
                { key: "note", label: "Welfare / Boarding Issue" },
                { key: "date", label: "Date", render: (row) => formatDate(row.created_at) },
              ]}
              rows={filteredWelfare}
            />

            <h3>Student Leave-outs</h3>

            <DataTable
              columns={[
                { key: "student", label: "Student", render: (row) => studentMap[row.student_id]?.full_name },
                { key: "reason", label: "Reason" },
                { key: "due_back", label: "Expected Back", render: (row) => formatDate(row.due_back) },
                {
                  key: "status",
                  label: "Status",
                  render: (row) => row.returned_at ? "Returned" : "Not returned",
                },
              ]}
              rows={filteredLeaveOuts}
            />
          </>
        );

      case "leave-outs":
        return (
          <>
            <p className="document-intro">
              Official record of student leave-outs and return status.
            </p>

            <DataTable
              columns={[
                { key: "student", label: "Student", render: (row) => studentMap[row.student_id]?.full_name },
                { key: "admission", label: "Admission No.", render: (row) => studentMap[row.student_id]?.admission_number },
                { key: "reason", label: "Reason" },
                { key: "issued", label: "Date Issued", render: (row) => formatDate(row.created_at) },
                { key: "due_back", label: "Expected Return", render: (row) => formatDate(row.due_back) },
                { key: "returned", label: "Actual Return", render: (row) => formatDateTime(row.returned_at) },
                { key: "status", label: "Status", render: (row) => row.returned_at ? "Returned" : "Outstanding" },
              ]}
              rows={filteredLeaveOuts}
            />
          </>
        );

      case "health-welfare":
        return (
          <>
            <p className="document-intro">
              This report contains welfare records entered by the school.
              Health entries are identified through the Health category.
            </p>

            <DataTable
              columns={[
                { key: "student", label: "Student", render: (row) => studentMap[row.student_id]?.full_name },
                { key: "admission", label: "Admission No.", render: (row) => studentMap[row.student_id]?.admission_number },
                { key: "category", label: "Category" },
                { key: "note", label: "Welfare / Health Note" },
                { key: "date", label: "Recorded On", render: (row) => formatDateTime(row.created_at) },
              ]}
              rows={filteredWelfare}
            />
          </>
        );

      case "boarding-financial":
      case "financial-balances":
        return (
          <>
            <p className="document-intro">
              Student account balances as recorded in the school's financial
              ledger. These figures represent available student account
              balances and are not general school revenue.
            </p>

            <DataTable
              columns={[
                { key: "admission_number", label: "Admission No." },
                { key: "full_name", label: "Student Name" },
                {
                  key: "available_balance",
                  label: "Available Balance",
                  render: (row) => money(row.available_balance),
                },
              ]}
              rows={filteredBalances}
            />

            <div className="document-summary">
              Total student account balances:{" "}
              <b>
                {money(
                  filteredBalances.reduce(
                    (sum, item) => sum + Number(item.available_balance || 0),
                    0
                  )
                )}
              </b>
            </div>
          </>
        );

      case "financial-transactions":
        return (
          <>
            <DataTable
              columns={[
                { key: "student", label: "Student", render: (row) => studentMap[row.student_id]?.full_name },
                { key: "admission", label: "Admission No.", render: (row) => studentMap[row.student_id]?.admission_number },
                { key: "type", label: "Transaction", render: (row) => row.transaction_type },
                { key: "method", label: "Payment Method", render: (row) => row.payment_method },
                { key: "amount", label: "Amount", render: (row) => money(row.amount) },
                { key: "receipt", label: "Receipt No.", render: (row) => row.receipt_number },
                { key: "date", label: "Date", render: (row) => formatDateTime(row.created_at) },
              ]}
              rows={filteredTransactions}
            />
          </>
        );

      case "withdrawals":
        return (
          <>
            <DataTable
              columns={[
                { key: "student", label: "Student", render: (row) => studentMap[row.student_id]?.full_name },
                { key: "amount", label: "Amount", render: (row) => money(row.amount) },
                { key: "purpose", label: "Purpose" },
                { key: "status", label: "Status" },
                { key: "requested", label: "Date Requested", render: (row) => formatDateTime(row.requested_at) },
                { key: "reason", label: "Rejection Reason", render: (row) => row.rejection_reason || "—" },
              ]}
              rows={filteredWithdrawals}
            />
          </>
        );

      case "student-statement": {
        const studentTransactions = transactions.filter(
          (item) => item.student_id === selectedStudent
        );

        return (
          <>
            <div className="student-profile-document">
              <div>
                <span>Student Name</span>
                <strong>{selectedStudentData?.full_name || "—"}</strong>
              </div>
              <div>
                <span>Admission Number</span>
                <strong>{selectedStudentData?.admission_number || "—"}</strong>
              </div>
              <div>
                <span>Available Balance</span>
                <strong>
                  {money(
                    balances.find((item) => item.student_id === selectedStudent)
                      ?.available_balance
                  )}
                </strong>
              </div>
            </div>

            <DataTable
              columns={[
                { key: "date", label: "Date", render: (row) => formatDateTime(row.created_at) },
                { key: "receipt", label: "Receipt", render: (row) => row.receipt_number },
                { key: "type", label: "Transaction", render: (row) => row.transaction_type },
                { key: "method", label: "Method", render: (row) => row.payment_method },
                { key: "amount", label: "Amount", render: (row) => money(row.amount) },
                { key: "description", label: "Description", render: (row) => row.description },
              ]}
              rows={studentTransactions}
            />
          </>
        );
      }

      case "attendance-report": {
        const counts = {
          present: classAttendance.filter((item) => item.status === "present").length,
          absent: classAttendance.filter((item) => item.status === "absent").length,
          late: classAttendance.filter((item) => item.status === "late").length,
          excused: classAttendance.filter((item) => item.status === "excused").length,
        };

        const counted = counts.present + counts.absent + counts.late;

        const rate = counted
          ? ((counts.present + counts.late) / counted) * 100
          : 0;

        return (
          <>
            <div className="document-info-grid">
              <span><b>Present:</b> {counts.present}</span>
              <span><b>Absent:</b> {counts.absent}</span>
              <span><b>Late:</b> {counts.late}</span>
              <span><b>Excused:</b> {counts.excused}</span>
              <span><b>Attendance rate:</b> {rate.toFixed(1)}%</span>
            </div>

            <DataTable
              columns={[
                { key: "student", label: "Student", render: (row) => studentMap[row.student_id]?.full_name },
                { key: "admission", label: "Admission No.", render: (row) => studentMap[row.student_id]?.admission_number },
                { key: "date", label: "Date", render: (row) => formatDate(row.attendance_date) },
                { key: "status", label: "Status" },
              ]}
              rows={classAttendance}
            />
          </>
        );
      }

      default:
        return <p>Select a report to continue.</p>;
    }
  };

  return (
    <div className="document-centre">
      <style>{`
        .document-centre {
          color: #172033;
          font-family: Arial, sans-serif;
        }

        .dc-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 16px;
          flex-wrap: wrap;
          margin-bottom: 22px;
        }

        .dc-header h1 {
          font-size: 25px;
          margin: 0 0 6px;
          font-weight: 800;
        }

        .dc-header p {
          margin: 0;
          color: #64748b;
          font-size: 13px;
        }

        .dc-refresh, .dc-button {
          border: 0;
          border-radius: 8px;
          padding: 11px 15px;
          display: inline-flex;
          align-items: center;
          gap: 8px;
          cursor: pointer;
          font-weight: 700;
          font-size: 13px;
        }

        .dc-refresh {
          background: #eef2ff;
          color: #3730a3;
        }

        .dc-button.primary {
          background: #173b69;
          color: white;
        }

        .dc-button.secondary {
          background: #e8edf4;
          color: #26364c;
        }

        .dc-offices {
          display: grid;
          grid-template-columns: repeat(4, minmax(0, 1fr));
          gap: 12px;
          margin-bottom: 22px;
        }

        .dc-office {
          text-align: left;
          border: 1px solid #e2e8f0;
          border-radius: 12px;
          padding: 17px;
          background: white;
          cursor: pointer;
          transition: .2s;
        }

        .dc-office.active {
          border: 2px solid #234b78;
          background: #f0f5fb;
        }

        .dc-office-icon {
          width: 38px;
          height: 38px;
          display: grid;
          place-items: center;
          border-radius: 10px;
          background: #e7eef7;
          color: #234b78;
          margin-bottom: 12px;
        }

        .dc-office strong {
          display: block;
          font-size: 13px;
          margin-bottom: 6px;
        }

        .dc-office small {
          display: block;
          color: #64748b;
          line-height: 1.5;
          font-size: 11px;
        }

        .dc-panel {
          background: white;
          border: 1px solid #e2e8f0;
          border-radius: 12px;
          padding: 20px;
          margin-bottom: 20px;
        }

        .dc-panel h2 {
          font-size: 17px;
          margin: 0 0 16px;
        }

        .dc-report-grid {
          display: grid;
          grid-template-columns: repeat(3, minmax(0, 1fr));
          gap: 10px;
        }

        .dc-report {
          border: 1px solid #e2e8f0;
          border-radius: 9px;
          padding: 13px;
          background: #fff;
          cursor: pointer;
          text-align: left;
          font-size: 12px;
          font-weight: 700;
          color: #334155;
        }

        .dc-report.active {
          background: #eff6ff;
          border-color: #37628e;
          color: #173b69;
        }

        .dc-filters {
          display: grid;
          grid-template-columns: repeat(4, minmax(0, 1fr));
          gap: 12px;
          margin-top: 18px;
        }

        .dc-field label {
          display: block;
          font-size: 11px;
          font-weight: 700;
          color: #64748b;
          margin-bottom: 6px;
        }

        .dc-field input, .dc-field select {
          width: 100%;
          box-sizing: border-box;
          padding: 10px;
          border: 1px solid #cbd5e1;
          border-radius: 7px;
          background: white;
          color: #172033;
          font-size: 12px;
        }

        .dc-actions {
          display: flex;
          flex-wrap: wrap;
          gap: 10px;
          margin-top: 18px;
        }

        .dc-error {
          background: #fff1f2;
          color: #be123c;
          padding: 12px;
          border-radius: 8px;
          margin-bottom: 15px;
          font-size: 13px;
        }

        .dc-loading {
          padding: 20px;
          text-align: center;
          color: #64748b;
        }

        .document-overlay {
          position: fixed;
          inset: 0;
          z-index: 9999;
          background: #e2e8f0;
          overflow: auto;
          padding: 24px;
        }

        .document-toolbar {
          max-width: 210mm;
          margin: 0 auto 15px;
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 10px;
        }

        .official-document {
          width: 210mm;
          min-height: 297mm;
          box-sizing: border-box;
          margin: auto;
          padding: 17mm 16mm;
          background: white;
          color: #172033;
          box-shadow: 0 5px 30px rgba(15,23,42,.12);
          position: relative;
        }

        .document-letterhead {
          display: grid;
          grid-template-columns: 65px 1fr 65px;
          align-items: center;
          gap: 15px;
        }

        .school-emblem {
          width: 58px;
          height: 58px;
          display: grid;
          place-items: center;
          border: 3px double #173b69;
          border-radius: 50%;
          color: #173b69;
          font-weight: 900;
          font-size: 15px;
        }

        .school-heading {
          text-align: center;
        }

        .school-heading h1 {
          font-size: 20px;
          margin: 0 0 7px;
          color: #173b69;
          font-weight: 900;
          text-transform: uppercase;
        }

        .school-heading p {
          margin: 0 0 5px;
          font-size: 10px;
          font-weight: 800;
          letter-spacing: 2px;
        }

        .school-heading span {
          font-size: 10px;
          color: #475569;
        }

        .document-seal {
          border: 1px solid #173b69;
          color: #173b69;
          width: 58px;
          height: 58px;
          border-radius: 50%;
          display: grid;
          place-items: center;
          text-align: center;
          font-size: 8px;
          font-weight: 900;
        }

        .document-divider {
          border-top: 3px double #173b69;
          margin: 17px 0 22px;
        }

        .document-heading {
          text-align: center;
          margin-bottom: 24px;
        }

        .document-heading h2 {
          text-transform: uppercase;
          font-size: 17px;
          margin: 0 0 12px;
          color: #173b69;
        }

        .document-meta {
          display: flex;
          justify-content: space-between;
          gap: 10px;
          font-size: 10px;
          color: #475569;
          border-top: 1px solid #cbd5e1;
          border-bottom: 1px solid #cbd5e1;
          padding: 9px 0;
        }

        .document-content {
          font-size: 11px;
          min-height: 140mm;
        }

        .document-intro {
          font-size: 11px;
          line-height: 1.7;
          margin-bottom: 16px;
        }

        .document-content h3 {
          font-size: 12px;
          color: #173b69;
          margin: 22px 0 9px;
          text-transform: uppercase;
        }

        .document-table-wrap {
          width: 100%;
          overflow: visible;
          margin: 10px 0 18px;
        }

        .document-table {
          border-collapse: collapse;
          width: 100%;
          font-size: 9px;
        }

        .document-table th {
          background: #eaf0f7;
          color: #173b69;
          text-align: left;
          font-weight: 800;
          padding: 9px 7px;
          border: 1px solid #cbd5e1;
        }

        .document-table td {
          padding: 8px 7px;
          border: 1px solid #dbe2ea;
          line-height: 1.5;
          overflow-wrap: anywhere;
        }

        .document-table tbody tr:nth-child(even) {
          background: #f8fafc;
        }

        .empty-table {
          padding: 18px;
          border: 1px dashed #cbd5e1;
          color: #64748b;
          text-align: center;
          margin: 12px 0;
        }

        .document-summary {
          padding: 12px;
          background: #f1f5f9;
          border-left: 3px solid #173b69;
          line-height: 1.8;
          margin-top: 15px;
        }

        .document-info-grid {
          display: flex;
          flex-wrap: wrap;
          gap: 15px;
          padding: 12px;
          background: #f8fafc;
          border: 1px solid #dbe2ea;
          margin-bottom: 15px;
          line-height: 1.6;
        }

        .student-profile-document {
          display: grid;
          grid-template-columns: repeat(2, 1fr);
          gap: 12px;
          margin-bottom: 20px;
          padding: 14px;
          border: 1px solid #cbd5e1;
          background: #f8fafc;
        }

        .student-profile-document div span {
          display: block;
          font-size: 9px;
          color: #64748b;
          margin-bottom: 5px;
        }

        .student-profile-document div strong {
          font-size: 11px;
        }

        .document-footer {
          display: grid;
          grid-template-columns: repeat(3, 1fr);
          gap: 22px;
          margin-top: 50px;
          page-break-inside: avoid;
        }

        .signature-area {
          text-align: center;
          font-size: 9px;
        }

        .signature-line {
          border-top: 1px solid #334155;
          margin-bottom: 8px;
          margin-top: 35px;
        }

        .signature-area strong,
        .signature-area span {
          display: block;
          margin-bottom: 5px;
        }

        .signature-area span {
          color: #64748b;
        }

        .document-bottom {
          display: flex;
          justify-content: space-between;
          align-items: end;
          gap: 20px;
          margin-top: 25px;
          padding-top: 15px;
          border-top: 1px solid #cbd5e1;
        }

        .doc-qr {
          width: 95px;
          text-align: center;
        }

        .doc-qr img {
          width: 75px;
          height: 75px;
          display: block;
          margin: auto auto 5px;
        }

        .doc-qr small,
        .doc-qr strong {
          display: block;
          font-size: 7px;
          overflow-wrap: anywhere;
        }

        .document-disclaimer {
          display: flex;
          gap: 7px;
          align-items: center;
          max-width: 65%;
          color: #64748b;
          font-size: 8px;
          line-height: 1.5;
        }

        @media (max-width: 900px) {
          .dc-offices {
            grid-template-columns: repeat(2, 1fr);
          }

          .dc-report-grid {
            grid-template-columns: repeat(2, 1fr);
          }

          .dc-filters {
            grid-template-columns: repeat(2, 1fr);
          }

          .document-overlay {
            padding: 10px;
          }

          .official-document {
            width: 100%;
            min-height: auto;
            padding: 25px;
          }
        }

        @media print {
          @page {
            size: A4;
            margin: 0;
          }

          body {
            background: white !important;
            margin: 0 !important;
          }

          body * {
            visibility: hidden !important;
          }

          .document-overlay,
          .document-overlay * {
            visibility: visible !important;
          }

          .document-overlay {
            position: absolute !important;
            inset: 0 !important;
            overflow: visible !important;
            padding: 0 !important;
            background: white !important;
          }

          .document-toolbar {
            display: none !important;
          }

          .official-document {
            width: 210mm !important;
            min-height: 297mm !important;
            margin: 0 !important;
            padding: 15mm 16mm !important;
            box-shadow: none !important;
            page-break-after: always;
          }

          .document-table {
            page-break-inside: auto;
          }

          .document-table tr {
            page-break-inside: avoid;
          }

          .document-footer,
          .document-bottom {
            page-break-inside: avoid;
          }
        }
      `}</style>

      {!preview ? (
        <>
          <div className="dc-header">
            <div>
              <h1>Document Centre</h1>
              <p>
                Official reports, student records and institutional documents.
              </p>
            </div>

            <button
              className="dc-refresh"
              onClick={loadData}
              disabled={loading}
            >
              <RefreshCw size={16} />
              {loading ? "Loading..." : "Refresh Records"}
            </button>
          </div>

          {error && <div className="dc-error">{error}</div>}

          <div className="dc-offices">
            {OFFICES.map((item) => {
              const Icon = item.icon;

              return (
                <button
                  key={item.id}
                  className={`dc-office ${office === item.id ? "active" : ""}`}
                  onClick={() => setOffice(item.id)}
                >
                  <div className="dc-office-icon">
                    <Icon size={21} />
                  </div>
                  <strong>{item.name}</strong>
                  <small>{item.description}</small>
                </button>
              );
            })}
          </div>

          <div className="dc-panel">
            <h2>
              {OFFICES.find((item) => item.id === office)?.name}
            </h2>

            <div className="dc-report-grid">
              {REPORTS[office]?.map((item) => (
                <button
                  key={item.id}
                  className={`dc-report ${
                    reportType === item.id ? "active" : ""
                  }`}
                  onClick={() => setReportType(item.id)}
                >
                  <FileText size={15} style={{ marginRight: 7 }} />
                  {item.name}
                </button>
              ))}
            </div>

            <div className="dc-filters">
              <div className="dc-field">
                <label>Search student / admission number</label>
                <div style={{ position: "relative" }}>
                  <Search
                    size={15}
                    style={{
                      position: "absolute",
                      left: 10,
                      top: 11,
                      color: "#64748b",
                    }}
                  />
                  <input
                    style={{ paddingLeft: 32 }}
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                    placeholder="Search records..."
                  />
                </div>
              </div>

              <div className="dc-field">
                <label>Class</label>
                <select
                  value={selectedClass}
                  onChange={(event) => setSelectedClass(event.target.value)}
                >
                  <option value="">All classes</option>
                  {classes.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.class_name}
                      {item.stream ? ` - ${item.stream}` : ""}
                    </option>
                  ))}
                </select>
              </div>

              <div className="dc-field">
                <label>Examination</label>
                <select
                  value={selectedExam}
                  onChange={(event) => setSelectedExam(event.target.value)}
                >
                  <option value="">All examinations</option>
                  {exams.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.name} - {item.term} {item.year}
                    </option>
                  ))}
                </select>
              </div>

              <div className="dc-field">
                <label>Student</label>
                <select
                  value={selectedStudent}
                  onChange={(event) => setSelectedStudent(event.target.value)}
                >
                  <option value="">Select student</option>
                  {students.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.admission_number} - {item.full_name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="dc-field">
                <label>From date</label>
                <input
                  type="date"
                  value={dateFrom}
                  onChange={(event) => setDateFrom(event.target.value)}
                />
              </div>

              <div className="dc-field">
                <label>To date</label>
                <input
                  type="date"
                  value={dateTo}
                  onChange={(event) => setDateTo(event.target.value)}
                />
              </div>

              <div className="dc-field">
                <label>Prepared by / Officer</label>
                <input
                  value={preparedBy}
                  onChange={(event) => setPreparedBy(event.target.value)}
                  placeholder="Enter officer's name"
                />
              </div>
            </div>

            <div className="dc-actions">
              <button
                className="dc-button primary"
                onClick={generateDocument}
                disabled={loading || !reportType}
              >
                <FileText size={16} />
                Generate Official Document
              </button>

              <button
                className="dc-button secondary"
                onClick={exportCSV}
                disabled={loading}
              >
                <FileSpreadsheet size={16} />
                Export CSV
              </button>
            </div>
          </div>

          <div className="dc-panel">
            <h2>Document Information</h2>

            <div className="document-info-grid">
              <span>
                <b>Selected report:</b> {currentReport?.name || "—"}
              </span>
              <span>
                <b>Active students:</b> {students.length}
              </span>
              <span>
                <b>Classes:</b> {classes.length}
              </span>
              <span>
                <b>Examinations:</b> {exams.length}
              </span>
              <span>
                <b>Generated:</b> {formatDate(new Date())}
              </span>
            </div>
          </div>
        </>
      ) : (
        <div className="document-overlay">
          <div className="document-toolbar">
            <button
              className="dc-button secondary"
              onClick={() => setPreview(false)}
            >
              <X size={16} />
              Close Preview
            </button>

            <button className="dc-button primary" onClick={printReport}>
              <Printer size={16} />
              Print / Save PDF
            </button>
          </div>

          <OfficialDocument
            title={currentReport?.name || "Official School Report"}
            office={OFFICES.find((item) => item.id === office)?.name}
            reference={reference}
            preparedBy={preparedBy}
          >
            {renderDocumentBody()}
          </OfficialDocument>
        </div>
      )}
    </div>
  );
}


// Students must never reach the school-wide Document Centre. They get their own
// report card in Academics and their own account in Finance.
export default function Reports() {
  const { role } = useAuth();
  if (!role || role === "student") {
    return <div className="placeholder-card"><h2>Not available</h2>
      <p>Your report card is under Academics. Your account is under Finance.</p></div>;
  }
  return <DocumentCentre />;
}
