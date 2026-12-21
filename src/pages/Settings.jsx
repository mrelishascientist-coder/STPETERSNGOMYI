import { useState } from "react";
import { supabase } from "../lib/supabase";
import { useAuth } from "../auth/AuthContext";

export default function Settings() {
  const { profile, session } = useAuth();
  const [details, setDetails] = useState({ full_name: profile?.full_name || "", phone: profile?.phone || "" });
  const [passwords, setPasswords] = useState({ next: "", again: "" });
  const [status, setStatus] = useState({ error: "", message: "" });
  const [busy, setBusy] = useState(false);

  async function run(event, action) {
    event.preventDefault();
    setBusy(true); setStatus({ error: "", message: "" });
    try { setStatus({ error: "", message: await action() }); }
    catch (e) { setStatus({ error: e.message, message: "" }); }
    setBusy(false);
  }

  const saveDetails = async () => {
    const { data, error } = await supabase.from("profiles")
      .update({ full_name: details.full_name.trim(), phone: details.phone.trim() })
      .eq("id", session.user.id).select("id");
    if (error) throw error;
    if (!data.length) throw new Error("Your details were not saved. The database does not allow this account to edit its profile.");
    return "Details saved. Refresh the page to see them at the top.";
  };

  const changePassword = async () => {
    if (passwords.next !== passwords.again) throw new Error("The two passwords do not match.");
    const { error } = await supabase.auth.updateUser({ password: passwords.next });
    if (error) throw error;
    setPasswords({ next: "", again: "" });
    return "Password changed.";
  };

  const detail = (key, label, props) => <label className="field">{label}
    <input value={details[key]} onChange={e => setDetails({ ...details, [key]: e.target.value })} {...props} /></label>;
  const password = (key, label) => <label className="field">{label}
    <input type="password" required minLength={8} autoComplete="new-password" value={passwords[key]}
      onChange={e => setPasswords({ ...passwords, [key]: e.target.value })} /></label>;

  return <div className="finance-page">
    <div className="welcome-row"><div><h1>Settings</h1><p className="muted">Signed in as {session?.user?.email}</p></div></div>
    {status.error && <div className="error-message" role="alert">{status.error}</div>}
    {status.message && <div className="success-message" role="status">{status.message}</div>}

    <div className="finance-panel"><div className="panel-heading"><h2>My details</h2></div>
      <form className="deposit-form" onSubmit={e => run(e, saveDetails)}>
        {detail("full_name", "Full name", { required: true })}
        {detail("phone", "Phone number", { type: "tel" })}
        <button className="primary-button" disabled={busy}>Save details</button>
      </form></div>

    <div className="finance-panel"><div className="panel-heading"><h2>Change password</h2></div>
      <form className="deposit-form" onSubmit={e => run(e, changePassword)}>
        {password("next", "New password (at least 8 characters)")}
        {password("again", "Type it again")}
        <button className="primary-button" disabled={busy}>Change password</button>
      </form></div>
  </div>;
}
