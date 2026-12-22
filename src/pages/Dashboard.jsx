import { useEffect, useState } from "react";
import {
  LayoutDashboard, Users, Wallet, GraduationCap, ClipboardCheck, BedDouble,
  Megaphone, BarChart3, Settings, LogOut, Menu, BookOpen, UserCog,
  ShieldAlert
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

// Staff modules and their required permissions.
const staffSections = [
  { name: "Overview", icon: LayoutDashboard, always: true, view: null },
  { name: "Students", icon: Users, permission: "students.view", view: Students },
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
    const needed = section.permissions || (section.permission ? [section.permission] : []);
    return needed.some(permission => hasPermission(permission, "view"));
  };

  const visible = sections.filter(canSee);

  useEffect(() => {
    if (!visible.some(section => section.name === active)) setActive("Overview");
  }, [active, role, visible.length]);

  const open = name => {
    setActive(name);
    setMenuOpen(false);
  };

  const current = visible.find(section => section.name === active);
  const View = current?.view;
  const firstName = profile?.full_name?.split(" ")[0] || "there";

  return (
    <div className="app-shell">
      <aside className={`sidebar ${menuOpen ? "open" : ""}`}>
        <div className="sidebar-brand">
          <div className="small-brand"><GraduationCap size={22} /></div>
          <div>
            <strong>ST. PETERS NGONYI</strong>
            <span>School Portal</span>
          </div>
        </div>

        <div className="nav-caption">{isStudent ? "STUDENT ACCESS" : "WORKSPACE"}</div>

        <nav>
          {visible.map(item => {
            const Icon = item.icon;
            return (
              <button key={item.name} className={`nav-item ${active === item.name ? "active" : ""}`} onClick={() => open(item.name)}>
                <Icon size={18} />
                <span>{item.name}</span>
              </button>
            );
          })}
        </nav>

        <button className="logout-button" onClick={signOut}>
          <LogOut size={18} />
          Sign out
        </button>
      </aside>

      <main className="main-area">
        <header className="topbar">
          <button className="mobile-menu" onClick={() => setMenuOpen(!menuOpen)} aria-label="Toggle menu">
            <Menu />
          </button>

          <div>
            <span className="topbar-school">St. Peters Ngonyi Senior Hybrid School</span>
            <span className="topbar-sub">{isStudent ? "Student portal" : "Management workspace"}</span>
          </div>

          <div className="user-chip">
            <div className="avatar">{(profile?.full_name || "U").slice(0, 1).toUpperCase()}</div>
            <div>
              <strong>{profile?.full_name || "Portal user"}</strong>
              <span>{(role || "user").replaceAll("_", " ")}</span>
            </div>
          </div>
        </header>

        <section className="content">
          {View ? (
            <View />
          ) : (
            <>
              <div className="welcome-row">
                <div>
                  <p className="eyebrow">{isStudent ? "STUDENT PORTAL" : "SCHOOL MANAGEMENT"}</p>
                  <h1>Overview</h1>
                  <p className="muted">Welcome to your {isStudent ? "student portal" : "school workspace"}.</p>
                </div>
                <span className="role-pill">{(role || "USER").toUpperCase()} ACCESS</span>
              </div>

              <div className="welcome-card">
                <div>
                  <span className="card-kicker">INTEGRATED SCHOOL PLATFORM</span>
                  <h2>Good day, {firstName}.</h2>
                  <p>Your workspace is ready. Choose a module below.</p>
                </div>
                <div className="welcome-icon"><GraduationCap size={48} /></div>
              </div>

              <div className="module-grid">
                {visible.filter(item => item.name !== "Overview").map(item => {
                  const Icon = item.icon;
                  return (
                    <button key={item.name} className="module-card" onClick={() => open(item.name)}>
                      <Icon size={24} />
                      <strong>{item.name}</strong>
                      <span>Open</span>
                    </button>
                  );
                })}
              </div>
            </>
          )}
        </section>
      </main>
    </div>
  );
}
