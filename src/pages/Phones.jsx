import { useEffect, useState } from 'react'
import { supabase, SCHOOL_ID } from '../lib/supabase'
import { useAuth } from '../auth/AuthContext'
import { printDocument } from '../lib/document'
import './Assignments.css'

// Extra styling for the phone register only.
const REGISTER_CSS = `@page{size:A4 landscape;margin:12mm}
body{font-family:Arial,Helvetica,sans-serif;font-size:11px;-webkit-print-color-adjust:exact;print-color-adjust:exact}
table{margin:10px 0}th,td{border-color:#b8c4d6;padding:7px 8px;vertical-align:middle}
thead th{background:#123a6b;color:#fff;border-color:#123a6b}
tbody tr:nth-child(even) td{background:#f1f5fa}
thead th:first-child{width:24px}thead th:last-child{width:90px}`

const when = (t) => t ? new Date(t).toLocaleString('en-KE', { timeZone: 'Africa/Nairobi', dateStyle: 'medium', timeStyle: 'short' }) : ''

export default function Phones() {
  const { role, student, profile } = useAuth()
  const isStaff = role !== 'student'
  const [logs, setLogs] = useState([])
  const [students, setStudents] = useState([])
  const [form, setForm] = useState({ student_id: '', phone_label: '', purpose: 'SBA project', student_email: '' })
  const [msg, setMsg] = useState('')
  const [classes, setClasses] = useState([])
  const [classId, setClassId] = useState('')
  const [busy, setBusy] = useState(false)
  const [teachers, setTeachers] = useState([])
  const [chosen, setChosen] = useState('')
  const teacher = chosen || profile?.full_name || ''
  const teacherNames = [...new Set([profile?.full_name, ...teachers].filter(Boolean))]

  async function load() {
    let q = supabase.from('phone_logs').select('*').eq('school_id', SCHOOL_ID).order('given_at', { ascending: false })
    if (!isStaff) q = q.eq('student_id', student?.id)
    const { data, error } = await q
    if (error) setMsg(error.message); else setLogs(data)
  }

  useEffect(() => {
    load()
    const timer = setInterval(load, 15000) // picks up confirmations without reloading
    if (isStaff) supabase.from('students').select('id, full_name, admission_number, class_id').eq('school_id', SCHOOL_ID).order('full_name')
      .then(({ data }) => setStudents(data || []))
    if (isStaff) supabase.from('classes').select('id, class_name, stream').eq('school_id', SCHOOL_ID).order('class_name')
      .then(({ data }) => setClasses(data || []))
    if (isStaff) supabase.from('academic_teachers').select('full_name').eq('school_id', SCHOOL_ID).order('full_name')
      .then(({ data }) => setTeachers((data || []).map((t) => t.full_name)))
    return () => clearInterval(timer)
  }, [isStaff, student?.id])

  const who = (id) => (isStaff ? students.find((s) => s.id === id) : student) || {}

  const classOf = (id) => {
    const c = classes.find((x) => x.id === who(id).class_id)
    return c ? `${c.class_name} ${c.stream || ''}`.trim() : ''
  }
  const inClass = (id) => !classId || who(id).class_id === classId
  const shown = logs.filter((l) => inClass(l.student_id))

  async function run(request, done) {
    setBusy(true); setMsg('')
    const { error } = await request
    setBusy(false)
    if (error) setMsg(error.code === '23505' ? 'That phone or student already has an open record. Mark it returned first.' : error.message)
    else { setMsg(done); load() }
    return !error
  }

  const day = (t) => new Date(t).toLocaleDateString('en-CA', { timeZone: 'Africa/Nairobi' })
  const takenToday = (id) => logs.filter((l) => l.student_id === id && day(l.given_at) === day(Date.now())).length
  const isLatest = (log) => logs.find((l) => l.student_id === log.student_id)?.id === log.id // logs are newest first

  // Fills in the email used last time for this student.
  const pickStudent = (e) => setForm({ ...form, student_id: e.target.value, student_email: logs.find((l) => l.student_id === e.target.value && l.student_email)?.student_email || '' })

  const takeAgain = (l) => run(supabase.from('phone_logs').insert({ student_id: l.student_id, phone_label: l.phone_label, purpose: l.purpose, student_email: l.student_email, school_id: SCHOOL_ID, teacher_name: teacher }), 'Phone taken again. Waiting for the student to confirm.')

  async function give(e) {
    e.preventDefault()
    const ok = await run(supabase.from('phone_logs').insert({ ...form, student_email: form.student_email.trim() || null, phone_label: form.phone_label.trim().toUpperCase(), school_id: SCHOOL_ID, teacher_name: teacher }), 'Phone given. Waiting for the student to confirm.')
    if (ok) setForm({ ...form, student_id: '', phone_label: '', student_email: '' })
  }

  async function confirm(log) {
    if (!await run(supabase.rpc('confirm_phone_received', { log_id: log.id }), 'Receipt confirmed.')) return
    const { data } = await supabase.auth.getSession()
    const sent = await fetch('/api/phones/receipt', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${data.session?.access_token}` },
      body: JSON.stringify({ id: log.id })
    }).then(async (r) => r.ok ? '' : (await r.json().catch(() => null))?.reason || `Server error ${r.status}`)
      .catch(() => 'No internet connection')
    setMsg(sent ? `Receipt confirmed, but the email copy could not be sent. ${sent}` : 'Receipt confirmed. A copy has been emailed.')
  }

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value })
  const status = (l) => l.returned_at ? 'Submitted' : l.received_at ? 'With student' : 'Waiting for confirmation'

  const print = () => printDocument({
    title: 'Phone register',
    css: REGISTER_CSS,
    details: [
      ['Class', classes.filter((c) => c.id === classId).map((c) => `${c.class_name} ${c.stream || ''}`.trim())[0] || 'All classes'],
      ['Records', `${shown.length} in total, ${shown.filter((l) => !l.returned_at).length} not yet submitted`],
    ],
    head: ['#', 'Student', 'Adm. no.', 'Class', 'Phone', 'Given', 'Confirmed', 'Submitted', 'Student sign'],
    rows: shown.map((l, i) => [i + 1, who(l.student_id).full_name, who(l.student_id).admission_number, classOf(l.student_id), l.phone_label, when(l.given_at), when(l.received_at) || 'Not confirmed', when(l.returned_at) || 'Not submitted', '']),
    signers: [`Teacher in charge: ${teacher}`, 'Principal'],
  })

  return (
    <div className="hub">
      <header>
        <h1>Phone register</h1>
        <p>{isStaff ? 'Record each phone you give out and when it is submitted.' : 'Confirm a phone once it is in your hands.'}</p>
      </header>
      {msg && <p className="hub-msg" role="status">{msg}</p>}
      {isStaff && (
        <form onSubmit={give} className="hub-card">
          <h2>Give a phone</h2>
          <label>Class<select value={classId} onChange={(e) => { setClassId(e.target.value); setForm({ ...form, student_id: '', student_email: '' }) }}><option value="">All classes</option>{classes.map((c) => <option key={c.id} value={c.id}>{c.class_name} {c.stream || ''}</option>)}</select></label>
          <label>Student<select required value={form.student_id} onChange={pickStudent}><option value="">Choose a student</option>{students.filter((s) => inClass(s.id)).map((s) => <option key={s.id} value={s.id}>{s.full_name} ({s.admission_number})</option>)}</select></label>
          <label>Email for the copy<input type="email" value={form.student_email} onChange={set('student_email')} placeholder="Leave blank to use the login email" /></label>
          <label>Phone number or tag<input required value={form.phone_label} onChange={set('phone_label')} placeholder="e.g. PHONE 04" /></label>
          <label>Purpose<input value={form.purpose} onChange={set('purpose')} /></label>
          <label>Teacher in charge<select value={teacher} onChange={(e) => setChosen(e.target.value)}>{teacherNames.map((n) => <option key={n}>{n}</option>)}</select></label>
          <button className="wide primary" disabled={busy}>Phone given</button>
        </form>
      )}
      {isStaff && <nav><button type="button" disabled={!shown.length} onClick={print}>Print register</button></nav>}
      {!shown.length && <p className="hub-card">No phone records yet.</p>}
      {shown.map((l) => (
        <article key={l.id} className="hub-card">
          <h3>{l.phone_label}: {status(l)}</h3>
          {isStaff && <p>{who(l.student_id).full_name} ({who(l.student_id).admission_number}) {classOf(l.student_id)}</p>}
          <small>
            Given {when(l.given_at)}{l.purpose && ` for ${l.purpose}`}
            {l.received_at && `. Confirmed ${when(l.received_at)}`}
            {l.returned_at && `. Submitted ${when(l.returned_at)}`}
          </small>
          {isLatest(l) && takenToday(l.student_id) > 0 && <p>Taken {takenToday(l.student_id)} {takenToday(l.student_id) === 1 ? 'time' : 'times'} today</p>}
          {isStaff && l.returned_at && isLatest(l) && <button type="button" className="primary" disabled={busy} onClick={() => takeAgain(l)}>Phone taken again</button>}
          {!l.returned_at && (isStaff
            ? <button type="button" disabled={busy} onClick={() => run(supabase.from('phone_logs').update({ returned_at: new Date().toISOString() }).eq('id', l.id), 'Phone submitted.')}>Phone submitted</button>
            : !l.received_at && <button type="button" className="primary" disabled={busy} onClick={() => confirm(l)}>I have received it</button>)}
        </article>
      ))}
    </div>
  )
}
