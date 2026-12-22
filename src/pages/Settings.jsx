import { useEffect, useState } from "react";
import {
  ShieldCheck,
  Users,
  Settings as SettingsIcon,
  Save,
  RefreshCw,
  Lock,
  UserCog,
  Check,
  X
} from "lucide-react";

import { supabase, SCHOOL_ID } from "../lib/supabase";
import { useAuth } from "../auth/AuthContext";

const ACTIONS = [
  { key: "can_view", label: "View" },
  { key: "can_add", label: "Add" },
  { key: "can_edit", label: "Edit" },
  { key: "can_delete", label: "Delete" },
  { key: "can_approve", label: "Approve" }
];

export default function Settings() {
  const { profile, session, role } = useAuth();

  const [details, setDetails] = useState({
    full_name: profile?.full_name || "",
    phone: profile?.phone || ""
  });

  const [passwords, setPasswords] = useState({
    next: "",
    again: ""
  });

  const [roles, setRoles] = useState([]);
  const [permissions, setPermissions] = useState([]);
  const [rolePermissions, setRolePermissions] = useState([]);
  const [selectedRole, setSelectedRole] = useState("");

  const [activeTab, setActiveTab] = useState("permissions");
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  const [status, setStatus] = useState({
    error: "",
    message: ""
  });

  const isAdmin = role === "admin";

  useEffect(() => {
    if (isAdmin) loadAdministration();
  }, [isAdmin]);

  async function loadAdministration() {
    setLoading(true);
    setStatus({ error: "", message: "" });

    try {
      const [roleResult, permissionResult, assignmentResult] =
        await Promise.all([
          supabase
            .from("school_roles")
            .select("*")
            .eq("school_id", SCHOOL_ID)
            .order("role_name"),

          supabase
            .from("school_permissions")
            .select("*")
            .order("module")
            .order("permission_key"),

          supabase
            .from("school_role_permissions")
            .select("*")
            .eq("school_id", SCHOOL_ID)
        ]);

      if (roleResult.error) throw roleResult.error;
      if (permissionResult.error) throw permissionResult.error;
      if (assignmentResult.error) throw assignmentResult.error;

      setRoles(roleResult.data || []);
      setPermissions(permissionResult.data || []);
      setRolePermissions(assignmentResult.data || []);

      if (!selectedRole && roleResult.data?.length) {
        const adminRole = roleResult.data.find(
          item => item.role_name === "teacher"
        );

        setSelectedRole(
          adminRole?.id || roleResult.data[0].id
        );
      }
    } catch (error) {
      setStatus({
        error: error.message,
        message: ""
      });
    } finally {
      setLoading(false);
    }
  }

  function getPermission(permissionId) {
    return rolePermissions.find(
      item =>
        item.role_id === selectedRole &&
        item.permission_id === permissionId
    ) || {
      can_view: false,
      can_add: false,
      can_edit: false,
      can_delete: false,
      can_approve: false
    };
  }

  function togglePermission(permissionId, action) {
    const existing = getPermission(permissionId);

    const updated = {
      ...existing,
      role_id: selectedRole,
      permission_id: permissionId,
      school_id: SCHOOL_ID,
      [action]: !existing[action]
    };

    setRolePermissions(previous => {
      const filtered = previous.filter(
        item =>
          !(
            item.role_id === selectedRole &&
            item.permission_id === permissionId
          )
      );

      return [...filtered, updated];
    });
  }

  async function savePermissions() {
    if (!selectedRole) return;

    setSaving(true);
    setStatus({ error: "", message: "" });

    try {
      const rows = rolePermissions
        .filter(item => item.role_id === selectedRole)
        .map(item => ({
          school_id: SCHOOL_ID,
          role_id: item.role_id,
          permission_id: item.permission_id,
          can_view: item.can_view,
          can_add: item.can_add,
          can_edit: item.can_edit,
          can_delete: item.can_delete,
          can_approve: item.can_approve
        }));

      if (rows.length) {
        const { error } = await supabase
          .from("school_role_permissions")
          .upsert(rows, {
            onConflict: "role_id,permission_id"
          });

        if (error) throw error;
      }

      setStatus({
        error: "",
        message: "Role permissions saved successfully."
      });

      await loadAdministration();
    } catch (error) {
      setStatus({
        error: error.message,
        message: ""
      });
    } finally {
      setSaving(false);
    }
  }

  async function run(event, action) {
    event.preventDefault();

    setSaving(true);
    setStatus({ error: "", message: "" });

    try {
      const message = await action();

      setStatus({
        error: "",
        message
      });
    } catch (error) {
      setStatus({
        error: error.message,
        message: ""
      });
    } finally {
      setSaving(false);
    }
  }

  async function saveDetails() {
    const { data, error } = await supabase
      .from("profiles")
      .update({
        full_name: details.full_name.trim(),
        phone: details.phone.trim()
      })
      .eq("id", session.user.id)
      .select("id");

    if (error) throw error;

    if (!data?.length) {
      throw new Error("Your profile details were not saved.");
    }

    return "Profile details saved successfully.";
  }

  async function changePassword() {
    if (passwords.next !== passwords.again) {
      throw new Error("The two passwords do not match.");
    }

    if (passwords.next.length < 8) {
      throw new Error("Password must contain at least 8 characters.");
    }

    const { error } = await supabase.auth.updateUser({
      password: passwords.next
    });

    if (error) throw error;

    setPasswords({
      next: "",
      again: ""
    });

    return "Password changed successfully.";
  }

  const selectedRoleData = roles.find(
    item => item.id === selectedRole
  );

  const groupedPermissions = permissions.reduce((groups, permission) => {
    const module = permission.module || "Other";

    if (!groups[module]) groups[module] = [];

    groups[module].push(permission);

    return groups;
  }, {});

  return (
    <div className="finance-page">

      <div className="welcome-row">
        <div>
          <h1>School Administration Centre</h1>
          <p className="muted">
            Manage school access, security and personal settings.
          </p>
        </div>
      </div>

      {status.error && (
        <div className="error-message" role="alert">
          {status.error}
        </div>
      )}

      {status.message && (
        <div className="success-message" role="status">
          {status.message}
        </div>
      )}

      <div className="finance-panel">
        <div className="panel-heading">
          <h2>Administration modules</h2>
        </div>

        <div className="module-grid">

          {isAdmin && (
            <>
              <button
                className="secondary-button"
                onClick={() => setActiveTab("permissions")}
              >
                <ShieldCheck size={18} />
                Role permissions
              </button>

              <button
                className="secondary-button"
                onClick={() => setActiveTab("roles")}
              >
                <Users size={18} />
                Staff roles
              </button>
            </>
          )}

          <button
            className="secondary-button"
            onClick={() => setActiveTab("profile")}
          >
            <UserCog size={18} />
            My profile
          </button>

          <button
            className="secondary-button"
            onClick={() => setActiveTab("password")}
          >
            <Lock size={18} />
            Password
          </button>

        </div>
      </div>

      {activeTab === "permissions" && isAdmin && (
        <div className="finance-panel">

          <div className="panel-heading">
            <div>
              <h2>Role permissions</h2>
              <p className="muted">
                Control what each staff role can do.
              </p>
            </div>

            <button
              className="secondary-button"
              onClick={loadAdministration}
              disabled={loading}
            >
              <RefreshCw size={16} />
              Refresh
            </button>
          </div>

          <label className="field">
            Select staff role

            <select
              value={selectedRole}
              onChange={e => setSelectedRole(e.target.value)}
            >
              <option value="">Select role</option>

              {roles.map(item => (
                <option key={item.id} value={item.id}>
                  {item.role_name.replaceAll("_", " ")}
                </option>
              ))}
            </select>
          </label>

          {selectedRoleData && (
            <p className="muted">
              Editing permissions for{" "}
              <strong>
                {selectedRoleData.role_name.replaceAll("_", " ")}
              </strong>
            </p>
          )}

          {loading ? (
            <p>Loading permissions...</p>
          ) : (
            Object.entries(groupedPermissions).map(
              ([module, items]) => (
                <div key={module} className="finance-panel">

                  <div className="panel-heading">
                    <h3>{module}</h3>
                  </div>

                  <div style={{ overflowX: "auto" }}>
                    <table className="data-table">
                      <thead>
                        <tr>
                          <th>Permission</th>

                          {ACTIONS.map(action => (
                            <th key={action.key}>
                              {action.label}
                            </th>
                          ))}
                        </tr>
                      </thead>

                      <tbody>
                        {items.map(permission => {
                          const current = getPermission(permission.id);

                          return (
                            <tr key={permission.id}>
                              <td>
                                <strong>
                                  {permission.permission_key}
                                </strong>

                                {permission.description && (
                                  <div className="muted">
                                    {permission.description}
                                  </div>
                                )}
                              </td>

                              {ACTIONS.map(action => (
                                <td key={action.key}>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      togglePermission(
                                        permission.id,
                                        action.key
                                      )
                                    }
                                    title={action.label}
                                    style={{
                                      border: "1px solid #ddd",
                                      borderRadius: "6px",
                                      padding: "6px 10px",
                                      cursor: "pointer",
                                      background: current[action.key]
                                        ? "#dcfce7"
                                        : "#fee2e2"
                                    }}
                                  >
                                    {current[action.key] ? (
                                      <Check size={16} />
                                    ) : (
                                      <X size={16} />
                                    )}
                                  </button>
                                </td>
                              ))}
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>

                </div>
              )
            )
          )}

          <button
            className="primary-button"
            onClick={savePermissions}
            disabled={saving || loading || !selectedRole}
          >
            <Save size={17} />
            {saving ? "Saving..." : "Save role permissions"}
          </button>

        </div>
      )}

      {activeTab === "roles" && isAdmin && (
        <div className="finance-panel">

          <div className="panel-heading">
            <h2>Staff roles</h2>
          </div>

          <p className="muted">
            These are the roles currently configured for the school.
          </p>

          <div style={{ overflowX: "auto" }}>
            <table className="data-table">
              <thead>
                <tr>
                  <th>Role</th>
                  <th>Description</th>
                  <th>Type</th>
                </tr>
              </thead>

              <tbody>
                {roles.map(item => (
                  <tr key={item.id}>
                    <td>
                      <strong>
                        {item.role_name.replaceAll("_", " ")}
                      </strong>
                    </td>

                    <td>{item.description || "—"}</td>

                    <td>
                      {item.is_system_role
                        ? "System role"
                        : "Custom role"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <p className="muted">
            Custom role creation and assignment will be added after
            updating the membership role constraint safely.
          </p>

        </div>
      )}

      {activeTab === "profile" && (
        <div className="finance-panel">

          <div className="panel-heading">
            <h2>My details</h2>
          </div>

          <form
            className="deposit-form"
            onSubmit={e => run(e, saveDetails)}
          >
            <label className="field">
              Full name

              <input
                required
                value={details.full_name}
                onChange={e =>
                  setDetails({
                    ...details,
                    full_name: e.target.value
                  })
                }
              />
            </label>

            <label className="field">
              Phone number

              <input
                type="tel"
                value={details.phone}
                onChange={e =>
                  setDetails({
                    ...details,
                    phone: e.target.value
                  })
                }
              />
            </label>

            <button className="primary-button" disabled={saving}>
              Save details
            </button>
          </form>

        </div>
      )}

      {activeTab === "password" && (
        <div className="finance-panel">

          <div className="panel-heading">
            <h2>Change password</h2>
          </div>

          <form
            className="deposit-form"
            onSubmit={e => run(e, changePassword)}
          >
            <label className="field">
              New password

              <input
                type="password"
                required
                minLength={8}
                autoComplete="new-password"
                value={passwords.next}
                onChange={e =>
                  setPasswords({
                    ...passwords,
                    next: e.target.value
                  })
                }
              />
            </label>

            <label className="field">
              Confirm password

              <input
                type="password"
                required
                minLength={8}
                autoComplete="new-password"
                value={passwords.again}
                onChange={e =>
                  setPasswords({
                    ...passwords,
                    again: e.target.value
                  })
                }
              />
            </label>

            <button className="primary-button" disabled={saving}>
              Change password
            </button>
          </form>

        </div>
      )}

      {!isAdmin && (
        <div className="finance-panel">
          <p>
            You can manage your personal profile and password here.
            Administrative permissions are restricted to school
            administrators.
          </p>
        </div>
      )}

      <p className="muted">
        © 2026 St. Peters Ngonyi Senior Hybrid School · Secure school portal
      </p>

    </div>
  );
}
