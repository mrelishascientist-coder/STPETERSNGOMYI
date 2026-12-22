import { useEffect, useState } from "react";
import { supabase } from "../lib/supabase";
import { SCHOOL_NAME } from "../lib/print";

// Public page opened by the QR code on a transcript. It shows only what the school recorded.
export default function Verify({ code }) {
  const [state, setState] = useState({ loading: true });

  useEffect(() => {
    (async () => {
      const { data, error } = await supabase.rpc("verify_transcript", { p_ref: code });
      setState({ loading: false, error: error?.message, record: data?.[0] });
    })();
  }, [code]);

  const r = state.record;
  return (
    <div className="screen-center">
      <div className="notice-card" style={{ maxWidth: 460 }}>
        <p className="eyebrow">{SCHOOL_NAME}</p>
        <h2>Transcript verification</h2>
        <p className="muted">Reference {code}</p>
        {state.loading && <p>Checking the school records…</p>}
        {state.error && <p role="alert">The record could not be checked right now. Please try again.</p>}
        {!state.loading && !state.error && !r && <p role="alert"><strong>Not found.</strong> This reference is not in the school records. Treat the document as invalid.</p>}
        {r && <>
          <p><strong>{r.official ? "Official transcript confirmed." : "Provisional copy only. This is not an official document."}</strong></p>
          <p>Student: {r.student_name}<br />Admission number: {r.admission_number}<br />Academic year: {r.academic_year}<br />
            Overall: {r.overall ?? "—"}% (grade {r.grade})<br />Issued: {new Date(r.issued_at).toLocaleDateString("en-GB", { dateStyle: "long" })}</p>
          <p className="muted">Compare these details with the printed document.</p>
        </>}
      </div>
    </div>
  );
}
