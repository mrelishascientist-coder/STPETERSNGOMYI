import { useEffect, useState } from 'react'
import { supabase, SCHOOL_ID } from '../lib/supabase'
import { fetchAll } from '../lib/fetchAll'
import './Assignments.css'

export default function ParentAccess() {
  const [students, setStudents] = useState([])
  const [links, setLinks] = useState([])
  const [email, setEmail] = useState('')
  const [studentId, setStudentId] = useState('')
  const [msg, setMsg] = useState('')

  async function load() {
    const [s, l] = await Promise.all([
      fetchAll(() => supabase.from('students').select('id, full_name, admission_number').eq('school_id', SCHOOL_ID).order('full_name')),
      supabase.from('parent_links').select('*').eq('school_id', SCHOOL_ID).order('email'),
    ])
    if (s.error || l.error) return setMsg((s.error || l.error).message)
    setStudents(s.data); setLinks(l.data)
  }
  useEffect(() => { load() }, [])

  async function add(e) {
    e.preventDefault()
    const { error } = await supabase.rpc('link_parent', { p_email: email, p_student: studentId })
    setMsg(error ? error.message : 'Parent linked.')
    if (!error) { setStudentId(''); load() }
  }

  async function remove(l) {
    if (!window.confirm(`Remove ${l.email}’s access to this learner?`)) return
    const { error } = await supabase.from('parent_links').delete().eq('user_id', l.user_id).eq('student_id', l.student_id)
    if (error) return setMsg(error.message)
    load()
  }

  const name = (id) => students.find((s) => s.id === id)?.full_name || ''

  return (
    <div className="hub">
      <header>
        <h1>Parent access</h1>
        <p>Link a parent’s account to their child. Check the email with the parent first.</p>
      </header>
      {msg && <p className="hub-msg" role="status">{msg}</p>}
      <form onSubmit={add} className="hub-card">
        <label>Parent’s email<input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></label>
        <label>Learner<select required value={studentId} onChange={(e) => setStudentId(e.target.value)}>
          <option value="">Choose a learner</option>
          {students.map((s) => <option key={s.id} value={s.id}>{s.full_name} ({s.admission_number})</option>)}
        </select></label>
        <button className="wide primary">Link parent</button>
      </form>
      <div className="hub-card">
        {!links.length && <p>No parents linked yet.</p>}
        {links.map((l) => (
          <p key={l.user_id + l.student_id} style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
            <span>{l.email}: {name(l.student_id)}</span>
            <button type="button" onClick={() => remove(l)}>Remove</button>
          </p>
        ))}
      </div>
    </div>
  )
}
