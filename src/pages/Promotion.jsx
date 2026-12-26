import { useEffect, useState } from 'react'
import { supabase, SCHOOL_ID } from '../lib/supabase'
import './Assignments.css'

export default function Promotion() {
  const [classes, setClasses] = useState([])
  const [students, setStudents] = useState([])
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [skip, setSkip] = useState({})
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)

  const name = (id) => { const c = classes.find((x) => x.id === id); return c ? `${c.class_name} ${c.stream || ''}`.trim() : '' }

  async function load() {
    const [c, s] = await Promise.all([
      supabase.from('classes').select('id, class_name, stream').eq('school_id', SCHOOL_ID).order('class_name'),
      supabase.from('students').select('id, full_name, admission_number, class_id').eq('school_id', SCHOOL_ID).eq('status', 'active').order('full_name').limit(5000),
    ])
    setClasses(c.data || []); setStudents(s.data || [])
    if (c.error || s.error) setMsg((c.error || s.error).message)
  }
  useEffect(() => { load() }, [])

  const list = students.filter((s) => s.class_id === from)
  const moving = list.filter((s) => !skip[s.id])
  const already = students.filter((s) => s.class_id === to).length
  const target = to === 'left' ? 'alumni (left school)' : name(to)

  async function promote() {
    const warning = already ? `\n\n${target} still has ${already} active learners. Move the highest class first, or the two groups will mix.` : ''
    if (!window.confirm(`Move ${moving.length} learners from ${name(from)} to ${target}?${warning}`)) return
    setBusy(true); setMsg('')
    const { data, error } = await supabase.rpc('promote_class', { p_from: from, p_to: to === 'left' ? null : to, p_students: moving.map((s) => s.id) })
    setBusy(false)
    if (error) return setMsg(error.message)
    setMsg(`${data} learners moved to ${target}.`); setFrom(''); setTo(''); setSkip({}); load()
  }

  return (
    <div className="hub">
      <header>
        <h1>Class promotion</h1>
        <p>Start with the highest class. Print this year’s report cards and merit lists first.</p>
      </header>
      {msg && <p className="hub-msg" role="status">{msg}</p>}
      <div className="hub-card">
        <form onSubmit={(e) => e.preventDefault()}>
          <label>Move from<select value={from} onChange={(e) => { setFrom(e.target.value); setTo(''); setSkip({}); setMsg('') }}>
            <option value="">Choose a class</option>
            {classes.map((c) => <option key={c.id} value={c.id}>{name(c.id)}</option>)}
          </select></label>
          <label>Move to<select value={to} onChange={(e) => setTo(e.target.value)}>
            <option value="">Choose where they go</option>
            {classes.filter((c) => c.id !== from).map((c) => <option key={c.id} value={c.id}>{name(c.id)}</option>)}
            <option value="left">Alumni (left school)</option>
          </select></label>
        </form>
      </div>
      {from && <div className="hub-card">
        <p>Untick anyone who is repeating or should not move. {moving.length} of {list.length} selected.</p>
        {list.map((s) => (
          <label key={s.id} style={{ display: 'flex', gap: 8, padding: 4 }}>
            <input type="checkbox" style={{ width: 'auto' }} checked={!skip[s.id]} onChange={(e) => setSkip({ ...skip, [s.id]: !e.target.checked })} />
            {s.full_name} ({s.admission_number})
          </label>
        ))}
      </div>}
      {from && to && <nav><button type="button" className="on" disabled={busy || !moving.length} onClick={promote}>{busy ? 'Moving…' : `Move ${moving.length} learners`}</button></nav>}
    </div>
  )
}
