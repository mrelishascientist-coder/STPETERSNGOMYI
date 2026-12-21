import { useEffect, useState } from "react";
import { supabase, SCHOOL_ID } from "../lib/supabase";
import { downloadCSV } from "../lib/csv";
import { useAuth } from "../auth/AuthContext";

const studentCols = [["Admission no.", r => r.students?.admission_number], ["Student", r => r.students?.full_name]];
const reports = [
  { name: "Students", roles: ["admin", "teacher", "finance", "boarding"], table: "students", order: "full_name",
    select: "admission_number, full_name, status",
    cols: [["Admission no.", r => r.admission_number], ["Student", r => r.full_name], ["Status", r => r.status]] },
  { name: "Account balances", roles: ["admin", "finance"], table: "student_financial_balances", order: "full_name",
    select: "admission_number, full_name, available_balance",
    cols: [["Admission no.", r => r.admission_number], ["Student", r => r.full_name], ["Balance (KES)", r => r.available_balance]] },
  { name: "Discipline cases", roles: ["admin", "teacher"], table: "discipline_cases", order: "incident_date",
    select: "incident_date, offence, action, resolved, students(admission_number, full_name)",
    cols: [["Date", r => r.incident_date], ...studentCols, ["Offence", r => r.offence], ["Action", r => r.action], ["Status", r => r.resolved ? "Resolved" : "Open"]] },
  { name: "Leave-outs", roles: ["admin", "boarding"], table: "leave_outs", order: "due_back",
    select: "due_back, reason, returned_at, students(admission_number, full_name)",
    cols: [...studentCols, ["Reason", r => r.reason], ["Due back", r => r.due_back], ["Returned", r => r.returned_at?.slice(0, 10) || "Not yet"]] }
];

// Quotes each value and stops spreadsheet programs from running typed text as a formula
const cell = value => {
  const text = String(value ?? "");
  return `"${(/^[=+@\t\r]|^-(?!\d)/.test(text) ? `'${text}` : text).replace(/"/g, '""')}"`;
};

export default function Reports() {
  const { role } = useAuth();
  const allowed = reports.filter(r => r.roles.includes(role));
  const [report, setReport] = useState(allowed[0]);
  const [result, setResult] = useState({ rows: [], loading: true, error: "" });

  useEffect(() => {
    let current = true;
    (async () => {
      setResult({ rows: [], loading: true, error: "" });
      const rows = [];
      for (let from = 0; ; from += 1000) {
        const { data, error } = await supabase.from(report.table).select(report.select)
          .eq("school_id", SCHOOL_ID).order(report.order).range(from, from + 999);
        if (!current) return;
        if (error) return setResult({ rows: [], loading: false, error: error.message });
        rows.push(...data);
        if (data.length < 1000) break;
      }
      setResult({ rows, loading: false, error: "" });
    })();
    return () => { current = false; };
  }, [report]);

  const { rows, loading, error } = result;
  const download = () => downloadCSV(`${report.name.toLowerCase().replace(/ /g, "-")}-${new Date().toLocaleDateString("en-CA")}.csv`,
    [report.cols.map(c => cell(c[0])), ...rows.map(r => report.cols.map(c => cell(c[1](r))))].map(line => line.join(",")).join("\r\n"));

  return <div className="finance-page">
    <div className="welcome-row"><div><h1>Reports</h1><p className="muted">View a list, then download it to open in Excel.</p></div></div>
    <div className="tab-row">{allowed.map(r => <button key={r.name} className={`tab-button ${r === report ? "active" : ""}`}
      onClick={() => { setResult({ rows: [], loading: true, error: "" }); setReport(r); }}>{r.name}</button>)}</div>
    {error && <div className="error-message" role="alert">{error}</div>}
    <div className="finance-panel">
      <div className="panel-heading"><div><h2>{report.name}</h2><p>{loading ? "Loading…" : `${rows.length} records`}</p></div>
        <button className="primary-button" disabled={loading || !rows.length} onClick={download}>Download CSV</button></div>
      {rows.length > 0 ? <div className="table-wrap"><table>
        <thead><tr>{report.cols.map(c => <th key={c[0]}>{c[0]}</th>)}</tr></thead>
        <tbody>{rows.slice(0, 100).map((r, i) => <tr key={i}>{report.cols.map(c => <td key={c[0]}>{c[1](r)}</td>)}</tr>)}</tbody>
      </table></div> : !loading && !error && <p className="table-empty">No records yet.</p>}
      {rows.length > 100 && <p className="table-empty">Showing the first 100. The download has all of them.</p>}
    </div>
  </div>;
}
