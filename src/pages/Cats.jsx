import { useEffect, useState } from 'react'
import { supabase, SCHOOL_ID } from '../lib/supabase'
import { useAuth } from '../auth/AuthContext'
import Cat from './Cat'
import './Assignments.css'

// value for a datetime-local box, the given minutes from now
const soon = (mins) => {
  const d = new Date(Date.now() + mins * 60000)
  return new Date(d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16)
}

export default function Cats() {
  const { role } = useAuth()
  const isStaff = role === 'admin' || role === 'teacher'
  const [classes, setClasses] = useState([])
  const [subjects, setSubjects] = useState([])
  const [items, setItems] = useState([])
  const [openId, setOpenId] = useState(null)
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)
  const [defaults] = useState(() => ({ start: soon(15), end: soon(255) }))

  async function load() {
    const [c, s, a, t] = await Promise.all([
      supabase.from('classes').select('id, class_name, stream').eq('school_id', SCHOOL_ID).order('class_name'),
      supabase.from('subjects').select('id, name').eq('school_id', SCHOOL_ID).order('name'),
      supabase.from('assignments').select('*').eq('school_id', SCHOOL_ID).order('created_at', { ascending: false }),
      supabase.from('online_cats').select('assignment_id'),
    ])
    const error = a.error || t.error
    if (error) return setMsg(error.message)
    const withCat = new Set((t.data || []).map((x) => x.assignment_id))
    setClasses(c.data || []); setSubjects(s.data || [])
    setItems((a.data || []).filter((x) => x.kind === 'cat' || withCat.has(x.id)))
  }
  useEffect(() => { load() }, [])

  const className = (id) => { const c = classes.find((x) => x.id === id); return c ? `${c.class_name} ${c.stream || ''}` : '' }
  const subjectName = (id) => subjects.find((x) => x.id === id)?.name || ''

  async function create(e) {
    e.preventDefault()
    const form = e.target
    const f = new FormData(form)
    const starts = new Date(f.get('start')), ends = new Date(f.get('end'))
    if (ends <= starts) return setMsg('The closing time must be after the opening time.')
    setBusy(true); setMsg('')
    const { data, error } = await supabase.from('assignments').insert({
      school_id: SCHOOL_ID, kind: 'cat', class_id: f.get('class'), subject_id: f.get('subject') || null,
      title: f.get('title').trim(), instructions: f.get('instructions') || null,
    }).select('id').single()
    if (error) { setBusy(false); return setMsg(error.message) }
    const c = await supabase.from('online_cats').insert({ assignment_id: data.id, minutes: Number(f.get('minutes')),
      starts_at: starts.toISOString(), ends_at: ends.toISOString() })
    setBusy(false)
    if (c.error) {
      await supabase.from('assignments').delete().eq('id', data.id)
      return setMsg(c.error.message)
    }
    form.reset(); setOpenId(data.id); setMsg('CAT created. Now add the questions.'); load()
  }

  async function remove(a) {
    if (!window.confirm(`Delete "${a.title}" with all its answers and marks?`)) return
    const { data, error } = await supabase.from('assignments').delete().eq('id', a.id).select('id')
    if (error || !data?.length) return setMsg(error?.message || 'You can only delete CATs you created.')
    load()
  }

  return (
    <div className="hub">
      <header>
        <h1>CATs</h1>
        <p>{isStaff ? 'Set, mark and release class tests.' : 'Your class tests and results.'}</p>
      </header>
      {msg && <p className="hub-msg" role="status">{msg}</p>}
      {isStaff && (
        <form onSubmit={create} className="hub-card">
          <h2>New CAT</h2>
          <label>Class<select name="class" required><option value="">Choose a class</option>{classes.map((c) => <option key={c.id} value={c.id}>{c.class_name} {c.stream || ''}</option>)}</select></label>
          <label>Subject<select name="subject"><option value="">No subject</option>{subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></label>
          <label className="wide">Title<input name="title" required /></label>
          <label className="wide">Instructions<textarea name="instructions" rows={3} /></label>
          <label>Opens<input name="start" type="datetime-local" required defaultValue={defaults.start} /></label>
          <label>Closes<input name="end" type="datetime-local" required defaultValue={defaults.end} /></label>
          <label>Minutes allowed<input name="minutes" type="number" min="1" required defaultValue={10} /></label>
          <button className="wide primary" disabled={busy}>{busy ? 'Creating…' : 'Create CAT'}</button>
        </form>
      )}
      {!items.length && <p className="hub-card">No CATs yet.</p>}
      {items.map((a) => (
        <article key={a.id} className="hub-card">
          <h3>{a.title}</h3>
          <small>{[className(a.class_id), subjectName(a.subject_id)].filter(Boolean).join(', ')}</small>
          <div>
            <button type="button" onClick={() => setOpenId(openId === a.id ? null : a.id)}>{openId === a.id ? 'Close' : 'Open'}</button>
            {isStaff && <button type="button" onClick={() => remove(a)}>Delete</button>}
          </div>
          {openId === a.id && <>
            {a.instructions && <p>{a.instructions}</p>}
            <Cat item={a} isStaff={isStaff} />
          </>}
        </article>
      ))}
    </div>
  )
}
