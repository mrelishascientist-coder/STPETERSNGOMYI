import { useEffect, useState } from "react";
import {
  Users,
  GraduationCap,
  Plus,
  Search,
  RefreshCw,
  Save,
  X,
  UserPlus
} from "lucide-react";

import { supabase, SCHOOL_ID } from "../lib/supabase";
import { useAuth } from "../auth/AuthContext";

export default function UserManagement() {
  const { role, hasPermission } = useAuth();

  const [tab, setTab] = useState("Staff");
  const [staff, setStaff] = useState([]);
  const [students, setStudents] = useState([]);
  const [classes, setClasses] = useState([]);

  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [message, setMessage] = useState("");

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

  const isAdmin = role === "admin";

  async function loadData() {
    setLoading(true);
    setMessage("");

    try {
      const [
        staffResult,
        studentResult,
        classResult
      ] = await Promise.all([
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

    } catch (error) {
      setMessage(error.message || "Unable to load records.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadData();
  }, []);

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

    if (!isAdmin) {
      setMessage("Only administrators can register staff.");
      return;
    }

    if (!staffForm.full_name.trim()) {
      setMessage("Enter the staff member's full name.");
      return;
    }

    setSaving(true);
    setMessage("");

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

      setMessage("Staff member registered successfully.");
      resetForms();
      await loadData();

    } catch (error) {
      setMessage(error.message || "Staff registration failed.");
    } finally {
      setSaving(false);
    }
  }

  async function saveStudent(event) {
    event.preventDefault();

    if (!isAdmin) {
      setMessage("Only administrators can register students.");
      return;
    }

    if (
      !studentForm.full_name.trim() ||
      !studentForm.admission_number.trim()
    ) {
      setMessage("Enter the student's name and admission number.");
      return;
    }

    setSaving(true);
    setMessage("");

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

      setMessage("Student registered successfully.");
      resetForms();
      await loadData();

    } catch (error) {
      setMessage(error.message || "Student registration failed.");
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
            Manage staff and student records.
          </p>
        </div>

        <button
          className="nav-item"
          onClick={loadData}
          disabled={loading}
        >
          <RefreshCw size={17} />
          Refresh
        </button>
      </div>

      <div className="module-grid">

        <div className="module-card">
          <div className="module-icon">
            <Users size={22} />
          </div>
          <strong>{staff.length}</strong>
          <span>Registered staff</span>
        </div>

        <div className="module-card">
          <div className="module-icon">
            <GraduationCap size={22} />
          </div>
          <strong>{students.length}</strong>
          <span>Registered students</span>
        </div>

        <div className="module-card">
          <div className="module-icon">
            <GraduationCap size={22} />
          </div>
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
          }}
          className={`nav-item ${tab === "Staff" ? "active" : ""}`}
        >
          <Users size={17} />
          Staff
        </button>

        <button
          onClick={() => {
            setTab("Students");
            setSearch("");
            resetForms();
          }}
          className={`nav-item ${tab === "Students" ? "active" : ""}`}
        >
          <GraduationCap size={17} />
          Students
        </button>

      </div>

      {message && (
        <div
          className="placeholder-card"
          style={{ marginTop: 16 }}
        >
          {message}
        </div>
      )}

      <div
        className="welcome-row"
        style={{ marginTop: 24 }}
      >
        <div>
          <h2>{tab} Directory</h2>
          <p className="muted">
            Search and manage registered {tab.toLowerCase()}.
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
                onChange={e =>
                  setStaffForm({
                    ...staffForm,
                    full_name: e.target.value
                  })
                }
              />
            </label>

            <label>
              Staff number
              <input
                value={staffForm.staff_number}
                onChange={e =>
                  setStaffForm({
                    ...staffForm,
                    staff_number: e.target.value
                  })
                }
              />
            </label>

            <label>
              Email address
              <input
                type="email"
                value={staffForm.email}
                onChange={e =>
                  setStaffForm({
                    ...staffForm,
                    email: e.target.value
                  })
                }
              />
            </label>

            <label>
              Phone number
              <input
                value={staffForm.phone}
                onChange={e =>
                  setStaffForm({
                    ...staffForm,
                    phone: e.target.value
                  })
                }
              />
            </label>

            <label>
              Employment status
              <select
                value={staffForm.employment_status}
                onChange={e =>
                  setStaffForm({
                    ...staffForm,
                    employment_status: e.target.value
                  })
                }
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
                onChange={e =>
                  setStudentForm({
                    ...studentForm,
                    full_name: e.target.value
                  })
                }
              />
            </label>

            <label>
              Admission number *
              <input
                required
                value={studentForm.admission_number}
                onChange={e =>
                  setStudentForm({
                    ...studentForm,
                    admission_number: e.target.value
                  })
                }
              />
            </label>

            <label>
              Class
              <select
                value={studentForm.class_id}
                onChange={e =>
                  setStudentForm({
                    ...studentForm,
                    class_id: e.target.value
                  })
                }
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
                onChange={e =>
                  setStudentForm({
                    ...studentForm,
                    date_of_birth: e.target.value
                  })
                }
              />
            </label>

            <label>
              Gender
              <select
                value={studentForm.gender}
                onChange={e =>
                  setStudentForm({
                    ...studentForm,
                    gender: e.target.value
                  })
                }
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
                onChange={e =>
                  setStudentForm({
                    ...studentForm,
                    parent_guardian_name: e.target.value
                  })
                }
              />
            </label>

            <label>
              Parent/Guardian phone
              <input
                value={studentForm.parent_guardian_phone}
                onChange={e =>
                  setStudentForm({
                    ...studentForm,
                    parent_guardian_phone: e.target.value
                  })
                }
              />
            </label>

            <label>
              Parent/Guardian email
              <input
                type="email"
                value={studentForm.parent_guardian_email}
                onChange={e =>
                  setStudentForm({
                    ...studentForm,
                    parent_guardian_email: e.target.value
                  })
                }
              />
            </label>

            <label>
              Residential address
              <input
                value={studentForm.residential_address}
                onChange={e =>
                  setStudentForm({
                    ...studentForm,
                    residential_address: e.target.value
                  })
                }
              />
            </label>

            <label>
              Student status
              <select
                value={studentForm.status}
                onChange={e =>
                  setStudentForm({
                    ...studentForm,
                    status: e.target.value
                  })
                }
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
                  </tr>
                ))}

                {filteredStaff.length === 0 && (
                  <tr>
                    <td colSpan="5">No staff records found.</td>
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
                    </tr>
                  );
                })}

                {filteredStudents.length === 0 && (
                  <tr>
                    <td colSpan="4">No student records found.</td>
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
