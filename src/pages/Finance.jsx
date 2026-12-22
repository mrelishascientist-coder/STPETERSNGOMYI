import { useCallback, useEffect, useState } from "react";
import {
  RefreshCw, Wallet, ArrowUpFromLine, ReceiptText
} from "lucide-react";

import { supabase, SCHOOL_ID } from "../lib/supabase";
import { useAuth } from "../auth/AuthContext";
import { printDocument, longDate } from "../lib/document";

const money = value =>
  new Intl.NumberFormat("en-KE", {
    style: "currency",
    currency: "KES"
  }).format(Number(value || 0));

export default function Finance() {
  const { role, student } = useAuth();

  const [balances, setBalances] = useState([]);
  const [transactions, setTransactions] = useState([]);
  const [withdrawals, setWithdrawals] = useState([]);
  const [students, setStudents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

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

  const who = id => [
    ["Student", person(id)?.full_name],
    ["Admission number", person(id)?.admission_number]
  ];

  const totalBalance = balances.reduce(
    (sum, row) => sum + Number(row.available_balance || 0),
    0
  );

  function printReceipt(tx) {
    printDocument({
      title: tx.transaction_type === "deposit"
        ? "Official receipt"
        : "Transaction voucher",
      ref: tx.receipt_number,
      details: [
        ...who(tx.student_id),
        ["Transaction", tx.transaction_type],
        ["Amount", money(tx.amount)],
        ["Method", tx.payment_method],
        ["Reference", tx.reference_number || ""],
        ["Transaction date", longDate(tx.created_at)],
        ["Description", tx.description || ""]
      ],
      signers: ["Received / issued by", "Parent / student"]
    });
  }

  async function printStatement(id) {
    if (isStudent && id !== student?.id) {
      setError("You can only access your own statement.");
      return;
    }

    const { data, error: e } = await supabase
      .from("financial_transactions")
      .select("created_at, receipt_number, transaction_type, payment_method, amount")
      .eq("school_id", SCHOOL_ID)
      .eq("student_id", id)
      .order("created_at")
      .limit(1000);

    if (e) {
      setError(e.message);
      return;
    }

    printDocument({
      title: "Student account statement",
      details: [
        ...who(id),
        ["Available balance", money(person(id)?.available_balance)]
      ],
      head: ["Date", "Receipt", "Type", "Method", "Amount"],
      rows: (data || []).map(t => [
        longDate(t.created_at),
        t.receipt_number,
        t.transaction_type,
        t.payment_method,
        money(t.amount)
      ]),
      signers: ["Accounts clerk", "Principal"]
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

        <button className="refresh-button" onClick={load} disabled={loading}>
          <RefreshCw size={15} /> Refresh
        </button>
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
