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
  UserCog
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

const sections = [
  {
    name: "Overview",
    icon: LayoutDashboard,
    permission: null
  },
  {
    name: "Students",
    icon: Users,
    permission: "students.view"
  },
  {
    name: "Finance",
    icon: Wallet,
    permission: "finance.view"
  },
  {
    name: "Academics",
    icon: GraduationCap,
    permission: "academics.view"
  },
  {
    name: "Attendance",
    icon: ClipboardCheck,
    permission: "attendance.view"
  },
  {
    name: "Boarding & Welfare",
    icon: BedDouble,
    permissions: ["boarding.view", "welfare.view"]
  },
  {
    name: "Discipline",
    icon: ShieldAlert,
    permission: "discipline.view"
  },
  {
    name: "Announcements",
    icon: Megaphone,
    permission: "announcements.view"
  },
  {
    name: "Reports",
    icon: BarChart3,
    permission: "reports.view"
  },
  {
    name: "User Management",
    icon: UserCog,
    permissions: ["users.manage", "roles.manage"]
  },
  {
    name: "Settings",
    icon: Settings,
    permission: "settings.manage"
  }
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

  // Check whether a user has permission to access a module.
  function canSeeSection(section) {
    if (!section.permission && !section.permissions) {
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

  // Only show authorised modules.
  const visibleSections = sections.filter(canSeeSection);

  // Return users to Overview if their active module is no longer permitted.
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

      {/* SIDEBAR */}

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
          WORKSPACE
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

        <button
          className="logout-button"
          onClick={signOut}
        >

          <LogOut size={18} />

          Sign out

        </button>

      </aside>


      {/* MAIN CONTENT */}

      <main className="main-area">

        {/* TOP BAR */}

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


        {/* PAGE CONTENT */}

        <section className="content">

          {active === "Overview" ? (

            <>

              <div className="welcome-row">

                <div>

                  <p className="eyebrow">
                    SCHOOL MANAGEMENT
                  </p>

                  <h1>Overview</h1>

                  <p className="muted">
                    Welcome to your school workspace.
                  </p>

                </div>

                <span className="role-pill">
                  {(role || "USER").toUpperCase()} ACCESS
                </span>

              </div>


              {/* WELCOME CARD */}

              <div className="welcome-card">

                <div>

                  <span className="card-kicker">
                    INTEGRATED SCHOOL PLATFORM
                  </span>

                  <h2>
                    Good day,{" "}
                    {profile?.full_name?.split(" ")[0] || "there"}.
                  </h2>

                  <p>
                    Your school workspace is ready.
                    Choose an authorised module below to get started.
                  </p>

                </div>

                <div className="welcome-icon">
                  <GraduationCap size={48} />
                </div>

              </div>


              {/* MODULE GRID */}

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

                        <span>
                          Open module →
                        </span>

                      </button>

                    );
                  })}

              </div>

            </>

          ) : active === "User Management" ? (

            <div className="placeholder-card">

              <div className="module-icon">
                <UserCog size={25} />
              </div>

              <h2>User Management</h2>

              <p>
                Manage staff accounts, student accounts,
                roles, permissions and individual access.
              </p>

              <span className="coming-soon">
                MODULE UNDER DEVELOPMENT
              </span>

            </div>

          ) : (

            <>

              {renderModule()}

            </>

          )}


          {/* FOOTER */}

          <footer>
            © {new Date().getFullYear()} St. Peters Ngonyi Senior Hybrid School
            · Secure school portal
          </footer>

        </section>

      </main>

    </div>
  );
}
