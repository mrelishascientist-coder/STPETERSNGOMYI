import { useState } from "react";
import { KeyRound } from "lucide-react";
import { useAuth } from "../auth/AuthContext";
import { supabase, isSupabaseConfigured } from "../lib/supabase";

// Opened at /?reset=1. Without a signed-in session it emails a reset link;
// arriving from that link, it lets the user choose a new password.
export default function ResetPassword() {
  const { session, loading, signOut } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);
  const [done, setDone] = useState(false);

  // Supabase puts the reason in the address when a link is expired or already used.
  const linkError = new URLSearchParams(window.location.hash.slice(1)).get("error_description");

  async function run(action) {
    setError("");
    setBusy(true);
    try {
      const { error: problem } = await action();
      if (problem) throw problem;
      return true;
    } catch (err) {
      setError(err.message || "Something went wrong. Please try again.");
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function sendLink(event) {
    event.preventDefault();
    const ok = await run(() => supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: `${window.location.origin}/?reset=1`
    }));
    if (ok) setSent(true);
  }

  async function savePassword(event) {
    event.preventDefault();
    if (password.length < 8) return setError("Use at least 8 characters.");
    if (password !== confirm) return setError("The two passwords do not match.");
    if (await run(() => supabase.auth.updateUser({ password }))) setDone(true);
  }

  async function finish() {
    try {
      if (session) await signOut();
    } finally {
      window.location.assign("/");
    }
  }

  if (loading) return <div className="screen-center">Checking your reset link…</div>;

  return (
    <main className="login-page">
      <section className="login-panel">
        <div className="brand-mark"><KeyRound size={30} /></div>
        <p className="eyebrow">ST. PETERS NGONYI</p>
        <h1>{session ? "Choose a new password" : "Reset your password"}</h1>

        {done ? (
          <p>Your password has been changed. Sign in with the new one.</p>
        ) : session ? (
          <form onSubmit={savePassword}>
            <label htmlFor="new-password">New password</label>
            <input id="new-password" type="password" autoComplete="new-password" required
              value={password} onChange={e => setPassword(e.target.value)} />
            <label htmlFor="confirm-password">Repeat new password</label>
            <input id="confirm-password" type="password" autoComplete="new-password" required
              value={confirm} onChange={e => setConfirm(e.target.value)} />
            {error && <div className="error-message">{error}</div>}
            <button className="primary-button" type="submit" disabled={busy}>
              {busy ? "Saving…" : "Save new password"}
            </button>
          </form>
        ) : sent ? (
          <p>If that email has an account, a reset link is on its way. Check your inbox and spam folder.</p>
        ) : (
          <form onSubmit={sendLink}>
            {linkError && <div className="error-message">{linkError}. Request a new link below.</div>}
            <label htmlFor="reset-email">Email address</label>
            <input id="reset-email" type="email" autoComplete="username" required
              value={email} onChange={e => setEmail(e.target.value)} placeholder="name@school.com" />
            {error && <div className="error-message">{error}</div>}
            <button className="primary-button" type="submit" disabled={busy || !isSupabaseConfigured}>
              {busy ? "Sending…" : "Email me a reset link"}
            </button>
          </form>
        )}

        <p><button type="button" className="refresh-button" onClick={finish}>Back to sign in</button></p>
      </section>
    </main>
  );
}
