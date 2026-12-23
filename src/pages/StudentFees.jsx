import { useEffect, useState } from "react";
import {
  Wallet,
  Receipt,
  CalendarDays,
  CheckCircle,
  Clock,
  AlertCircle,
  RefreshCw,
  FileText
} from "lucide-react";

import { supabase, SCHOOL_ID } from "../lib/supabase";
import { useAuth } from "../auth/AuthContext";
import PayWithMpesa from "../components/PayWithMpesa";

const money = amount =>
  new Intl.NumberFormat("en-KE", {
    style: "currency",
    currency: "KES",
    minimumFractionDigits: 2
  }).format(Number(amount || 0));

const formatDate = value => {
  if (!value) return "—";

  return new Date(value).toLocaleDateString("en-KE", {
    day: "2-digit",
    month: "short",
    year: "numeric"
  });
};

export default function StudentFees() {
  const { student, loading: authLoading } = useAuth();

  const [accounts, setAccounts] = useState([]);
  const [items, setItems] = useState([]);
  const [payments, setPayments] = useState([]);
  const [periods, setPeriods] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  async function loadFees({ silent = false } = {}) {
    if (!student?.id) {
      setLoading(false);
      return;
    }

    if (!silent) setLoading(true);
    setError("");

    try {
      const { data: accountData, error: accountError } =
        await supabase
          .from("student_fee_accounts")
          .select(`
            id,
            student_id,
            academic_year_id,
            term_id,
            total_due,
            status,
            student_category,
            residence_type,
            assigned_at
          `)
          .eq("school_id", SCHOOL_ID)
          .eq("student_id", student.id)
          .order("assigned_at", { ascending: false });

      if (accountError) throw accountError;

      const safeAccounts = accountData || [];
      setAccounts(safeAccounts);

      if (safeAccounts.length === 0) {
        setItems([]);
        setPayments([]);
        setPeriods({});
        setLoading(false);
        return;
      }

      const accountIds = safeAccounts.map(account => account.id);

      const [
        itemsResult,
        paymentsResult,
        yearsResult,
        termsResult
      ] = await Promise.all([
        supabase
          .from("student_fee_account_items")
          .select(`
            id,
            fee_account_id,
            item_name,
            amount,
            is_one_off,
            sort_order
          `)
          .eq("school_id", SCHOOL_ID)
          .in("fee_account_id", accountIds)
          .order("sort_order"),

        supabase
          .from("student_fee_payments")
          .select(`
            id,
            fee_account_id,
            amount,
            payment_method,
            reference_number,
            receipt_number,
            notes,
            paid_at
          `)
          .eq("school_id", SCHOOL_ID)
          .eq("student_id", student.id)
          .in("fee_account_id", accountIds)
          .order("paid_at", { ascending: false }),

        supabase
          .from("academic_years")
          .select("id, year_name")
          .eq("school_id", SCHOOL_ID),

        supabase
          .from("academic_terms")
          .select("id, term_name")
          .eq("school_id", SCHOOL_ID)
      ]);

      if (itemsResult.error) throw itemsResult.error;
      if (paymentsResult.error) throw paymentsResult.error;
      if (yearsResult.error) throw yearsResult.error;
      if (termsResult.error) throw termsResult.error;

      setItems(itemsResult.data || []);
      setPayments(paymentsResult.data || []);

      const yearMap = {};
      (yearsResult.data || []).forEach(year => {
        yearMap[year.id] = year.year_name;
      });

      const termMap = {};
      (termsResult.data || []).forEach(term => {
        termMap[term.id] = term.term_name;
      });

      setPeriods({ yearMap, termMap });

    } catch (err) {
      console.error("Student fees loading error:", err);
      setError(err.message || "Unable to load your school fee information.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (!authLoading) {
      loadFees();
    }
  }, [student?.id, authLoading]);

  if (authLoading || loading) {
    return (
      <div className="placeholder-card">
        <RefreshCw size={28} />
        <h2>Loading school fees...</h2>
        <p>Please wait while we retrieve your fee information.</p>
      </div>
    );
  }

  if (!student) {
    return (
      <div className="placeholder-card">
        <AlertCircle size={32} />
        <h2>Student account not linked</h2>
        <p>
          Your student profile has not been linked to this login.
          Please contact the school administration.
        </p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="placeholder-card">
        <AlertCircle size={32} />
        <h2>Unable to load school fees</h2>
        <p>{error}</p>

        <button onClick={() => loadFees()}>
          <RefreshCw size={16} /> Try again
        </button>
      </div>
    );
  }

  if (accounts.length === 0) {
    return (
      <div className="placeholder-card">
        <Wallet size={36} />
        <h2>My School Fees</h2>
        <p>
          No school fee account has been assigned yet.
          Please contact the school administration.
        </p>
      </div>
    );
  }

  const getAccountPayments = accountId =>
    payments.filter(payment => payment.fee_account_id === accountId);

  const getAccountItems = accountId =>
    items.filter(item => item.fee_account_id === accountId);

  const getPaid = accountId =>
    getAccountPayments(accountId).reduce(
      (sum, payment) => sum + Number(payment.amount || 0),
      0
    );

  const totalDue = accounts.reduce(
    (sum, account) => sum + Number(account.total_due || 0),
    0
  );

  const totalPaid = accounts.reduce(
    (sum, account) => sum + getPaid(account.id),
    0
  );

  const balance = Math.max(totalDue - totalPaid, 0);

  return (
    <div className="student-fees-page">

      <div className="welcome-row">
        <div>
          <p className="eyebrow">STUDENT FINANCIAL RECORDS</p>
          <h1>My School Fees</h1>
          <p className="muted">
            View your school fee statements, balances and payment history.
          </p>
        </div>

        <button onClick={() => loadFees()}>
          <RefreshCw size={16} /> Refresh
        </button>
      </div>

      <div className="module-grid">

        <div className="module-card">
          <div className="module-icon">
            <FileText size={22} />
          </div>
          <span>Total Fees</span>
          <strong>{money(totalDue)}</strong>
        </div>

        <div className="module-card">
          <div className="module-icon">
            <CheckCircle size={22} />
          </div>
          <span>Total Paid</span>
          <strong>{money(totalPaid)}</strong>
        </div>

        <div className="module-card">
          <div className="module-icon">
            <Wallet size={22} />
          </div>
          <span>Outstanding Balance</span>
          <strong>{money(balance)}</strong>
        </div>

      </div>

      {accounts.map(account => {
        const accountItems = getAccountItems(account.id);
        const accountPayments = getAccountPayments(account.id);
        const paid = getPaid(account.id);
        const outstanding = Math.max(
          Number(account.total_due || 0) - paid,
          0
        );

        return (
          <div className="welcome-card" key={account.id}>

            <div style={{ width: "100%" }}>

              <div className="welcome-row">
                <div>
                  <span className="card-kicker">
                    {periods.yearMap?.[account.academic_year_id] ||
                      "Academic year"}{" "}
                    ·{" "}
                    {periods.termMap?.[account.term_id] || "Term"}
                  </span>

                  <h2>Fee Statement</h2>

                  <p className="muted">
                    {account.student_category === "new"
                      ? "New student"
                      : "Continuing student"}{" "}
                    · {account.residence_type || "Residence not specified"}
                  </p>
                </div>

                <span className="role-pill">
                  {(account.status || "open").toUpperCase()}
                </span>
              </div>

              <div className="module-grid">

                <div>
                  <span>Total Due</span>
                  <h3>{money(account.total_due)}</h3>
                </div>

                <div>
                  <span>Paid</span>
                  <h3>{money(paid)}</h3>
                </div>

                <div>
                  <span>Balance</span>
                  <h3>{money(outstanding)}</h3>
                </div>

              </div>

              <h3>
                <FileText size={18} /> Fee Breakdown
              </h3>

              {accountItems.length === 0 ? (
                <p>No fee items are available.</p>
              ) : (
                <div style={{ overflowX: "auto" }}>
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Description</th>
                        <th>Category</th>
                        <th>Amount</th>
                      </tr>
                    </thead>

                    <tbody>
                      {accountItems.map(item => (
                        <tr key={item.id}>
                          <td>{item.item_name}</td>
                          <td>
                            {item.is_one_off ? "One-off" : "Termly"}
                          </td>
                          <td>{money(item.amount)}</td>
                        </tr>
                      ))}
                    </tbody>

                    <tfoot>
                      <tr>
                        <th colSpan="2">Total</th>
                        <th>{money(account.total_due)}</th>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              )}

              <h3 style={{ marginTop: 28 }}>
                <Receipt size={18} /> Payment History
              </h3>

              {accountPayments.length === 0 ? (
                <p>No payments have been recorded for this account.</p>
              ) : (
                <div style={{ overflowX: "auto" }}>
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Date</th>
                        <th>Receipt Number</th>
                        <th>Method</th>
                        <th>Reference</th>
                        <th>Amount</th>
                      </tr>
                    </thead>

                    <tbody>
                      {accountPayments.map(payment => (
                        <tr key={payment.id}>
                          <td>{formatDate(payment.paid_at)}</td>
                          <td>{payment.receipt_number || "—"}</td>
                          <td>
                            {(payment.payment_method || "—").toUpperCase()}
                          </td>
                          <td>{payment.reference_number || "—"}</td>
                          <td>{money(payment.amount)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              <div style={{ marginTop: 18 }}>
                {outstanding <= 0 ? (
                  <span className="role-pill">
                    <CheckCircle size={15} /> FEES CLEARED
                  </span>
                ) : (
                  <span className="role-pill">
                    <Clock size={15} /> BALANCE OUTSTANDING
                  </span>
                )}
              </div>

              <PayWithMpesa
                accountId={account.id}
                balance={outstanding}
                defaultPhone={student.parent_guardian_phone}
                onPaid={() => loadFees({ silent: true })}
              />

            </div>

          </div>
        );
      })}

      <p className="muted">
        For payment confirmation or fee statement enquiries,
        contact the school finance office.
      </p>

    </div>
  );
}
