import { useCallback, useEffect, useState } from "react";
import {
  RefreshCw, Wallet, ArrowUpFromLine, ReceiptText, Printer
} from "lucide-react";

import { supabase, SCHOOL_ID } from "../lib/supabase";
import { useAuth } from "../auth/AuthContext";
import { longDate } from "../lib/document";
import { issueDocument } from "../lib/verified";
import { fetchAll } from "../lib/fetchAll";

const money = value =>
  new Intl.NumberFormat("en-KE", {
    style: "currency",
    currency: "KES"
  }).format(Number(value || 0));

export default function Finance() {
  const { role, student, profile } = useAuth();

  const [balances, setBalances] = useState([]);
  const [transactions, setTransactions] = useState([]);
  const [withdrawals, setWithdrawals] = useState([]);
  const [students, setStudents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [range, setRange] = useState({ from: "", to: "" });

  const [form, setForm] = useState({
    student_id: "",
    amount: "",
    payment_method: "cash",
    reference_number: "",
    description: ""
  });

  const isStudent = role === "student";
  const canRecord = ["admin", "finance"].includes(role);
  const canProcess = ["admin", "finance"].includes(role);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      if (isStudent && !student?.id) {
        throw new Error(
          "Your student account is not linked to a student record. Contact the school administrator."
        );
      }

      let balanceQuery = supabase
        .from("student_financial_balances")
        .select("student_id, school_id, admission_number, full_name, available_balance")
        .eq("school_id", SCHOOL_ID)
        .order("full_name");

      let txQuery = supabase
        .from("financial_transactions")
        .select("id, student_id, transaction_type, payment_method, amount, receipt_number, reference_number, description, created_at")
        .eq("school_id", SCHOOL_ID)
        .order("created_at", { ascending: false })
        .limit(30);

      let withdrawalQuery = supabase
        .from("withdrawal_requests")
        .select("id, student_id, amount, purpose, status, requested_at, rejection_reason")
        .eq("school_id", SCHOOL_ID)
        .order("requested_at", { ascending: false })
        .limit(30);

      if (isStudent) {
        balanceQuery = balanceQuery.eq("student_id", student.id);
        txQuery = txQuery.eq("student_id", student.id);
        withdrawalQuery = withdrawalQuery.eq("student_id", student.id);
      }

      const [b, t, w, s] = await Promise.all([
        balanceQuery,
        txQuery,
        withdrawalQuery,
        canRecord
          ? supabase
              .from("students")
              .select("id, admission_number, full_name")
              .eq("school_id", SCHOOL_ID)
              .eq("status", "active")
              .order("full_name")
          : Promise.resolve({ data: [], error: null })
      ]);

      if (b.error) throw b.error;
      if (t.error) throw t.error;
      if (w.error) throw w.error;
      if (s.error) throw s.error;

      setBalances(b.data || []);
      setTransactions(t.data || []);
      setWithdrawals(w.data || []);
      setStudents(s.data || []);

      if (!form.student_id && s.data?.length) {
        setForm(current => ({
          ...current,
          student_id: s.data[0].id
        }));
      }
    } catch (e) {
      setError(e.message || "Could not load finance information.");
      setBalances([]);
      setTransactions([]);
      setWithdrawals([]);
    } finally {
      setLoading(false);
    }
  }, [canRecord, isStudent, student?.id]);

  useEffect(() => {
    load();
  }, [load]);

  const person = id =>
    balances.find(b => b.student_id === id);

  const studentOf = id => {
    const p = person(id) || (id === student?.id ? student : null);
    return p ? { id, full_name: p.full_name, admission_number: p.admission_number } : null;
  };

  const who = id => [
    ["Student", studentOf(id)?.full_name],
    ["Admission number", studentOf(id)?.admission_number]
  ];

  const totalBalance = balances.reduce(
    (sum, row) => sum + Number(row.available_balance || 0),
    0
  );

  // Every printout is registered with the school and carries a QR code anyone can scan to verify it.
  // Admin and finance print official documents; a student prints a marked copy of their own.
  async function issue(options) {
    setError("");
    setMessage("");
    setBusy(true);
    const problem = await issueDocument({ official: canRecord, issuedBy: profile?.full_name || "", ...options });
    setBusy(false);
    if (problem) setError(problem);
  }

  const sum = (list, pick) => list.reduce((total, item) => total + Number(pick(item) || 0), 0);
  const nameOf = id => studentOf(id)?.full_name || "—";
  const admissionOf = id => studentOf(id)?.admission_number || "—";

  function printReceipt(tx) {
    issue({
      docType: "receipt",
      title: tx.transaction_type === "deposit" ? "Official receipt" : "Transaction voucher",
      student: studentOf(tx.student_id),
      details: [
        ...who(tx.student_id),
        ["Receipt number", tx.receipt_number],
        ["Transaction", tx.transaction_type],
        ["Method", tx.payment_method],
        ["Reference", tx.reference_number || "—"],
        ["Transaction date", longDate(tx.created_at)],
        ["Description", tx.description || "—"]
      ],
      totals: [["Amount", money(tx.amount)]],
      signers: ["Received / issued by", "Parent / student"]
    });
  }

  async function printStatement(id) {
    if (isStudent && id !== student?.id) {
      setError("You can only access your own statement.");
      return;
    }

    const { data, error: e } = await fetchAll(() => supabase
      .from("financial_transactions")
      .select("id, created_at, receipt_number, transaction_type, payment_method, amount")
      .eq("school_id", SCHOOL_ID)
      .eq("student_id", id));

    if (e) {
      setError(e.message);
      return;
    }

    const list = data.sort((x, y) => x.created_at.localeCompare(y.created_at));
    const deposits = sum(list.filter(t => t.transaction_type === "deposit"), t => t.amount);
    const withdrawn = sum(list.filter(t => String(t.transaction_type).includes("withdraw")), t => t.amount);

    issue({
      docType: "statement",
      title: "Student account statement",
      student: studentOf(id),
      details: [...who(id), ["Statement date", longDate()]],
      head: ["Date", "Receipt", "Type", "Method", "Amount"],
      rows: list.map(t => [longDate(t.created_at), t.receipt_number, t.transaction_type, t.payment_method, money(t.amount)]),
      alignRight: [4],
      totals: [["Total deposits", money(deposits)], ["Total withdrawals", money(withdrawn)], ["Available balance", money(person(id)?.available_balance)]]
    });
  }

  // ----- Staff reports (admin and finance) -----

  function printBalances() {
    issue({
      docType: "balances",
      title: "Student account balances",
      details: [["Students", String(balances.length)], ["Report date", longDate()]],
      head: ["Admission no.", "Student", "Available balance"],
      rows: balances.map(b => [b.admission_number, b.full_name, money(b.available_balance)]),
      alignRight: [2],
      totals: [["Students", String(balances.length)], ["Total held", money(totalBalance)]]
    });
  }

  function printTransactions() {
    issue({
      docType: "transactions",
      title: "Transactions report",
      details: [["Showing", `Latest ${transactions.length} transactions`], ["Report date", longDate()]],
      head: ["Date", "Receipt", "Student", "Type", "Method", "Amount"],
      rows: transactions.map(t => [longDate(t.created_at), t.receipt_number, nameOf(t.student_id), t.transaction_type, t.payment_method, money(t.amount)]),
      alignRight: [5],
      totals: [["Transactions", String(transactions.length)], ["Total value", money(sum(transactions, t => t.amount))]]
    });
  }

  const periodLabel = range.from || range.to ? `${range.from || "the beginning"} to ${range.to || "today"}` : "All dates";

  function withinRange(query, column) {
    let q = query;
    if (range.from) q = q.gte(column, range.from);
    if (range.to) q = q.lte(column, `${range.to}T23:59:59.999`);
    return q;
  }

  async function printAllDeposits() {
    setError("");
    setBusy(true);
    const { data, error: e } = await fetchAll(() => withinRange(supabase
      .from("financial_transactions")
      .select("id, student_id, payment_method, amount, receipt_number, reference_number, created_at")
      .eq("school_id", SCHOOL_ID)
      .eq("transaction_type", "deposit"), "created_at"));
    setBusy(false);

    if (e) return setError(e.message);

    const list = data.sort((x, y) => x.created_at.localeCompare(y.created_at));
    const cash = list.filter(t => t.payment_method === "cash");
    issue({
      docType: "all_deposits",
      title: "Deposits report: all students",
      details: [["Period", periodLabel], ["Students who paid", String(new Set(list.map(t => t.student_id)).size)]],
      head: ["Date", "Receipt", "Adm. no.", "Student", "Method", "Reference", "Amount"],
      rows: list.map(t => [longDate(t.created_at), t.receipt_number, admissionOf(t.student_id), nameOf(t.student_id), t.payment_method, t.reference_number || "", money(t.amount)]),
      alignRight: [6],
      totals: [["Deposits", String(list.length)], ["Total received", money(sum(list, t => t.amount))],
        ["Cash", money(sum(cash, t => t.amount))], ["Cashless", money(sum(list, t => t.amount) - sum(cash, t => t.amount))]]
    });
  }

  async function printAllWithdrawals() {
    setError("");
    setBusy(true);
    const { data, error: e } = await fetchAll(() => withinRange(supabase
      .from("withdrawal_requests")
      .select("id, student_id, amount, purpose, status, requested_at, rejection_reason")
      .eq("school_id", SCHOOL_ID), "requested_at"));
    setBusy(false);

    if (e) return setError(e.message);

    const list = data.sort((x, y) => x.requested_at.localeCompare(y.requested_at));
    const by = status => list.filter(w => w.status === status);
    issue({
      docType: "all_withdrawals",
      title: "Withdrawals report: all students",
      details: [["Period", periodLabel], ["Students who requested", String(new Set(list.map(w => w.student_id)).size)]],
      head: ["Requested", "Adm. no.", "Student", "Purpose", "Status", "Amount"],
      rows: list.map(w => [longDate(w.requested_at), admissionOf(w.student_id), nameOf(w.student_id), w.purpose,
        w.rejection_reason ? `${w.status}: ${w.rejection_reason}` : w.status, money(w.amount)]),
      alignRight: [5],
      totals: [["Requests", String(list.length)], ["Paid out", money(sum(by("completed"), w => w.amount))],
        ["Approved, unpaid", money(sum(by("approved"), w => w.amount))], ["Pending", money(sum(by("pending"), w => w.amount))]]
    });
  }

  // A student's own withdrawal requests
  function printMyWithdrawals() {
    issue({
      docType: "withdrawals",
      title: "Withdrawal requests",
      student: studentOf(student?.id),
      details: who(student?.id),
      head: ["Requested", "Purpose", "Status", "Amount"],
      rows: withdrawals.map(w => [longDate(w.requested_at), w.purpose, w.rejection_reason ? `${w.status}: ${w.rejection_reason}` : w.status, money(w.amount)]),
      alignRight: [3],
      totals: [["Requests", String(withdrawals.length)], ["Paid out", money(sum(withdrawals.filter(w => w.status === "completed"), w => w.amount))]]
    });
  }

  async function recordDeposit(e) {
    e.preventDefault();

    if (!canRecord) return;

    setBusy(true);
    setError("");
    setMessage("");

    try {
      const { error: rpcError } = await supabase.rpc(
        "record_student_deposit",
        {
          p_school_id: SCHOOL_ID,
          p_student_id: form.student_id,
          p_amount: Number(form.amount),
          p_payment_method: form.payment_method,
          p_description: form.description || null,
          p_reference_number: form.reference_number || null
        }
      );

      if (rpcError) throw rpcError;

      setMessage("Deposit recorded successfully. Receipt added to transaction history.");

      setForm(current => ({
        ...current,
        amount: "",
        reference_number: "",
        description: ""
      }));

      await load();
    } catch (e) {
      setError(e.message || "Deposit could not be recorded.");
    } finally {
      setBusy(false);
    }
  }

  async function requestWithdrawal(e) {
    e.preventDefault();

    if (!isStudent || !student?.id) {
      setError("Your student account is not properly linked.");
      return;
    }

    const amount = Number(form.amount);

    if (!Number.isFinite(amount) || amount <= 0) {
      setError("Enter a valid withdrawal amount.");
      return;
    }

    if (!form.description.trim()) {
      setError("Please provide the purpose of the withdrawal.");
      return;
    }

    setBusy(true);
    setError("");
    setMessage("");

    try {
      const { error: insertError } = await supabase
        .from("withdrawal_requests")
        .insert({
          school_id: SCHOOL_ID,
          student_id: student.id,
          amount,
          purpose: form.description.trim(),
          status: "pending"
        });

      if (insertError) throw insertError;

      setMessage("Your withdrawal request has been submitted for approval.");

      setForm(current => ({
        ...current,
        amount: "",
        description: ""
      }));

      await load();
    } catch (e) {
      setError(e.message || "Withdrawal request could not be submitted.");
    } finally {
      setBusy(false);
    }
  }

  async function processWithdrawal(id, action) {
    if (!canProcess) return;

    const reason = action === "reject"
      ? window.prompt("Enter the reason for rejection:")
      : null;

    if (action === "reject" && !reason?.trim()) return;

    if (
      action === "complete" &&
      !window.confirm("Confirm that the cash has physically been handed to the student?")
    ) return;

    setBusy(true);
    setError("");
    setMessage("");

    try {
      const rpc = action === "approve"
        ? "approve_withdrawal"
        : action === "reject"
          ? "reject_withdrawal"
          : "complete_withdrawal";

      const args = action === "reject"
        ? { p_request_id: id, p_reason: reason.trim() }
        : { p_request_id: id };

      const { error: rpcError } = await supabase.rpc(rpc, args);

      if (rpcError) throw rpcError;

      setMessage(
        action === "complete"
          ? "Withdrawal completed and posted to the student's ledger."
          : `Withdrawal ${action}d.`
      );

      await load();
    } catch (e) {
      setError(e.message || "Withdrawal action failed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="finance-page">

      <div className="welcome-row">
        <div>
          <p className="eyebrow">STUDENT ACCOUNTS</p>
          <h1>{isStudent ? "My Finances" : "Finance"}</h1>
          <p className="muted">
            {isStudent
              ? "View your account balance, transactions and withdrawal requests."
              : "Manage deposits, balances and withdrawal requests."}
          </p>
        </div>

        <div className="action-row">
          {isStudent ? (
            <>
              <button className="primary-button" disabled={loading || busy || !student?.id} onClick={() => printStatement(student.id)}>
                <Printer size={15} /> Print my statement
              </button>
              <button className="refresh-button" disabled={loading || busy || !withdrawals.length} onClick={printMyWithdrawals}>
                <Printer size={15} /> Print withdrawals
              </button>
            </>
          ) : canRecord && (
            <>
              <button className="primary-button" disabled={loading || busy || !balances.length} onClick={printBalances}>
                <Printer size={15} /> Print balances
              </button>
              <button className="refresh-button" disabled={loading || busy || !transactions.length} onClick={printTransactions}>
                <Printer size={15} /> Print transactions
              </button>
            </>
          )}
          <button className="refresh-button" onClick={load} disabled={loading}>
            <RefreshCw size={15} /> Refresh
          </button>
        </div>
      </div>

      {error && <div className="error-message finance-alert">{error}</div>}
      {message && <div className="success-message">{message}</div>}

      <div className="finance-stat-grid">

        <div className="finance-stat">
          <span className="stat-icon"><Wallet size={19} /></span>
          <span className="stat-label">Available balance</span>
          <strong>
            {money(isStudent ? balances[0]?.available_balance : totalBalance)}
          </strong>
        </div>

        <div className="finance-stat">
          <span className="stat-icon"><ReceiptText size={19} /></span>
          <span className="stat-label">Recent transactions</span>
          <strong>{transactions.length}</strong>
        </div>

        <div className="finance-stat">
          <span className="stat-icon"><ArrowUpFromLine size={19} /></span>
          <span className="stat-label">Withdrawal requests</span>
          <strong>{withdrawals.length}</strong>
        </div>

      </div>

      {canRecord && (
        <section className="finance-panel">
          <div className="panel-heading">
            <div>
              <h2>Print reports for all students</h2>
              <p>Every document is registered and carries a QR code. Leave the dates empty to include everything.</p>
            </div>
          </div>

          <div className="deposit-form">
            <div className="field">
              <label>From</label>
              <input type="date" value={range.from} max={range.to || undefined} onChange={e => setRange({ ...range, from: e.target.value })} />
            </div>
            <div className="field">
              <label>To</label>
              <input type="date" value={range.to} min={range.from || undefined} onChange={e => setRange({ ...range, to: e.target.value })} />
            </div>
            <button type="button" className="primary-button" disabled={busy || loading} onClick={printAllDeposits}>
              <Printer size={15} /> Print all deposits
            </button>
            <button type="button" className="primary-button" disabled={busy || loading} onClick={printAllWithdrawals}>
              <Printer size={15} /> Print all withdrawals
            </button>
          </div>
        </section>
      )}

      {canRecord && (
        <section className="finance-panel">
          <div className="panel-heading">
            <div>
              <h2>Record a deposit</h2>
              <p>Record cash and cashless payments.</p>
            </div>
          </div>

          <form className="deposit-form" onSubmit={recordDeposit}>

            <div className="field">
              <label>Student</label>
              <select
                required
                value={form.student_id}
                onChange={e => setForm({ ...form, student_id: e.target.value })}
              >
                <option value="">Select student</option>
                {students.map(s => (
                  <option key={s.id} value={s.id}>
                    {s.admission_number} — {s.full_name}
                  </option>
                ))}
              </select>
            </div>

            <div className="field">
              <label>Amount (KES)</label>
              <input
                required type="number" min="1" step="0.01"
                value={form.amount}
                onChange={e => setForm({ ...form, amount: e.target.value })}
              />
            </div>

            <div className="field">
              <label>Payment method</label>
              <select
                value={form.payment_method}
                onChange={e => setForm({ ...form, payment_method: e.target.value })}
              >
                <option value="cash">Cash</option>
                <option value="cashless">Cashless</option>
              </select>
            </div>

            {form.payment_method === "cashless" && (
              <div className="field">
                <label>Payment reference</label>
                <input
                  required
                  value={form.reference_number}
                  onChange={e => setForm({ ...form, reference_number: e.target.value })}
                />
              </div>
            )}

            <div className="field field-wide">
              <label>Description</label>
              <input
                value={form.description}
                onChange={e => setForm({ ...form, description: e.target.value })}
                placeholder="e.g. School fees"
              />
            </div>

            <button className="primary-button" disabled={busy || !form.student_id}>
              {busy ? "Processing…" : "Record deposit"}
            </button>

          </form>
        </section>
      )}

      {isStudent && (
        <section className="finance-panel">
          <div className="panel-heading">
            <div>
              <h2>Request a withdrawal</h2>
              <p>Your request will be reviewed by authorised finance staff.</p>
            </div>
          </div>

          <form className="deposit-form" onSubmit={requestWithdrawal}>

            <div className="field">
              <label>Amount (KES)</label>
              <input
                required
                type="number"
                min="1"
                step="0.01"
                value={form.amount}
                onChange={e => setForm({ ...form, amount: e.target.value })}
              />
            </div>

            <div className="field field-wide">
              <label>Purpose</label>
              <input
                required
                value={form.description}
                onChange={e => setForm({ ...form, description: e.target.value })}
                placeholder="Explain why you need the withdrawal"
              />
            </div>

            <button className="primary-button" disabled={busy || !form.amount || !form.description.trim()}>
              {busy ? "Submitting…" : "Submit withdrawal request"}
            </button>

          </form>
        </section>
      )}

      <section className="finance-panel">
        <div className="panel-heading">
          <div>
            <h2>{isStudent ? "My Account" : "Student Balances"}</h2>
            <p>Your available account balance.</p>
          </div>
        </div>

        {loading ? (
          <p className="table-empty">Loading balances…</p>
        ) : balances.length ? (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  {!isStudent && <th>Admission no.</th>}
                  {!isStudent && <th>Student</th>}
                  <th>Available balance</th>
                  <th>Statement</th>
                </tr>
              </thead>
              <tbody>
                {balances.map(row => (
                  <tr key={row.student_id}>
                    {!isStudent && <td>{row.admission_number}</td>}
                    {!isStudent && <td>{row.full_name}</td>}
                    <td className="amount-cell">{money(row.available_balance)}</td>
                    <td>
                      <button
                        className="mini-button approve"
                        onClick={() => printStatement(row.student_id)}
                      >
                        Print statement
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="table-empty">No account balance is available.</p>
        )}
      </section>

      <section className="finance-panel">
        <div className="panel-heading">
          <div>
            <h2>{isStudent ? "My Transactions" : "Recent Transactions"}</h2>
            <p>Latest 30 transactions.</p>
          </div>
        </div>

        {loading ? (
          <p className="table-empty">Loading transactions…</p>
        ) : transactions.length ? (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Receipt</th>
                  {!isStudent && <th>Student ID</th>}
                  <th>Type</th>
                  <th>Method</th>
                  <th>Amount</th>
                  <th>Receipt</th>
                </tr>
              </thead>
              <tbody>
                {transactions.map(tx => (
                  <tr key={tx.id}>
                    <td>{new Date(tx.created_at).toLocaleString("en-KE")}</td>
                    <td>{tx.receipt_number}</td>
                    {!isStudent && <td>{tx.student_id.slice(0, 8)}…</td>}
                    <td>{tx.transaction_type}</td>
                    <td>{tx.payment_method}</td>
                    <td className="amount-cell">{money(tx.amount)}</td>
                    <td>
                      <button className="mini-button approve" onClick={() => printReceipt(tx)}>
                        Print
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="table-empty">No transactions found.</p>
        )}
      </section>

      <section className="finance-panel">
        <div className="panel-heading">
          <div>
            <h2>Withdrawal Requests</h2>
            <p>Track the status of withdrawal requests.</p>
          </div>
        </div>

        {loading ? (
          <p className="table-empty">Loading requests…</p>
        ) : withdrawals.length ? (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Requested</th>
                  <th>Purpose</th>
                  <th>Amount</th>
                  <th>Status</th>
                  {canProcess && <th>Actions</th>}
                </tr>
              </thead>
              <tbody>
                {withdrawals.map(w => (
                  <tr key={w.id}>
                    <td>{new Date(w.requested_at).toLocaleDateString("en-KE")}</td>
                    <td>{w.purpose}</td>
                    <td className="amount-cell">{money(w.amount)}</td>
                    <td>
                      <span className={`status-pill ${w.status}`}>{w.status}</span>
                      {w.rejection_reason && (
                        <small className="reason">{w.rejection_reason}</small>
                      )}
                    </td>

                    {canProcess && (
                      <td>
                        <div className="action-row">
                          {w.status === "pending" && (
                            <>
                              <button
                                className="mini-button approve"
                                disabled={busy}
                                onClick={() => processWithdrawal(w.id, "approve")}
                              >
                                Approve
                              </button>
                              <button
                                className="mini-button reject"
                                disabled={busy}
                                onClick={() => processWithdrawal(w.id, "reject")}
                              >
                                Reject
                              </button>
                            </>
                          )}

                          {w.status === "approved" && (
                            <button
                              className="mini-button approve"
                              disabled={busy}
                              onClick={() => processWithdrawal(w.id, "complete")}
                            >
                              Confirm payout
                            </button>
                          )}
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="table-empty">No withdrawal requests found.</p>
        )}
      </section>

    </div>
  );
}
