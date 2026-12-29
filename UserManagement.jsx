import { useEffect, useState } from "react";
import {
  Users,
  GraduationCap,
  Plus,
  Search,
  RefreshCw,
  Save,
  X,
  KeyRound,
  UserPlus
} from "lucide-react";

import { supabase, SCHOOL_ID } from "../lib/supabase";
import { useAuth } from "../auth/AuthContext";

const STAFF_ROLES = [
  "teacher",
  "class_teacher",
  "deputy_principal",
  "finance",
  "boarding",
  "discipline",
  "counsellor",
  "librarian"
];

export default function UserManagement() {
  const { role, hasPermission } = useAuth();

  const isAdmin = role === "admin";

  const [tab, setTab] = useState("Staff");
  const [staff, setStaff] = useState([]);
  const [roles, setRoles] = useState({});
  const [students, setStudents] = useState([]);
  const [classes, setClasses] = useState([]);

  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [message, setMessage] = useState("");
  const [messageType, setMessageType] = useState("info");

  const [selectedRecord, setSelectedRecord] = useState(null);
  const [accountForm, setAccountForm] = useState({
    email: "",
    password: "",
    role: "teacher"
  });

  const [staffForm, setStaffForm] = useState({
    full_name: "",
    staff_number: "",
    email: "",
    phone: "",
    employment_status: "Active"
  });

  const [studentForm, setStudentForm] = useState({
    admission_number: "",
    full_name: "",
    class_id: "",
    date_of_birth: "",
    gender: "",
    parent_guardian_name: "",
    parent_guardian_phone: "",
    parent_guardian_email: "",
    residential_address: "",
    status: "Active"
  });

  async function loadData() {
    setLoading(true);
    setMessage("");

    try {
      const [staffResult, studentResult, classResult] =
        await Promise.all([
          supabase
            .from("academic_teachers")
            .select("*")
            .eq("school_id", SCHOOL_ID)
            .order("full_name"),

          supabase
            .from("students")
            .select("*")
            .eq("school_id", SCHOOL_ID)
            .order("full_name"),

          supabase
            .from("classes")
            .select("id, class_name, stream")
            .eq("school_id", SCHOOL_ID)
            .order("class_name")
        ]);

      if (staffResult.error) throw staffResult.error;
      if (studentResult.error) throw studentResult.error;
      if (classResult.error) throw classResult.error;

      setStaff(staffResult.data || []);
      setStudents(studentResult.data || []);
      setClasses(classResult.data || []);

      if (isAdmin) {
        const { data, error } = await supabase.rpc("get_staff_roles", {
          p_school: SCHOOL_ID
        });
        if (error) throw error;
        setRoles(Object.fromEntries((data || []).map(r => [r.user_id, r.role])));
      }

    } catch (error) {
      setMessage(error.message || "Unable to load records.");
      setMessageType("error");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadData();
  }, []);

  function notify(text, type = "info") {
    setMessage(text);
    setMessageType(type);
  }

  async function changeRole(person, newRole) {
    const label = newRole.replaceAll("_", " ");
    if (!window.confirm(`Change ${person.full_name}'s role to ${label}?`)) return;

    setSaving(true);
    const { error } = await supabase.rpc("set_staff_role", {
      p_school: SCHOOL_ID,
      p_user: person.auth_user_id,
      p_role: newRole
    });
    setSaving(false);

    if (error) return notify(error.message, "error");

    setRoles(current => ({ ...current, [person.auth_user_id]: newRole }));
    notify(`${person.full_name} is now ${label}.`, "success");
  }

  function resetForms() {
    setStaffForm({
      full_name: "",
      staff_number: "",
      email: "",
      phone: "",
      employment_status: "Active"
    });

    setStudentForm({
      admission_number: "",
      full_name: "",
      class_id: "",
      date_of_birth: "",
      gender: "",
      parent_guardian_name: "",
      parent_guardian_phone: "",
      parent_guardian_email: "",
      residential_address: "",
      status: "Active"
    });

    setShowForm(false);
  }

  async function saveStaff(event) {
    event.preventDefault();

    if (!isAdmin) return;

    setSaving(true);
    notify("");

    try {
      const { error } = await supabase
        .from("academic_teachers")
        .insert({
          school_id: SCHOOL_ID,
          full_name: staffForm.full_name.trim(),
          staff_number: staffForm.staff_number.trim() || null,
          email: staffForm.email.trim() || null,
          phone: staffForm.phone.trim() || null,
          employment_status: staffForm.employment_status
        });

      if (error) throw error;

      notify("Staff member registered successfully.", "success");
      resetForms();
      await loadData();

    } catch (error) {
      notify(error.message || "Staff registration failed.", "error");
    } finally {
      setSaving(false);
    }
  }

  async function saveStudent(event) {
    event.preventDefault();

    if (!isAdmin) return;

    setSaving(true);
    notify("");

    try {
      const { error } = await supabase
        .from("students")
        .insert({
          school_id: SCHOOL_ID,
          admission_number: studentForm.admission_number.trim(),
          full_name: studentForm.full_name.trim(),
          class_id: studentForm.class_id || null,
          date_of_birth: studentForm.date_of_birth || null,
          gender: studentForm.gender || null,
          parent_guardian_name:
            studentForm.parent_guardian_name.trim() || null,
          parent_guardian_phone:
            studentForm.parent_guardian_phone.trim() || null,
          parent_guardian_email:
            studentForm.parent_guardian_email.trim() || null,
          residential_address:
            studentForm.residential_address.trim() || null,
          status: studentForm.status
        });

      if (error) throw error;

      notify("Student registered successfully.", "success");
      resetForms();
      await loadData();

    } catch (error) {
      notify(error.message || "Student registration failed.", "error");
    } finally {
      setSaving(false);
    }
  }

  function openAccountForm(person, accountType) {
    if (!isAdmin) return;

    setSelectedRecord({
      ...person,
      accountType
    });

    setAccountForm({
      email: accountType === "staff"
        ? person.email || ""
        : "",
      password: "",
      role: accountType === "student" ? "student" : "teacher"
    });

    notify("");
  }

  async function createAccount(event) {
    event.preventDefault();

    if (!selectedRecord || !isAdmin) return;

    if (!accountForm.email.trim()) {
      notify("Enter an email address.", "error");
      return;
    }

    if (accountForm.password.length < 8) {
      notify("Password must contain at least 8 characters.", "error");
      return;
    }

    setSaving(true);
    notify("");

    try {
      const { data, error } = await supabase.functions.invoke(
        "admin-create-user",
        {
          body: {
            email: accountForm.email.trim(),
            password: accountForm.password,
            full_name: selectedRecord.full_name,
            role: accountForm.role,
            account_type: selectedRecord.accountType,
            record_id: selectedRecord.id,
            phone: selectedRecord.phone || null
          }
        }
      );

      if (error) {
        let details = error.message;

        try {
          const response = await error.context.json();
          details = response.error || details;
        } catch {
          // Keep the original error message.
        }

        throw new Error(details);
      }

      if (!data?.success) {
        throw new Error(data?.error || "Account creation failed.");
      }

      setSelectedRecord(null);

      notify(
        `Login account created successfully for ${selectedRecord.full_name}.`,
        "success"
      );

      await loadData();

    } catch (error) {
      notify(error.message || "Unable to create login account.", "error");
    } finally {
      setSaving(false);
    }
  }

  const filteredStaff = staff.filter(person =>
    [
      person.full_name,
      person.staff_number,
      person.email,
      person.phone
    ].some(value =>
      String(value || "").toLowerCase().includes(search.toLowerCase())
    )
  );

  const filteredStudents = students.filter(student =>
    [
      student.full_name,
      student.admission_number,
      student.status
    ].some(value =>
      String(value || "").toLowerCase().includes(search.toLowerCase())
    )
  );

  if (!isAdmin && !hasPermission("users.manage", "view")) {
    return (
      <div className="placeholder-card">
        <h2>Access restricted</h2>
        <p>You do not have permission to manage school users.</p>
      </div>
    );
  }

  return (
    <div>
      <div className="welcome-row">
        <div>
          <p className="eyebrow">ADMINISTRATION</p>
          <h1>User Management</h1>
          <p className="muted">
            Manage staff, students and login accounts.
          </p>
        </div>

        <button className="nav-item" onClick={loadData} disabled={loading}>
          <RefreshCw size={17} />
          Refresh
        </button>
      </div>

      <div className="module-grid">
        <div className="module-card">
          <div className="module-icon"><Users size={22} /></div>
          <strong>{staff.length}</strong>
          <span>Registered staff</span>
        </div>

        <div className="module-card">
          <div className="module-icon"><GraduationCap size={22} /></div>
          <strong>{students.length}</strong>
          <span>Registered students</span>
        </div>

        <div className="module-card">
          <div className="module-icon"><GraduationCap size={22} /></div>
          <strong>{classes.length}</strong>
          <span>Available classes</span>
        </div>
      </div>

      <div className="nav-item" style={{ marginTop: 24, gap: 12 }}>
        <button
          onClick={() => {
            setTab("Staff");
            setSearch("");
            resetForms();
            setSelectedRecord(null);
          }}
          className={`nav-item ${tab === "Staff" ? "active" : ""}`}
        >
          <Users size={17} /> Staff
        </button>

        <button
          onClick={() => {
            setTab("Students");
            setSearch("");
            resetForms();
            setSelectedRecord(null);
          }}
          className={`nav-item ${tab === "Students" ? "active" : ""}`}
        >
          <GraduationCap size={17} /> Students
        </button>
      </div>

      {message && (
        <div
          className="placeholder-card"
          style={{
            marginTop: 16,
            borderLeft: `4px solid ${
              messageType === "error"
                ? "#dc2626"
                : messageType === "success"
                  ? "#16a34a"
                  : "#64748b"
            }`
          }}
        >
          {message}
        </div>
      )}

      <div className="welcome-row" style={{ marginTop: 24 }}>
        <div>
          <h2>{tab} Directory</h2>
          <p className="muted">
            Manage registered {tab.toLowerCase()}.
          </p>
        </div>

        {isAdmin && (
          <button
            className="nav-item active"
            onClick={() => setShowForm(!showForm)}
          >
            {showForm ? <X size={17} /> : <Plus size={17} />}
            {showForm ? "Close" : `Register ${tab === "Staff" ? "Staff" : "Student"}`}
          </button>
        )}
      </div>

      {showForm && tab === "Staff" && (
        <form
          className="placeholder-card"
          onSubmit={saveStaff}
          style={{ marginTop: 20, textAlign: "left" }}
        >
          <h2>Register Staff Member</h2>

          <div className="module-grid">
            <label>
              Full name *
              <input
                required
                value={staffForm.full_name}
                onChange={e => setStaffForm({
                  ...staffForm,
                  full_name: e.target.value
                })}
              />
            </label>

            <label>
              Staff number
              <input
                value={staffForm.staff_number}
                onChange={e => setStaffForm({
                  ...staffForm,
                  staff_number: e.target.value
                })}
              />
            </label>

            <label>
              Email address
              <input
                type="email"
                value={staffForm.email}
                onChange={e => setStaffForm({
                  ...staffForm,
                  email: e.target.value
                })}
              />
            </label>

            <label>
              Phone number
              <input
                value={staffForm.phone}
                onChange={e => setStaffForm({
                  ...staffForm,
                  phone: e.target.value
                })}
              />
            </label>

            <label>
              Employment status
              <select
                value={staffForm.employment_status}
                onChange={e => setStaffForm({
                  ...staffForm,
                  employment_status: e.target.value
                })}
              >
                <option>Active</option>
                <option>On Leave</option>
                <option>Inactive</option>
              </select>
            </label>
          </div>

          <button type="submit" disabled={saving}>
            <Save size={17} />
            {saving ? "Saving..." : "Save Staff"}
          </button>
        </form>
      )}

      {showForm && tab === "Students" && (
        <form
          className="placeholder-card"
          onSubmit={saveStudent}
          style={{ marginTop: 20, textAlign: "left" }}
        >
          <h2>Register Student</h2>

          <div className="module-grid">
            <label>
              Full name *
              <input
                required
                value={studentForm.full_name}
                onChange={e => setStudentForm({
                  ...studentForm,
                  full_name: e.target.value
                })}
              />
            </label>

            <label>
              Admission number *
              <input
                required
                value={studentForm.admission_number}
                onChange={e => setStudentForm({
                  ...studentForm,
                  admission_number: e.target.value
                })}
              />
            </label>

            <label>
              Class
              <select
                value={studentForm.class_id}
                onChange={e => setStudentForm({
                  ...studentForm,
                  class_id: e.target.value
                })}
              >
                <option value="">Select class</option>
                {classes.map(item => (
                  <option key={item.id} value={item.id}>
                    {item.class_name}
                    {item.stream ? ` - ${item.stream}` : ""}
                  </option>
                ))}
              </select>
            </label>

            <label>
              Date of birth
              <input
                type="date"
                value={studentForm.date_of_birth}
                onChange={e => setStudentForm({
                  ...studentForm,
                  date_of_birth: e.target.value
                })}
              />
            </label>

            <label>
              Gender
              <select
                value={studentForm.gender}
                onChange={e => setStudentForm({
                  ...studentForm,
                  gender: e.target.value
                })}
              >
                <option value="">Select gender</option>
                <option value="Male">Male</option>
                <option value="Female">Female</option>
              </select>
            </label>

            <label>
              Parent/Guardian name
              <input
                value={studentForm.parent_guardian_name}
                onChange={e => setStudentForm({
                  ...studentForm,
                  parent_guardian_name: e.target.value
                })}
              />
            </label>

            <label>
              Parent/Guardian phone
              <input
                value={studentForm.parent_guardian_phone}
                onChange={e => setStudentForm({
                  ...studentForm,
                  parent_guardian_phone: e.target.value
                })}
              />
            </label>

            <label>
              Parent/Guardian email
              <input
                type="email"
                value={studentForm.parent_guardian_email}
                onChange={e => setStudentForm({
                  ...studentForm,
                  parent_guardian_email: e.target.value
                })}
              />
            </label>

            <label>
              Residential address
              <input
                value={studentForm.residential_address}
                onChange={e => setStudentForm({
                  ...studentForm,
                  residential_address: e.target.value
                })}
              />
            </label>

            <label>
              Student status
              <select
                value={studentForm.status}
                onChange={e => setStudentForm({
                  ...studentForm,
                  status: e.target.value
                })}
              >
                <option>Active</option>
                <option>Inactive</option>
                <option>Transferred</option>
                <option>Graduated</option>
              </select>
            </label>
          </div>

          <button type="submit" disabled={saving}>
            <Save size={17} />
            {saving ? "Saving..." : "Save Student"}
          </button>
        </form>
      )}

      {selectedRecord && (
        <form
          className="placeholder-card"
          onSubmit={createAccount}
          style={{ marginTop: 20, textAlign: "left" }}
        >
          <div className="welcome-row">
            <div>
              <h2>Create Login Account</h2>
              <p className="muted">{selectedRecord.full_name}</p>
            </div>

            <button
              type="button"
              className="nav-item"
              onClick={() => setSelectedRecord(null)}
            >
              <X size={17} /> Close
            </button>
          </div>

          <div className="module-grid">
            <label>
              Login email *
              <input
                type="email"
                required
                value={accountForm.email}
                onChange={e => setAccountForm({
                  ...accountForm,
                  email: e.target.value
                })}
              />
            </label>

            <label>
              Temporary password *
              <input
                type="password"
                required
                minLength={8}
                autoComplete="new-password"
                value={accountForm.password}
                onChange={e => setAccountForm({
                  ...accountForm,
                  password: e.target.value
                })}
              />
              <small>At least 8 characters.</small>
            </label>

            <label>
              Account role *
              <select
                value={accountForm.role}
                disabled={selectedRecord.accountType === "student"}
                onChange={e => setAccountForm({
                  ...accountForm,
                  role: e.target.value
                })}
              >
                {selectedRecord.accountType === "student" ? (
                  <option value="student">Student</option>
                ) : (
                  STAFF_ROLES.map(item => (
                    <option key={item} value={item}>
                      {item.replaceAll("_", " ").replace(/\b\w/g, c => c.toUpperCase())}
                    </option>
                  ))
                )}
              </select>
            </label>
          </div>

          <button type="submit" disabled={saving}>
            <KeyRound size={17} />
            {saving ? "Creating account..." : "Create Login Account"}
          </button>
        </form>
      )}

      <div style={{ marginTop: 24 }}>
        <div style={{ position: "relative", marginBottom: 18 }}>
          <Search
            size={18}
            style={{
              position: "absolute",
              left: 12,
              top: 13
            }}
          />

          <input
            placeholder={`Search ${tab.toLowerCase()}...`}
            value={search}
            onChange={e => setSearch(e.target.value)}
            style={{
              width: "100%",
              padding: "12px 12px 12px 40px",
              boxSizing: "border-box"
            }}
          />
        </div>

        {loading ? (
          <p>Loading records...</p>
        ) : tab === "Staff" ? (
          <div className="placeholder-card" style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse" }}>
              <thead>
                <tr>
                  <th align="left">Staff name</th>
                  <th align="left">Staff number</th>
                  <th align="left">Email</th>
                  <th align="left">Phone</th>
                  <th align="left">Status</th>
                  <th align="left">Role</th>
                  <th align="left">Login</th>
                </tr>
              </thead>

              <tbody>
                {filteredStaff.map(person => (
                  <tr key={person.id}>
                    <td>{person.full_name}</td>
                    <td>{person.staff_number || "—"}</td>
                    <td>{person.email || "—"}</td>
                    <td>{person.phone || "—"}</td>
                    <td>{person.employment_status || "—"}</td>
                    <td>
                      {!person.auth_user_id || !isAdmin ? "—" :
                        roles[person.auth_user_id] === "admin" ? "Admin" : (
                        <select
                          value={roles[person.auth_user_id] || ""}
                          disabled={saving}
                          onChange={e => changeRole(person, e.target.value)}
                        >
                          <option value="" disabled>Choose role</option>
                          {STAFF_ROLES.map(item => (
                            <option key={item} value={item}>
                              {item.replaceAll("_", " ")}
                            </option>
                          ))}
                        </select>
                      )}
                    </td>
                    <td>
                      {person.auth_user_id ? (
                        <span>Account linked ✓</span>
                      ) : isAdmin ? (
                        <button
                          type="button"
                          className="nav-item"
                          onClick={() => openAccountForm(person, "staff")}
                        >
                          <UserPlus size={15} />
                          Create Login
                        </button>
                      ) : "No account"}
                    </td>
                  </tr>
                ))}

                {filteredStaff.length === 0 && (
                  <tr>
                    <td colSpan="7">No staff records found.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="placeholder-card" style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse" }}>
              <thead>
                <tr>
                  <th align="left">Student name</th>
                  <th align="left">Admission number</th>
                  <th align="left">Class</th>
                  <th align="left">Status</th>
                  <th align="left">Login</th>
                </tr>
              </thead>

              <tbody>
                {filteredStudents.map(student => {
                  const studentClass = classes.find(
                    item => item.id === student.class_id
                  );

                  return (
                    <tr key={student.id}>
                      <td>{student.full_name}</td>
                      <td>{student.admission_number}</td>
                      <td>{studentClass?.class_name || "Not assigned"}</td>
                      <td>{student.status || "—"}</td>
                      <td>
                        {student.auth_user_id ? (
                          <span>Account linked ✓</span>
                        ) : isAdmin ? (
                          <button
                            type="button"
                            className="nav-item"
                            onClick={() => openAccountForm(student, "student")}
                          >
                            <UserPlus size={15} />
                            Create Login
                          </button>
                        ) : "No account"}
                      </td>
                    </tr>
                  );
                })}

                {filteredStudents.length === 0 && (
                  <tr>
                    <td colSpan="5">No student records found.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
