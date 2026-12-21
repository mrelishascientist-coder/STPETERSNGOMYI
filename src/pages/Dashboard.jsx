import { useEffect, useState } from "react";
import {
  LayoutDashboard, Users, Wallet, GraduationCap, ClipboardCheck,
  BedDouble, Megaphone, BarChart3, Settings, LogOut,
  Menu, User, Calendar, Phone, Mail, MapPin, BookOpen, UserCircle
} from "lucide-react";

import { useAuth } from "../auth/AuthContext";
import { supabase } from "../lib/supabase";

import Finance from "./Finance";
import Students from "./Students";
import Academics from "./Academics";
import Attendance from "./Attendance";
import SettingsPage from "./Settings";
import Reports from "./Reports";
import Announcements from "./Announcements";
import Boarding from "./Boarding";

const sections = [
  {
    name: "Overview",
    icon: LayoutDashboard,
    roles: ["admin", "teacher", "finance", "boarding", "student"]
  },
  {
    name: "Students",
    icon: Users,
    roles: ["admin", "teacher", "finance", "boarding"]
  },
  {
    name: "Finance",
    icon: Wallet,
    roles: ["admin", "finance", "boarding", "student"]
  },
  {
    name: "Academics",
    icon: GraduationCap,
    roles: ["admin", "teacher", "student"]
  },
  {
    name: "Attendance",
    icon: ClipboardCheck,
    roles: ["admin", "teacher", "boarding"]
  },
  {
    name: "Boarding & Welfare",
    icon: BedDouble,
    roles: ["admin", "boarding"]
  },
  {
    name: "Announcements",
    icon: Megaphone,
    roles: ["admin", "teacher", "finance", "boarding", "student"]
  },
  {
    name: "Reports",
    icon: BarChart3,
    roles: ["admin", "finance", "teacher", "boarding"]
  },
  {
    name: "Settings",
    icon: Settings,
    roles: ["admin"]
  }
];

function StudentOverview({ student }) {
  const [classInfo, setClassInfo] = useState(null);
  const [classLoading, setClassLoading] = useState(true);

  useEffect(() => {
    let active = true;

    async function loadClass() {
      if (!student?.class_id) {
        setClassInfo(null);
        setClassLoading(false);
        return;
      }

      setClassLoading(true);

      const { data, error } = await supabase
        .from("classes")
        .select("class_name, curriculum, stream")
        .eq("id", student.class_id)
        .maybeSingle();

      if (!active) return;

      if (error) {
        console.error("Class loading error:", error);
      }

      setClassInfo(data || null);
      setClassLoading(false);
    }

    loadClass();

    return () => {
      active = false;
    };
  }, [student?.class_id]);

  const details = [
    {
      label: "Admission Number",
      value: student?.admission_number,
      icon: User
    },
    {
      label: "Class",
      value: classLoading
        ? "Loading..."
        : classInfo?.class_name || "Not assigned",
      icon: BookOpen
    },
    {
      label: "Curriculum",
      value: classInfo?.curriculum || "Not specified",
      icon: GraduationCap
    },
    {
      label: "Stream",
      value: classInfo?.stream || "Not specified",
      icon: Users
    },
    {
      label: "Date of Birth",
      value: student?.date_of_birth || "Not provided",
      icon: Calendar
    },
    {
      label: "Gender",
      value: student?.gender || "Not provided",
      icon: UserCircle
    },
    {
      label: "Student Status",
      value: student?.status || "Not specified",
      icon: ClipboardCheck
    }
  ];

  const guardianDetails = [
    {
      label: "Parent / Guardian",
      value: student?.parent_guardian_name,
      icon: User
    },
    {
      label: "Guardian Phone",
      value: student?.parent_guardian_phone,
      icon: Phone
    },
    {
      label: "Guardian Email",
      value: student?.parent_guardian_email,
      icon: Mail
    },
    {
      label: "Residential Address",
      value: student?.residential_address,
      icon: MapPin
    }
  ];

  return (
    <div className="student-dashboard">

      <div className="welcome-card">
        <div>
          <span className="card-kicker">STUDENT PORTAL</span>

          <h2>
            Welcome, {student?.full_name?.split(" ")[0] || "Student"}!
          </h2>

          <p>
            Welcome to your personal school dashboard.
            Your school information is available here.
          </p>
        </div>

        <div className="welcome-icon">
          <GraduationCap size={48} />
        </div>
      </div>

      <div className="student-profile-card">

        <div className="student-photo">
          {student?.photo_url ? (
            <img
              src={student.photo_url}
              alt={student.full_name}
              onError={(e) => {
                e.currentTarget.style.display = "none";
              }}
            />
          ) : (
            <UserCircle size={75} />
          )}
        </div>

        <div className="student-profile-info">
          <span className="card-kicker">STUDENT PROFILE</span>

          <h2>{student?.full_name || "Student"}</h2>

          <p>
            {student?.admission_number || "Admission number unavailable"}
          </p>

          <span className="role-pill">STUDENT ACCOUNT</span>
        </div>

      </div>

      <div className="student-section">

        <div className="section-heading">
          <h2>My Personal Information</h2>
          <span>Student biodata</span>
        </div>

        <div className="student-details-grid">

          {details.map((item) => {
            const Icon = item.icon;

            return (
              <div className="student-detail-card" key={item.label}>

                <div className="student-detail-icon">
                  <Icon size={19} />
                </div>

                <div>
                  <span>{item.label}</span>
                  <strong>{item.value || "Not provided"}</strong>
                </div>

              </div>
            );
          })}

        </div>
      </div>

      <div className="student-section">

        <div className="section-heading">
          <h2>Parent / Guardian Information</h2>
          <span>Family contacts</span>
        </div>

        <div className="student-details-grid">

          {guardianDetails.map((item) => {
            const Icon = item.icon;

            return (
              <div className="student-detail-card" key={item.label}>

                <div className="student-detail-icon">
                  <Icon size={19} />
                </div>

                <div>
                  <span>{item.label}</span>
                  <strong>{item.value || "Not provided"}</strong>
                </div>

              </div>
            );
          })}

        </div>
      </div>

      <div className="student-notice">

        <Megaphone size={21} />

        <div>
          <strong>Stay updated</strong>

          <p>
            Check the Announcements section regularly for important school information.
          </p>
        </div>

      </div>

    </div>
  );
}

export default function Dashboard() {
  const { profile, role, student, signOut } = useAuth();

  const [active, setActive] = useState("Overview");
  const [menuOpen, setMenuOpen] = useState(false);

  const visibleSections = sections.filter(item =>
    item.roles.includes(role)
  );

  const displayName =
    role === "student"
      ? student?.full_name || profile?.full_name || "Student"
      : profile?.full_name || "Portal user";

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
                className={`nav-item ${
                  active === item.name ? "active" : ""
                }`}
                onClick={() => {
                  setActive(item.name);
                  setMenuOpen(false);
                }}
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
              {role === "student"
                ? "Student workspace"
                : "Management workspace"}
            </span>

          </div>

          <div className="user-chip">

            <div className="avatar">
              {displayName.slice(0, 1).toUpperCase()}
            </div>

            <div>
              <strong>{displayName}</strong>
              <span>{role || "user"}</span>
            </div>

          </div>

        </header>

        <section className="content">

          {active === "Settings" ? (

            <SettingsPage />

          ) : active === "Reports" ? (

            <Reports />

          ) : active === "Announcements" ? (

            <Announcements />

          ) : active === "Finance" ? (

            <Finance />

          ) : active === "Students" ? (

            <Students />

          ) : active === "Academics" ? (

            <Academics />

          ) : active === "Attendance" ? (

            <Attendance />

          ) : active === "Boarding & Welfare" ? (

            <Boarding />

          ) : active === "Overview" && role === "student" ? (

            student ? (

              <StudentOverview student={student} />

            ) : (

              <div className="placeholder-card">

                <UserCircle size={35} />

                <h2>Student record not linked</h2>

                <p>
                  Your account is signed in, but no student record is linked
                  to it. Please contact the school administrator.
                </p>

              </div>

            )

          ) : (

            <>

              <div className="welcome-row">

                <div>
                  <p className="eyebrow">SCHOOL MANAGEMENT</p>

                  <h1>{active}</h1>

                  <p className="muted">
                    Welcome to your {active.toLowerCase()} workspace.
                  </p>
                </div>

                <span className="role-pill">
                  {(role || "user").toUpperCase()} ACCESS
                </span>

              </div>

              {active === "Overview" ? (

                <>

                  <div className="welcome-card">

                    <div>

                      <span className="card-kicker">
                        INTEGRATED SCHOOL PLATFORM
                      </span>

                      <h2>
                        Good day, {displayName.split(" ")[0] || "there"}.
                      </h2>

                      <p>
                        Your school workspace is ready.
                        Choose a module from the navigation to get started.
                      </p>

                    </div>

                    <div className="welcome-icon">
                      <GraduationCap size={48} />
                    </div>

                  </div>

                  <div className="module-grid">

                    {visibleSections
                      .filter(x => x.name !== "Overview")
                      .slice(0, 6)
                      .map(item => {
                        const Icon = item.icon;

                        return (
                          <button
                            className="module-card"
                            key={item.name}
                            onClick={() => setActive(item.name)}
                          >

                            <div className="module-icon">
                              <Icon size={21} />
                            </div>

                            <strong>{item.name}</strong>

                            <span>
                              Open module <span aria-hidden="true">→</span>
                            </span>

                          </button>
                        );
                      })}

                  </div>

                </>

              ) : (

                <div className="placeholder-card">

                  <div className="module-icon">
                    <GraduationCap size={25} />
                  </div>

                  <h2>{active} module</h2>

                  <p>
                    This module will be connected to the Supabase database
                    in a later development stage.
                  </p>

                  <span className="coming-soon">
                    MODULE UNDER DEVELOPMENT
                  </span>

                </div>

              )}

            </>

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
