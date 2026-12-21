import { useState } from "react";
import {
  LayoutDashboard, Users, Wallet, GraduationCap, ClipboardCheck,
  BedDouble, ShieldAlert, Megaphone, BarChart3, Settings, LogOut, Menu
} from "lucide-react";
import { useAuth } from "../auth/AuthContext";
import Finance from "./Finance";
import Students from "./Students";
import Academics from "./Academics";
import Attendance from "./Attendance";
import SettingsPage from "./Settings";
import Reports from "./Reports";
import Announcements from "./Announcements";
import Discipline from "./Discipline";
import Boarding from "./Boarding";

const sections = [
  { name: "Overview", icon: LayoutDashboard, roles: ["admin", "teacher", "finance", "boarding", "student"] },
  { name: "Students", icon: Users, roles: ["admin", "teacher", "finance", "boarding"] },
  { name: "Finance", icon: Wallet, roles: ["admin", "finance", "boarding", "student"] },
  { name: "Academics", icon: GraduationCap, roles: ["admin", "teacher", "student"] },
  { name: "Attendance", icon: ClipboardCheck, roles: ["admin", "teacher", "boarding"] },
  { name: "Boarding & Welfare", icon: BedDouble, roles: ["admin", "boarding"] },
  { name: "Discipline", icon: ShieldAlert, roles: ["admin", "teacher"] },
  { name: "Announcements", icon: Megaphone, roles: ["admin", "teacher", "finance", "boarding", "student"] },
  { name: "Reports", icon: BarChart3, roles: ["admin", "finance", "teacher", "boarding"] },
  { name: "Settings", icon: Settings, roles: ["admin"] }
];

export default function Dashboard() {
  const { profile, role, signOut } = useAuth();
  const [active, setActive] = useState("Overview");
  const [menuOpen, setMenuOpen] = useState(false);
  const visibleSections = sections.filter(item => item.roles.includes(role));

  return <div className="app-shell">
    <aside className={`sidebar ${menuOpen ? "open" : ""}`}>
      <div className="sidebar-brand"><div className="small-brand"><GraduationCap size={22} /></div>
        <div><strong>ST. PETERS NGONYI</strong><span>School Portal</span></div></div>
      <div className="nav-caption">WORKSPACE</div>
      <nav>{visibleSections.map(item => {
        const Icon = item.icon;
        return <button key={item.name} className={`nav-item ${active === item.name ? "active" : ""}`}
          onClick={() => { setActive(item.name); setMenuOpen(false); }}>
          <Icon size={18} /><span>{item.name}</span></button>;
      })}</nav>
      <button className="logout-button" onClick={signOut}><LogOut size={18} /> Sign out</button>
    </aside>
    <main className="main-area">
      <header className="topbar">
        <button className="mobile-menu" onClick={() => setMenuOpen(!menuOpen)} aria-label="Toggle menu"><Menu /></button>
        <div><span className="topbar-school">St. Peters Ngonyi Senior Hybrid School</span><span className="topbar-sub">Management workspace</span></div>
        <div className="user-chip"><div className="avatar">{(profile?.full_name || "U").slice(0,1).toUpperCase()}</div>
          <div><strong>{profile?.full_name || "Portal user"}</strong><span>{role}</span></div></div>
      </header>
      <section className="content">
        {active === "Settings" ? <SettingsPage /> : active === "Reports" ? <Reports /> : active === "Announcements" ? <Announcements /> : active === "Discipline" ? <Discipline /> : active === "Finance" ? <Finance /> : active === "Students" ? <Students /> : active === "Academics" ? <Academics /> : active === "Attendance" ? <Attendance /> : active === "Boarding & Welfare" ? <Boarding /> : <>
          <div className="welcome-row"><div><p className="eyebrow">SCHOOL MANAGEMENT</p><h1>{active}</h1>
            <p className="muted">Welcome to your {active.toLowerCase()} workspace.</p></div>
            <span className="role-pill">{(role || "user").toUpperCase()} ACCESS</span></div>
          {active === "Overview" ? <>
            <div className="welcome-card"><div><span className="card-kicker">INTEGRATED SCHOOL PLATFORM</span>
              <h2>Good day, {profile?.full_name?.split(" ")[0] || "there"}.</h2>
              <p>Your school workspace is ready. Choose a module from the navigation to get started.</p></div>
              <div className="welcome-icon"><GraduationCap size={48} /></div></div>
            <div className="module-grid">{visibleSections.filter(x => x.name !== "Overview").slice(0,6).map(item => {
              const Icon = item.icon;
              return <button className="module-card" key={item.name} onClick={() => setActive(item.name)}>
                <div className="module-icon"><Icon size={21} /></div><strong>{item.name}</strong>
                <span>Open module <span aria-hidden="true">→</span></span></button>;
            })}</div>
          </> : <div className="placeholder-card"><div className="module-icon"><GraduationCap size={25} /></div>
            <h2>{active} module</h2><p>This module will be connected to the Supabase database in a later development stage.</p>
            <span className="coming-soon">MODULE UNDER DEVELOPMENT</span></div>}
        </>}
        <footer>© {new Date().getFullYear()} St. Peters Ngonyi Senior Hybrid School · Secure school portal</footer>
      </section>
    </main>
  </div>;
}