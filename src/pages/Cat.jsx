import { useEffect, useRef, useState } from 'react'
import { supabase } from '../lib/supabase'
import { parseCat } from '../lib/parseCat'

export default function Cat({ item, isStaff }) {
  const [cat, setCat] = useState(null)
  const [questions, setQuestions] = useState([])
  const [keys, setKeys] = useState({})
  const [attempts, setAttempts] = useState([])
  const [marks, setMarks] = useState([])
  const [names, setNames] = useState({})
  const [scores, setScores] = useState({})
  const [answers, setAnswers] = useState({})
  const [left, setLeft] = useState(null)
  const [msg, setMsg] = useState('')
  const [paper, setPaper] = useState('')
  const [uploading, setUploading] = useState(false)
  const latest = useRef({})
  const id = item.id

  async function load() {
    const c = await supabase.from('online_cats').select('*').eq('assignment_id', id).maybeSingle()
    if (c.error) return setMsg(c.error.message)
    setCat(c.data)
    if (!c.data) return
    const [q, t] = await Promise.all([
      supabase.from('online_cat_questions').select('*').eq('assignment_id', id).order('created_at'),
      supabase.from('online_cat_attempts').select('*').eq('assignment_id', id).order('email'),
    ])
    setQuestions(q.data || []); setAttempts(t.data || [])
    if (!isStaff) { latest.current = t.data?.[0]?.answers || {}; setAnswers(latest.current) }
    if (isStaff) {
      const ids = (q.data || []).map((x) => x.id)
      const [k, m] = await Promise.all([
        supabase.from('online_cat_keys').select('*').in('question_id', ids),
        supabase.from('online_cat_marks').select('*').in('question_id', ids),
      ])
      setKeys(Object.fromEntries((k.data || []).map((x) => [x.question_id, x.correct])))
      setMarks(m.data || [])
      const r = await supabase.from('students').select('auth_user_id, full_name').eq('class_id', item.class_id)
      setNames(Object.fromEntries((r.data || []).map((x) => [x.auth_user_id, x.full_name])))
    }
    const s = {}
    for (const a of t.data || []) s[a.student_id] = (await supabase.rpc('online_cat_score', { a: id, s: a.student_id })).data
    setScores(s)
  }
  useEffect(() => { load() }, [id])

  const mine = !isStaff && attempts[0]
  const deadline = mine && cat ? Math.min(Date.parse(mine.started_at) + cat.minutes * 60000, Date.parse(cat.ends_at)) : 0
  const running = !!mine && !mine.submitted_at && Date.now() < deadline

  async function save(finish) {
    const row = { answers: latest.current }
    if (finish) row.submitted_at = new Date().toISOString()
    const { error } = await supabase.from('online_cat_attempts').update(row).eq('assignment_id', id).eq('student_id', mine.student_id)
    setMsg(error ? error.message : finish ? 'CAT submitted.' : 'Saved.')
    if (finish) load()
  }

  useEffect(() => {
    if (!running) return
    let ticks = 0
    const timer = setInterval(() => {
      const s = Math.max(0, Math.round((deadline - Date.now()) / 1000))
      setLeft(s); ticks += 1
      if (s === 0) { clearInterval(timer); save(true) } else if (ticks % 15 === 0) save(false)
    }, 1000)
    return () => clearInterval(timer)
  }, [running, deadline])

  const choose = (q, value) => { latest.current = { ...latest.current, [q]: value }; setAnswers(latest.current) }

  async function create(e) {
    e.preventDefault()
    const f = new FormData(e.target)
    const { error } = await supabase.from('online_cats').insert({ assignment_id: id, minutes: Number(f.get('minutes')),
      starts_at: new Date(f.get('start')).toISOString(), ends_at: new Date(f.get('end')).toISOString() })
    if (error) return setMsg(error.message)
    load()
  }

  async function addQuestion(e) {
    e.preventDefault()
    const form = e.target
    const f = new FormData(form)
    const options = f.get('options').split('\n').map((x) => x.trim()).filter(Boolean)
    const correct = options[Number(f.get('correct')) - 1]
    if (options.length && !correct) return setMsg('Give the number of the correct option.')
    const { data, error } = await supabase.from('online_cat_questions').insert({ assignment_id: id, prompt: f.get('prompt'),
      options: options.length ? options : null, marks: Number(f.get('marks')) }).select('id').single()
    if (error) return setMsg(error.message)
    if (options.length) {
      const k = await supabase.from('online_cat_keys').insert({ question_id: data.id, correct })
      if (k.error) return setMsg(k.error.message)
    }
    form.reset(); setMsg('Question added.'); load()
  }

  async function readFile(e) {
    const file = e.target.files[0]
    if (file) setPaper(await file.text())
    e.target.value = ''
  }

  async function uploadPaper() {
    const { questions: list, errors } = parseCat(paper)
    if (errors.length) return setMsg(errors.join(' '))
    const marks = list.reduce((n, q) => n + q.marks, 0)
    const warning = attempts.length ? ' Students have already started this CAT.' : ''
    if (!window.confirm(`Add ${list.length} questions (${marks} marks)?${warning}`)) return
    setUploading(true)
    // one at a time, so created_at keeps the paper's order
    let added = 0
    let failure = ''
    for (const q of list) {
      const { data, error } = await supabase.from('online_cat_questions').insert({ assignment_id: id, prompt: q.prompt,
        options: q.options.length ? q.options : null, marks: q.marks }).select('id').single()
      if (error) { failure = error.message; break }
      if (q.options.length) {
        const k = await supabase.from('online_cat_keys').insert({ question_id: data.id, correct: q.correct[0] })
        if (k.error) {
          await supabase.from('online_cat_questions').delete().eq('id', data.id)
          failure = k.error.message; break
        }
      }
      added += 1
    }
    setUploading(false)
    if (!failure) setPaper('')
    setMsg(failure ? `Added ${added} of ${list.length}, then stopped: ${failure}` : `${added} questions added.`)
    load()
  }

  async function markWritten(question_id, student_id, value, max) {
    if (value === '') return
    if (Number(value) > max) return setMsg(`That question is out of ${max}.`)
    const { error } = await supabase.from('online_cat_marks').upsert({ question_id, student_id, marks: Number(value) })
    if (error) return setMsg(error.message)
    load()
  }

  async function release() {
    const { error } = await supabase.from('online_cats').update({ released: !cat.released }).eq('assignment_id', id)
    if (error) return setMsg(error.message)
    load()
  }

  async function start() {
    const { error } = await supabase.from('online_cat_attempts').insert({ assignment_id: id })
    if (error) return setMsg(error.message)
    load()
  }

  const total = questions.reduce((n, q) => n + Number(q.marks), 0)
  const done = questions.filter((q) => String(answers[q.id] || '').trim()).length

  const submit = () => {
    const blank = questions.length - done
    if (window.confirm(blank ? `${blank} question(s) not answered. Submit anyway?` : 'Submit your CAT?')) save(true)
  }

  if (!cat) return isStaff ? (
    <details>
      <summary>Add a CAT</summary>
      {msg && <p role="status">{msg}</p>}
      <form onSubmit={create}>
        <label>Opens<input name="start" type="datetime-local" required /></label>
        <label>Closes<input name="end" type="datetime-local" required /></label>
        <label>Minutes allowed<input name="minutes" type="number" min="1" required /></label>
        <button className="primary">Create CAT</button>
      </form>
    </details>
  ) : null

  return (
    <section>
      <h4>CAT: {cat.minutes} minutes</h4>
      <p>{new Date(cat.starts_at).toLocaleString('en-KE')} to {new Date(cat.ends_at).toLocaleString('en-KE')}</p>
      {msg && <p role="status">{msg}</p>}

      {isStaff && <>
        {questions.map((q, i) => <p key={q.id}>{i + 1}. {q.prompt} ({q.marks}){keys[q.id] ? ` Answer: ${keys[q.id]}` : ' Written'}</p>)}
        <details>
          <summary>Upload a whole CAT</summary>
          <p>Number each question, put the marks in brackets and a * before the correct option. Leave out options for a written answer.</p>
          <label className="wide">Text file (.txt)<input type="file" accept=".txt,text/plain" onChange={readFile} /></label>
          <label className="wide">Or paste from Word<textarea rows={10} value={paper} onChange={(e) => setPaper(e.target.value)}
            placeholder={'1. Which particle has a negative charge? (1 mark)\nA) Proton\n*B) Electron\nC) Neutron'} /></label>
          <button type="button" disabled={uploading || !paper.trim()} onClick={uploadPaper}>{uploading ? 'Adding…' : 'Add all questions'}</button>
        </details>
        <form onSubmit={addQuestion}>
          <label className="wide">Question<textarea name="prompt" required /></label>
          <label className="wide">Options, one per line (leave empty for a written answer)<textarea name="options" rows={4} /></label>
          <label>Correct option number<input name="correct" type="number" min="1" /></label>
          <label>Marks<input name="marks" type="number" min="0.5" step="0.5" required /></label>
          <button>Add question</button>
        </form>
        <h4>Attempts: {attempts.length}</h4>
        {attempts.map((a) => (
          <div key={a.student_id}>
            <p><strong>{names[a.student_id] || a.email}</strong>: {scores[a.student_id] ?? 0} / {total}</p>
            {questions.map((q, i) => q.options && (
              <p key={q.id}>Q{i + 1}: {a.answers?.[q.id] || '(no answer)'}, {!keys[q.id] ? 'NO ANSWER KEY'
                : a.answers?.[q.id]?.trim() === keys[q.id].trim() ? `correct (${q.marks})` : 'wrong (0)'}</p>
            ))}
            {questions.filter((q) => !q.options).map((q) => (
              <label key={q.id}>{q.prompt}: {a.answers?.[q.id] || '(no answer)'}
                <input type="number" min="0" max={q.marks} step="0.5"
                  defaultValue={marks.find((m) => m.question_id === q.id && m.student_id === a.student_id)?.marks ?? ''}
                  onBlur={(e) => markWritten(q.id, a.student_id, e.target.value, Number(q.marks))} />
              </label>
            ))}
          </div>
        ))}
        <button type="button" onClick={release}>{cat.released ? 'Hide results' : 'Release results'}</button>
      </>}

      {!isStaff && !mine && <button type="button" className="primary" onClick={start}>Start CAT (one attempt)</button>}
      {running && <>
        <p><strong>Time left: {left == null ? '…' : `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`}</strong></p>
        <p>Answered {done} of {questions.length}. Choose one option, or type in the box.</p>
        {questions.map((q, i) => (
          <fieldset key={q.id}>
            <legend>{i + 1}. {q.prompt} ({q.marks} marks)</legend>
            {q.options ? q.options.map((o) => (
              <label key={o}><input type="radio" name={q.id} checked={answers[q.id] === o}
                onChange={() => { choose(q.id, o); save(false) }} /> {o}</label>
            )) : <textarea rows={3} value={answers[q.id] || ''} onChange={(e) => choose(q.id, e.target.value)} onBlur={() => save(false)} />}
          </fieldset>
        ))}
        <button type="button" className="primary" onClick={submit}>Submit CAT</button>
      </>}
      {mine && !running && <p>{cat.released ? `Your score: ${scores[mine.student_id] ?? 0} / ${total}` : 'Your answers are in. Results are not released yet.'}</p>}
    </section>
  )
}
