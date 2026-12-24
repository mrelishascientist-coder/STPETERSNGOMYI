import { useEffect, useState } from "react";
import { supabase } from "../lib/supabase";
import { SCHOOL_NAME } from "../lib/print";

const date = v => new Date(v).toLocaleDateString("en-GB", { dateStyle: "long" });

// Public page opened by the QR code on a transcript or finance document.
// It shows only what the school recorded when the document was printed.
export default function Verify({ code }) {
  const finance = code.toUpperCase().startsWith("FD-");
  const [state, setState] = useState({ loading: true });

  useEffect(() => {
    (async () => {
      const { data, error } = await supabase.rpc(finance ? "verify_document" : "verify_transcript", { p_ref: code });
      setState({ loading: false, error: error?.message, record: data?.[0] });
    })();
  }, [code, finance]);

  const r = state.record;
  return (
    <div className="screen-center">
      <div className="notice-card" style={{ maxWidth: 480 }}>
        <p className="eyebrow">{SCHOOL_NAME}</p>
        <h2>{finance ? "Document verification" : "Transcript verification"}</h2>
        <p className="muted">Reference {code}</p>
        {state.loading && <p>Checking the school records…</p>}
        {state.error && <p role="alert">The record could not be checked right now. Please try again.</p>}
        {!state.loading && !state.error && !r && <p role="alert"><strong>Not found.</strong> This reference is not in the school records. Treat the document as invalid.</p>}

        {r && finance && <>
          <p><strong>{r.official ? "Official document confirmed." : "Account holder copy only. This is not an official document."}</strong></p>
          <p>Document: {r.title}<br />
            {r.student_name && <>Student: {r.student_name} ({r.admission_number})<br /></>}
            Records listed: {r.records}<br />Issued: {date(r.issued_at)}{r.issued_by_name ? ` by ${r.issued_by_name}` : ""}<br />
            Checksum: {r.checksum?.slice(0, 16).toUpperCase()}</p>
          {Array.isArray(r.summary) && r.summary.length > 0 && <table style={{ width: "100%", fontSize: 14 }}><tbody>
            {r.summary.map(([label, value]) => <tr key={label}><td>{label}</td><td style={{ textAlign: "right" }}><strong>{value}</strong></td></tr>)}</tbody></table>}
          <p className="muted">The totals and checksum above must match the printed document. If any figure differs, the document has been altered.</p>
        </>}

        {r && !finance && <>
          <p><strong>{r.official ? "Official transcript confirmed." : "Provisional copy only. This is not an official document."}</strong></p>
          <p>Student: {r.student_name}<br />Admission number: {r.admission_number}<br />Academic year: {r.academic_year}<br />
            Overall: {r.overall ?? "—"}% (grade {r.grade})<br />Issued: {date(r.issued_at)}</p>
          <p className="muted">Compare these details with the printed document.</p>
        </>}
      </div>
    </div>
  );
}
