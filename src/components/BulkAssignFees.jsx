import { useState } from "react";
import { supabase, SCHOOL_ID } from "../lib/supabase";

export default function BulkAssignFees({ classes, onDone }) {
  const [classId, setClassId] = useState("");
  const [category, setCategory] = useState("continuing");
  const [preview, setPreview] = useState(null);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function run(dryRun) {
    setBusy(true);
    setMessage("");

    const { data, error } = await supabase.rpc("assign_current_fees", {
      p_school_id: SCHOOL_ID,
      p_category: category,
      p_class_id: classId || null,
      p_dry_run: dryRun
    });

    setBusy(false);

    if (error) {
      setMessage(error.message);
      return;
    }
    if (dryRun) {
      setPreview(data);
      return;
    }

    setPreview(null);
    setMessage(`Fees assigned to ${data.count} student(s).`);
    await onDone();
  }

  const change = setter => event => {
    setter(event.target.value);
    setPreview(null);
    setMessage("");
  };

  return (
    <div style={{ border: "1px solid #e2e8f0", borderRadius: 12, padding: 16, marginBottom: 16, background: "#fff" }}>
      <h3 style={{ marginTop: 0 }}>Assign this term's fees to many students</h3>

      <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
        <select value={classId} onChange={change(setClassId)} disabled={busy} style={{ padding: 10 }}>
          <option value="">All classes</option>
          {classes.map(c => (
            <option key={c.id} value={c.id}>
              {c.class_name}{c.stream ? ` - ${c.stream}` : ""}
            </option>
          ))}
        </select>

        <select value={category} onChange={change(setCategory)} disabled={busy} style={{ padding: 10 }}>
          <option value="continuing">Continuing students</option>
          <option value="new">New students</option>
        </select>

        <button type="button" onClick={() => run(true)} disabled={busy}>
          {busy ? "Please wait..." : "Preview"}
        </button>
      </div>

      {preview && (
        <div style={{ marginTop: 12 }}>
          <p>
            <strong>{preview.count}</strong> student(s) will be charged a total of{" "}
            <strong>KSh {Number(preview.total).toLocaleString("en-KE")}</strong>.{" "}
            {preview.already} already have fees for this term.
          </p>

          {preview.skipped.length > 0 && (
            <details open>
              <summary>{preview.skipped.length} cannot be assigned</summary>
              <ul style={{ maxHeight: 180, overflowY: "auto" }}>
                {preview.skipped.map((s, i) => (
                  <li key={i}>{s.name}: {s.reason}</li>
                ))}
              </ul>
            </details>
          )}

          {preview.count > 0 && (
            <button type="button" onClick={() => run(false)} disabled={busy}>
              Confirm and assign
            </button>
          )}
        </div>
      )}

      {message && <p role="status">{message}</p>}
    </div>
  );
}
