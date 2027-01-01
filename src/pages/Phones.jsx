import { useEffect, useState } from 'react'
import { supabase, SCHOOL_ID } from '../lib/supabase'
import { useAuth } from '../auth/AuthContext'
import { printDocument } from '../lib/document'
import './Assignments.css'

const when = (t) => t ? new Date(t).toLocaleString('en-KE', { timeZone: 'Africa/Nairobi', dateStyle: 'medium', timeStyle: 'short' }) : ''

export default function Phones() {
  const { role, student } = useAuth()
  const isStaff = role !== 'student'
  const [logs, setLogs] = useState([])
  const [students, setStudents] = useState([])
  const [form, setForm] = useState({ student_id: '', phone_label: '', purpose: 'SBA project' })
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)

  async function load() {
    let q = supabase.from('phone_logs').select('*').eq('school_id', SCHOOL_ID).order('given_at', { ascending: false })
    if (!isStaff) q = q.eq('student_id', student?.id)
    const { data, error } = await q
    if (error) setMsg(error.message); else setLogs(data)
  }

  useEffect(() => {
    load()
    const timer = setInterval(load, 15000) // picks up confirmations without reloading
    if (isStaff) supabase.from('students').select('id, full_name, admission_number').eq('school_id', SCHOOL_ID).order('full_name')
      .then(({ data }) => setStudents(data || []))
    return () => clearInterval(timer)
  }, [isStaff, student?.id])

  const who = (id) => (isStaff ? students.find((s) => s.id === id) : student) || {}

  async function run(request, done) {
    setBusy(true); setMsg('')
    const { error } = await request
    setBusy(false)
    if (error) setMsg(error.code === '23505' ? 'That phone or student already has an open record. Mark it returned first.' : error.message)
    else { setMsg(done); load() }
    return !error
  }

  async function give(e) {
    e.preventDefault()
    const ok = await run(supabase.from('phone_logs').insert({ ...form, phone_label: form.phone_label.trim().toUpperCase(), school_id: SCHOOL_ID }), 'Phone given. Waiting for the student to confirm.')
    if (ok) setForm({ ...form, student_id: '', phone_label: '' })
  }

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value })
  const status = (l) => l.returned_at ? 'Returned' : l.received_at ? 'With student' : 'Waiting for confirmation'

  const print = () => printDocument({
    title: 'Phone register',
    head: ['Student', 'Adm. no.', 'Phone', 'Given', 'Confirmed', 'Returned'],
    rows: logs.map((l) => [who(l.student_id).full_name, who(l.student_id).admission_number, l.phone_label, when(l.given_at), when(l.received_at), when(l.returned_at)]),
    signers: ['Teacher in charge', 'Principal'],
  })

  return (
    <div className="hub">
      <header>
        <h1>Phone register</h1>
        <p>{isStaff ? 'Record each phone you give out and when it comes back.' : 'Confirm a phone once it is in your hands.'}</p>
      </header>
      {msg && <p className="hub-msg" role="status">{msg}</p>}
      {isStaff && (
        <form onSubmit={give} className="hub-card">
          <h2>Give a phone</h2>
          <label>Student<select required value={form.student_id} onChange={set('student_id')}><option value="">Choose a student</option>{students.map((s) => <option key={s.id} value={s.id}>{s.full_name} ({s.admission_number})</option>)}</select></label>
          <label>Phone number or tag<input required value={form.phone_label} onChange={set('phone_label')} placeholder="e.g. PHONE 04" /></label>
          <label>Purpose<input value={form.purpose} onChange={set('purpose')} /></label>
          <button className="wide primary" disabled={busy}>Phone given</button>
        </form>
      )}
      {isStaff && <nav><button type="button" disabled={!logs.length} onClick={print}>Print register</button></nav>}
      {!logs.length && <p className="hub-card">No phone records yet.</p>}
      {logs.map((l) => (
        <article key={l.id} className="hub-card">
          <h3>{l.phone_label}: {status(l)}</h3>
          {isStaff && <p>{who(l.student_id).full_name} ({who(l.student_id).admission_number})</p>}
          <small>
            Given {when(l.given_at)}{l.purpose && ` for ${l.purpose}`}
            {l.received_at && `. Confirmed ${when(l.received_at)}`}
            {l.returned_at && `. Returned ${when(l.returned_at)}`}
          </small>
          {!l.returned_at && (isStaff
            ? <button type="button" disabled={busy} onClick={() => run(supabase.from('phone_logs').update({ returned_at: new Date().toISOString() }).eq('id', l.id), 'Phone marked returned.')}>Phone returned</button>
            : !l.received_at && <button type="button" className="primary" disabled={busy} onClick={() => run(supabase.rpc('confirm_phone_received', { log_id: l.id }), 'Receipt confirmed.')}>I have received it</button>)}
        </article>
      ))}
    </div>
  )
}
