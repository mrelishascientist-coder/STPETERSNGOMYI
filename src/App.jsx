import { Navigate, Route, Routes } from "react-router-dom";
import { useAuth } from "./auth/AuthContext";
import Login from "./pages/Login";
import Dashboard from "./pages/Dashboard";
import Verify from "./pages/Verify";
import ResetPassword from "./pages/ResetPassword";
import ParentPortal from "./pages/ParentPortal";

function ProtectedRoute({ children }) {
  const { session, loading, role } = useAuth();
  if (loading) return <div className="screen-center">Checking your secure session…</div>;
  if (!session) return <Navigate to="/login" replace />;
  if (!role) return <ParentPortal fallback={<div className="screen-center"><div className="notice-card">
    <h2>School access not assigned</h2>
    <p>Your account is signed in, but it has no staff membership or linked student record for this school. Ask the administrator to set up your access.</p>
  </div></div>} />;
  return children;
}

export default function App() {
  const { session } = useAuth();
  // The QR code on a transcript opens this public page: /?verify=REFERENCE
  const verifyRef = new URLSearchParams(window.location.search).get("verify");
  if (verifyRef) return <Verify code={verifyRef} />;
  // The emailed password link opens /?reset=1
  if (new URLSearchParams(window.location.search).get("reset")) return <ResetPassword />;
  return <Routes>
    <Route path="/login" element={session ? <Navigate to="/" replace /> : <Login />} />
    <Route path="/" element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />
    <Route path="*" element={<Navigate to="/" replace />} />
  </Routes>;
}