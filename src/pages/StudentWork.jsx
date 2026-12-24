import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'

const when = (t) => (t ? new Date(t).toLocaleString('en-KE') : '')
const isLate = (w, due) => due && w.submitted_at && new Date(w.submitted_at) > new Date(`${due}T23:59:59+03:00`)

async function view(path, setMsg) {
  const { data, error } = await supabase.storage.from('submissions').createSignedUrl(path, 300, { download: true })
  if (error) return setMsg(error.message)
  window.location.assign(data.signedUrl)
}

export default function StudentWork({ item, isStaff }) {
  const [rows, setRows] = useState([])
  const [roster, setRoster] = useState([])
  const [answer, setAnswer] = useState('')
  const [file, setFile] = useState(null)
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)

  async function load() {
    if (!isStaff) {
      // records the first time the student opens the item
      const { error } = await supabase.from('work')
        .upsert({ assignment_id: item.id }, { onConflict: 'assignment_id,student_id', ignoreDuplicates: true })
      if (error) return setMsg(error.message)
    }
    const { data, error } = await supabase.from('work').select('*').eq('assignment_id', item.id).order('email')
    if (error) return setMsg(error.message)
    setRows(data || [])
    if (isStaff) {
      const r = await supabase.from('students').select('id, full_name, admission_number, auth_user_id')
        .eq('class_id', item.class_id).order('full_name')
      if (r.error) return setMsg(r.error.message)
      setRoster(r.data || [])
    }
    if (!isStaff) setAnswer(data?.[0]?.answer || '')
  }
  useEffect(() => { load() }, [item.id])

  async function submit(e) {
    e.preventDefault()
    const mine = rows[0]
    if (!mine) return
    if (!answer.trim() && !file && !mine.file_path) return setMsg('Type an answer or choose a file.')
    setBusy(true); setMsg('')
    let file_path = mine.file_path
    if (file) {
      file_path = `${mine.student_id}/${item.id}/${Date.now()}-${file.name.replace(/[^\w.-]+/g, '_')}`
      const { error } = await supabase.storage.from('submissions').upload(file_path, file)
      if (error) { setBusy(false); return setMsg(error.message) }
    }
    const { error } = await supabase.from('work').update({ answer, file_path })
      .eq('assignment_id', item.id).eq('student_id', mine.student_id)
    setBusy(false)
    if (error) return setMsg(error.message)
    setMsg('Submitted.'); load()
  }

  async function mark(e, w) {
    e.preventDefault()
    const f = new FormData(e.target)
    const { error } = await supabase.from('work')
      .update({ mark: f.get('mark') === '' ? null : Number(f.get('mark')), comment: f.get('comment') || null })
      .eq('assignment_id', item.id).eq('student_id', w.student_id)
    setMsg(error ? error.message : 'Mark saved.'); load()
  }

  if (isStaff) return (
    <section>
      <h4>Class: {roster.length}. Opened: {rows.length}. Submitted: {rows.filter((w) => w.submitted_at).length}</h4>
      {msg && <p role="status">{msg}</p>}
      {roster.map((st) => {
        const w = rows.find((x) => x.student_id === st.auth_user_id)
        return (
          <form key={st.id} onSubmit={(e) => mark(e, w)}>
            <p className="wide"><strong>{st.full_name}</strong> ({st.admission_number})<br />
              {!st.auth_user_id ? 'No portal login' : !w ? 'Not opened' : `Opened ${when(w.opened_at)}`}
              {w && (w.submitted_at ? `. Submitted ${when(w.submitted_at)}${isLate(w, item.due_date) ? ' (late)' : ''}` : '. Not submitted')}</p>
            {w?.answer && <p className="wide" style={{ whiteSpace: 'pre-wrap' }}>{w.answer}</p>}
            {w?.file_path && <button type="button" onClick={() => view(w.file_path, setMsg)}>Download work</button>}
            {w?.submitted_at && <>
              <label>Mark<input name="mark" type="number" min="0" step="0.5" defaultValue={w.mark ?? ''} /></label>
              <label>Comment<input name="comment" defaultValue={w.comment || ''} /></label>
              <button>Save mark</button>
            </>}
          </form>
        )
      })}
    </section>
  )

  const mine = rows[0]
  return (
    <section>
      <h4>Your work</h4>
      <p>Your teacher can see when you first opened this.</p>
      {msg && <p role="status">{msg}</p>}
      {mine?.submitted_at && <p>Submitted {when(mine.submitted_at)}{isLate(mine, item.due_date) ? ' (late)' : ''}</p>}
      {mine?.file_path && <button type="button" onClick={() => view(mine.file_path, setMsg)}>Download what you sent</button>}
      {mine?.mark != null ? <p><strong>Mark: {mine.mark}</strong> {mine.comment}</p> : (
        <form onSubmit={submit}>
          <label className="wide">Answer<textarea rows={5} value={answer} onChange={(e) => setAnswer(e.target.value)} /></label>
          <label>PDF or photo<input type="file" accept=".pdf,.doc,.docx,image/*" onChange={(e) => setFile(e.target.files[0] || null)} /></label>
          <button className="primary" disabled={busy || !mine}>{busy ? 'Sending…' : 'Submit work'}</button>
        </form>
      )}
    </section>
  )
}
