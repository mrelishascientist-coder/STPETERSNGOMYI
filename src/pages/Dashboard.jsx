import { useState, useEffect } from "react";

import {
  LayoutDashboard, Users, Wallet, GraduationCap,
  ClipboardCheck, BedDouble, ShieldAlert, Megaphone,
  BarChart3, Settings, LogOut, Menu, UserCog
} from "lucide-react";

import { useAuth } from "../auth/AuthContext";

import Finance from "./Finance";
import Students from "./Students";
import Academics from "./Academics";
import Attendance from "./Attendance";
import Reports from "./Reports";
import Announcements from "./Announcements";
import Boarding from "./Boarding";
import UserManagement from "./UserManagement";

const sections = [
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

export default function Dashboard() {
  const { profile, role, signOut, hasPermission } = useAuth();

  const [active, setActive] = useState("Overview");
  const [menuOpen, setMenuOpen] = useState(false);

  function canSeeSection(section) {
    if (section.name === "Overview" || role === "admin") return true;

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

      case "Boarding & Welfare":
        return <Boarding />;

      case "User Management":
        return <UserManagement />;

      case "Discipline":
        return (
          <div className="placeholder-card">
            <ShieldAlert size={30} />
            <h2>Discipline Management</h2>
            <p>This module is awaiting reconnection.</p>
          </div>
        );

      case "Settings":
        return (
          <div className="placeholder-card">
            <Settings size={30} />
            <h2>School Settings</h2>
            <p>Settings module is under development.</p>
          </div>
        );

      default:
        return null;
    }
  }

  return (
    <div className="app-shell">

      <aside className={`sidebar ${menuOpen ? "open" : ""}`}>

        <div className="sidebar-brand">
          <div className="small-brand">
            <GraduationCap size={22} />
          </div>

          <div>
            <strong>ST. PETERS NGONYI</strong>
            <span>School Portal</span>
          </div>
        </div>

        <div className="nav-caption">WORKSPACE</div>

        <nav>
          {visibleSections.map(item => {
            const Icon = item.icon;

            return (
              <button
                key={item.name}
                className={`nav-item ${active === item.name ? "active" : ""}`}
                onClick={() => openModule(item.name)}
              >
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

          <button
            className="mobile-menu"
            onClick={() => setMenuOpen(!menuOpen)}
            aria-label="Toggle menu"
          >
            <Menu />
          </button>

          <div>
            <span className="topbar-school">
              St. Peters Ngonyi Senior Hybrid School
            </span>
            <span className="topbar-sub">
              Management workspace
            </span>
          </div>

          <div className="user-chip">
            <div className="avatar">
              {(profile?.full_name || "U").slice(0, 1).toUpperCase()}
            </div>

            <div>
              <strong>{profile?.full_name || "Portal user"}</strong>
              <span>{(role || "user").replaceAll("_", " ")}</span>
            </div>
          </div>

        </header>

        <section className="content">

          {active === "Overview" ? (
            <>
              <div className="welcome-row">
                <div>
                  <p className="eyebrow">SCHOOL MANAGEMENT</p>
                  <h1>Overview</h1>
                  <p className="muted">
                    Welcome to your school workspace.
                  </p>
                </div>

                <span className="role-pill">
                  {(role || "USER").toUpperCase()} ACCESS
                </span>
              </div>

              <div className="welcome-card">
                <div>
                  <span className="card-kicker">
                    INTEGRATED SCHOOL PLATFORM
                  </span>

                  <h2>
                    Good day, {profile?.full_name?.split(" ")[0] || "there"}.
                  </h2>

                  <p>
                    Your school workspace is ready.
                    Choose an authorised module below.
                  </p>
                </div>

                <div className="welcome-icon">
                  <GraduationCap size={48} />
                </div>
              </div>

              <div className="module-grid">
                {visibleSections
                  .filter(item => item.name !== "Overview")
                  .map(item => {
                    const Icon = item.icon;

                    return (
                      <button
                        className="module-card"
                        key={item.name}
                        onClick={() => openModule(item.name)}
                      >
                        <div className="module-icon">
                          <Icon size={21} />
                        </div>

                        <strong>{item.name}</strong>
                        <span>Open module →</span>
                      </button>
                    );
                  })}
              </div>
            </>
          ) : (
            renderModule()
          )}

          <footer>
            © {new Date().getFullYear()} St. Peters Ngonyi Senior Hybrid School
            · Secure school portal
          </footer>

        </section>

      </main>
    </div>
  );
}
