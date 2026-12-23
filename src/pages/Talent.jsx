import { useEffect, useState } from 'react'
import { supabase, SCHOOL_ID } from '../lib/supabase'
import { useAuth } from '../auth/AuthContext'
import { printDocument, longDate } from '../lib/document'
import './Assignments.css'

const areas = ['Music', 'Drama', 'Sports', 'Clubs', 'Art', 'Leadership', 'Other']
const levels = ['School', 'Sub-county', 'County', 'Regional', 'National', 'International']
const empty = { area: 'Music', activity: '', level: 'School', award: '', event_date: '' }

export default function Talent() {
  const { role, student } = useAuth()
  const isStaff = role === 'admin' || role === 'teacher'
  const [students, setStudents] = useState([])
  const [picked, setPicked] = useState('')
  const [search, setSearch] = useState('')
  const [items, setItems] = useState([])
  const [form, setForm] = useState(empty)
  const [file, setFile] = useState(null)
  const [fileKey, setFileKey] = useState(0)
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)

  const studentId = isStaff ? picked : student?.id
  const person = isStaff ? students.find((s) => s.id === picked) : student

  useEffect(() => {
    if (!isStaff) return
    supabase.from('students').select('id, full_name, admission_number').eq('school_id', SCHOOL_ID).order('full_name')
      .then(({ data, error }) => { setStudents(data || []); if (error) setMsg(error.message) })
  }, [isStaff])

  async function load() {
    if (!studentId) return setItems([])
    const { data, error } = await supabase.from('talent_records').select('*').eq('student_id', studentId).order('event_date', { ascending: false })
    setItems(data || []); if (error) setMsg(error.message)
  }
  useEffect(() => { setItems([]); load() }, [studentId])

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value })

  async function save(e) {
    e.preventDefault()
    if (file && file.size > 5 * 1024 * 1024) return setMsg('Choose a file smaller than 5 MB.')
    setBusy(true); setMsg('')
    let file_path = null
    if (file) {
      file_path = `${SCHOOL_ID}/${studentId}/${Date.now()}-${file.name.replace(/[^\w.-]+/g, '_')}`
      const { error } = await supabase.storage.from('talent').upload(file_path, file)
      if (error) { setBusy(false); return setMsg(error.message) }
    }
    const { error } = await supabase.from('talent_records').insert({
      ...form, award: form.award || null, school_id: SCHOOL_ID, student_id: studentId, file_path, file_name: file?.name || null,
    })
    setBusy(false)
    if (error) {
      if (file_path) await supabase.storage.from('talent').remove([file_path])
      return setMsg(error.message)
    }
    setForm(empty); setFile(null); setFileKey(fileKey + 1); setMsg('Achievement saved.'); load()
  }

  async function open(a) {
    const { data, error } = await supabase.storage.from('talent').createSignedUrl(a.file_path, 300, { download: a.file_name })
    if (error) return setMsg(error.message)
    window.location.assign(data.signedUrl)
  }

  async function remove(a) {
    if (!window.confirm(`Delete "${a.activity}"?`)) return
    const { data, error } = await supabase.from('talent_records').delete().eq('id', a.id).select('id')
    if (error || !data?.length) return setMsg(error?.message || 'You can only delete records you added.')
    if (a.file_path) await supabase.storage.from('talent').remove([a.file_path])
    load()
  }

  const print = () => printDocument({
    title: 'Talent and achievement portfolio',
    details: [['Student', person.full_name], ['Admission number', person.admission_number]],
    head: ['Date', 'Area', 'Activity', 'Level', 'Award or role'],
    rows: items.map((a) => [longDate(a.event_date), a.area, a.activity, a.level, a.award || '']),
    signers: ['Patron / teacher', 'Principal'],
  })

  const q = search.toLowerCase()
  const matches = students.filter((s) => s.id === picked || `${s.full_name} ${s.admission_number}`.toLowerCase().includes(q))

  return (
    <div className="hub">
      <header>
        <h1>Talent profile</h1>
        <p>Music, drama, sports, clubs and leadership achievements.</p>
      </header>
      {msg && <p className="hub-msg" role="status">{msg}</p>}
      {isStaff && (
        <div className="hub-card">
          <form onSubmit={(e) => e.preventDefault()}>
            <label>Search by name or admission number<input value={search} onChange={(e) => setSearch(e.target.value)} /></label>
            <label>Student<select value={picked} onChange={(e) => { setPicked(e.target.value); setMsg('') }}>
              <option value="">Choose a student</option>
              {matches.map((s) => <option key={s.id} value={s.id}>{s.full_name} ({s.admission_number})</option>)}
            </select></label>
          </form>
        </div>
      )}
      {isStaff && studentId && (
        <form onSubmit={save} className="hub-card">
          <h2>Add an achievement</h2>
          <label>Area<select value={form.area} onChange={set('area')}>{areas.map((x) => <option key={x}>{x}</option>)}</select></label>
          <label>Activity or event<input required value={form.activity} onChange={set('activity')} /></label>
          <label>Level<select value={form.level} onChange={set('level')}>{levels.map((x) => <option key={x}>{x}</option>)}</select></label>
          <label>Award or role<input value={form.award} onChange={set('award')} /></label>
          <label>Date<input type="date" required value={form.event_date} onChange={set('event_date')} /></label>
          <label>Photo or certificate (up to 5 MB)<input key={fileKey} type="file" accept="image/*,.pdf" onChange={(e) => setFile(e.target.files[0] || null)} /></label>
          <button className="wide primary" disabled={busy}>{busy ? 'Saving…' : 'Save achievement'}</button>
        </form>
      )}
      {!!items.length && person && <nav><button type="button" className="on" onClick={print}>Print portfolio</button></nav>}
      {studentId && !items.length && <p className="hub-card">No achievements recorded yet.</p>}
      {items.map((a) => (
        <article key={a.id} className="hub-card">
          <h3>{a.activity}</h3>
          <small>{[a.area, `${a.level} level`, a.award, longDate(a.event_date)].filter(Boolean).join(', ')}</small>
          <div>
            {a.file_path && <button type="button" onClick={() => open(a)}>Download {a.file_name}</button>}
            {isStaff && <button type="button" onClick={() => remove(a)}>Delete</button>}
          </div>
        </article>
      ))}
    </div>
  )
}
