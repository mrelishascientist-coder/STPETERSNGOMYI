```jsx
import { useState, useEffect } from "react";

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
  {
    name: "Announcements",
    icon: Megaphone,
    permission: "announcements.view"
  },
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
  {
    name: "Announcements",
    icon: Megaphone,
    permission: "announcements.view"
  }
];

export default function Dashboard() {
  const { profile, role, signOut, hasPermission } = useAuth();

  const [active, setActive] = useState("Overview");
  const [menuOpen, setMenuOpen] = useState(false);

  const isStudent = role === "student";

  const sections = isStudent ? studentSections : staffSections;

  function canSeeSection(section) {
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

          <div className="dashboard-welcome-card">
            <GraduationCap size={35} />

            <div>
              <h2>
                {isStudent ? "Student Portal" : "School Management"}
              </h
