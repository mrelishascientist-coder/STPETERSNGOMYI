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
  FileText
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

const staffSections = [
  {
    name: "Overview",
    icon: LayoutDashboard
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

const studentSections = [
  {
    name: "Overview",
    icon: LayoutDashboard
  },
  {
    name: "My Results",
    icon: GraduationCap,
    permission: "reports.view"
  },
  {
    name: "My Report Cards",
    icon: FileText,
    permission: "reports.view"
  },
  {
    name: "My Assignments",
    icon: BookOpen,
    permission: "assignments.view"
  },
  {
    name: "My Finances",
    icon: Wallet
  },
  {
    name: "Announcements",
    icon: Megaphone,
    permission: "announcements.view"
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

  const isStudent = role === "student";

  const sections = isStudent
    ? studentSections
    : staffSections;

  function canSeeSection(section) {
    if (section.name === "Overview") {
      return true;
    }

    // Student finance is a dedicated personal workspace.
    if (isStudent && section.name === "My Finances") {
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
    // STUDENT WORKSPACE
    if (isStudent) {
      switch (active) {
        case "My Finances":
          return <Finance />;

        case "My Results":
        case "My Report Cards":
          return <Reports />;

        case "Announcements":
          return <Announcements />;

        case "My Assignments":
          return (
            <div className="placeholder-card">
              <div className="module-icon">
                <BookOpen size={25} />
              </div>

              <h2>My Assignments</h2>

              <p>
                View your assignments and track your academic work.
              </p>

              <span className="coming-soon">
                ASSIGNMENTS WORKSPACE
              </span>
            </div>
          );

        default:
          return null;
      }
    }

    // STAFF AND ADMINISTRATOR WORKSPACE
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
