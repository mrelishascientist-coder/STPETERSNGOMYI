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
  Receipt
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
import StudentFees from "./StudentFees";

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
  { name: "My Results", icon: GraduationCap },
  { name: "My Report Cards", icon: FileText },
  { name: "My Assignments", icon: BookOpen },
  { name: "My School Fees", icon: Receipt },
  { name: "Announcements", icon: Megaphone }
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

  const sections = isStudent ? studentSections : staffSections;

  function canSeeSection(section) {
    if (section.name === "Overview") return true;

    // Student modules are shown independently of staff permissions.
    if (isStudent) return true;

    if (section.permission) {
      return hasPermission(section.permission, "view");
    }

    if (section.permissions) {
      return section.permissions.some(permission =>
        hasPermission(permission, "view")
      );
    }

    return true;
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
    // Student workspace
    if (isStudent) {
      switch (active) {
        case "My Results":
        case "My Report Cards":
          return <Reports />;

        case "My School Fees":
          return <StudentFees />;

        case "Announcements":
          return <Announcements />;

        case "My Assignments":
          return (
            <div className="placeholder-card">
              <BookOpen size={32} />
              <h2>My Assignments</h2>
              <p>
                Your assignments workspace will be connected here.
              </p>
            </div>
          );

        default:
          return null;
      }
    }

    // Staff workspace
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

        <div className="nav-caption">
          {isStudent ? "STUDENT PORTAL" : "WORKSPACE"}
        </div>

        <nav>
          {visibleSections.map(item => {
            const Icon = item.icon;

            return (
              <button
                key={item.name}
                className={`nav-item ${
                  active === item.name ? "active" : ""
                }`}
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
              {isStudent ? "Student portal" : "Management workspace"}
            </span>
          </div>

          <div className="user-chip">
            <div className="avatar">
              {(profile?.full_name || "U")
                .slice(0, 1)
                .toUpperCase()}
            </div>

            <div>
              <strong>
                {profile?.full_name || "Portal user"}
              </strong>

              <span>
                {(role || "user").replaceAll("_", " ")}
              </span>
            </div>
          </div>

        </header>

        <section className="content">

          {active === "Overview" ? (

            <>
              <div className="welcome-row">
                <div>
                  <p className="eyebrow">
                    {isStudent ? "STUDENT PORTAL" : "SCHOOL MANAGEMENT"}
                  </p>

                  <h1>
                    {isStudent ? "My School Portal" : "Overview"}
                  </h1>

                  <p className="muted">
                    {isStudent
                      ? "Access your academic information, school fees and school updates."
                      : "Welcome to your school workspace."}
                  </p>
                </div>

                <span className="role-pill">
                  {(role || "USER").toUpperCase()} ACCESS
                </span>
              </div>

              <div className="welcome-card">
                <div>
                  <span className="card-kicker">
                    {isStudent
                      ? "STUDENT LEARNING SPACE"
                      : "INTEGRATED SCHOOL PLATFORM"}
                  </span>

                  <h2>
                    Good day,{" "}
                    {profile?.full_name?.split(" ")[0] || "there"}.
                  </h2>

                  <p>
                    {isStudent
                      ? "Your academic progress, assignments, school fees and announcements are available here."
                      : "Your school workspace is ready. Choose an authorised module below."}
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
