import { useEffect, useMemo, useState } from "react";
import {
  Receipt,
  Search,
  RefreshCw,
  Plus,
  X,
  CheckCircle,
  Clock,
  Wallet,
  Users,
  Printer,
  Eye,
  Save,
  Trash2,
  AlertCircle,
  FileText,
  Archive,
} from "lucide-react";

import { supabase, SCHOOL_ID } from "../lib/supabase";
import BulkAssignFees from "../components/BulkAssignFees";
import { printHTML, SCHOOL_NAME } from "../lib/print";
import "./Fees.css";

const money = (amount) =>
  `KSh ${Number(amount || 0).toLocaleString("en-KE", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

const inputClass =
  "w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100";

const buttonPrimary =
  "inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50";

const buttonSecondary =
  "inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50";

const escapeHtml = (value) =>
  String(value ?? "").replace(/[&<>"']/g, (character) => {
    const entities = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    };
    return entities[character];
  });

export default function Fees() {
  const [tab, setTab] = useState("structures");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const [structures, setStructures] = useState([]);
  const [items, setItems] = useState([]);
  const [accounts, setAccounts] = useState([]);
  const [accountItems, setAccountItems] = useState([]);
  const [payments, setPayments] = useState([]);
  const [students, setStudents] = useState([]);
  const [classes, setClasses] = useState([]);
  const [years, setYears] = useState([]);
  const [terms, setTerms] = useState([]);

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  const [selectedStructure, setSelectedStructure] = useState(null);
  const [showStructureModal, setShowStructureModal] = useState(false);
  const [showAssignModal, setShowAssignModal] = useState(false);
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [showAccountModal, setShowAccountModal] = useState(false);

  const [editingItems, setEditingItems] = useState([]);
  const [newItemName, setNewItemName] = useState("");
  const [newItemAmount, setNewItemAmount] = useState("");
  const [newItemOneOff, setNewItemOneOff] = useState(false);

  const [assignForm, setAssignForm] = useState({
    student_id: "",
    fee_structure_id: "",
    student_category: "new",
  });

  const [paymentForm, setPaymentForm] = useState({
    fee_account_id: "",
    amount: "",
    payment_method: "cash",
    reference_number: "",
    notes: "",
  });

  const [selectedAccount, setSelectedAccount] = useState(null);
  const [receiptPayment, setReceiptPayment] = useState(null);

  useEffect(() => {
    loadData();
  }, []);

  const notify = (text) => {
    setMessage(text);
    setError("");
    window.setTimeout(() => setMessage(""), 4500);
  };

  const fail = (text) => {
    setError(text);
    setMessage("");
  };

  async function loadData({ silent = false } = {}) {
    if (!silent) setLoading(true);
    setError("");

    try {
      const [
        structureResult,
        itemResult,
        accountResult,
        accountItemResult,
        paymentResult,
        studentResult,
        classResult,
        yearResult,
        termResult,
      ] = await Promise.all([
        supabase
          .from("school_fee_structures")
          .select("*")
          .eq("school_id", SCHOOL_ID)
          .order("created_at", { ascending: false }),

        supabase
          .from("school_fee_items")
          .select("*")
          .eq("school_id", SCHOOL_ID)
          .order("sort_order"),

        supabase
          .from("student_fee_accounts")
          .select("*")
          .eq("school_id", SCHOOL_ID)
          .order("assigned_at", { ascending: false }),

        supabase
          .from("student_fee_account_items")
          .select("*")
          .eq("school_id", SCHOOL_ID)
          .order("sort_order"),

        supabase
          .from("student_fee_payments")
          .select("*")
          .eq("school_id", SCHOOL_ID)
          .order("paid_at", { ascending: false }),

        supabase
          .from("students")
          .select("*")
          .eq("school_id", SCHOOL_ID)
          .order("full_name"),

        supabase
          .from("classes")
          .select("*")
          .eq("school_id", SCHOOL_ID)
          .order("class_name"),

        supabase
          .from("academic_years")
          .select("*")
          .eq("school_id", SCHOOL_ID)
          .order("year_name", { ascending: false }),

        supabase
          .from("academic_terms")
          .select("*")
          .eq("school_id", SCHOOL_ID)
          .order("term_name"),
      ]);

      const results = [
        structureResult,
        itemResult,
        accountResult,
        accountItemResult,
        paymentResult,
        studentResult,
        classResult,
        yearResult,
        termResult,
      ];

      const failed = results.find((result) => result.error);
      if (failed) throw failed.error;

      setStructures(structureResult.data || []);
      setItems(itemResult.data || []);
      setAccounts(accountResult.data || []);
      setAccountItems(accountItemResult.data || []);
      setPayments(paymentResult.data || []);
      setStudents(studentResult.data || []);
      setClasses(classResult.data || []);
      setYears(yearResult.data || []);
      setTerms(termResult.data || []);
    } catch (err) {
      console.error("Fees loading error:", err);
      fail(err.message || "Unable to load school fees data.");
    } finally {
      setLoading(false);
    }
  }

  const getClassName = (id) =>
    classes.find((item) => item.id === id)?.class_name || "Unknown class";

  const getYearName = (id) =>
    years.find((item) => item.id === id)?.year_name || "Unknown year";

  const getTermName = (id) =>
    terms.find((item) => item.id === id)?.term_name || "Unknown term";

  const getStudent = (id) => students.find((item) => item.id === id);

  const getStudentName = (id) =>
    getStudent(id)?.full_name || "Unknown student";

  const getStructure = (id) =>
    structures.find((item) => item.id === id);

  const getAccountPayments = (accountId) =>
    payments.filter((payment) => payment.fee_account_id === accountId);

  const getPaidAmount = (accountId) =>
    getAccountPayments(accountId).reduce(
      (sum, payment) => sum + Number(payment.amount || 0),
      0
    );

  const getBalance = (account) =>
    Math.max(
      0,
      Number(account?.total_due || 0) - getPaidAmount(account?.id)
    );

  const getStructureItems = (structureId) =>
    items.filter((item) => item.fee_structure_id === structureId);

  const totalStructureAmount = (structureId) =>
    getStructureItems(structureId).reduce(
      (sum, item) => sum + Number(item.amount || 0),
      0
    );

  const stats = useMemo(() => {
    const totalDue = accounts.reduce(
      (sum, account) => sum + Number(account.total_due || 0),
      0
    );

    const totalPaid = payments.reduce(
      (sum, payment) => sum + Number(payment.amount || 0),
      0
    );

    return {
      structures: structures.length,
      accounts: accounts.length,
      totalDue,
      totalPaid,
      balance: Math.max(0, totalDue - totalPaid),
    };
  }, [structures, accounts, payments]);

  const filteredStructures = structures.filter((structure) => {
    const className = getClassName(structure.class_id).toLowerCase();
    const name = (structure.structure_name || "").toLowerCase();
    const query = search.toLowerCase();

    return (
      (className.includes(query) || name.includes(query)) &&
      (statusFilter === "all" || structure.status === statusFilter)
    );
  });

  const filteredAccounts = accounts.filter((account) => {
    const studentName = getStudentName(account.student_id).toLowerCase();
    const studentNumber = (
      getStudent(account.student_id)?.admission_number || ""
    ).toLowerCase();

    const query = search.toLowerCase();

    const matchesSearch =
      studentName.includes(query) || studentNumber.includes(query);

    const balance = getBalance(account);

    const matchesStatus =
      statusFilter === "all" ||
      (statusFilter === "paid" && balance <= 0) ||
      (statusFilter === "outstanding" && balance > 0);

    return matchesSearch && matchesStatus;
  });

  function openEditStructure(structure) {
    setSelectedStructure(structure);
    setEditingItems(
      getStructureItems(structure.id).map((item) => ({ ...item }))
    );
    setNewItemName("");
    setNewItemAmount("");
    setNewItemOneOff(false);
    setShowStructureModal(true);
  }

  const structureIsEditable =
    selectedStructure?.status === "draft";

  async function saveStructureItems() {
    if (!selectedStructure) return;

    if (selectedStructure.status !== "draft") {
      fail("Only draft fee structures can be edited.");
      return;
    }

    setSaving(true);
    setError("");

    try {
      for (const item of editingItems) {
        if (!item.item_name?.trim()) {
          throw new Error("Every fee item must have a name.");
        }

        if (
          item.amount === "" ||
          !Number.isFinite(Number(item.amount)) ||
          Number(item.amount) < 0
        ) {
          throw new Error("Enter a valid amount for every fee item.");
        }

        const { error: updateError } = await supabase
          .from("school_fee_items")
          .update({
            item_name: item.item_name.trim(),
            amount: Number(item.amount),
            is_one_off: Boolean(item.is_one_off),
            sort_order: Number(item.sort_order || 0),
          })
          .eq("id", item.id)
          .eq("school_id", SCHOOL_ID);

        if (updateError) throw updateError;
      }

      const { data: savedItems, error: refreshError } = await supabase
        .from("school_fee_items")
        .select("*")
        .eq("school_id", SCHOOL_ID)
        .eq("fee_structure_id", selectedStructure.id)
        .order("sort_order");

      if (refreshError) throw refreshError;

      setItems((previous) => [
        ...previous.filter(
          (item) => item.fee_structure_id !== selectedStructure.id
        ),
        ...(savedItems || []),
      ]);

      setShowStructureModal(false);
      notify("Fee structure updated successfully.");
    } catch (err) {
      console.error(err);
      fail(err.message || "Could not update fee structure.");
    } finally {
      setSaving(false);
    }
  }

  async function addFeeItem() {
    if (!selectedStructure || selectedStructure.status !== "draft") {
      fail("Only draft fee structures can be edited.");
      return;
    }

    if (!newItemName.trim() || newItemAmount === "") {
      fail("Enter the fee item name and amount.");
      return;
    }

    if (
      !Number.isFinite(Number(newItemAmount)) ||
      Number(newItemAmount) < 0
    ) {
      fail("Enter a valid fee amount.");
      return;
    }

    setSaving(true);

    try {
      const { data, error: insertError } = await supabase
        .from("school_fee_items")
        .insert({
          school_id: SCHOOL_ID,
          fee_structure_id: selectedStructure.id,
          item_name: newItemName.trim(),
          amount: Number(newItemAmount),
          is_one_off: newItemOneOff,
          sort_order: editingItems.length + 1,
        })
        .select()
        .single();

      if (insertError) throw insertError;

      setEditingItems((previous) => [...previous, data]);
      setItems((previous) => [...previous, data]);

      setNewItemName("");
      setNewItemAmount("");
      setNewItemOneOff(false);
      notify("Fee item added.");
    } catch (err) {
      fail(err.message || "Could not add fee item.");
    } finally {
      setSaving(false);
    }
  }

  async function deleteFeeItem(item) {
    if (!selectedStructure || selectedStructure.status !== "draft") {
      fail("Only draft fee structures can be edited.");
      return;
    }

    if (!window.confirm(`Delete "${item.item_name}" from this structure?`)) {
      return;
    }

    setSaving(true);

    try {
      const { error: deleteError } = await supabase
        .from("school_fee_items")
        .delete()
        .eq("id", item.id)
        .eq("school_id", SCHOOL_ID);

      if (deleteError) throw deleteError;

      setEditingItems((previous) =>
        previous.filter((entry) => entry.id !== item.id)
      );

      setItems((previous) =>
        previous.filter((entry) => entry.id !== item.id)
      );

      notify("Fee item deleted.");
    } catch (err) {
      fail(err.message || "Could not delete fee item.");
    } finally {
      setSaving(false);
    }
  }

  async function changeStructureStatus(structure, newStatus) {
    if (structure.status === "archived") {
      fail("Archived fee structures cannot be changed.");
      return;
    }

    if (
      newStatus === "published" &&
      structure.status !== "draft"
    ) {
      fail("Only draft structures can be published.");
      return;
    }

    if (
      newStatus === "archived" &&
      structure.status !== "published"
    ) {
      fail("Only published structures can be archived.");
      return;
    }

    const confirmation =
      newStatus === "published"
        ? "Publish this fee structure? It will become available for student fee account assignment."
        : "Archive this fee structure? It will no longer be available for new student assignments.";

    if (!window.confirm(confirmation)) return;

    setSaving(true);

    try {
      const { error: updateError } = await supabase
        .from("school_fee_structures")
        .update({ status: newStatus })
        .eq("id", structure.id)
        .eq("school_id", SCHOOL_ID);

      if (updateError) throw updateError;

      setStructures((previous) =>
        previous.map((entry) =>
          entry.id === structure.id
            ? { ...entry, status: newStatus }
            : entry
        )
      );

      notify(`Fee structure marked ${newStatus}.`);
    } catch (err) {
      fail(err.message || "Could not update fee structure status.");
    } finally {
      setSaving(false);
    }
  }

  function openAssignModal() {
    setAssignForm({
      student_id: "",
      fee_structure_id: "",
      student_category: "new",
    });

    setError("");
    setShowAssignModal(true);
  }

  const selectedAssignStudent = getStudent(assignForm.student_id);

  const selectedAssignStructure = getStructure(
    assignForm.fee_structure_id
  );

  const availableAssignStructures = structures.filter((structure) => {
    if (
      structure.student_category !== assignForm.student_category
    ) {
      return false;
    }

    if (
      selectedAssignStudent &&
      structure.class_id !== selectedAssignStudent.class_id
    ) {
      return false;
    }

    if (
      selectedAssignStudent?.residence_type &&
      structure.residence_type !== selectedAssignStudent.residence_type
    ) {
      return false;
    }

    return true;
  });

  async function assignFeeAccount(event) {
    event.preventDefault();

    if (!assignForm.student_id || !assignForm.fee_structure_id) {
      fail("Select a student and fee structure.");
      return;
    }

    const student = getStudent(assignForm.student_id);
    const structure = getStructure(assignForm.fee_structure_id);

    if (!student || !structure) {
      fail("The selected student or fee structure could not be found.");
      return;
    }

    if (structure.status !== "published") {
      fail("Only published fee structures can be assigned to students.");
      return;
    }

    if (structure.student_category !== assignForm.student_category) {
      fail("The student category does not match the fee structure.");
      return;
    }

    if (student.class_id !== structure.class_id) {
      fail("The fee structure does not match the student's class.");
      return;
    }

    if (!student.residence_type) {
      fail("This student has no residence category recorded.");
      return;
    }

    if (student.residence_type !== structure.residence_type) {
      fail("The fee structure does not match the student's residence type.");
      return;
    }

    const structureItems = getStructureItems(structure.id);

    if (structureItems.length === 0) {
      fail("This fee structure has no fee items.");
      return;
    }

    setSaving(true);

    try {
      const { data: existing, error: existingError } = await supabase
        .from("student_fee_accounts")
        .select("id")
        .eq("school_id", SCHOOL_ID)
        .eq("student_id", student.id)
        .eq("academic_year_id", structure.academic_year_id)
        .eq("term_id", structure.term_id)
        .maybeSingle();

      if (existingError) throw existingError;

      if (existing) {
        throw new Error(
          "This student already has a fee account for this academic year and term."
        );
      }

      const applicableItems = structureItems.filter(
        (item) =>
          !(item.is_one_off && assignForm.student_category !== "new")
      );

      const totalDue = applicableItems.reduce(
        (sum, item) => sum + Number(item.amount || 0),
        0
      );

      const { data: authData } = await supabase.auth.getUser();

      const { data: account, error: accountError } = await supabase
        .from("student_fee_accounts")
        .insert({
          school_id: SCHOOL_ID,
          student_id: student.id,
          class_id: structure.class_id,
          fee_structure_id: structure.id,
          academic_year_id: structure.academic_year_id,
          term_id: structure.term_id,
          student_category: assignForm.student_category,
          residence_type: student.residence_type,
          total_due: totalDue,
          status: "open",
          assigned_by: authData.user?.id,
        })
        .select()
        .single();

      if (accountError) throw accountError;

      const snapshots = applicableItems.map((item) => ({
        school_id: SCHOOL_ID,
        fee_account_id: account.id,
        source_fee_item_id: item.id,
        item_name: item.item_name,
        amount: Number(item.amount),
        is_one_off: Boolean(item.is_one_off),
        sort_order: Number(item.sort_order || 0),
      }));

      const { error: snapshotError } = await supabase
        .from("student_fee_account_items")
        .insert(snapshots);

      if (snapshotError) {
        await supabase
          .from("student_fee_accounts")
          .delete()
          .eq("id", account.id)
          .eq("school_id", SCHOOL_ID);

        throw snapshotError;
      }

      setShowAssignModal(false);
      notify("Student fee account assigned successfully.");
      await loadData();
    } catch (err) {
      console.error(err);
      fail(err.message || "Could not assign the fee account.");
    } finally {
      setSaving(false);
    }
  }

  function openPaymentModal(account = null) {
    setPaymentForm({
      fee_account_id: account?.id || "",
      amount: account ? String(getBalance(account)) : "",
      payment_method: "cash",
      reference_number: "",
      notes: "",
    });

    setShowPaymentModal(true);
  }

  async function recordPayment(event) {
    event.preventDefault();

    const account = accounts.find(
      (entry) => entry.id === paymentForm.fee_account_id
    );

    if (!account) {
      fail("Select a valid student fee account.");
      return;
    }

    const amount = Number(paymentForm.amount);
    const balance = getBalance(account);

    if (!Number.isFinite(amount) || amount <= 0) {
      fail("Enter a valid payment amount.");
      return;
    }

    if (amount > balance) {
      fail("Payment cannot exceed the outstanding balance.");
      return;
    }

    setSaving(true);

    try {
      const receiptNumber = `FEE-${Date.now()}-${Math.floor(
        Math.random() * 900 + 100
      )}`;

      const user = await supabase.auth.getUser();

      const { data: payment, error: paymentError } = await supabase
        .from("student_fee_payments")
        .insert({
          school_id: SCHOOL_ID,
          fee_account_id: account.id,
          student_id: account.student_id,
          amount,
          payment_method: paymentForm.payment_method,
          reference_number: paymentForm.reference_number.trim() || null,
          receipt_number: receiptNumber,
          notes: paymentForm.notes.trim() || null,
          received_by: user.data.user?.id,
        })
        .select()
        .single();

      if (paymentError) throw paymentError;

      const newBalance = balance - amount;
      let statusWarning = "";

      if (newBalance <= 0) {
        const { error: statusError } = await supabase
          .from("student_fee_accounts")
          .update({ status: "paid" })
          .eq("id", account.id)
          .eq("school_id", SCHOOL_ID);

        if (statusError) {
          console.error("Account status update warning:", statusError);
          statusWarning =
            " The payment was saved, but the account status could not be updated automatically.";
        }
      }

      setShowPaymentModal(false);
      setReceiptPayment(payment);

      await loadData();

      notify(`Payment recorded successfully.${statusWarning}`);
    } catch (err) {
      console.error(err);
      fail(err.message || "Could not record payment.");
    } finally {
      setSaving(false);
    }
  }

  function printReceipt(payment) {
    const account = accounts.find(
      (entry) => entry.id === payment.fee_account_id
    );

    const student = account ? getStudent(account.student_id) : null;

    const content = `
      <html>
      <head>
        <title>Fee Receipt ${escapeHtml(payment.receipt_number)}</title>
        <style>
          body {
            font-family: Arial, sans-serif;
            padding: 40px;
            color: #111827;
          }
          .receipt {
            max-width: 650px;
            margin: auto;
            border: 1px solid #ddd;
            padding: 35px;
          }
          h1 {
            text-align: center;
            margin-bottom: 5px;
          }
          .subtitle {
            text-align: center;
            color: #666;
            margin-bottom: 30px;
          }
          .row {
            display: flex;
            justify-content: space-between;
            gap: 20px;
            padding: 10px 0;
            border-bottom: 1px solid #eee;
          }
          .amount {
            font-size: 24px;
            font-weight: bold;
            text-align: center;
            margin: 30px 0;
          }
          .footer {
            margin-top: 40px;
            text-align: center;
            color: #666;
            font-size: 12px;
          }
        </style>
      </head>
      <body>
        <div class="receipt">
          <h1>ST. PETERS NGONYI</h1>
          <div class="subtitle">SCHOOL FEES PAYMENT RECEIPT</div>

          <div class="row">
            <span>Receipt Number</span>
            <strong>${escapeHtml(payment.receipt_number)}</strong>
          </div>

          <div class="row">
            <span>Date</span>
            <strong>${escapeHtml(
              payment.paid_at
                ? new Date(payment.paid_at).toLocaleString()
                : "-"
            )}</strong>
          </div>

          <div class="row">
            <span>Student</span>
            <strong>${escapeHtml(student?.full_name || "")}</strong>
          </div>

          <div class="row">
            <span>Admission Number</span>
            <strong>${escapeHtml(student?.admission_number || "")}</strong>
          </div>

          <div class="row">
            <span>Class</span>
            <strong>${escapeHtml(
              account ? getClassName(account.class_id) : ""
            )}</strong>
          </div>

          <div class="row">
            <span>Payment Method</span>
            <strong>${escapeHtml(payment.payment_method)}</strong>
          </div>

          <div class="row">
            <span>Reference</span>
            <strong>${escapeHtml(payment.reference_number || "-")}</strong>
          </div>

          <div class="amount">${money(payment.amount)}</div>

          <div class="footer">
            Thank you. Keep this receipt for your records.
          </div>
        </div>

        <script>
          window.onload = () => window.print();
        </script>
      </body>
      </html>
    `;

    const printWindow = window.open("", "_blank");

    if (!printWindow) {
      fail("Please allow pop-ups to print receipts.");
      return;
    }

    printWindow.document.write(content);
    printWindow.document.close();
  }

  // Black-and-white A4 fee structure, one page per structure.
  function printStructures(list) {
    const pages = list.map((structure) => {
      const continuing = structure.student_category === "continuing";
      const lines = getStructureItems(structure.id).filter(
        (item) => !(continuing && item.is_one_off)
      );
      const total = lines.reduce((sum, item) => sum + Number(item.amount || 0), 0);
      const status =
        structure.status === "draft"
          ? "DRAFT - proposed fees, not yet approved"
          : structure.status === "archived"
            ? "ARCHIVED - no longer in use"
            : "";
      const info = [
        ["Structure", structure.structure_name],
        ["Class", getClassName(structure.class_id)],
        ["Academic year", getYearName(structure.academic_year_id)],
        ["Term", getTermName(structure.term_id)],
        ["Student category", structure.student_category],
        ["Residence", structure.residence_type],
      ];

      return `<section>
        <header><h1>${escapeHtml(SCHOOL_NAME)}</h1><h2>Fee Structure</h2></header>
        ${status ? `<p class="status">${status}</p>` : ""}
        <div class="info">${info
          .map(([label, value]) => `<div><span>${label}</span><b>${escapeHtml(value || "-")}</b></div>`)
          .join("")}</div>
        <table>
          <thead><tr><th class="no">No.</th><th>Fee item</th><th class="amt">Amount</th></tr></thead>
          <tbody>${lines
            .map((item, index) => `<tr><td class="no">${index + 1}</td><td>${escapeHtml(item.item_name)}${item.is_one_off ? " (paid once)" : ""}</td><td class="amt">${money(item.amount)}</td></tr>`)
            .join("") || '<tr><td colspan="3">No fee items.</td></tr>'}
            <tr class="total"><td colspan="2">TOTAL PAYABLE</td><td class="amt">${money(total)}</td></tr>
          </tbody>
        </table>
        <div class="sign"><div>Student signature</div><div>Parent / guardian</div></div>
        <div class="stamp">Official school stamp</div>
        <footer>Printed on ${new Date().toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })}</footer>
      </section>`;
    });

    printHTML(`<!doctype html><html><head><meta charset="utf-8"><title>Fee structure</title><style>
      @page{size:A4;margin:14mm}
      body{margin:0;font:13px/1.45 Arial,Helvetica,sans-serif;color:#000}
      section+section{break-before:page}
      header{text-align:center;border-bottom:4px double #000;padding-bottom:10px}
      h1{margin:0;font-size:21px;text-transform:uppercase}
      h2{margin:6px 0 0;font-size:15px;letter-spacing:4px;text-transform:uppercase}
      .status{margin:12px 0 0;border:2px solid #000;padding:5px;text-align:center;font-weight:bold}
      .info{display:grid;grid-template-columns:1fr 1fr;gap:0 24px;margin:14px 0}
      .info div{display:flex;justify-content:space-between;gap:10px;border-bottom:1px solid #000;padding:5px 0}
      .info b{text-align:right;text-transform:capitalize}
      table{width:100%;border-collapse:collapse}
      thead{display:table-header-group}
      tr{break-inside:avoid}
      th,td{border:1px solid #000;padding:7px 9px;text-align:left}
      th{border-bottom:3px solid #000;text-transform:uppercase;font-size:11px}
      .no{width:40px;text-align:center}
      .amt{width:150px;text-align:right;white-space:nowrap}
      .total td{border-top:3px double #000;font-weight:bold;font-size:15px}
      .sign{display:flex;gap:28px;margin-top:55px;break-inside:avoid}
      .sign div{flex:1;border-top:1px solid #000;padding-top:4px;text-align:center;font-size:11px}
      .stamp{width:32mm;height:32mm;border:1.5px dashed #000;border-radius:50%;margin:24px auto 0;display:flex;align-items:center;justify-content:center;text-align:center;font-size:10px;break-inside:avoid}
      footer{margin-top:14px;text-align:center;font-size:10px}
    </style></head><body>${pages.join("")}</body></html>`);
  }

  function openAccountDetails(account) {
    setSelectedAccount(account);
    setShowAccountModal(true);
  }

  const currentAccountItems = selectedAccount
    ? accountItems.filter(
        (item) => item.fee_account_id === selectedAccount.id
      )
    : [];

  const currentAccountPayments = selectedAccount
    ? getAccountPayments(selectedAccount.id)
    : [];

  function StatCard({ icon: Icon, label, value, detail }) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm text-slate-500">{label}</p>
            <h3 className="mt-2 text-xl font-bold text-slate-900">
              {value}
            </h3>
            {detail && (
              <p className="mt-1 text-xs text-slate-400">{detail}</p>
            )}
          </div>

          <div className="rounded-xl bg-blue-50 p-3 text-blue-600">
            <Icon size={22} />
          </div>
        </div>
      </div>
    );
  }

  function StatusBadge({ status }) {
    const styles = {
      draft: "bg-amber-50 text-amber-700",
      published: "bg-green-50 text-green-700",
      archived: "bg-slate-100 text-slate-600",
      paid: "bg-green-50 text-green-700",
      open: "bg-blue-50 text-blue-700",
      incomplete: "bg-amber-50 text-amber-700",
      complete: "bg-green-50 text-green-700",
    };

    return (
      <span
        className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold ${
          styles[status] || "bg-slate-100 text-slate-600"
        }`}
      >
        {status || "unknown"}
      </span>
    );
  }

  if (loading) {
    return (
      <div className="fees-ui flex min-h-[350px] items-center justify-center">
        <RefreshCw className="animate-spin text-blue-600" size={28} />
        <span className="ml-3 text-sm text-slate-500">
          Loading school fees...
        </span>
      </div>
    );
  }

  return (
    <div className="fees-ui space-y-6 pb-10">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
        <div>
          <div className="flex items-center gap-2 text-blue-600">
            <Receipt size={23} />
            <span className="text-sm font-semibold uppercase tracking-wide">
              Financial Administration
            </span>
          </div>

          <h1 className="mt-2 text-2xl font-bold text-slate-900">
            School Fees Management
          </h1>

          <p className="mt-1 text-sm text-slate-500">
            Manage school fee structures, student accounts, payments and receipts.
          </p>
        </div>

        <button
          onClick={loadData}
          className={buttonSecondary}
          disabled={loading}
        >
          <RefreshCw size={16} />
          Refresh
        </button>
      </div>

      {/* Notice */}
      <div className="flex gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-amber-900">
        <AlertCircle size={21} className="shrink-0" />

        <div>
          <p className="text-sm font-bold">Proposed fee structure</p>
          <p className="mt-1 text-xs leading-5">
            The initial fee amounts are draft proposals for school review.
            They are not official approved charges. Review and edit them before
            publishing.
          </p>
        </div>
      </div>

      {message && (
        <div className="flex items-center gap-2 rounded-xl border border-green-200 bg-green-50 p-3 text-sm text-green-700">
          <CheckCircle size={18} />
          {message}
        </div>
      )}

      {error && (
        <div className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          <AlertCircle size={18} />
          {error}
        </div>
      )}

      {/* Statistics */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          icon={FileText}
          label="Fee Structures"
          value={stats.structures}
          detail="All registered structures"
        />

        <StatCard
          icon={Users}
          label="Student Accounts"
          value={stats.accounts}
          detail="Assigned fee accounts"
        />

        <StatCard
          icon={Wallet}
          label="Total Payments"
          value={money(stats.totalPaid)}
          detail="Payments received"
        />

        <StatCard
          icon={Clock}
          label="Outstanding Balance"
          value={money(stats.balance)}
          detail="Across assigned accounts"
        />
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
        {[
          ["structures", "Fee Structures"],
          ["accounts", "Student Accounts"],
          ["payments", "Payments"],
        ].map(([value, label]) => (
          <button
            key={value}
            onClick={() => {
              setTab(value);
              setSearch("");
              setStatusFilter("all");
            }}
            className={`rounded-xl px-4 py-2.5 text-sm font-semibold transition ${
              tab === value
                ? "bg-blue-600 text-white"
                : "bg-slate-100 text-slate-600 hover:bg-slate-200"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Fee Structures */}
      {tab === "structures" && (
        <div className="space-y-4">
          <div className="flex flex-col justify-between gap-3 md:flex-row md:items-center">
            <div>
              <h2 className="text-lg font-bold text-slate-900">
                Fee Structures
              </h2>

              <p className="text-sm text-slate-500">
                Manage proposed charges by class, year, term and student category.
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              <div className="relative">
                <Search
                  size={17}
                  className="absolute left-3 top-3 text-slate-400"
                />

                <input
                  className={`${inputClass} pl-9`}
                  placeholder="Search structures..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>

              <select
                className={inputClass}
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
              >
                <option value="all">All statuses</option>
                <option value="draft">Draft</option>
                <option value="published">Published</option>
                <option value="archived">Archived</option>
              </select>

              <button
                onClick={() => printStructures(filteredStructures)}
                disabled={!filteredStructures.length}
                className={buttonPrimary}
              >
                <Printer size={16} />
                Print all
              </button>
            </div>
          </div>

          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[850px] text-left text-sm">
                <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                  <tr>
                    <th className="px-5 py-4">Structure</th>
                    <th className="px-5 py-4">Category</th>
                    <th className="px-5 py-4">Residence</th>
                    <th className="px-5 py-4">Fee Items</th>
                    <th className="px-5 py-4">Total</th>
                    <th className="px-5 py-4">Status</th>
                    <th className="px-5 py-4">Actions</th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-slate-100">
                  {filteredStructures.map((structure) => (
                    <tr key={structure.id} className="hover:bg-slate-50">
                      <td className="px-5 py-4">
                        <p className="font-semibold text-slate-900">
                          {structure.structure_name}
                        </p>

                        <p className="mt-1 text-xs text-slate-500">
                          {getClassName(structure.class_id)} ·{" "}
                          {getYearName(structure.academic_year_id)} ·{" "}
                          {getTermName(structure.term_id)}
                        </p>
                      </td>

                      <td className="px-5 py-4 capitalize">
                        {structure.student_category}
                      </td>

                      <td className="px-5 py-4 capitalize">
                        {structure.residence_type}
                      </td>

                      <td className="px-5 py-4">
                        {getStructureItems(structure.id).length}
                      </td>

                      <td className="px-5 py-4 font-bold text-slate-900">
                        {money(totalStructureAmount(structure.id))}
                      </td>

                      <td className="px-5 py-4">
                        <StatusBadge status={structure.status} />
                      </td>

                      <td className="px-5 py-4">
                        <div className="flex flex-wrap gap-2">
                          <button
                            onClick={() => openEditStructure(structure)}
                            className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-100"
                            title={
                              structure.status === "draft"
                                ? "Edit fee items"
                                : "View fee items"
                            }
                          >
                            <Eye size={16} />
                          </button>

                          <button
                            onClick={() => printStructures([structure])}
                            className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-100"
                            title="Print fee structure"
                          >
                            <Printer size={16} />
                          </button>

                          {structure.status === "draft" && (
                            <button
                              onClick={() =>
                                changeStructureStatus(structure, "published")
                              }
                              disabled={saving}
                              className="rounded-lg bg-green-50 p-2 text-green-700 hover:bg-green-100"
                              title="Publish structure"
                            >
                              <CheckCircle size={16} />
                            </button>
                          )}

                          {structure.status === "published" && (
                            <button
                              onClick={() =>
                                changeStructureStatus(structure, "archived")
                              }
                              disabled={saving}
                              className="rounded-lg bg-amber-50 p-2 text-amber-700 hover:bg-amber-100"
                              title="Archive structure"
                            >
                              <Archive size={16} />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}

                  {filteredStructures.length === 0 && (
                    <tr>
                      <td
                        colSpan="7"
                        className="px-5 py-12 text-center text-slate-500"
                      >
                        No fee structures found.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Student Accounts */}
      {tab === "accounts" && <BulkAssignFees classes={classes} onDone={() => loadData({ silent: true })} />}

      {tab === "accounts" && (
        <div className="space-y-4">
          <div className="flex flex-col justify-between gap-3 md:flex-row md:items-center">
            <div>
              <h2 className="text-lg font-bold text-slate-900">
                Student Fee Accounts
              </h2>

              <p className="text-sm text-slate-500">
                Assign published fee structures and monitor student balances.
              </p>
            </div>

            <button onClick={openAssignModal} className={buttonPrimary}>
              <Plus size={17} />
              Assign Fees
            </button>
          </div>

          <div className="flex flex-wrap gap-2">
            <div className="relative min-w-[220px] flex-1">
              <Search
                size={17}
                className="absolute left-3 top-3 text-slate-400"
              />

              <input
                className={`${inputClass} pl-9`}
                placeholder="Search student or admission number..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>

            <select
              className={inputClass}
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="all">All accounts</option>
              <option value="paid">Fully paid</option>
              <option value="outstanding">Outstanding</option>
            </select>
          </div>

          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[900px] text-left text-sm">
                <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                  <tr>
                    <th className="px-5 py-4">Student</th>
                    <th className="px-5 py-4">Class</th>
                    <th className="px-5 py-4">Category</th>
                    <th className="px-5 py-4">Residence</th>
                    <th className="px-5 py-4">Total Due</th>
                    <th className="px-5 py-4">Paid</th>
                    <th className="px-5 py-4">Balance</th>
                    <th className="px-5 py-4">Actions</th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-slate-100">
                  {filteredAccounts.map((account) => {
                    const balance = getBalance(account);

                    return (
                      <tr key={account.id} className="hover:bg-slate-50">
                        <td className="px-5 py-4">
                          <p className="font-semibold text-slate-900">
                            {getStudentName(account.student_id)}
                          </p>

                          <p className="mt-1 text-xs text-slate-500">
                            {getStudent(account.student_id)?.admission_number}
                          </p>
                        </td>

                        <td className="px-5 py-4">
                          {getClassName(account.class_id)}
                        </td>

                        <td className="px-5 py-4 capitalize">
                          {account.student_category}
                        </td>

                        <td className="px-5 py-4 capitalize">
                          {account.residence_type}
                        </td>

                        <td className="px-5 py-4 font-medium">
                          {money(account.total_due)}
                        </td>

                        <td className="px-5 py-4 text-green-700">
                          {money(getPaidAmount(account.id))}
                        </td>

                        <td className="px-5 py-4 font-bold text-slate-900">
                          {money(balance)}
                        </td>

                        <td className="px-5 py-4">
                          <div className="flex gap-2">
                            <button
                              onClick={() => openAccountDetails(account)}
                              className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-100"
                              title="View account"
                            >
                              <Eye size={16} />
                            </button>

                            {balance > 0 && (
                              <button
                                onClick={() => openPaymentModal(account)}
                                className="rounded-lg bg-blue-50 p-2 text-blue-700 hover:bg-blue-100"
                                title="Record payment"
                              >
                                <Wallet size={16} />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}

                  {filteredAccounts.length === 0 && (
                    <tr>
                      <td
                        colSpan="8"
                        className="px-5 py-12 text-center text-slate-500"
                      >
                        No student fee accounts found.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Payments */}
      {tab === "payments" && (
        <div className="space-y-4">
          <div>
            <h2 className="text-lg font-bold text-slate-900">
              Payment Records
            </h2>

            <p className="text-sm text-slate-500">
              Review payments received and print receipts.
            </p>
          </div>

          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[850px] text-left text-sm">
                <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                  <tr>
                    <th className="px-5 py-4">Receipt</th>
                    <th className="px-5 py-4">Student</th>
                    <th className="px-5 py-4">Amount</th>
                    <th className="px-5 py-4">Method</th>
                    <th className="px-5 py-4">Reference</th>
                    <th className="px-5 py-4">Date</th>
                    <th className="px-5 py-4">Action</th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-slate-100">
                  {payments.map((payment) => (
                    <tr key={payment.id} className="hover:bg-slate-50">
                      <td className="px-5 py-4 font-semibold text-blue-700">
                        {payment.receipt_number}
                      </td>

                      <td className="px-5 py-4 font-medium text-slate-900">
                        {getStudentName(payment.student_id)}
                      </td>

                      <td className="px-5 py-4 font-bold">
                        {money(payment.amount)}
                      </td>

                      <td className="px-5 py-4 capitalize">
                        {payment.payment_method}
                      </td>

                      <td className="px-5 py-4">
                        {payment.reference_number || "-"}
                      </td>

                      <td className="px-5 py-4 text-slate-500">
                        {payment.paid_at
                          ? new Date(payment.paid_at).toLocaleDateString()
                          : "-"}
                      </td>

                      <td className="px-5 py-4">
                        <button
                          onClick={() => printReceipt(payment)}
                          className="inline-flex items-center gap-2 rounded-lg bg-blue-50 px-3 py-2 text-xs font-semibold text-blue-700 hover:bg-blue-100"
                        >
                          <Printer size={15} />
                          Receipt
                        </button>
                      </td>
                    </tr>
                  ))}

                  {payments.length === 0 && (
                    <tr>
                      <td
                        colSpan="7"
                        className="px-5 py-12 text-center text-slate-500"
                      >
                        No payments have been recorded yet.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Fee Structure Modal */}
      {showStructureModal && selectedStructure && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3">
          <div className="max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-2xl bg-white shadow-xl">
            <div className="sticky top-0 flex items-center justify-between border-b bg-white p-5">
              <div>
                <h3 className="font-bold text-slate-900">
                  {structureIsEditable
                    ? "Edit Fee Structure"
                    : "View Fee Structure"}
                </h3>

                <p className="mt-1 text-xs text-slate-500">
                  {selectedStructure.structure_name}
                </p>
              </div>

              <button
                onClick={() => setShowStructureModal(false)}
                className="rounded-lg p-2 hover:bg-slate-100"
              >
                <X size={20} />
              </button>
            </div>

            <div className="space-y-5 p-5">
              <div className="rounded-xl bg-slate-50 p-4 text-sm">
                <p>
                  <strong>Class:</strong>{" "}
                  {getClassName(selectedStructure.class_id)}
                </p>

                <p className="mt-1">
                  <strong>Academic year:</strong>{" "}
                  {getYearName(selectedStructure.academic_year_id)}
                </p>

                <p className="mt-1">
                  <strong>Term:</strong>{" "}
                  {getTermName(selectedStructure.term_id)}
                </p>

                <p className="mt-1">
                  <strong>Category:</strong>{" "}
                  <span className="capitalize">
                    {selectedStructure.student_category}
                  </span>
                </p>

                <p className="mt-1">
                  <strong>Residence:</strong>{" "}
                  <span className="capitalize">
                    {selectedStructure.residence_type}
                  </span>
                </p>

                <p className="mt-1">
                  <strong>Status:</strong>{" "}
                  <StatusBadge status={selectedStructure.status} />
                </p>
              </div>

              {!structureIsEditable && (
                <div className="rounded-xl border border-blue-100 bg-blue-50 p-3 text-sm text-blue-800">
                  This structure is read-only. Only draft structures can be edited.
                </div>
              )}

              <div className="overflow-x-auto">
                <table className="w-full min-w-[550px] text-sm">
                  <thead className="bg-slate-50 text-left text-xs uppercase text-slate-500">
                    <tr>
                      <th className="p-3">Fee Item</th>
                      <th className="p-3">Amount (KSh)</th>
                      <th className="p-3">One-off</th>
                      {structureIsEditable && (
                        <th className="p-3">Action</th>
                      )}
                    </tr>
                  </thead>

                  <tbody className="divide-y">
                    {editingItems.map((item) => (
                      <tr key={item.id}>
                        <td className="p-3">
                          <input
                            className={inputClass}
                            disabled={!structureIsEditable}
                            value={item.item_name}
                            onChange={(e) =>
                              setEditingItems((previous) =>
                                previous.map((entry) =>
                                  entry.id === item.id
                                    ? {
                                        ...entry,
                                        item_name: e.target.value,
                                      }
                                    : entry
                                )
                              )
                            }
                          />
                        </td>

                        <td className="p-3">
                          <input
                            type="number"
                            min="0"
                            className={inputClass}
                            disabled={!structureIsEditable}
                            value={item.amount}
                            onChange={(e) =>
                              setEditingItems((previous) =>
                                previous.map((entry) =>
                                  entry.id === item.id
                                    ? {
                                        ...entry,
                                        amount: e.target.value,
                                      }
                                    : entry
                                )
                              )
                            }
                          />
                        </td>

                        <td className="p-3 text-center">
                          <input
                            type="checkbox"
                            disabled={!structureIsEditable}
                            checked={Boolean(item.is_one_off)}
                            onChange={(e) =>
                              setEditingItems((previous) =>
                                previous.map((entry) =>
                                  entry.id === item.id
                                    ? {
                                        ...entry,
                                        is_one_off: e.target.checked,
                                      }
                                    : entry
                                )
                              )
                            }
                          />
                        </td>

                        {structureIsEditable && (
                          <td className="p-3">
                            <button
                              onClick={() => deleteFeeItem(item)}
                              disabled={saving}
                              className="rounded-lg p-2 text-red-600 hover:bg-red-50"
                              title="Delete fee item"
                            >
                              <Trash2 size={16} />
                            </button>
                          </td>
                        )}
                      </tr>
                    ))}

                    {editingItems.length === 0 && (
                      <tr>
                        <td
                          colSpan={structureIsEditable ? 4 : 3}
                          className="p-6 text-center text-slate-500"
                        >
                          No fee items in this structure.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              {structureIsEditable && (
                <div className="rounded-xl border border-dashed border-slate-300 p-4">
                  <h4 className="mb-3 text-sm font-bold text-slate-800">
                    Add Fee Item
                  </h4>

                  <div className="grid gap-3 md:grid-cols-3">
                    <input
                      className={inputClass}
                      placeholder="Fee item name"
                      value={newItemName}
                      onChange={(e) => setNewItemName(e.target.value)}
                    />

                    <input
                      className={inputClass}
                      type="number"
                      min="0"
                      placeholder="Amount"
                      value={newItemAmount}
                      onChange={(e) => setNewItemAmount(e.target.value)}
                    />

                    <button
                      onClick={addFeeItem}
                      disabled={saving}
                      className={buttonSecondary}
                    >
                      <Plus size={16} />
                      Add Item
                    </button>
                  </div>

                  <label className="mt-3 flex items-center gap-2 text-xs text-slate-600">
                    <input
                      type="checkbox"
                      checked={newItemOneOff}
                      onChange={(e) => setNewItemOneOff(e.target.checked)}
                    />
                    This is a one-off charge
                  </label>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-4">
                <div>
                  <p className="text-xs text-slate-500">Structure total</p>

                  <p className="text-xl font-bold text-slate-900">
                    {money(
                      editingItems.reduce(
                        (sum, item) =>
                          sum + Number(item.amount || 0),
                        0
                      )
                    )}
                  </p>
                </div>

                {structureIsEditable && (
                  <button
                    onClick={saveStructureItems}
                    disabled={saving}
                    className={buttonPrimary}
                  >
                    <Save size={16} />
                    {saving ? "Saving..." : "Save Changes"}
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Assign Fee Account Modal */}
      {showAssignModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3">
          <form
            onSubmit={assignFeeAccount}
            className="max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-2xl bg-white shadow-xl"
          >
            <div className="flex items-center justify-between border-b p-5">
              <div>
                <h3 className="font-bold text-slate-900">
                  Assign Student Fees
                </h3>

                <p className="mt-1 text-xs text-slate-500">
                  Select a student and a published fee structure.
                </p>
              </div>

              <button
                type="button"
                onClick={() => setShowAssignModal(false)}
                className="rounded-lg p-2 hover:bg-slate-100"
              >
                <X size={20} />
              </button>
            </div>

            <div className="space-y-4 p-5">
              <div>
                <label className="mb-1.5 block text-sm font-semibold">
                  Student
                </label>

                <select
                  required
                  className={inputClass}
                  value={assignForm.student_id}
                  onChange={(e) =>
                    setAssignForm((previous) => ({
                      ...previous,
                      student_id: e.target.value,
                      fee_structure_id: "",
                    }))
                  }
                >
                  <option value="">Select student</option>

                  {students.map((student) => (
                    <option key={student.id} value={student.id}>
                      {student.full_name} — {student.admission_number}
                    </option>
                  ))}
                </select>
              </div>

              {selectedAssignStudent && (
                <div className="rounded-xl bg-slate-50 p-3 text-sm">
                  <p>
                    <strong>Class:</strong>{" "}
                    {getClassName(selectedAssignStudent.class_id)}
                  </p>

                  <p className="mt-1">
                    <strong>Residence:</strong>{" "}
                    <span className="capitalize">
                      {selectedAssignStudent.residence_type || "Not recorded"}
                    </span>
                  </p>
                </div>
              )}

              <div>
                <label className="mb-1.5 block text-sm font-semibold">
                  Student Category
                </label>

                <select
                  className={inputClass}
                  value={assignForm.student_category}
                  onChange={(e) =>
                    setAssignForm((previous) => ({
                      ...previous,
                      student_category: e.target.value,
                      fee_structure_id: "",
                    }))
                  }
                >
                  <option value="new">New student</option>
                  <option value="continuing">Continuing student</option>
                </select>
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-semibold">
                  Fee Structure
                </label>

                <select
                  required
                  className={inputClass}
                  value={assignForm.fee_structure_id}
                  onChange={(e) =>
                    setAssignForm((previous) => ({
                      ...previous,
                      fee_structure_id: e.target.value,
                    }))
                  }
                >
                  <option value="">Select fee structure</option>

                  {availableAssignStructures.map((structure) => (
                    <option
                      key={structure.id}
                      value={structure.id}
                      disabled={structure.status !== "published"}
                    >
                      {structure.structure_name} —{" "}
                      {money(totalStructureAmount(structure.id))} (
                      {structure.status})
                    </option>
                  ))}
                </select>

                {availableAssignStructures.length === 0 && (
                  <p className="mt-2 text-xs text-amber-700">
                    No fee structures match the selected student's class,
                    residence and category.
                  </p>
                )}

                {availableAssignStructures.length > 0 &&
                  !availableAssignStructures.some(
                    (structure) => structure.status === "published"
                  ) && (
                    <p className="mt-2 text-xs text-amber-700">
                      Matching structures exist, but none are published yet.
                      Draft structures must be reviewed and approved before
                      they can be assigned.
                    </p>
                  )}
              </div>

              {selectedAssignStructure && (
                <div className="rounded-xl border border-blue-100 bg-blue-50 p-4">
                  <p className="text-xs font-semibold uppercase text-blue-700">
                    Fee account total
                  </p>

                  <p className="mt-1 text-2xl font-bold text-blue-900">
                    {money(
                      getStructureItems(selectedAssignStructure.id).reduce(
                        (sum, item) => {
                          if (
                            item.is_one_off &&
                            assignForm.student_category !== "new"
                          ) {
                            return sum;
                          }

                          return sum + Number(item.amount || 0);
                        },
                        0
                      )
                    )}
                  </p>

                  <p className="mt-2 text-xs text-blue-700">
                    One-off charges are excluded for continuing students.
                  </p>
                </div>
              )}

              {error && (
                <p role="alert" style={{ color: "#b91c1c", fontWeight: 600 }}>
                  {error}
                </p>
              )}

              <div className="flex justify-end gap-2 border-t pt-4">
                <button
                  type="button"
                  onClick={() => setShowAssignModal(false)}
                  className={buttonSecondary}
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={
                    saving ||
                    !selectedAssignStructure ||
                    selectedAssignStructure.status !== "published"
                  }
                  className={buttonPrimary}
                >
                  <CheckCircle size={16} />
                  {saving ? "Assigning..." : "Assign Fees"}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* Record Payment Modal */}
      {showPaymentModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3">
          <form
            onSubmit={recordPayment}
            className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white shadow-xl"
          >
            <div className="flex items-center justify-between border-b p-5">
              <div>
                <h3 className="font-bold text-slate-900">
                  Record School Fee Payment
                </h3>

                <p className="mt-1 text-xs text-slate-500">
                  Record a payment against a student's school fee account.
                </p>
              </div>

              <button
                type="button"
                onClick={() => setShowPaymentModal(false)}
                className="rounded-lg p-2 hover:bg-slate-100"
              >
                <X size={20} />
              </button>
            </div>

            <div className="space-y-4 p-5">
              <div>
                <label className="mb-1.5 block text-sm font-semibold">
                  Student Fee Account
                </label>

                <select
                  required
                  className={inputClass}
                  value={paymentForm.fee_account_id}
                  onChange={(e) => {
                    const account = accounts.find(
                      (entry) => entry.id === e.target.value
                    );

                    setPaymentForm((previous) => ({
                      ...previous,
                      fee_account_id: e.target.value,
                      amount: account
                        ? String(getBalance(account))
                        : "",
                    }));
                  }}
                >
                  <option value="">Select account</option>

                  {accounts
                    .filter((account) => getBalance(account) > 0)
                    .map((account) => (
                      <option key={account.id} value={account.id}>
                        {getStudentName(account.student_id)} — Balance:{" "}
                        {money(getBalance(account))}
                      </option>
                    ))}
                </select>
              </div>

              {paymentForm.fee_account_id && (
                <div className="rounded-xl bg-blue-50 p-3 text-sm">
                  <p className="text-blue-700">
                    Outstanding balance
                  </p>

                  <p className="text-xl font-bold text-blue-900">
                    {money(
                      getBalance(
                        accounts.find(
                          (account) =>
                            account.id === paymentForm.fee_account_id
                        )
                      )
                    )}
                  </p>
                </div>
              )}

              <div>
                <label className="mb-1.5 block text-sm font-semibold">
                  Amount Received (KSh)
                </label>

                <input
                  required
                  type="number"
                  min="0.01"
                  step="0.01"
                  className={inputClass}
                  value={paymentForm.amount}
                  onChange={(e) =>
                    setPaymentForm((previous) => ({
                      ...previous,
                      amount: e.target.value,
                    }))
                  }
                />
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-semibold">
                  Payment Method
                </label>

                <select
                  className={inputClass}
                  value={paymentForm.payment_method}
                  onChange={(e) =>
                    setPaymentForm((previous) => ({
                      ...previous,
                      payment_method: e.target.value,
                    }))
                  }
                >
                  <option value="cash">Cash</option>
                  <option value="mpesa">M-Pesa</option>
                  <option value="bank">Bank</option>
                  <option value="cheque">Cheque</option>
                  <option value="other">Other</option>
                </select>
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-semibold">
                  Transaction Reference
                </label>

                <input
                  className={inputClass}
                  placeholder="M-Pesa code, bank reference, etc."
                  value={paymentForm.reference_number}
                  onChange={(e) =>
                    setPaymentForm((previous) => ({
                      ...previous,
                      reference_number: e.target.value,
                    }))
                  }
                />
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-semibold">
                  Notes
                </label>

                <textarea
                  className={inputClass}
                  rows="2"
                  value={paymentForm.notes}
                  onChange={(e) =>
                    setPaymentForm((previous) => ({
                      ...previous,
                      notes: e.target.value,
                    }))
                  }
                />
              </div>

              <div className="flex justify-end gap-2 border-t pt-4">
                <button
                  type="button"
                  onClick={() => setShowPaymentModal(false)}
                  className={buttonSecondary}
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={saving}
                  className={buttonPrimary}
                >
                  <Wallet size={16} />
                  {saving ? "Recording..." : "Record Payment"}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* Account Details Modal */}
      {showAccountModal && selectedAccount && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3">
          <div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white shadow-xl">
            <div className="flex items-center justify-between border-b p-5">
              <div>
                <h3 className="font-bold text-slate-900">
                  Student Fee Account
                </h3>

                <p className="mt-1 text-xs text-slate-500">
                  {getStudentName(selectedAccount.student_id)}
                </p>
              </div>

              <button
                onClick={() => setShowAccountModal(false)}
                className="rounded-lg p-2 hover:bg-slate-100"
              >
                <X size={20} />
              </button>
            </div>

            <div className="space-y-5 p-5">
              <div className="grid gap-3 sm:grid-cols-3">
                <div className="rounded-xl bg-slate-50 p-3">
                  <p className="text-xs text-slate-500">Total Due</p>

                  <p className="mt-1 font-bold">
                    {money(selectedAccount.total_due)}
                  </p>
                </div>

                <div className="rounded-xl bg-green-50 p-3">
                  <p className="text-xs text-green-700">Paid</p>

                  <p className="mt-1 font-bold text-green-800">
                    {money(getPaidAmount(selectedAccount.id))}
                  </p>
                </div>

                <div className="rounded-xl bg-amber-50 p-3">
                  <p className="text-xs text-amber-700">Balance</p>

                  <p className="mt-1 font-bold text-amber-800">
                    {money(getBalance(selectedAccount))}
                  </p>
                </div>
              </div>

              <div>
                <h4 className="mb-3 font-bold text-slate-800">
                  Fee Breakdown
                </h4>

                <div className="divide-y rounded-xl border">
                  {currentAccountItems.map((item) => (
                    <div
                      key={item.id}
                      className="flex justify-between gap-3 p-3 text-sm"
                    >
                      <span>{item.item_name}</span>
                      <strong>{money(item.amount)}</strong>
                    </div>
                  ))}

                  {currentAccountItems.length === 0 && (
                    <p className="p-4 text-sm text-slate-500">
                      No fee breakdown available.
                    </p>
                  )}
                </div>
              </div>

              <div>
                <h4 className="mb-3 font-bold text-slate-800">
                  Payment History
                </h4>

                <div className="divide-y rounded-xl border">
                  {currentAccountPayments.map((payment) => (
                    <div
                      key={payment.id}
                      className="flex flex-wrap items-center justify-between gap-3 p-3 text-sm"
                    >
                      <div>
                        <p className="font-semibold">
                          {payment.receipt_number}
                        </p>

                        <p className="mt-1 text-xs text-slate-500">
                          {payment.paid_at
                            ? new Date(payment.paid_at).toLocaleString()
                            : ""}
                        </p>
                      </div>

                      <div className="flex items-center gap-3">
                        <strong>{money(payment.amount)}</strong>

                        <button
                          onClick={() => printReceipt(payment)}
                          className="rounded-lg bg-blue-50 p-2 text-blue-700"
                          title="Print receipt"
                        >
                          <Printer size={16} />
                        </button>
                      </div>
                    </div>
                  ))}

                  {currentAccountPayments.length === 0 && (
                    <p className="p-4 text-sm text-slate-500">
                      No payments recorded.
                    </p>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap justify-end gap-2 border-t pt-4">
                {getBalance(selectedAccount) > 0 && (
                  <button
                    onClick={() => {
                      setShowAccountModal(false);
                      openPaymentModal(selectedAccount);
                    }}
                    className={buttonPrimary}
                  >
                    <Wallet size={16} />
                    Record Payment
                  </button>
                )}

                <button
                  onClick={() => setShowAccountModal(false)}
                  className={buttonSecondary}
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Payment Receipt Quick Action */}
      {receiptPayment && (
        <div className="fixed bottom-5 right-5 z-40 flex items-center gap-3 rounded-2xl border border-green-200 bg-white p-4 shadow-xl">
          <CheckCircle className="text-green-600" size={22} />

          <div>
            <p className="text-sm font-bold text-slate-900">
              Payment recorded
            </p>

            <p className="text-xs text-slate-500">
              {receiptPayment.receipt_number}
            </p>
          </div>

          <button
            onClick={() => printReceipt(receiptPayment)}
            className="rounded-xl bg-blue-600 p-2 text-white hover:bg-blue-700"
            title="Print receipt"
          >
            <Printer size={17} />
          </button>

          <button
            onClick={() => setReceiptPayment(null)}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
          >
            <X size={17} />
          </button>
        </div>
      )}
    </div>
  );
}
