import { useState } from "react";
import { LockKeyhole, GraduationCap } from "lucide-react";
import { useAuth } from "../auth/AuthContext";
import { isSupabaseConfigured } from "../lib/supabase";

export default function Login() {
  const { signIn } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    setBusy(true);
    try {
      await signIn(email.trim(), password);
    } catch (err) {
      setError(err.message || "Unable to sign in. Check your details and try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="login-page">
      <section className="login-panel">
        <div className="brand-mark"><GraduationCap size={30} /></div>
        <p className="eyebrow">ST. PETERS NGONYI</p>
        <h1>School Management Portal</h1>
        <p className="muted">A secure workspace for school administrators, staff and students.</p>

        {!isSupabaseConfigured && (
          <div className="setup-warning">
            Setup required: add your Supabase project URL and anon/publishable key to the <code>.env</code> file.
          </div>
        )}

        <form onSubmit={handleSubmit}>
          <label htmlFor="email">Email address</label>
          <input id="email" type="email" autoComplete="username" required
            value={email} onChange={e => setEmail(e.target.value)} placeholder="name@school.com" />
          <label htmlFor="password">Password</label>
          <input id="password" type="password" autoComplete="current-password" required
            value={password} onChange={e => setPassword(e.target.value)} placeholder="Enter your password" />
          {error && <div className="error-message">{error}</div>}
          <button className="primary-button" type="submit" disabled={busy || !isSupabaseConfigured}>
            <LockKeyhole size={17} /> {busy ? "Signing in…" : "Sign in securely"}
          </button>
        </form>
        <p className="login-foot">Authorised users only · Your access is controlled by your school role.</p>
      </section>
      <aside className="login-aside">
        <div>
          <span className="aside-tag">ONE SCHOOL · ONE SYSTEM</span>
          <h2>Everything your school needs, in one place.</h2>
          <p>Student records, finance, academics, boarding, welfare and school administration.</p>
        </div>
        <div className="aside-bottom">St. Peters Ngonyi Senior Hybrid School</div>
      </aside>
    </main>
  );
}