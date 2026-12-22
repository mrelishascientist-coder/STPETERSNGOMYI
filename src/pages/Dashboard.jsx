import { useState, useEffect } from "react";

import {
  LayoutDashboard,
  Users,
  Wallet,
  GraduationCap,
  ClipboardCheck,
  BedDouble,
  ShieldAlert,
  Megaphone,
  BarChart3,
  Settings,
  LogOut,
  Menu,
  UserCog,
  BookOpen,
  FileText,
  X
} from "lucide-react";

import { useAuth } from "../auth/AuthContext";

import Finance from "./Finance";
import Students from "./Students";
import Academics from "./Academics";
import Attendance from "./Attendance";
import Reports from "./Reports";
import Announcements from "./Announcements";
import Discipline from "./Discipline";
import Boarding from "./Boarding";

const staffSections = [
  { name: "Overview", icon: LayoutDashboard },
  { name: "Students", icon: Users, permission: "students.view" },
  { name: "Finance", icon: Wallet, permission: "finance.view" },
  { name: "Academics", icon: GraduationCap, permission: "academics.view" },
  { name: "Attendance", icon: ClipboardCheck, permission: "attendance.view" },
  {
    name: "Boarding & Welfare",
    icon: BedDouble,
    permissions: ["boarding.view", "welfare.view"]
  },
  { name: "Discipline", icon: ShieldAlert, permission: "discipline.view" },
  { name: "Announcements", icon: Megaphone, permission: "announcements.view" },
  { name: "Reports", icon: BarChart3, permission: "reports.view" },
  {
    name: "User Management",
    icon: UserCog,
    permissions: ["users.manage", "roles.manage"]
  },
  { name: "Settings", icon: Settings, permission: "settings.manage" }
];

const studentSections = [
  { name: "Overview", icon: LayoutDashboard },
  { name: "My Results", icon: GraduationCap, permission: "reports.view" },
  { name: "My Report Cards", icon: FileText, permission: "reports.view" },
  { name: "My Assignments", icon: BookOpen, permission: "assignments.view" },
  { name: "My Finances", icon: Wallet },
  { name: "Announcements", icon: Megaphone, permission: "announcements.view" }
];

export default function Dashboard() {
  const { profile, role, signOut, hasPermission } = useAuth();

  const [active, setActive] = useState("Overview");
  const [menuOpen, setMenuOpen] = useState(false);

  const isStudent = role === "student";

  const sections = isStudent ? studentSections : staffSections;

  function canSeeSection(section) {
    if (section.name === "Overview") return true;

    if (isStudent && section.name === "My Finances") {
      return true;
    }

    if (section.permission) {
      return hasPermission(section.permission, "view");
    }

    if (section.permissions) {
      return section.permissions.some(permission =>
        hasPermission(permission, "view")
      );
    }

    return false;
  }

  const visibleSections = sections.filter(canSeeSection);

  useEffect(() => {
    if (!visibleSections.some(section => section.name === active)) {
      setActive("Overview");
    }
  }, [active, role, visibleSections.length]);

  function openModule(name) {
    setActive(name);
    setMenuOpen(false);
  }

  function renderModule() {
    if (active === "Overview") {
      return (
        <div className="dashboard-overview">
          <h1>Overview</h1>

          <p>
            Welcome to your {isStudent ? "student" : "school"} workspace.
          </p>

          {isStudent ? (
            <div className="dashboard-welcome-card">
              <GraduationCap size={35} />
              <div>
                <h2>Student Portal</h2>
                <p>
                  Access your academic results, report cards, assignments,
                  announcements and personal financial information.
                </p>
              </div>
            </div>
          ) : (
            <div className="dashboard-welcome-card">
              <LayoutDashboard size={35} />
              <div>
                <h2>School Management</h2>
                <p>
                  Manage school operations using the modules available
                  to your account.
                </p>
              </div>
            </div>
          )}

          <div className="dashboard-quick-links">
            {visibleSections
              .filter(section => section.name !== "Overview")
              .map(section => {
                const Icon = section.icon;

                return (
                  <button
                    key={section.name}
                    className="dashboard-quick-link"
                    onClick={() => openModule(section.name)}
                  >
                    <Icon size={22} />
                    <span>{section.name}</span>
                  </button>
                );
              })}
          </div>
        </div>
      );
    }

    // STUDENT WORKSPACE
    if (isStudent) {
      switch (active) {
        case "My Finances":
          return <Finance />;

        case "My Results":
        case "My Report Cards":
          return <Reports />;

        case "Announcements":
          return <Announcements />;

        case "My Assignments":
          return (
            <div className="placeholder-card">
              <BookOpen size={30} />
              <h2>My Assignments</h2>
              <p>
                View your assignments and track your academic work.
              </p>
              <span className="coming-soon">
                ASSIGNMENTS WORKSPACE
              </span>
            </div>
          );

        default:
          return null;
      }
    }

    // STAFF AND ADMINISTRATOR WORKSPACE
    switch (active) {
      case "Students":
        return <Students />;

      case "Finance":
        return <Finance />;

      case "Academics":
        return <Academics />;

      case "Attendance":
        return <Attendance />;

      case "Reports":
        return <Reports />;

      case "Announcements":
        return <Announcements />;

      case "Discipline":
        return <Discipline />;

      case "Boarding & Welfare":
        return <Boarding />;

      case "User Management":
      case "Settings":
        return (
          <div className="placeholder-card">
            <Settings size={30} />
            <h2>{active}</h2>
            <p>This workspace is being prepared.</p>
          </div>
        );

      default:
        return null;
    }
  }

  return (
    <div className="school-dashboard">

      {/* MOBILE HEADER */}
      <header className="dashboard-mobile-header">
        <button
          onClick={() => setMenuOpen(!menuOpen)}
          aria-label="Toggle navigation"
        >
          {menuOpen ? <X size={24} /> : <Menu size={24} />}
        </button>

        <strong>St. Peters Ngonyi</strong>
      </header>

      {/* SIDEBAR */}
      <aside className={`dashboard-sidebar ${menuOpen ? "open" : ""}`}>
        <div className="dashboard-brand">
          <GraduationCap size={30} />
          <div>
            <h2>School Portal</h2>
            <span>Management System</span>
          </div>
        </div>

        <div className="dashboard-school-name">
          <strong>St. Peters Ngonyi</strong>
          <span>Senior Hybrid School</span>
        </div>

        <nav className="dashboard-navigation">
          <p className="navigation-heading">
            {isStudent ? "STUDENT ACCESS" : "WORKSPACE"}
          </p>

          {visibleSections.map(section => {
            const Icon = section.icon;

            return (
              <button
                key={section.name}
                onClick={() => openModule(section.name)}
                className={`dashboard-nav-item ${
                  active === section.name ? "active" : ""
                }`}
              >
                <Icon size={19} />
                <span>{section.name}</span>
              </button>
            );
          })}
        </nav>

        <div className="dashboard-sidebar-bottom">
          <div className="dashboard-user">
            <div className="user-avatar">
              {(profile?.full_name || "U").charAt(0).toUpperCase()}
            </div>

            <div className="user-details">
              <strong>{profile?.full_name || "User"}</strong>
              <span>{role || "Member"}</span>
            </div>
          </div>

          <button
            className="dashboard-signout"
            onClick={signOut}
          >
            <LogOut size={18} />
            <span>Sign out</span>
          </button>
        </div>
      </aside>

      {/* MAIN CONTENT */}
      <main className="dashboard-main">
        <header className="dashboard-topbar">
          <div>
            <span className="topbar-label">
              {isStudent ? "STUDENT ACCESS" : "SCHOOL MANAGEMENT"}
            </span>
            <h2>{active}</h2>
          </div>

          <div className="topbar-user">
            <span>{profile?.full_name || "User"}</span>
            <div className="user-avatar">
              {(profile?.full_name || "U").charAt(0).toUpperCase()}
            </div>
          </div>
        </header>

        <section className="dashboard-content">
          {renderModule()}
        </section>
      </main>
    </div>
  );
}
