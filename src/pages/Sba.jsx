import { useEffect, useState } from 'react'
import { supabase, SCHOOL_ID } from '../lib/supabase'
import { printDocument } from '../lib/document'
import './Assignments.css'

const empty = { class_id: '', subject_id: '', title: '', out_of: 50 }

export default function Sba() {
  const [classes, setClasses] = useState([])
  const [subjects, setSubjects] = useState([])
  const [tasks, setTasks] = useState([])
  const [taskId, setTaskId] = useState('')
  const [students, setStudents] = useState([])
  const [rows, setRows] = useState({})
  const [changed, setChanged] = useState({})
  const [form, setForm] = useState(empty)
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)

  const task = tasks.find((t) => t.id === taskId)
  const className = (id) => { const c = classes.find((x) => x.id === id); return c ? `${c.class_name} ${c.stream || ''}`.trim() : '' }
  const subjectName = (id) => subjects.find((x) => x.id === id)?.name || ''

  useEffect(() => {
    Promise.all([
      supabase.from('classes').select('id, class_name, stream').eq('school_id', SCHOOL_ID).order('class_name'),
      supabase.from('subjects').select('id, name').eq('school_id', SCHOOL_ID).order('name'),
      supabase.from('sba_tasks').select('*').eq('school_id', SCHOOL_ID).order('created_at', { ascending: false }),
    ]).then(([c, s, t]) => {
      setClasses(c.data || []); setSubjects(s.data || []); setTasks(t.data || [])
      if (t.error) setMsg(t.error.message)
    })
  }, [])

  useEffect(() => {
    setStudents([]); setRows({}); setChanged({})
    if (!task) return
    let current = true
    Promise.all([
      supabase.from('students').select('id, full_name, admission_number, class_id').eq('school_id', SCHOOL_ID).order('full_name').limit(5000),
      supabase.from('sba_scores').select('*').eq('task_id', task.id),
      supabase.from('class_promotions').select('id').eq('from_class_id', task.class_id).gt('created_at', task.created_at).limit(1),
    ]).then(([s, m, p]) => {
      if (!current) return
      if (s.error || m.error) return setMsg((s.error || m.error).message)
      // After a promotion, an old sheet keeps only the learners who were scored on it.
      const scoredIds = new Set(m.data.map((x) => x.student_id))
      const moved = !!p.data?.length
      setStudents(s.data.filter((x) => scoredIds.has(x.id) || (!moved && x.class_id === task.class_id)))
      setRows(Object.fromEntries(m.data.map((x) => [x.student_id, x])))
    })
    return () => { current = false }
  }, [taskId])

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value })
  const edit = (id, key, value) => {
    setRows((r) => ({ ...r, [id]: { ...r[id], [key]: value } }))
    setChanged((c) => ({ ...c, [id]: true }))
  }
  const pick = (id) => {
    if (Object.keys(changed).length && !window.confirm('Leave without saving your marks?')) return
    setTaskId(id); setMsg('')
  }

  async function create(e) {
    e.preventDefault()
    if (Object.keys(changed).length) return setMsg('Save your marks first.')
    const { data, error } = await supabase.from('sba_tasks')
      .insert({ ...form, title: form.title.trim(), out_of: Number(form.out_of), school_id: SCHOOL_ID }).select().single()
    if (error) return setMsg(error.message)
    setTasks([data, ...tasks]); setTaskId(data.id); setForm(empty); setMsg('Assessment created.')
  }

  async function save() {
    const list = Object.keys(changed).map((id) => {
      const r = rows[id]
      return {
        task_id: task.id, student_id: id, group_name: r.group_name || null, portfolio: !!r.portfolio,
        score: r.score === '' || r.score == null ? null : Number(r.score),
      }
    })
    const bad = list.find((x) => x.score != null && !(x.score >= 0 && x.score <= task.out_of))
    if (bad) return setMsg(`${students.find((s) => s.id === bad.student_id)?.full_name}: enter a score from 0 to ${task.out_of}.`)
    setBusy(true)
    const { error } = await supabase.from('sba_scores').upsert(list)
    setBusy(false)
    if (error) return setMsg(error.message)
    setChanged({}); setMsg('Marks saved.')
  }

  const print = () => printDocument({
    title: 'School-based assessment score sheet',
    details: [['Class', className(task.class_id)], ['Subject', subjectName(task.subject_id)], ['Assessment', task.title]],
    head: ['Adm. no.', 'Learner', 'Group', 'Portfolio', `Score / ${task.out_of}`],
    rows: students.map((s) => {
      const r = rows[s.id] || {}
      return [s.admission_number, s.full_name, r.group_name || '', r.portfolio ? 'Yes' : 'No', r.score ?? '']
    }),
    signers: ['Subject teacher', 'Principal'],
  })

  const scored = students.filter((s) => String(rows[s.id]?.score ?? '') !== '').length
  const unsaved = Object.keys(changed).length

  return (
    <div className="hub">
      <header>
        <h1>SBA scores</h1>
        <p>Practical, project and portfolio marks for each learner.</p>
      </header>
      {msg && <p className="hub-msg" role="status">{msg}</p>}
      <form onSubmit={create} className="hub-card">
        <h2>New assessment</h2>
        <label>Class<select required value={form.class_id} onChange={set('class_id')}>
          <option value="">Choose a class</option>
          {classes.map((c) => <option key={c.id} value={c.id}>{className(c.id)}</option>)}
        </select></label>
        <label>Subject<select required value={form.subject_id} onChange={set('subject_id')}>
          <option value="">Choose a subject</option>
          {subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
        </select></label>
        <label>Title<input required placeholder="PE project" value={form.title} onChange={set('title')} /></label>
        <label>Out of<input type="number" min="1" required value={form.out_of} onChange={set('out_of')} /></label>
        <button className="wide primary">Create assessment</button>
      </form>
      <div className="hub-card">
        <label>Open an assessment<select value={taskId} onChange={(e) => pick(e.target.value)}>
          <option value="">Choose an assessment</option>
          {tasks.map((t) => <option key={t.id} value={t.id}>{[className(t.class_id), subjectName(t.subject_id), t.title].join(', ')}</option>)}
        </select></label>
      </div>
      {task && <>
        <p>{scored} of {students.length} learners have a score.</p>
        <div className="hub-card" style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
            <thead><tr><th>Learner</th><th>Group</th><th>Portfolio</th><th>Score / {task.out_of}</th></tr></thead>
            <tbody>
              {students.map((s) => (
                <tr key={s.id}>
                  <td style={{ padding: 6 }}>{s.full_name}<small>{s.admission_number}</small></td>
                  <td><input aria-label={`Group for ${s.full_name}`} style={{ width: 70 }} value={rows[s.id]?.group_name || ''} onChange={(e) => edit(s.id, 'group_name', e.target.value)} /></td>
                  <td><input type="checkbox" aria-label={`Portfolio from ${s.full_name}`} style={{ width: 'auto' }} checked={!!rows[s.id]?.portfolio} onChange={(e) => edit(s.id, 'portfolio', e.target.checked)} /></td>
                  <td><input type="number" min="0" max={task.out_of} step="0.5" aria-label={`Score for ${s.full_name}`} style={{ width: 90 }} value={rows[s.id]?.score ?? ''} onChange={(e) => edit(s.id, 'score', e.target.value)} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <nav>
          <button type="button" className="on" disabled={busy || !unsaved} onClick={save}>{busy ? 'Saving…' : 'Save marks'}</button>
          <button type="button" disabled={!!unsaved || !students.length} onClick={print}>Print score sheet</button>
        </nav>
      </>}
    </div>
  )
}
