import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase' // adjust if your client lives elsewhere

const SCHOOL_ID = import.meta.env.VITE_SCHOOL_ID
const empty = { class_id: '', subject_id: '', title: '', instructions: '', due_date: '', link_url: '' }

export default function Assignments() {
  const [isStaff, setIsStaff] = useState(false)
  const [classes, setClasses] = useState([])
  const [subjects, setSubjects] = useState([])
  const [items, setItems] = useState([])
  const [form, setForm] = useState(empty)
  const [msg, setMsg] = useState('')

  async function load() {
    const { data: u } = await supabase.auth.getUser()
    const uid = u?.user?.id
    const { data: m } = await supabase.from('school_memberships').select('id').eq('user_id', uid).limit(1)
    setIsStaff(!!m?.length)
    const [c, s, a] = await Promise.all([
      supabase.from('classes').select('id, class_name, stream').eq('school_id', SCHOOL_ID).order('class_name'),
      supabase.from('subjects').select('id, name').eq('school_id', SCHOOL_ID).order('name'),
      supabase.from('assignments').select('*').eq('school_id', SCHOOL_ID).order('created_at', { ascending: false }),
    ])
    setClasses(c.data || []); setSubjects(s.data || []); setItems(a.data || [])
  }
  useEffect(() => { load() }, [])

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value })
  const className = (id) => { const c = classes.find((x) => x.id === id); return c ? `${c.class_name} ${c.stream || ''}` : '' }
  const subjectName = (id) => subjects.find((x) => x.id === id)?.name || ''

  async function send(e) {
    e.preventDefault()
    setMsg('')
    const payload = {
      school_id: SCHOOL_ID, class_id: form.class_id, title: form.title.trim(),
      instructions: form.instructions || null, due_date: form.due_date || null,
      subject_id: form.subject_id || null, link_url: form.link_url || null,
    }
    const { error } = await supabase.from('assignments').insert(payload)
    if (error) return setMsg(error.message)
    setForm(empty); setMsg('Assignment sent to the class.'); load()
  }

  async function remove(id) {
    if (!window.confirm('Delete this assignment?')) return
    const { error } = await supabase.from('assignments').delete().eq('id', id)
    if (error) setMsg(error.message); else load()
  }

  return (
    <div>
      <h2>Assignments</h2>
      {isStaff && (
        <form onSubmit={send} style={{ display: 'grid', gap: 8, maxWidth: 560, marginBottom: 24 }}>
          <select required value={form.class_id} onChange={set('class_id')}>
            <option value="">Class</option>
            {classes.map((c) => <option key={c.id} value={c.id}>{c.class_name} {c.stream || ''}</option>)}
          </select>
          <select value={form.subject_id} onChange={set('subject_id')}>
            <option value="">Subject (optional)</option>
            {subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
          <input required placeholder="Title" value={form.title} onChange={set('title')} />
          <textarea rows={5} placeholder="Instructions" value={form.instructions} onChange={set('instructions')} />
          <label>Due date <input type="date" value={form.due_date} onChange={set('due_date')} /></label>
          <input type="url" placeholder="Link to a file or video (optional)" value={form.link_url} onChange={set('link_url')} />
          <button type="submit">Send assignment</button>
        </form>
      )}
      {msg && <p role="status">{msg}</p>}
      {!items.length && <p>No assignments yet.</p>}
      {items.map((a) => (
        <article key={a.id} style={{ borderBottom: '1px solid #ccc', padding: '12px 0' }}>
          <h3 style={{ margin: 0 }}>{a.title}</h3>
          <p style={{ margin: '4px 0', fontSize: 14 }}>
            {className(a.class_id)}{a.subject_id ? ` | ${subjectName(a.subject_id)}` : ''}{a.due_date ? ` | Due ${a.due_date}` : ''}
          </p>
          {a.instructions && <p style={{ whiteSpace: 'pre-wrap' }}>{a.instructions}</p>}
          {a.link_url && <p><a href={a.link_url} target="_blank" rel="noreferrer">Open attached file</a></p>}
          {isStaff && <button type="button" onClick={() => remove(a.id)}>Delete</button>}
        </article>
      ))}
    </div>
  )
}
