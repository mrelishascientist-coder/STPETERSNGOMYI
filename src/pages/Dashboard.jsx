import { useEffect, useState } from "react";
import {
  LayoutDashboard, Users, Wallet, GraduationCap, ClipboardCheck, BedDouble,
  Megaphone, BarChart3, Settings, LogOut, Menu, BookOpen, UserCog,
  ShieldAlert, UserPlus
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

// Staff modules and their required permissions.
const staffSections = [
  { name: "Overview", icon: LayoutDashboard, always: true, view: null },

  { name: "Students", icon: Users, permission: "students.view", view: Students },

  { name: "Admissions", icon: UserPlus, roles: ["admin"], view: Admissions },

  { name: "Finance", icon: Wallet, permission: "finance.view", view: Finance },

  { name: "Academics", icon: GraduationCap, permission: "academics.view", view: Academics },

  { name: "Attendance", icon: ClipboardCheck, permission: "attendance.view", view: Attendance },

  { name: "Boarding & Welfare", icon: BedDouble, permissions: ["boarding.view", "welfare.view"], view: Boarding },

  { name: "Discipline", icon: ShieldAlert, roles: ["admin", "deputy_principal", "discipline", "teacher", "class_teacher"], view: Discipline },

  { name: "Announcements", icon: Megaphone, permission: "announcements.view", view: Announcements },

  { name: "Reports", icon: BarChart3, permission: "reports.view", view: Reports },

  { name: "User Management", icon: UserCog, permissions: ["users.manage", "roles.manage"], view: UserManagement },

  { name: "Settings", icon: Settings, permission: "settings.manage", view: SettingsPage }
];

// Students only ever see their own records.
const studentSections = [
  { name: "Overview", icon: LayoutDashboard, always: true, view: null },

  { name: "My Results", icon: GraduationCap, always: true, view: Academics },

  { name: "My Assignments", icon: BookOpen, permission: "assignments.view", view: Assignments },

  { name: "My Finances", icon: Wallet, always: true, view: Finance },

  { name: "Announcements", icon: Megaphone, permission: "announcements.view", view: Announcements }
];

export default function Dashboard() {
  const { profile, role, signOut, hasPermission } = useAuth();

  const [active, setActive] = useState("Overview");
  const [menuOpen, setMenuOpen] = useState(false);

  const isStudent = role === "student";

  const sections = isStudent ? studentSections : staffSections;

  const canSee = section => {
    if (section.always || role === "admin") return true;

    if (section.roles) return section.roles.includes(role);

    const needed = section.permissions ||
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

  const current = visible.find(section => section.name === active);
  const View = current?.view;

  const firstName =
    profile?.full_name?.split(" ")[0] || "there";

  return (
    <div className="app-shell">

      <aside className
