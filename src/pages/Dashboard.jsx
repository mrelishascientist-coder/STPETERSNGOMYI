import { useState } from "react";
import {
  BarChart3,
  BedDouble,
  BookOpen,
  ChevronRight,
  ClipboardCheck,
  ClipboardList,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  Megaphone,
  Menu,
  Receipt,
  School,
  Settings,
  ShieldAlert,
  UserCog,
  UserPlus,
  Users,
  Wallet,
  X
} from "lucide-react";

import { useAuth } from "../auth/AuthContext";

import Academics from "./Academics";
import Admissions from "./Admissions";
import Announcements from "./Announcements";
import Assignments from "./Assignments";
import Cats from "./Cats";
import Talent from "./Talent";
import Sba from "./Sba";
import SubjectChoice from "./SubjectChoice";
import Promotion from "./Promotion";
import Library from "./Library";
import Phones from "./Phones";
import Attendance from "./Attendance";
import Boarding from "./Boarding";
import BoardingRequirements from "./BoardingRequirements";
import Discipline from "./Discipline";
import Fees from "./Fees";
import Finance from "./Finance";
import Reports from "./Reports";
import SettingsPage from "./Settings";
import StudentFees from "./StudentFees";
import Students from "./Students";
import UserManagement from "./UserManagement";

import "./Dashboard.css";

const OVERVIEW = { name: "Overview", icon: LayoutDashboard, always: true };

const ANNOUNCEMENTS = {
  name: "Announcements",
  icon: Megaphone,
  permissions: ["announcements.view"],
  view: Announcements
};

const STAFF_SECTIONS = [
  OVERVIEW,
  { name: "Students", icon: Users, permissions: ["students.view"], view: Students },
  { name: "Admissions", icon: UserPlus, roles: ["admin"], view: Admissions },
  { name: "Finance", icon: Wallet, permissions: ["finance.view"], view: Finance },
  { name: "School Fees", icon: Receipt, permissions: ["fees.view"], view: Fees },
  { name: "Academics", icon: GraduationCap, permissions: ["academics.view"], view: Academics },
  { name: "Homework & Notes", icon: BookOpen, roles: ["admin", "teacher"], view: Assignments },
  { name: "CATs", icon: ClipboardList, roles: ["admin", "teacher"], view: Cats },
  { name: "Talent Profile", icon: BookOpen, roles: ["admin", "teacher"], view: Talent },
  { name: "Library", icon: BookOpen, roles: ["admin", "teacher"], view: Library },
  { name: "Phone Register", icon: ClipboardList, always: true, view: Phones },
  { name: "SBA Scores", icon: ClipboardList, roles: ["admin", "teacher"], view: Sba },
  { name: "Subject Choice", icon: ClipboardList, roles: ["admin", "teacher"], view: SubjectChoice },
  { name: "Class Promotion", icon: GraduationCap, roles: ["admin"], view: Promotion },
  { name: "Attendance", icon: ClipboardCheck, permissions: ["attendance.view"], view: Attendance },
  {
    name: "Boarding & Welfare",
    icon: BedDouble,
    permissions: ["boarding.view", "welfare.view"],
    view: Boarding
  },
  {
    name: "Boarding Requirements",
    icon: ClipboardList,
    permissions: ["boarding_requirements.view"],
    view: BoardingRequirements
  },
  {
    name: "Discipline",
    icon: ShieldAlert,
    roles: ["admin", "deputy_principal", "discipline", "teacher", "class_teacher"],
    view: Discipline
  },
  ANNOUNCEMENTS,
  { name: "Reports", icon: BarChart3, permissions: ["reports.view"], view: Reports },
  {
    name: "User Management",
    icon: UserCog,
    permissions: ["users.manage", "roles.manage"],
    view: UserManagement
  },
  { name: "Settings", icon: Settings, permissions: ["settings.manage"], view: SettingsPage }
];

const STUDENT_SECTIONS = [
  OVERVIEW,
  { name: "My Results", icon: GraduationCap, always: true, view: Academics },
  { name: "Homework & Notes", icon: BookOpen, always: true, view: Assignments },
  { name: "CATs", icon: ClipboardList, always: true, view: Cats },
  { name: "Talent Profile", icon: BookOpen, always: true, view: Talent },
  { name: "Library", icon: BookOpen, always: true, view: Library },
  { name: "My Phone", icon: ClipboardList, always: true, view: Phones },
  { name: "My Fees", icon: Receipt, always: true, view: StudentFees },
  { name: "My Finances", icon: Wallet, always: true, view: Finance },
  ANNOUNCEMENTS
];

function Overview({ firstName, sections, onOpen }) {
  return (
    <div className="db-overview">
      <h1 className="db-overview-title">Welcome back, {firstName}!</h1>
      <p className="db-overview-subtitle">Here's your school management dashboard.</p>

      <div className="db-module-grid">
        {sections.map(({ name, icon: Icon }) => (
          <button key={name} className="db-module-card" onClick={() => onOpen(name)}>
            <span className="db-module-icon">
              <Icon size={23} />
            </span>
            <span className="db-grow">
              <span className="db-module-name">{name}</span>
              <span className="db-module-hint">Open module</span>
            </span>
            <ChevronRight size={18} color="#94a3b8" />
          </button>
        ))}
      </div>

      <div className="db-school-banner">
        <span className="db-school-banner-icon">
          <School size={28} />
        </span>
        <div>
          <h2>St. Peters Ngonyi Senior Hybrid School</h2>
          <p>School Management System</p>
        </div>
      </div>
    </div>
  );
}

export default function Dashboard() {
  const { profile, role, signOut, hasPermission } = useAuth();
  const [active, setActive] = useState(OVERVIEW.name);
  const [menuOpen, setMenuOpen] = useState(false);

  const canSee = ({ always, roles, permissions = [] }) => {
    if (always || role === "admin") return true;
    if (roles) return roles.includes(role);
    return permissions.some(permission => hasPermission(permission, "view"));
  };

  const sections = role === "student" ? STUDENT_SECTIONS : STAFF_SECTIONS;
  const visible = sections.filter(canSee);

  // Falls back to Overview if the selected module is no longer allowed.
  const current = visible.find(section => section.name === active) ?? OVERVIEW;
  const View = current.view;

  const fullName = profile?.full_name || "User";
  const firstName = profile?.full_name?.split(" ")[0] || "there";
  const initial = firstName.charAt(0).toUpperCase();
  const roleLabel = role?.replaceAll("_", " ") || "Member";

  const open = name => {
    setActive(name);
    setMenuOpen(false);
  };

  return (
    <div className="db-shell">
      {menuOpen && <div className="db-backdrop" onClick={() => setMenuOpen(false)} />}

      <aside className={`db-sidebar ${menuOpen ? "db-open" : ""}`}>
        <div className="db-brand">
          <span className="db-brand-logo">
            <School size={23} />
          </span>
          <div className="db-grow">
            <div className="db-brand-name">ST PETERS</div>
            <div className="db-brand-tagline">NGONYI SCHOOL</div>
          </div>
          <button className="db-mobile-close" aria-label="Close menu" onClick={() => setMenuOpen(false)}>
            <X size={20} />
          </button>
        </div>

        <nav className="db-nav">
          <div className="db-nav-heading">MAIN MENU</div>
          {visible.map(({ name, icon: Icon }) => {
            const selected = current.name === name;

            return (
              <button
                key={name}
                className={`db-nav-item ${selected ? "db-selected" : ""}`}
                onClick={() => open(name)}
              >
                <Icon size={19} />
                <span className="db-grow">{name}</span>
                {selected && <ChevronRight size={16} />}
              </button>
            );
          })}
        </nav>

        <div className="db-sidebar-footer">
          <div className="db-sidebar-user">
            <span className="db-avatar db-avatar-dark">{initial}</span>
            <div className="db-grow">
              <div className="db-sidebar-user-name">{fullName}</div>
              <div className="db-sidebar-user-role">{roleLabel}</div>
            </div>
          </div>
          <button className="db-sign-out" onClick={signOut}>
            <LogOut size={17} />
            Sign Out
          </button>
        </div>
      </aside>

      <main className="db-main">
        <header className="db-topbar">
          <div className="db-topbar-group">
            <button className="db-menu-toggle" aria-label="Open menu" onClick={() => setMenuOpen(true)}>
              <Menu size={23} />
            </button>
            <div>
              <div className="db-page-title">{current.name}</div>
              <div className="db-page-subtitle">School Management System</div>
            </div>
          </div>

          <div className="db-topbar-group">
            <div className="db-topbar-user">
              <div className="db-topbar-user-name">{fullName}</div>
              <div className="db-topbar-user-role">{roleLabel}</div>
            </div>
            <span className="db-avatar db-avatar-light">{initial}</span>
          </div>
        </header>

        <div className="db-content">
          {View ? (
            <View />
          ) : (
            <Overview
              firstName={firstName}
              sections={visible.filter(section => section !== OVERVIEW)}
              onOpen={open}
            />
          )}
        </div>
      </main>
    </div>
  );
}
