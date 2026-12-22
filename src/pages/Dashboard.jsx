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
  { name: "Boarding & Welfare", icon: BedDouble, permissions: ["boarding.view", "welfare.view"] },
  { name: "Announcements", icon: Megaphone, permission: "announcements.view" },
  { name: "Reports", icon: BarChart3, permission: "reports.view" },
  { name: "User Management", icon: UserCog, permissions: ["users.manage", "roles.manage"] },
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

  const visibleSections = sections.filter(section => {
    if (section.name === "Overview") return true;
    if (isStudent && section.name === "My Finances") return true;

    if (section.permission) {
      return hasPermission(section.permission, "view");
    }

    if (section.permissions) {
      return section.permissions.some(permission =>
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
              .filter(section => section.name !== "Overview")
              .map(section => {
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

    switch (active)
