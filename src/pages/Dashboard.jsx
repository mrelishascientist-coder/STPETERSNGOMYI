```jsx
import { useState } from "react";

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
  FileText,
  UserCog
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

  const visibleSections = sections.filter((section) => {
    if (section.name === "Overview") return true;
    if (isStudent && section.name === "My Finances") return true;

    if (section.permission) {
      return hasPermission(section.permission, "view");
    }

    if (section.permissions) {
      return section.permissions.some((permission) =>
        hasPermission(permission, "view")
      );
    }

    return false;
  });

  function openModule(name) {
    setActive(name);
    setMenuOpen(false);
  }

  function renderModule() {
    if (active === "Overview") {
      return (
        <div>
          <h1>Welcome, {profile?.full_name || "User"}</h1>

          <p>
            {isStudent
              ? "Welcome to your student portal."
              : "Welcome to the school management workspace."}
          </p>

          <div className="dashboard-quick-links">
            {visibleSections
              .filter((section) => section.name !== "Overview")
              .map((section) => {
                const Icon = section.icon;

                return (
                  <button
                    key={section.name}
                    onClick={() => openModule(section.name)}
                  >
                    <Icon size={22} />
                    {section.name}
                  </button>
                );
              })}
          </div>
        </div>
      );
    }

    if (isStudent) {
      switch (active) {
        case "My Finances":
          return <Finance />;

        case "My Results":
        case "My Report Cards":
          return <Reports />;

        case "My Assignments":
          return <Assignments />;

        case "Announcements":
          return <Announcements />;

        default:
          return null;
      }
    }

    switch (active) {
      case "Students":
        return <Students />;

      case "Finance":
        return <Finance />;

      case "Academics":
        return <Academics />;

      case "Attendance":
        return <Attendance />;

      case "Boarding & Welfare":
        return <Boarding />;

      case "Announcements":
        return <Announcements />;

      case "Reports":
        return <Reports />;

      case "User Management":
        return <UserManagement />;

      case "Settings":
        return <SettingsPage />;

      default:
        return null;
    }
  }

  return (
    <div className="school-dashboard">
      <header className="dashboard-mobile-header">
        <button
          onClick={() => setMenuOpen(!menuOpen)}
          aria-label="Toggle navigation"
        >
          <Menu size={23} />
        </button>

        <strong>St. Peters Ngonyi</strong>
      </header>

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

          {visibleSections.map((section) => {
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

          <button className="dashboard-signout" onClick={signOut}>
            <LogOut size={18} />
            <span>Sign out</span>
          </button>
        </div>
      </aside>

      <main className="dashboard-main">
        <header className="dashboard-topbar">
          <div>
            <span className="topbar-label">
              {isStudent ? "ST
