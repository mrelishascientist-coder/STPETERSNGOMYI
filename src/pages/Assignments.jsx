import { useEffect, useState } from 'react'
import { supabase, SCHOOL_ID } from '../lib/supabase'
import { useAuth } from '../auth/AuthContext'
import StudentWork from './StudentWork'
import Cat from './Cat'
import './Assignments.css'

const empty = { kind: 'homework', class_id: '', subject_id: '', title: '', instructions: '', due_date: '', link_url: '' }
const tabs = [['all', 'Everything'], ['homework', 'Homework'], ['notes', 'Notes and papers']]

export default function Assignments() {
  const auth = useAuth()
  const role = auth?.role || auth?.membership?.role || auth?.profile?.role || ''
  const isStaff = role === 'admin' || role === 'teacher'
  const [classes, setClasses] = useState([])
  const [subjects, setSubjects] = useState([])
  const [items, setItems] = useState([])
  const [form, setForm] = useState(empty)
  const [file, setFile] = useState(null)
  const [fileKey, setFileKey] = useState(0)
  const [tab, setTab] = useState('all')
  const [classFilter, setClassFilter] = useState('')
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)
  const [openId, setOpenId] = useState(null)

  async function load() {
    const [c, s, a] = await Promise.all([
      supabase.from('classes').select('id, class_name, stream').eq('school_id', SCHOOL_ID).order('class_name'),
      supabase.from('subjects').select('id, name').eq('school_id', SCHOOL_ID).order('name'),
      supabase.from('assignments').select('*').eq('school_id', SCHOOL_ID).order('created_at', { ascending: false }),
    ])
    setClasses(c.data || []); setSubjects(s.data || []); setItems(a.data || [])
    if (a.error) setMsg(a.error.message)
  }
  useEffect(() => { load() }, [])

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value })
  const className = (id) => { const c = classes.find((x) => x.id === id); return c ? `${c.class_name} ${c.stream || ''}` : '' }
  const subjectName = (id) => subjects.find((x) => x.id === id)?.name || ''

  async function send(e) {
    e.preventDefault()
    if (file && file.size > 20 * 1024 * 1024) return setMsg('Choose a file smaller than 20 MB.')
    setBusy(true); setMsg('')
    let file_path = null
    if (file) {
      file_path = `${SCHOOL_ID}/${form.class_id}/${Date.now()}-${file.name.replace(/[^\w.-]+/g, '_')}`
      const { error } = await supabase.storage.from('learning').upload(file_path, file)
      if (error) { setBusy(false); return setMsg(error.message) }
    }
    const { error } = await supabase.from('assignments').insert({
      school_id: SCHOOL_ID, class_id: form.class_id, kind: form.kind, title: form.title.trim(),
      subject_id: form.subject_id || null, instructions: form.instructions || null,
      due_date: form.kind === 'homework' ? form.due_date || null : null,
      link_url: form.link_url || null, file_path, file_name: file?.name || null,
    })
    setBusy(false)
    if (error) {
      if (file_path) await supabase.storage.from('learning').remove([file_path])
      return setMsg(error.message)
    }
    setForm({ ...empty, kind: form.kind, class_id: form.class_id })
    setFile(null); setFileKey(fileKey + 1); setMsg('Shared with the class.'); load()
  }

  async function download(a) {
    const { data, error } = await supabase.storage.from('learning').createSignedUrl(a.file_path, 300, { download: a.file_name })
    if (error) return setMsg(error.message)
    window.location.assign(data.signedUrl)
  }

  async function remove(a) {
    if (!window.confirm(`Delete "${a.title}"?`)) return
    const { data, error } = await supabase.from('assignments').delete().eq('id', a.id).select('id')
    if (error || !data?.length) return setMsg(error?.message || 'You can only delete items you shared.')
    if (a.file_path) await supabase.storage.from('learning').remove([a.file_path])
    load()
  }

  const shown = items.filter((a) => (tab === 'all' || (a.kind || 'homework') === tab) && (!classFilter || a.class_id === classFilter))
  const classOptions = classes.map((c) => <option key={c.id} value={c.id}>{c.class_name} {c.stream || ''}</option>)

  return (
    <div className="hub">
      <header>
        <h1>Homework and notes</h1>
        <p>{isStaff ? 'Share work, notes, past papers and recordings with a class.' : 'Your class work and study materials.'}</p>
      </header>
      {msg && <p className="hub-msg" role="status">{msg}</p>}
      {isStaff && (
        <form onSubmit={send} className="hub-card">
          <h2>Share with a class</h2>
          <label>Type<select value={form.kind} onChange={set('kind')}><option value="homework">Homework</option><option value="notes">Notes or past paper</option></select></label>
          <label>Class<select required value={form.class_id} onChange={set('class_id')}><option value="">Choose a class</option>{classOptions}</select></label>
          <label>Subject<select value={form.subject_id} onChange={set('subject_id')}><option value="">No subject</option>{subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></label>
          {form.kind === 'homework' && <label>Due date<input type="date" value={form.due_date} onChange={set('due_date')} /></label>}
          <label className="wide">Title<input required value={form.title} onChange={set('title')} /></label>
          <label className="wide">Instructions<textarea rows={4} value={form.instructions} onChange={set('instructions')} /></label>
          <label>File (up to 20 MB)<input key={fileKey} type="file" accept=".pdf,.doc,.docx,.ppt,.pptx,.xlsx,image/*,audio/*" onChange={(e) => setFile(e.target.files[0] || null)} /></label>
          <label>Or a link<input type="url" value={form.link_url} onChange={set('link_url')} /></label>
          <button className="wide primary" disabled={busy}>{busy ? 'Sharing…' : 'Share with class'}</button>
        </form>
      )}
      <nav>
        {tabs.map(([id, label]) => <button key={id} type="button" className={tab === id ? 'on' : ''} onClick={() => setTab(id)}>{label}</button>)}
        {isStaff && <select aria-label="Filter by class" value={classFilter} onChange={(e) => setClassFilter(e.target.value)}><option value="">All classes</option>{classOptions}</select>}
      </nav>
      {!shown.length && <p className="hub-card">Nothing has been shared here yet.</p>}
      {shown.map((a) => (
        <article key={a.id} className="hub-card">
          <h3>{a.title}</h3>
          <small>{[a.kind === 'notes' ? 'Notes' : 'Homework', className(a.class_id), subjectName(a.subject_id), a.due_date && `Due ${a.due_date}`].filter(Boolean).join(', ')}</small>
          <button type="button" onClick={() => setOpenId(openId === a.id ? null : a.id)}>
            {openId === a.id ? 'Close' : isStaff ? 'Manage work and CAT' : 'Open'}
          </button>
          {(isStaff || openId === a.id) && a.instructions && <p>{a.instructions}</p>}
          <div>
            {(isStaff || openId === a.id) && a.file_path && <button type="button" className="primary" onClick={() => download(a)}>Download {a.file_name}</button>}
            {(isStaff || openId === a.id) && a.link_url && /^https?:/i.test(a.link_url) && <a href={a.link_url} target="_blank" rel="noreferrer">Open link</a>}
            {isStaff && <button type="button" onClick={() => remove(a)}>Delete</button>}
          </div>
          {openId === a.id && <>
            {(a.kind || 'homework') === 'homework' && <StudentWork item={a} isStaff={isStaff} />}
            {(a.kind || 'homework') === 'homework' && <Cat item={a} isStaff={isStaff} />}
          </>}
        </article>
      ))}
    </div>
  )
}