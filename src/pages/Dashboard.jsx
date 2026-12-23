import { useEffect, useState } from "react";
import {
  LayoutDashboard,
  Users,
  Wallet,
  GraduationCap,
  ClipboardCheck,
  BedDouble,
  Megaphone,
  BarChart3,
  Settings,
  LogOut,
  Menu,
  BookOpen,
  UserCog,
  ShieldAlert,
  UserPlus,
  X,
  ChevronRight,
  School,
  Receipt,
  ClipboardList
} from "lucide-react";

import { useAuth } from "../auth/AuthContext";

import Finance from "./Finance";
import Students from "./Students";
import Academics from "./Academics";
import Attendance from "./Attendance";
import Reports from "./Reports";
import Announcements from "./Announcements";
import Boarding from "./Boarding";
import Assignments from "./Assignments";
import SettingsPage from "./Settings";
import UserManagement from "./UserManagement";
import Discipline from "./Discipline";
import Admissions from "./Admissions";

// TEMPORARY PLACEHOLDERS.
// We will replace these with the completed modules next.

function Fees() {
  return (
    <div style={{
      background: "#fff",
      borderRadius: "16px",
      padding: "30px",
      border: "1px solid #e5eaf1"
    }}>
      <Receipt size={35} color="#2563eb" />
      <h2>School Fees Management</h2>
      <p style={{ color: "#64748b" }}>
        Manage fee structures, student fee accounts, payments and receipts.
      </p>
      <p style={{ color: "#94a3b8" }}>
        Module under development.
      </p>
    </div>
  );
}

function BoardingRequirements() {
  return (
    <div style={{
      background: "#fff",
      borderRadius: "16px",
      padding: "30px",
      border: "1px solid #e5eaf1"
    }}>
      <ClipboardList size={35} color="#2563eb" />
      <h2>Boarding Requirements</h2>
      <p style={{ color: "#64748b" }}>
        Manage boarding requirements and track items submitted by students.
      </p>
      <p style={{ color: "#94a3b8" }}>
        Module under development.
      </p>
    </div>
  );
}

// STAFF MODULES
const staffSections = [
  {
    name: "Overview",
    icon: LayoutDashboard,
    always: true,
    view: null
  },
  {
    name: "Students",
    icon: Users,
    permission: "students.view",
    view: Students
  },
  {
    name: "Admissions",
    icon: UserPlus,
    roles: ["admin"],
    view: Admissions
  },
  {
    name: "Finance",
    icon: Wallet,
    permission: "finance.view",
    view: Finance
  },
  {
    name: "School Fees",
    icon: Receipt,
    permission: "fees.view",
    view: Fees
  },
  {
    name: "Academics",
    icon: GraduationCap,
    permission: "academics.view",
    view: Academics
  },
  {
    name: "Attendance",
    icon: ClipboardCheck,
    permission: "attendance.view",
    view: Attendance
  },
  {
    name: "Boarding & Welfare",
    icon: BedDouble,
    permissions: ["boarding.view", "welfare.view"],
    view: Boarding
  },
  {
    name: "Boarding Requirements",
    icon: ClipboardList,
    permission: "boarding_requirements.view",
    view: BoardingRequirements
  },
  {
    name: "Discipline",
    icon: ShieldAlert,
    roles: [
      "admin",
      "deputy_principal",
      "discipline",
      "teacher",
      "class_teacher"
    ],
    view: Discipline
  },
  {
    name: "Announcements",
    icon: Megaphone,
    permission: "announcements.view",
    view: Announcements
  },
  {
    name: "Reports",
    icon: BarChart3,
    permission: "reports.view",
    view: Reports
  },
  {
    name: "User Management",
    icon: UserCog,
    permissions: ["users.manage", "roles.manage"],
    view: UserManagement
  },
  {
    name: "Settings",
    icon: Settings,
    permission: "settings.manage",
    view: SettingsPage
  }
];

// STUDENT MODULES
const studentSections = [
  {
    name: "Overview",
    icon: LayoutDashboard,
    always: true,
    view: null
  },
  {
    name: "My Results",
    icon: GraduationCap,
    always: true,
    view: Academics
  },
  {
    name: "My Assignments",
    icon: BookOpen,
    permission: "assignments.view",
    view: Assignments
  },
  {
    name: "My Finances",
    icon: Wallet,
    always: true,
    view: Finance
  },
  {
    name: "Announcements",
    icon: Megaphone,
    permission: "announcements.view",
    view: Announcements
  }
];

export default function Dashboard() {
  const {
    profile,
    role,
    signOut,
    hasPermission
  } = useAuth();

  const [active, setActive] = useState("Overview");
  const [menuOpen, setMenuOpen] = useState(false);

  const isStudent = role === "student";

  const sections = isStudent
    ? studentSections
    : staffSections;

  const canSee = section => {
    if (section.always || role === "admin") {
      return true;
    }

    if (section.roles) {
      return section.roles.includes(role);
    }

    const needed =
      section.permissions ||
      (section.permission ? [section.permission] : []);

    return needed.some(permission =>
      hasPermission(permission, "view")
    );
  };

  const visible = sections.filter(canSee);

  useEffect(() => {
    if (!visible.some(section => section.name === active)) {
      setActive("Overview");
    }
  }, [active, role, visible.length]);

  const open = name => {
    setActive(name);
    setMenuOpen(false);
  };

  const current = visible.find(
    section => section.name === active
  );

  const View = current?.view;

  const firstName =
    profile?.full_name?.split(" ")[0] || "there";

  const handleSignOut = async () => {
    await signOut();
  };

  const Overview = () => (
    <div style={{ paddingBottom: "30px" }}>
      <div style={{ marginBottom: "28px" }}>
        <h1 style={{
          fontSize: "27px",
          fontWeight: "800",
          color: "#172033",
          margin: "0 0 8px"
        }}>
          Welcome back, {firstName}!
        </h1>

        <p style={{
          color: "#64748b",
          margin: 0,
          fontSize: "14px"
        }}>
          Here's your school management dashboard.
        </p>
      </div>

      <div style={{
        display: "grid",
        gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))",
        gap: "18px",
        marginBottom: "30px"
      }}>
        {visible
          .filter(section => section.name !== "Overview")
          .map(section => {
            const Icon = section.icon;

            return (
              <button
                key={section.name}
                onClick={() => open(section.name)}
                style={{
                  background: "#ffffff",
                  border: "1px solid #e5eaf1",
                  borderRadius: "14px",
                  padding: "22px",
                  textAlign: "left",
                  cursor: "pointer",
                  display: "flex",
                  alignItems: "center",
                  gap: "15px",
                  transition: "0.2s",
                  boxShadow: "0 2px 8px rgba(15,23,42,0.04)"
                }}
                onMouseEnter={e => {
                  e.currentTarget.style.transform = "translateY(-3px)";
                  e.currentTarget.style.boxShadow =
                    "0 8px 20px rgba(15,23,42,0.09)";
                }}
                onMouseLeave={e => {
                  e.currentTarget.style.transform = "none";
                  e.currentTarget.style.boxShadow =
                    "0 2px 8px rgba(15,23,42,0.04)";
                }}
              >
                <div style={{
                  width: "48px",
                  height: "48px",
                  borderRadius: "12px",
                  background: "#eff6ff",
                  color: "#2563eb",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  flexShrink: 0
                }}>
                  <Icon size={23} />
                </div>

                <div style={{ flex: 1 }}>
                  <div style={{
                    fontWeight: "700",
                    color: "#172033",
                    fontSize: "14px"
                  }}>
                    {section.name}
                  </div>

                  <div style={{
                    color: "#94a3b8",
                    fontSize: "12px",
                    marginTop: "5px"
                  }}>
                    Open module
                  </div>
                </div>

                <ChevronRight size={18} color="#94a3b8" />
              </button>
            );
          })}
      </div>

      <div style={{
        background: "linear-gradient(135deg, #172554, #1d4ed8)",
        borderRadius: "16px",
        padding: "28px",
        color: "#ffffff",
        display: "flex",
        alignItems: "center",
        gap: "20px",
        flexWrap: "wrap"
      }}>
        <div style={{
          background: "rgba(255,255,255,0.15)",
          width: "55px",
          height: "55px",
          borderRadius: "14px",
          display: "flex",
          alignItems: "center",
          justifyContent: "center"
        }}>
          <School size={28} />
        </div>

        <div>
          <h2 style={{
            margin: "0 0 7px",
            fontSize: "19px"
          }}>
            St. Peters Ngonyi Senior Hybrid School
          </h2>

          <p style={{
            margin: 0,
            fontSize: "13px",
            color: "#dbeafe"
          }}>
            School Management System
          </p>
        </div>
      </div>
    </div>
  );

  return (
    <div className="app-shell">

      {menuOpen && (
        <div
          onClick={() => setMenuOpen(false)}
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(15,23,42,0.45)",
            zIndex: 90
          }}
        />
      )}

      <aside
        className={`app-sidebar ${menuOpen ? "open" : ""}`}
        style={{
          width: "250px",
          minWidth: "250px",
          background: "#111827",
          color: "#ffffff",
          minHeight: "100vh",
          display: "flex",
          flexDirection: "column",
          zIndex: 100
        }}
      >
        <div style={{
          padding: "24px 20px",
          borderBottom: "1px solid rgba(255,255,255,0.1)",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between"
        }}>
          <div style={{
            display: "flex",
            alignItems: "center",
            gap: "12px"
          }}>
            <div style={{
              width: "40px",
              height: "40px",
              background: "#2563eb",
              borderRadius: "11px",
              display: "flex",
              alignItems: "center",
              justifyContent: "center"
            }}>
              <School size={23} />
            </div>

            <div>
              <div style={{
                fontWeight: "800",
                fontSize: "14px"
              }}>
                ST PETERS
              </div>

              <div style={{
                color: "#9ca3af",
                fontSize: "10px",
                marginTop: "3px"
              }}>
                NGONYI SCHOOL
              </div>
            </div>
          </div>

          <button
            onClick={() => setMenuOpen(false)}
            className="mobile-close"
            style={{
              background: "transparent",
              border: "none",
              color: "#ffffff",
              cursor: "pointer"
            }}
          >
            <X size={20} />
          </button>
        </div>

        <nav style={{
          padding: "18px 12px",
          flex: 1,
          overflowY: "auto"
        }}>
          <div style={{
            color: "#6b7280",
            fontSize: "10px",
            fontWeight: "800",
            letterSpacing: "1.3px",
            padding: "8px 12px 14px"
          }}>
            MAIN MENU
          </div>

          {visible.map(section => {
            const Icon = section.icon;
            const selected = active === section.name;

            return (
              <button
                key={section.name}
                onClick={() => open(section.name)}
                style={{
                  width: "100%",
                  border: "none",
                  borderRadius: "9px",
                  padding: "12px",
                  marginBottom: "5px",
                  display: "flex",
                  alignItems: "center",
                  gap: "12px",
                  cursor: "pointer",
                  textAlign: "left",
                  color: selected ? "#ffffff" : "#cbd5e1",
                  background: selected ? "#2563eb" : "transparent",
                  fontWeight: selected ? "700" : "500",
                  fontSize: "13px",
                  transition: "0.2s"
                }}
              >
                <Icon size={19} />

                <span style={{ flex: 1 }}>
                  {section.name}
                </span>

                {selected && <ChevronRight size={16} />}
              </button>
            );
          })}
        </nav>

        <div style={{
          padding: "18px 15px",
          borderTop: "1px solid rgba(255,255,255,0.1)"
        }}>
          <div style={{
            marginBottom: "15px",
            display: "flex",
            alignItems: "center",
            gap: "11px"
          }}>
            <div style={{
              width: "38px",
              height: "38px",
              background: "#374151",
              borderRadius: "50%",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontWeight: "800",
              fontSize: "15px"
            }}>
              {firstName.charAt(0).toUpperCase()}
            </div>

            <div style={{ minWidth: 0, flex: 1 }}>
              <div style={{
                fontWeight: "700",
                fontSize: "13px",
                overflow: "hidden",
                textOverflow: "ellipsis",
                whiteSpace: "nowrap"
              }}>
                {profile?.full_name || "User"}
              </div>

              <div style={{
                color: "#9ca3af",
                fontSize: "11px",
                textTransform: "capitalize",
                marginTop: "3px"
              }}>
                {role?.replaceAll("_", " ") || "Member"}
              </div>
            </div>
          </div>

          <button
            onClick={handleSignOut}
            style={{
              width: "100%",
              background: "rgba(255,255,255,0.07)",
              border: "none",
              color: "#fca5a5",
              padding: "11px 12px",
              borderRadius: "8px",
              display: "flex",
              alignItems: "center",
              gap: "10px",
              cursor: "pointer",
              fontSize: "13px",
              fontWeight: "600"
            }}
          >
            <LogOut size={17} />
            Sign Out
          </button>
        </div>
      </aside>

      <main className="app-main">
        <header
          className="app-topbar"
          style={{
            height: "70px",
            background: "#ffffff",
            borderBottom: "1px solid #e5e7eb",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            padding: "0 25px",
            position: "sticky",
            top: 0,
            zIndex: 50
          }}
        >
          <div style={{
            display: "flex",
            alignItems: "center",
            gap: "14px"
          }}>
            <button
              onClick={() => setMenuOpen(!menuOpen)}
              style={{
                background: "transparent",
                border: "none",
                cursor: "pointer",
                color: "#334155",
                display: "flex",
                alignItems: "center"
              }}
            >
              <Menu size={23} />
            </button>

            <div>
              <div style={{
                fontWeight: "800",
                color: "#172033",
                fontSize: "15px"
              }}>
                {active}
              </div>

              <div style={{
                color: "#94a3b8",
                fontSize: "11px",
                marginTop: "3px"
              }}>
                School Management System
              </div>
            </div>
          </div>

          <div style={{
            display: "flex",
            alignItems: "center",
            gap: "10px"
          }}>
            <div style={{ textAlign: "right" }}>
              <div style={{
                color: "#334155",
                fontWeight: "700",
                fontSize: "12px"
              }}>
                {profile?.full_name || "User"}
              </div>

              <div style={{
                color: "#94a3b8",
                fontSize: "11px",
                textTransform: "capitalize"
              }}>
                {role?.replaceAll("_", " ") || "Member"}
              </div>
            </div>

            <div style={{
              width: "37px",
              height: "37px",
              borderRadius: "50%",
              background: "#dbeafe",
              color: "#1d4ed8",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontWeight: "800"
            }}>
              {firstName.charAt(0).toUpperCase()}
            </div>
          </div>
        </header>

        <div
          className="app-content"
          style={{
            padding: "25px",
            minHeight: "calc(100vh - 70px)",
            background: "#f8fafc"
          }}
        >
          {active === "Overview" ? (
            <Overview />
          ) : View ? (
            <View />
          ) : (
            <Overview />
          )}
        </div>
      </main>

      <style>{`
        .app-shell {
          display: flex;
          min-height: 100vh;
          background: #f8fafc;
        }

        .app-sidebar {
          flex-shrink: 0;
        }

        .app-main {
          flex: 1;
          min-width: 0;
        }

        .mobile-close {
          display: none;
        }

        @media (max-width: 768px) {
          .app-sidebar {
            position: fixed;
            left: -260px;
            top: 0;
            bottom: 0;
            transition: left 0.25s ease;
            overflow-y: auto;
          }

          .app-sidebar.open {
            left: 0;
          }

          .mobile-close {
            display: flex;
          }

          .app-content {
            padding: 16px !important;
          }

          .app-topbar {
            padding: 0 15px !important;
          }
        }
      `}</style>
    </div>
  );
}
