import { useEffect, useState } from "react";
import {
  ShieldAlert,
  Plus,
  RefreshCw,
  Search,
  Save,
  X,
  ClipboardList
} from "lucide-react";

import { supabase, SCHOOL_ID } from "../lib/supabase";
import { useAuth } from "../auth/AuthContext";

const categories = [
  "Lateness",
  "Absenteeism",
  "Fighting",
  "Bullying",
  "Disrespect",
  "Substance Abuse",
  "Property Damage",
  "Uniform Violation",
  "Cheating",
  "Other"
];

const statuses = [
  "pending",
  "under_investigation",
  "resolved",
  "referred"
];

export default function Discipline() {
  const { user, role } = useAuth();

  const isManager = [
    "admin",
    "deputy_principal",
    "discipline"
  ].includes(role);

  const [students, setStudents] = useState([]);
  const [incidents, setIncidents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [search, setSearch] = useState("");
  const [selectedIncident, setSelectedIncident] = useState(null);
  const [message, setMessage] = useState("");

  const [form, setForm] = useState({
    student_id: "",
    category: "",
    incident_date: new Date().toISOString().slice(0, 10),
    incident_location: "",
    description: ""
  });

  async function loadStudents() {
    const { data, error } = await supabase
      .from("students")
      .select("id, full_name, admission_number, class_id")
      .eq("school_id", SCHOOL_ID)
      .order("full_name");

    if (error) throw error;

    setStudents(data || []);
  }

  async function loadIncidents() {
    if (!isManager) return;

    const { data, error } = await supabase
      .from("discipline_incidents")
      .select("*")
      .eq("school_id", SCHOOL_ID)
      .order("created_at", { ascending: false });

    if (error) throw error;

    const studentIds = [...new Set((data || []).map(item => item.student_id))];

    let studentMap = {};

    if (studentIds.length) {
      const { data: studentData } = await supabase
        .from("students")
        .select("id, full_name, admission_number")
        .in("id", studentIds);

      (studentData || []).forEach(student => {
        studentMap[student.id] = student;
      });
    }

    setIncidents(
      (data || []).map(item => ({
        ...item,
        student: studentMap[item.student_id]
      }))
    );
  }

  async function loadData() {
    try {
      setLoading(true);
      setMessage("");

      await loadStudents();

      if (isManager) {
        await loadIncidents();
      }
    } catch (error) {
      setMessage(error.message || "Unable to load discipline information.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadData();
  }, [role]);

  function updateForm(field, value) {
    setForm(previous => ({
      ...previous,
      [field]: value
    }));
  }

  async function submitIncident(e) {
    e.preventDefault();

    if (!user?.id) {
      setMessage("Your session has expired. Please sign in again.");
      return;
    }

    if (
      !form.student_id ||
      !form.category ||
      !form.description.trim()
    ) {
      setMessage("Please complete all required fields.");
      return;
    }

    try {
      setSaving(true);
      setMessage("");

      const { error } = await supabase
        .from("discipline_incidents")
        .insert({
          school_id: SCHOOL_ID,
          student_id: form.student_id,
          reported_by: user.id,
          category: form.category,
          incident_date: form.incident_date,
          incident_location: form.incident_location,
          description: form.description
        });

      if (error) throw error;

      setMessage("Discipline incident reported successfully.");

      setForm({
        student_id: "",
        category: "",
        incident_date: new Date().toISOString().slice(0, 10),
        incident_location: "",
        description: ""
      });

      setShowForm(false);

      if (isManager) {
        await loadIncidents();
      }
    } catch (error) {
      setMessage(error.message || "Failed to submit incident.");
    } finally {
      setSaving(false);
    }
  }

  async function updateIncident() {
    if (!selectedIncident) return;

    try {
      setSaving(true);
      setMessage("");

      const { error } = await supabase
        .from("discipline_incidents")
        .update({
          status: selectedIncident.status,
          action_taken: selectedIncident.action_taken,
          investigation_notes: selectedIncident.investigation_notes,
          parent_contacted: selectedIncident.parent_contacted,
          parent_response: selectedIncident.parent_response,
          updated_at: new Date().toISOString()
        })
        .eq("id", selectedIncident.id)
        .eq("school_id", SCHOOL_ID);

      if (error) throw error;

      setMessage("Discipline case updated successfully.");
      setSelectedIncident(null);

      await loadIncidents();
    } catch (error) {
      setMessage(error.message || "Unable to update case.");
    } finally {
      setSaving(false);
    }
  }

  const filteredIncidents = incidents.filter(item => {
    const studentName = item.student?.full_name || "";
    const admission = item.student?.admission_number || "";

    const text = [
      studentName,
      admission,
      item.category,
      item.status
    ].join(" ").toLowerCase();

    return text.includes(search.toLowerCase());
  });

  function statusLabel(status) {
    return (status || "").replaceAll("_", " ");
  }

  if (loading) {
    return (
      <div className="p-6 text-center">
        <RefreshCw className="animate-spin mx-auto mb-2" />
        Loading discipline records...
      </div>
    );
  }

  return (
    <div className="p-4 md:p-6 space-y-6">

      {/* HEADER */}
      <div className="flex flex-wrap justify-between items-center gap-4">
        <div>
          <div className="flex items-center gap-2">
            <ShieldAlert className="text-red-600" size={28} />
            <h1 className="text-2xl font-bold">
              Discipline Management
            </h1>
          </div>

          <p className="text-gray-500 mt-1">
            Report, investigate and manage student discipline cases.
          </p>
        </div>

        <div className="flex gap-2">
          <button
            onClick={loadData}
            className="border rounded-lg px-4 py-2 flex items-center gap-2"
          >
            <RefreshCw size={16} />
            Refresh
          </button>

          <button
            onClick={() => setShowForm(true)}
            className="bg-blue-600 text-white rounded-lg px-4 py-2 flex items-center gap-2"
          >
            <Plus size={18} />
            Report Incident
          </button>
        </div>
      </div>

      {/* MESSAGE */}
      {message && (
        <div className="bg-blue-50 border border-blue-200 text-blue-800 p-3 rounded-lg">
          {message}
        </div>
      )}

      {/* SUMMARY */}
      {isManager && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="bg-white border rounded-xl p-5">
            <p className="text-gray-500 text-sm">Total Cases</p>
            <h2 className="text-3xl font-bold mt-2">
              {incidents.length}
            </h2>
          </div>

          <div className="bg-white border rounded-xl p-5">
            <p className="text-gray-500 text-sm">Pending Cases</p>
            <h2 className="text-3xl font-bold text-orange-600 mt-2">
              {incidents.filter(i => i.status === "pending").length}
            </h2>
          </div>

          <div className="bg-white border rounded-xl p-5">
            <p className="text-gray-500 text-sm">Resolved Cases</p>
            <h2 className="text-3xl font-bold text-green-600 mt-2">
              {incidents.filter(i => i.status === "resolved").length}
            </h2>
          </div>
        </div>
      )}

      {/* INCIDENT FORM */}
      {showForm && (
        <div className="bg-white border rounded-xl p-5 space-y-4">
          <div className="flex justify-between items-center">
            <h2 className="font-bold text-lg">
              Report a Discipline Incident
            </h2>

            <button onClick={() => setShowForm(false)}>
              <X />
            </button>
          </div>

          <form onSubmit={submitIncident} className="space-y-4">

            <div>
              <label className="block text-sm font-medium mb-1">
                Student *
              </label>

              <select
                value={form.student_id}
                onChange={e => updateForm("student_id", e.target.value)}
                className="w-full border rounded-lg p-3"
                required
              >
                <option value="">Select student</option>

                {students.map(student => (
                  <option key={student.id} value={student.id}>
                    {student.full_name} — {student.admission_number || "No admission number"}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium mb-1">
                  Incident Category *
                </label>

                <select
                  value={form.category}
                  onChange={e => updateForm("category", e.target.value)}
                  className="w-full border rounded-lg p-3"
                  required
                >
                  <option value="">Select category</option>

                  {categories.map(category => (
                    <option key={category} value={category}>
                      {category}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium mb-1">
                  Incident Date *
                </label>

                <input
                  type="date"
                  value={form.incident_date}
                  onChange={e => updateForm("incident_date", e.target.value)}
                  className="w-full border rounded-lg p-3"
                  required
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium mb-1">
                Location
              </label>

              <input
                type="text"
                value={form.incident_location}
                onChange={e => updateForm("incident_location", e.target.value)}
                placeholder="e.g. Classroom, playground, dormitory"
                className="w-full border rounded-lg p-3"
              />
            </div>

            <div>
              <label className="block text-sm font-medium mb-1">
                Incident Description *
              </label>

              <textarea
                value={form.description}
                onChange={e => updateForm("description", e.target.value)}
                rows={5}
                placeholder="Describe what happened objectively..."
                className="w-full border rounded-lg p-3"
                required
              />
            </div>

            <button
              type="submit"
              disabled={saving}
              className="bg-blue-600 text-white rounded-lg px-5 py-3 flex items-center gap-2 disabled:opacity-50"
            >
              <Save size={18} />
              {saving ? "Submitting..." : "Submit Incident Report"}
            </button>
          </form>
        </div>
      )}

      {/* MANAGER CASE LIST */}
      {isManager && (
        <div className="bg-white border rounded-xl overflow-hidden">

          <div className="p-4 border-b flex flex-wrap justify-between items-center gap-3">
            <h2 className="font-bold text-lg flex items-center gap-2">
              <ClipboardList size={20} />
              Discipline Cases
            </h2>

            <div className="relative">
              <Search
                size={17}
                className="absolute left-3 top-3 text-gray-400"
              />

              <input
                value={search}
                onChange={e => setSearch(e.target.value)}
                placeholder="Search cases..."
                className="border rounded-lg pl-9 pr-3 py-2"
              />
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-gray-50">
                <tr>
                  <th className="text-left p-3">Student</th>
                  <th className="text-left p-3">Category</th>
                  <th className="text-left p-3">Date</th>
                  <th className="text-left p-3">Status</th>
                  <th className="text-left p-3">Action</th>
                </tr>
              </thead>

              <tbody>
                {filteredIncidents.map(item => (
                  <tr key={item.id} className="border-t">
                    <td className="p-3">
                      <div className="font-medium">
                        {item.student?.full_name || "Unknown student"}
                      </div>
                      <div className="text-gray-500 text-xs">
                        {item.student?.admission_number || ""}
                      </div>
                    </td>

                    <td className="p-3">{item.category}</td>

                    <td className="p-3">{item.incident_date}</td>

                    <td className="p-3 capitalize">
                      {statusLabel(item.status)}
                    </td>

                    <td className="p-3">
                      <button
                        onClick={() => setSelectedIncident({
                          ...item
                        })}
                        className="text-blue-600 font-medium"
                      >
                        Manage Case
                      </button>
                    </td>
                  </tr>
                ))}

                {filteredIncidents.length === 0 && (
                  <tr>
                    <td colSpan="5" className="text-center p-8 text-gray-500">
                      No discipline cases found.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TEACHER VIEW */}
      {!isManager && (
        <div className="bg-blue-50 border border-blue-200 rounded-xl p-5">
          <h3 className="font-semibold">Incident Reporting</h3>
          <p className="text-sm text-gray-600 mt-1">
            Submit an incident report using the button above. Discipline
            officers and school administrators will review and manage the case.
          </p>
        </div>
      )}

      {/* CASE MANAGEMENT */}
      {selectedIncident && isManager && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl p-6 w-full max-w-2xl max-h-[90vh] overflow-y-auto space-y-4">

            <div className="flex justify-between items-center">
              <h2 className="text-xl font-bold">
                Manage Discipline Case
              </h2>

              <button onClick={() => setSelectedIncident(null)}>
                <X />
              </button>
            </div>

            <div className="bg-gray-50 rounded-lg p-4">
              <p className="font-semibold">
                {selectedIncident.student?.full_name}
              </p>

              <p className="text-sm text-gray-500">
                {selectedIncident.category} · {selectedIncident.incident_date}
              </p>

              <p className="mt-3 text-sm">
                {selectedIncident.description}
              </p>

              {selectedIncident.incident_location && (
                <p className="text-sm text-gray-500 mt-2">
                  Location: {selectedIncident.incident_location}
                </p>
              )}
            </div>

            <div>
              <label className="block text-sm font-medium mb-1">
                Case Status
              </label>

              <select
                value={selectedIncident.status}
                onChange={e => setSelectedIncident({
                  ...selectedIncident,
                  status: e.target.value
                })}
                className="w-full border rounded-lg p-3"
              >
                {statuses.map(status => (
                  <option key={status} value={status}>
                    {statusLabel(status)}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium mb-1">
                Disciplinary Action Taken
              </label>

              <textarea
                value={selectedIncident.action_taken || ""}
                onChange={e => setSelectedIncident({
                  ...selectedIncident,
                  action_taken: e.target.value
                })}
                rows={3}
                className="w-full border rounded-lg p-3"
                placeholder="e.g. Verbal warning, counselling, parent meeting..."
              />
            </div>

            <div>
              <label className="block text-sm font-medium mb-1">
                Investigation Notes
              </label>

              <textarea
                value={selectedIncident.investigation_notes || ""}
                onChange={e => setSelectedIncident({
                  ...selectedIncident,
                  investigation_notes: e.target.value
                })}
                rows={3}
                className="w-full border rounded-lg p-3"
                placeholder="Record investigation findings..."
              />
            </div>

            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={selectedIncident.parent_contacted || false}
                onChange={e => setSelectedIncident({
                  ...selectedIncident,
                  parent_contacted: e.target.checked
                })}
              />
              Parent or guardian contacted
            </label>

            <div>
              <label className="block text-sm font-medium mb-1">
                Parent/Guardian Response
              </label>

              <textarea
                value={selectedIncident.parent_response || ""}
                onChange={e => setSelectedIncident({
                  ...selectedIncident,
                  parent_response: e.target.value
                })}
                rows={2}
                className="w-full border rounded-lg p-3"
              />
            </div>

            <div className="flex justify-end gap-3">
              <button
                onClick={() => setSelectedIncident(null)}
                className="border rounded-lg px-4 py-2"
              >
                Cancel
              </button>

              <button
                onClick={updateIncident}
                disabled={saving}
                className="bg-blue-600 text-white rounded-lg px-5 py-2 flex items-center gap-2"
              >
                <Save size={17} />
                {saving ? "Saving..." : "Save Changes"}
              </button>
            </div>

          </div>
        </div>
      )}

    </div>
  );
}
