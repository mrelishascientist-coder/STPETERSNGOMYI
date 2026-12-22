import { useEffect, useState } from "react";
import { useAuth } from "../auth/AuthContext";
import { Plus, Save, Printer, Trash2 } from "lucide-react";
import { supabase, SCHOOL_ID } from "../lib/supabase";
import { gradeFor } from "../lib/grading";
import { printTranscripts } from "./transcript";

// How a subject's overall mark is made up. Change this one number to match school policy.
export const CAT_WEIGHT = 0.3; // CATs count 30%, the end-of-term exam 70%

const field = "w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100";
const primary = "inline-flex items-center justify-center gap-2 rounded-xl bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-50";
const panel = "space-y-4 rounded-2xl border bg-white p-5 shadow-sm";
const th = "p-3";
const terms = ["Term 1", "Term 2", "Term 3", "Semester 1", "Semester 2"];

const pct = (score, max) => (Number(max) ? (Number(score) / Number(max)) * 100 : null);
const mean = list => (list.length ? list.reduce((a, b) => a + b, 0) / list.length : null);
const show = v => (v === null || v === undefined ? "—" : v.toFixed(1));
const subjectName = (data, id) => data.subjects.find(s => s.id === id)?.name || "Subject";
const curriculumOf = (data, classId) => data.classes.find(c => c.id === classId)?.curriculum;

function Label({ text, children }) {
  return <label className="block space-y-1.5"><span className="text-xs font-semibold uppercase tracking-wide text-slate-500">{text}</span>{children}</label>;
}

// ---------- Staff: create CATs, enter marks, see class and individual performance ----------
export function CatsManager({ data, isAdmin, notify, reload }) {
  const [form, setForm] = useState({ year: new Date().getFullYear(), max_marks: 30 });
  const [catId, setCatId] = useState("");
  const [scores, setScores] = useState({});
  const [busy, setBusy] = useState(false);
  const set = (k, v) => setForm(f => ({ ...f, [k]: v }));

  const cat = data.cats.find(c => c.id === catId);
  const roster = cat ? data.students.filter(s => s.class_id === cat.class_id && s.status !== "inactive") : [];
  const catMarks = cat ? data.cat_marks.filter(m => m.cat_id === cat.id) : [];
  const percents = catMarks.map(m => pct(m.score, cat.max_marks));
  const className = id => data.classes.find(c => c.id === id)?.class_name || "";

  function choose(id) {
    setCatId(id);
    const start = {};
    data.cat_marks.filter(m => m.cat_id === id).forEach(m => { start[m.student_id] = String(m.score); });
    setScores(start);
  }

  async function run(request, done) {
    setBusy(true);
    const { error } = await request;
    setBusy(false);
    if (error) return notify(error.message);
    done?.();
    await reload();
  }

  const create = () => {
    if (!form.name || !form.class_id || !form.subject_id || !form.term) return notify("Fill in the name, class, subject and term.");
    run(supabase.from("cats").insert({ school_id: SCHOOL_ID, name: form.name.trim(), class_id: form.class_id,
      subject_id: form.subject_id, term: form.term, year: Number(form.year), max_marks: Number(form.max_marks) || 30 }),
      () => { setForm({ year: form.year, max_marks: form.max_marks }); notify("CAT created."); });
  };

  const saveMarks = () => {
    const rows = [];
    for (const s of roster) {
      const raw = scores[s.id];
      if (raw === undefined || raw === "") continue;
      const score = Number(raw);
      if (!Number.isFinite(score) || score < 0 || score > Number(cat.max_marks)) return notify(`${s.full_name}: enter a mark from 0 to ${cat.max_marks}.`);
      rows.push({ school_id: SCHOOL_ID, cat_id: cat.id, student_id: s.id, score });
    }
    if (!rows.length) return notify("No marks entered.");
    run(supabase.from("cat_marks").upsert(rows, { onConflict: "cat_id,student_id" }), () => notify(`${rows.length} marks saved.`));
  };

  const remove = c => {
    if (window.confirm(`Delete "${c.name}" and all its marks?`)) run(supabase.from("cats").delete().eq("id", c.id), () => setCatId(""));
  };

  // Each student's average across every CAT their class has taken
  const averages = cat ? roster.map(s => {
    const mine = data.cat_marks.filter(m => m.student_id === s.id).map(m => {
      const c = data.cats.find(x => x.id === m.cat_id);
      return c ? pct(m.score, c.max_marks) : null;
    }).filter(v => v !== null);
    return { student: s, count: mine.length, avg: mean(mine) };
  }).sort((a, b) => (b.avg ?? -1) - (a.avg ?? -1)) : [];

  return (
    <div className="space-y-5">
      <section className={panel}>
        <div><h2 className="text-lg font-bold">Create a CAT</h2><p className="text-sm text-slate-500">A continuous assessment test for one subject in one class.</p></div>
        <div className="grid gap-4 sm:grid-cols-3">
          <Label text="Name"><input className={field} placeholder="CAT 1" value={form.name || ""} onChange={e => set("name", e.target.value)} /></Label>
          <Label text="Class"><select className={field} value={form.class_id || ""} onChange={e => set("class_id", e.target.value)}>
            <option value="">Select class</option>{data.classes.map(c => <option key={c.id} value={c.id}>{c.class_name} {c.stream}</option>)}</select></Label>
          <Label text="Subject"><select className={field} value={form.subject_id || ""} onChange={e => set("subject_id", e.target.value)}>
            <option value="">Select subject</option>{data.subjects.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}</select></Label>
          <Label text="Term"><select className={field} value={form.term || ""} onChange={e => set("term", e.target.value)}>
            <option value="">Select term</option>{terms.map(t => <option key={t}>{t}</option>)}</select></Label>
          <Label text="Year"><input type="number" className={field} value={form.year} onChange={e => set("year", e.target.value)} /></Label>
          <Label text="Maximum marks"><input type="number" min="1" className={field} value={form.max_marks} onChange={e => set("max_marks", e.target.value)} /></Label>
        </div>
        <button className={primary} disabled={busy} onClick={create}><Plus size={16} /> Create CAT</button>
      </section>

      <section className={panel}>
        <h2 className="text-lg font-bold">CATs</h2>
        {data.cats.length === 0 ? <p className="text-sm text-slate-500">No CATs created yet.</p> : (
          <div className="overflow-x-auto"><table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500"><tr>
              {["CAT", "Class", "Subject", "Term", "Out of", "Marks entered", ""].map(h => <th key={h} className={th}>{h}</th>)}</tr></thead>
            <tbody>{data.cats.map(c => <tr key={c.id} className={`border-t ${c.id === catId ? "bg-blue-50" : ""}`}>
              <td className="p-3 font-semibold">{c.name}</td><td className="p-3">{className(c.class_id)}</td><td className="p-3">{subjectName(data, c.subject_id)}</td>
              <td className="p-3">{c.term} {c.year}</td><td className="p-3">{c.max_marks}</td>
              <td className="p-3">{data.cat_marks.filter(m => m.cat_id === c.id).length}</td>
              <td className="p-3"><div className="flex gap-2">
                <button className="text-blue-700 font-semibold" onClick={() => choose(c.id)}>Open</button>
                {isAdmin && <button className="text-red-600" onClick={() => remove(c)} aria-label="Delete CAT"><Trash2 size={16} /></button>}
              </div></td></tr>)}</tbody></table></div>)}
      </section>

      {cat && <>
        <section className={panel}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div><h2 className="text-lg font-bold">{cat.name}: {subjectName(data, cat.subject_id)}, {className(cat.class_id)}</h2>
              <p className="text-sm text-slate-500">Enter each mark out of {cat.max_marks}. Leave a box empty if the student did not sit it.</p></div>
            <button className={primary} disabled={busy} onClick={saveMarks}><Save size={16} /> Save marks</button>
          </div>
          {roster.length === 0 ? <p className="text-sm text-slate-500">No active students are registered in this class.</p> : (
            <div className="overflow-x-auto"><table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500"><tr><th className={th}>Admission no.</th><th className={th}>Student</th><th className={th}>Mark</th></tr></thead>
              <tbody>{roster.map(s => <tr key={s.id} className="border-t"><td className="p-3">{s.admission_number}</td><td className="p-3 font-semibold">{s.full_name}</td>
                <td className="p-3"><input type="number" min="0" max={cat.max_marks} className={`${field} max-w-[7rem]`} value={scores[s.id] ?? ""} onChange={e => setScores(v => ({ ...v, [s.id]: e.target.value }))} /></td></tr>)}</tbody></table></div>)}
        </section>

        <section className={panel}>
          <h2 className="text-lg font-bold">Class performance</h2>
          <div className="grid gap-3 sm:grid-cols-4">
            {[["Students marked", `${catMarks.length} of ${roster.length}`], ["Class average", `${show(mean(percents))}%`],
              ["Highest", `${show(percents.length ? Math.max(...percents) : null)}%`], ["Lowest", `${show(percents.length ? Math.min(...percents) : null)}%`]]
              .map(([l, v]) => <div key={l} className="rounded-xl bg-slate-50 p-4"><p className="text-xs text-slate-500">{l}</p><p className="text-xl font-bold">{v}</p></div>)}
          </div>
          <h3 className="pt-3 font-bold">Individual averages across all CATs</h3>
          <div className="overflow-x-auto"><table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500"><tr><th className={th}>Student</th><th className={th}>CATs taken</th><th className={th}>Average %</th><th className={th}>Grade</th></tr></thead>
            <tbody>{averages.map(r => <tr key={r.student.id} className="border-t"><td className="p-3 font-semibold">{r.student.full_name}</td><td className="p-3">{r.count}</td>
              <td className="p-3">{show(r.avg)}</td><td className="p-3">{gradeFor(r.avg, curriculumOf(data, cat.class_id))}</td></tr>)}</tbody></table></div>
        </section>
      </>}
    </div>
  );
}

// ---------- Student: own CAT results ----------
export function StudentCats({ data }) {
  const student = data.students[0];
  const rows = data.cat_marks.filter(m => m.student_id === student?.id).map(m => ({ m, cat: data.cats.find(c => c.id === m.cat_id) })).filter(r => r.cat);
  const average = mean(rows.map(r => pct(r.m.score, r.cat.max_marks)));
  return (
    <section className={panel}>
      <div><h2 className="text-lg font-bold">My CAT results</h2><p className="text-sm text-slate-500">Average {show(average)}%, grade {gradeFor(average, curriculumOf(data, student?.class_id))}</p></div>
      {rows.length === 0 ? <p className="text-sm text-slate-500">No CAT results yet.</p> : (
        <div className="overflow-x-auto"><table className="w-full text-left text-sm">
          <thead className="bg-slate-50 text-xs uppercase text-slate-500"><tr>{["CAT", "Subject", "Term", "Score", "Percent"].map(h => <th key={h} className={th}>{h}</th>)}</tr></thead>
          <tbody>{rows.map(({ m, cat }) => <tr key={m.id} className="border-t"><td className="p-3 font-semibold">{cat.name}</td><td className="p-3">{subjectName(data, cat.subject_id)}</td>
            <td className="p-3">{cat.term} {cat.year}</td><td className="p-3">{m.score} / {cat.max_marks}</td><td className="p-3">{show(pct(m.score, cat.max_marks))}%</td></tr>)}</tbody></table></div>)}
    </section>
  );
}
// ---------- Examination-specific transcript release system ----------
export function Transcript({ data, isStudent }) {
  const auth = useAuth();

  const [releases, setReleases] = useState([]);
  const [loadingReleases, setLoadingReleases] = useState(true);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");

  const [examId, setExamId] = useState("");
  const [classId, setClassId] = useState("");
  const [studentId, setStudentId] = useState("");

  const [studentRows, setStudentRows] = useState([]);
  const [studentLoading, setStudentLoading] = useState(false);

  const [preparedBy, setPreparedBy] = useState(
    auth?.profile?.full_name || ""
  );

  const officer = preparedBy || auth?.profile?.full_name || "";

  const selectedExam = data.exams.find(e => e.id === examId);
  const selectedClass = data.classes.find(c => c.id === classId);

  const selectedRelease = releases.find(
    r => r.exam_id === examId && r.class_id === classId
  );

  const isReleased = Boolean(selectedRelease?.is_released);

  const className = c =>
    c ? `${c.class_name} ${c.stream || ""}`.trim() : "";

  const newRef = () => {
    const stamp = new Date().toISOString().replace(/\D/g, "").slice(0, 14);
    return `SPN-${stamp}-${crypto.randomUUID()
      .replace(/-/g, "")
      .slice(0, 10)
      .toUpperCase()}`;
  };

  // Load release records.
  async function loadReleases() {
    setLoadingReleases(true);

    const { data: rows, error } = await supabase
      .from("transcript_releases")
      .select("*")
      .eq("school_id", SCHOOL_ID);

    if (error) {
      setStatus(`Could not load transcript releases: ${error.message}`);
    } else {
      setReleases(rows || []);
    }

    setLoadingReleases(false);
  }

  useEffect(() => {
    loadReleases();
  }, []);

  // Students only see released examinations belonging to their class.
  const studentReleases = releases.filter(r => r.is_released);

  const availableStudentExams = studentReleases
    .map(r => data.exams.find(e => e.id === r.exam_id))
    .filter(Boolean);

  // Staff select an examination and class independently.
  async function changeRelease(release) {
    if (!examId || !classId) {
      setStatus("Select an examination and class first.");
      return;
    }

    const action = release ? "release" : "revoke";

    const confirmed = window.confirm(
      release
        ? `Release transcripts for ${selectedExam?.name} — ${className(selectedClass)}? Students in this class will be able to access their transcripts.`
        : `Revoke transcripts for ${selectedExam?.name} — ${className(selectedClass)}? Students will immediately lose access.`
    );

    if (!confirmed) return;

    setBusy(true);
    setStatus("");

    const payload = {
      school_id: SCHOOL_ID,
      exam_id: examId,
      class_id: classId,
      is_released: release,
      released_by: release ? auth?.user?.id || auth?.session?.user?.id : selectedRelease?.released_by || null,
      released_at: release ? new Date().toISOString() : selectedRelease?.released_at || null
    };

    const { error } = await supabase
      .from("transcript_releases")
      .upsert(payload, {
        onConflict: "school_id,exam_id,class_id"
      });

    setBusy(false);

    if (error) {
      setStatus(`Permission or database error: ${error.message}`);
      return;
    }

    setStatus(
      release
        ? "Transcripts successfully released for this class."
        : "Transcript access has been revoked for this class."
    );

    setStudentRows([]);
    await loadReleases();
  }

  // Students retrieve transcript data ONLY through the protected database function.
  async function loadStudentTranscript(id) {
    if (!id) {
      setStudentRows([]);
      return;
    }

    setStudentLoading(true);
    setStatus("");

    const { data: rows, error } = await supabase.rpc(
      "get_my_released_transcript",
      { p_exam_id: id }
    );

    setStudentLoading(false);

    if (error) {
      setStudentRows([]);
      setStatus(error.message);
      return;
    }

    setStudentRows(rows || []);
  }

  function selectStudentExam(id) {
    setExamId(id);
    loadStudentTranscript(id);
  }

  // Build a staff transcript for one examination only.
  function buildStaffTranscript(student) {
    if (!student || !selectedExam) return null;

    const examMarks = data.marks.filter(
      m => m.student_id === student.id && m.exam_id === selectedExam.id
    );

    const rows = examMarks.map(mark => {
      const subject = data.subjects.find(
        s => s.id === mark.subject_id
      );

      const catMarks = data.cat_marks
        .filter(cm => cm.student_id === student.id)
        .map(cm => {
          const cat = data.cats.find(c => c.id === cm.cat_id);

          if (
            !cat ||
            cat.class_id !== student.class_id ||
            cat.subject_id !== mark.subject_id ||
            cat.year !== selectedExam.year ||
            cat.term !== selectedExam.term
          ) return null;

          return pct(cm.score, cat.max_marks);
        })
        .filter(v => v !== null);

      const cat = mean(catMarks);
      const exam = pct(mark.score, selectedExam.max_marks);

      const overall =
        cat !== null && exam !== null
          ? cat * CAT_WEIGHT + exam * (1 - CAT_WEIGHT)
          : exam;

      return {
        name: subject?.name || "Subject",
        cat,
        exam,
        overall,
        grade: gradeFor(
          overall,
          curriculumOf(data, student.class_id)
        )
      };
    }).sort((a, b) => a.name.localeCompare(b.name));

    const overall = mean(
      rows.map(r => r.overall).filter(v => v !== null)
    );

    return {
      rows,
      overall,
      grade: gradeFor(
        overall,
        curriculumOf(data, student.class_id)
      )
    };
  }

  const staffStudent = data.students.find(s => s.id === studentId);

  const staffResult =
    !isStudent && isReleased && staffStudent
      ? buildStaffTranscript(staffStudent)
      : null;

  const studentResult = isStudent
    ? {
        rows: studentRows.map(r => {
          const overall =
            r.cat_percent !== null && r.cat_percent !== undefined &&
            r.exam_percent !== null && r.exam_percent !== undefined
              ? r.cat_percent * CAT_WEIGHT +
                r.exam_percent * (1 - CAT_WEIGHT)
              : r.exam_percent ?? r.cat_percent;

          return {
            name: r.subject_name,
            cat: r.cat_percent,
            exam: r.exam_percent,
            overall,
            grade: gradeFor(
              overall,
              curriculumOf(data, r.class_id)
            )
          };
        }),
        overall: null,
        grade: ""
      }
    : null;

  const activeResult = isStudent ? studentResult : staffResult;

  const calculatedOverall = activeResult
    ? mean(activeResult.rows.map(r => r.overall).filter(v => v !== null))
    : null;

  const calculatedGrade = activeResult
    ? gradeFor(
        calculatedOverall,
        curriculumOf(
          data,
          isStudent ? data.students[0]?.class_id : staffStudent?.class_id
        )
      )
    : "";

  function makeSheet(student, result) {
    const cls = data.classes.find(c => c.id === student.class_id);

    return {
      ...result,
      student,
      year: selectedExam.year,
      weight: CAT_WEIGHT,
      official: !isStudent,
      className: className(cls),
      curriculum: cls?.curriculum,
      examName: selectedExam.name
    };
  }

  async function printSheets(sheets) {
    if (!sheets.length || !selectedExam) return;

    setBusy(true);
    setStatus("Preparing transcripts...");

    const rows = sheets.map(t => ({
      ref: newRef(),
      school_id: SCHOOL_ID,
      student_id: t.student.id,
      admission_number: t.student.admission_number,
      student_name: t.student.full_name,
      academic_year: selectedExam.year,
      overall: t.overall === null
        ? null
        : Number(t.overall.toFixed(1)),
      grade: t.grade,
      official: !isStudent
    }));

    const { error } = await supabase
      .from("transcript_issues")
      .insert(rows);

    setBusy(false);

    if (error) {
      setStatus(`Could not record transcript issue: ${error.message}`);
      return;
    }

    setStatus("Transcript records created successfully.");

    printTranscripts(
      sheets.map((sheet, index) => ({
        ...sheet,
        ref: rows[index].ref,
        preparedBy: isStudent ? "" : officer
      }))
    );
  }

  const printOne = () => {
    if (!activeResult || !activeResult.rows.length) return;

    const student = isStudent
      ? data.students[0]
      : staffStudent;

    if (!student) return;

    const result = {
      ...activeResult,
      overall: isStudent
        ? calculatedOverall
        : activeResult.overall,
      grade: isStudent
        ? calculatedGrade
        : activeResult.grade
    };

    printSheets([makeSheet(student, result)]);
  };

  // Students: released transcripts only.
  if (isStudent) {
    const student = data.students[0];

    return (
      <section className={panel}>
        <div>
          <h2 className="text-lg font-bold">My Transcripts</h2>
          <p className="text-sm text-slate-500">
            Official examination transcripts become available here
            after the Office of Academics releases them.
          </p>
        </div>

        {loadingReleases ? (
          <p className="text-sm text-slate-500">
            Checking transcript availability...
          </p>
        ) : availableStudentExams.length === 0 ? (
          <div className="rounded-xl border border-amber-200 bg-amber-50 p-4">
            <p className="font-semibold text-amber-800">
              No transcripts released yet.
            </p>
            <p className="mt-1 text-sm text-amber-700">
              The Office of Academics has not released a transcript
              for your class.
            </p>
          </div>
        ) : (
          <>
            <Label text="Select examination">
              <select
                className={field}
                value={examId}
                onChange={e => selectStudentExam(e.target.value)}
              >
                <option value="">Choose examination</option>
                {availableStudentExams.map(e => (
                  <option key={e.id} value={e.id}>
                    {e.name} — {e.term} {e.year}
                  </option>
                ))}
              </select>
            </Label>

            {studentLoading && (
              <p className="text-sm text-slate-500">
                Loading your secure transcript...
              </p>
            )}

            {status && (
              <p role="status" className="text-sm font-semibold text-red-600">
                {status}
              </p>
            )}

            {examId && !studentLoading && studentRows.length > 0 && (
              <>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                      <tr>
                        {["Subject", "CAT %", "Exam %", "Overall %", "Grade"].map(h => (
                          <th key={h} className={th}>{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {studentResult.rows.map(r => (
                        <tr key={r.name} className="border-t">
                          <td className="p-3 font-semibold">{r.name}</td>
                          <td className="p-3">{show(r.cat)}</td>
                          <td className="p-3">{show(r.exam)}</td>
                          <td className="p-3 font-bold">{show(r.overall)}</td>
                          <td className="p-3 font-bold">{r.grade}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <p className="text-xs text-slate-500">
                  This is your personal transcript. Your account cannot
                  retrieve another student's transcript.
                </p>

                <button
                  className={primary}
                  disabled={busy || !studentResult.rows.length}
                  onClick={printOne}
                >
                  <Printer size={16} /> Print / save PDF
                </button>
              </>
            )}

            {examId && !studentLoading && studentRows.length === 0 && !status && (
              <p className="text-sm text-slate-500">
                No examination marks are available for this transcript yet.
              </p>
            )}
          </>
        )}
      </section>
    );
  }

  // Staff: release management and official transcript printing.
  return (
    <div className="space-y-5">
      <section className={panel}>
        <div>
          <h2 className="text-lg font-bold">Transcript Release Control</h2>
          <p className="text-sm text-slate-500">
            Manage transcript availability separately for each examination
            and class.
          </p>
        </div>

        {loadingReleases ? (
          <p className="text-sm text-slate-500">Loading releases...</p>
        ) : (
          <>
            <div className="grid gap-4 sm:grid-cols-2">
              <Label text="Examination">
                <select
                  className={field}
                  value={examId}
                  onChange={e => {
                    setExamId(e.target.value);
                    setStudentId("");
                    setStatus("");
                  }}
                >
                  <option value="">Select examination</option>
                  {data.exams.map(e => (
                    <option key={e.id} value={e.id}>
                      {e.name} — {e.term} {e.year}
                    </option>
                  ))}
                </select>
              </Label>

              <Label text="Class">
                <select
                  className={field}
                  value={classId}
                  onChange={e => {
                    setClassId(e.target.value);
                    setStudentId("");
                    setStatus("");
                  }}
                >
                  <option value="">Select class</option>
                  {data.classes.map(c => (
                    <option key={c.id} value={c.id}>
                      {className(c)}
                    </option>
                  ))}
                </select>
              </Label>
            </div>

            {examId && classId && (
              <div className={`rounded-xl border p-4 ${
                isReleased
                  ? "border-green-200 bg-green-50"
                  : "border-amber-200 bg-amber-50"
              }`}>
                <p className={`font-bold ${
                  isReleased ? "text-green-800" : "text-amber-800"
                }`}>
                  {isReleased
                    ? "TRANSCRIPTS RELEASED"
                    : "TRANSCRIPTS NOT RELEASED"}
                </p>

                <p className="mt-1 text-sm text-slate-600">
                  {selectedExam?.name} — {className(selectedClass)}
                </p>

                <div className="mt-4 flex flex-wrap gap-3">
                  <button
                    className={primary}
                    disabled={busy || isReleased}
                    onClick={() => changeRelease(true)}
                  >
                    Release transcripts
                  </button>

                  <button
                    className="inline-flex items-center justify-center gap-2 rounded-xl border border-red-200 bg-white px-4 py-2.5 text-sm font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50"
                    disabled={busy || !isReleased}
                    onClick={() => changeRelease(false)}
                  >
                    Revoke release
                  </button>
                </div>
              </div>
            )}
          </>
        )}

        {status && (
          <p role="status" className="text-sm font-semibold">
            {status}
          </p>
        )}
      </section>

      <section className={panel}>
        <div>
          <h2 className="text-lg font-bold">Official Academic Transcripts</h2>
          <p className="text-sm text-slate-500">
            Only released examination/class combinations can be printed
            as official transcripts.
          </p>
        </div>

        {!examId || !classId ? (
          <p className="text-sm text-slate-500">
            Select an examination and class above.
          </p>
        ) : !isReleased ? (
          <p className="rounded-xl bg-amber-50 p-4 text-sm text-amber-800">
            Release this examination for the selected class before
            printing official transcripts.
          </p>
        ) : (
          <>
            <Label text="Prepared by / Designation">
              <input
                className={field}
                value={officer}
                onChange={e => setPreparedBy(e.target.value)}
              />
            </Label>

            <Label text="Select student">
              <select
                className={field}
                value={studentId}
                onChange={e => setStudentId(e.target.value)}
              >
                <option value="">Select student</option>
                {data.students
                  .filter(s =>
                    s.class_id === classId &&
                    s.status !== "inactive"
                  )
                  .map(s => (
                    <option key={s.id} value={s.id}>
                      {s.admission_number}: {s.full_name}
                    </option>
                  ))}
              </select>
            </Label>

            {staffResult && (
              <>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                      <tr>
                        {["Subject", "CAT %", "Exam %", "Overall %", "Grade"].map(h => (
                          <th key={h} className={th}>{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {staffResult.rows.map(r => (
                        <tr key={r.name} className="border-t">
                          <td className="p-3 font-semibold">{r.name}</td>
                          <td className="p-3">{show(r.cat)}</td>
                          <td className="p-3">{show(r.exam)}</td>
                          <td className="p-3 font-bold">{show(r.overall)}</td>
                          <td className="p-3 font-bold">{r.grade}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <p className="text-sm font-semibold">
                  Overall: {show(staffResult.overall)}%
                  {" "} (Grade {staffResult.grade})
                </p>

                <button
                  className={primary}
                  disabled={busy || !staffResult.rows.length}
                  onClick={printOne}
                >
                  <Printer size={16} /> Print official transcript
                </button>
              </>
            )}

            {studentId && !staffResult?.rows.length && (
              <p className="text-sm text-slate-500">
                No examination marks found for this student.
              </p>
            )}
          </>
        )}
      </section>
    </div>
  );
}

