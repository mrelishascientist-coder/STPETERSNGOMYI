import { useEffect, useState } from 'react'
import { supabase, SCHOOL_ID } from '../lib/supabase'
import { fetchAll } from '../lib/fetchAll'
import { checkChoice, isOffered } from '../lib/knec'
import './Assignments.css'

export default function SubjectChoice() {
  const [data, setData] = useState({ classes: [], subjects: [], students: [], choices: [] })
  const [classId, setClassId] = useState('')
  const [studentId, setStudentId] = useState('')
  const [picked, setPicked] = useState([])
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)

  async function load() {
    const results = await Promise.all([
      supabase.from('classes').select('id, class_name, stream, curriculum').eq('school_id', SCHOOL_ID).order('class_name'),
      supabase.from('subjects').select('id, name').eq('school_id', SCHOOL_ID).order('name'),
      fetchAll(() => supabase.from('students').select('id, full_name, admission_number, class_id').eq('school_id', SCHOOL_ID).eq('status', 'active').order('full_name')),
      fetchAll(() => supabase.from('student_subjects').select('student_id, subject_id').eq('school_id', SCHOOL_ID).order('student_id').order('subject_id')),
    ])
    const failed = results.find((r) => r.error)
    if (failed) return setMsg(failed.error.message)
    const [classes, subjects, students, choices] = results.map((r) => r.data || [])
    setData({ classes, subjects, students, choices })
  }
  useEffect(() => { load() }, [])

  const cls = data.classes.find((c) => c.id === classId)
  const list = data.students.filter((s) => s.class_id === classId)
  const registered = new Set(data.choices.map((c) => c.student_id))
  const problems = checkChoice(data.subjects.filter((s) => picked.includes(s.id)).map((s) => s.name), cls?.curriculum)

  const open = (id) => {
    setStudentId(id); setMsg('')
    setPicked(data.choices.filter((c) => c.student_id === id).map((c) => c.subject_id))
  }
  const toggle = (id) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]))

  async function save() {
    setBusy(true); setMsg('')
    const { error } = await supabase.rpc('set_student_subjects', { p_student: studentId, p_subjects: picked })
    setBusy(false)
    if (error) return setMsg(error.message)
    setMsg('Subjects saved.'); load()
  }

  return (
    <div className="hub">
      <header>
        <h1>Subject choice</h1>
        <p>Register each learner’s subjects using KNEC rules.</p>
      </header>
      {msg && <p className="hub-msg" role="status">{msg}</p>}
      <div className="hub-card">
        <form onSubmit={(e) => e.preventDefault()}>
          <label>Class<select value={classId} onChange={(e) => { setClassId(e.target.value); setStudentId(''); setPicked([]) }}>
            <option value="">Choose a class</option>
            {data.classes.map((c) => <option key={c.id} value={c.id}>{`${c.class_name} ${c.stream || ''}`}</option>)}
          </select></label>
          <label>Learner<select value={studentId} onChange={(e) => open(e.target.value)}>
            <option value="">Choose a learner</option>
            {list.map((s) => <option key={s.id} value={s.id}>{s.full_name}{registered.has(s.id) ? ' ✓' : ''}</option>)}
          </select></label>
        </form>
        {classId && <p>{list.filter((s) => registered.has(s.id)).length} of {list.length} learners registered.</p>}
      </div>
      {studentId && <div className="hub-card">
        <p>{picked.length} subjects selected.</p>
        {data.subjects.filter((s) => isOffered(s.name, cls?.curriculum)).map((s) => (
          <label key={s.id} style={{ display: 'flex', gap: 8, padding: 4 }}>
            <input type="checkbox" style={{ width: 'auto' }} checked={picked.includes(s.id)} onChange={() => toggle(s.id)} />
            {s.name}
          </label>
        ))}
        <ul>{problems.map((p) => <li key={p}>{p}</li>)}</ul>
        <nav><button type="button" className="on" disabled={busy || !!problems.length} onClick={save}>{busy ? 'Saving…' : 'Save subjects'}</button></nav>
      </div>}
    </div>
  )
}
