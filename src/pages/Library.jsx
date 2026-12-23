import { useEffect, useState } from 'react'
import { supabase, SCHOOL_ID } from '../lib/supabase'
import { useAuth } from '../auth/AuthContext'
import { printDocument, longDate } from '../lib/document'
import './Assignments.css'

const today = () => new Date().toLocaleDateString('en-CA')
// Reads CSV text, including quoted values and semicolon-separated files.
function parseCsv(text) {
  const clean = text.replace(/^\uFEFF/, '')
  const sep = clean.split('\n')[0].includes(';') ? ';' : ','
  const rows = [[]]
  let cell = '', quoted = false
  for (let i = 0; i < clean.length; i++) {
    const c = clean[i]
    if (quoted) {
      if (c === '"' && clean[i + 1] === '"') { cell += '"'; i++ }
      else if (c === '"') quoted = false
      else cell += c
    } else if (c === '"') quoted = true
    else if (c === sep || c === '\n') {
      rows[rows.length - 1].push(cell.trim()); cell = ''
      if (c === '\n') rows.push([])
    } else if (c !== '\r') cell += c
  }
  rows[rows.length - 1].push(cell.trim())
  return rows.filter((r) => r.some(Boolean))
}

// Accepts 2027-03-31 or 31/03/2027 (day first).
function isoDate(v) {
  const m = v.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/)
  const k = v.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/)
  const [y, mo, d] = m ? [m[1], m[2], m[3]] : k ? [k[3], k[2], k[1]] : []
  if (!y) return null
  const out = `${y}-${mo.padStart(2, '0')}-${d.padStart(2, '0')}`
  const t = new Date(out)
  return !isNaN(t) && t.toISOString().startsWith(out) ? out : null
}

const columns = ['admission_number', 'book_title', 'book_number', 'due_on']

const empty = { student_id: '', book_title: '', book_number: '', due_on: '' }

export default function Library() {
  const { role, student } = useAuth()
  const isStaff = role === 'admin' || role === 'teacher'
  const [students, setStudents] = useState([])
  const [classes, setClasses] = useState([])
  const [loans, setLoans] = useState([])
  const [form, setForm] = useState(empty)
  const [view, setView] = useState('out')
  const [classId, setClassId] = useState('')
  const [search, setSearch] = useState('')
  const [msg, setMsg] = useState('')
  const [batch, setBatch] = useState(null)
  const [busy, setBusy] = useState(false)

  async function load() {
    let q = supabase.from('book_loans').select('*').eq('school_id', SCHOOL_ID).order('due_on')
    if (!isStaff) q = q.eq('student_id', student?.id)
    const { data, error } = await q
    setLoans(data || []); if (error) setMsg(error.message)
  }
  useEffect(() => {
    load()
    if (!isStaff) return
    supabase.from('students').select('id, full_name, admission_number, class_id').eq('school_id', SCHOOL_ID).order('full_name').then(({ data }) => setStudents(data || []))
    supabase.from('classes').select('id, class_name, stream').eq('school_id', SCHOOL_ID).order('class_name').then(({ data }) => setClasses(data || []))
  }, [isStaff, student?.id])

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value })
  const who = (id) => (isStaff ? students.find((s) => s.id === id) : student) || {}

  async function issue(e) {
    e.preventDefault()
    setMsg('')
    const { error } = await supabase.from('book_loans').insert({ ...form, book_title: form.book_title.trim(), book_number: form.book_number.trim().toUpperCase(), school_id: SCHOOL_ID, issued_on: today() })
    if (error) return setMsg(error.code === '23505' ? 'That book number is already out. Mark it returned first.' : error.message)
    setForm({ ...form, student_id: '', book_number: '' }); setMsg('Book issued.'); load()
  }

  async function readFile(e) {
    const file = e.target.files[0]
    e.target.value = ''
    if (!file) return
    setMsg(''); setBatch(null)
    const [head, ...rows] = parseCsv(await file.text())
    const at = columns.map((c) => (head || []).findIndex((h) => h.toLowerCase().replace(/\s+/g, '_') === c))
    if (at.includes(-1)) return setMsg(`The first row must have these headings: ${columns.join(', ')}. Save the file as CSV.`)
    const out = new Set(loans.filter((l) => l.status === 'out').map((l) => l.book_number.toUpperCase()))
    const good = [], bad = []
    rows.forEach((r, i) => {
      const [adm, title, number, due] = at.map((x) => r[x] || '')
      const s = students.find((x) => x.admission_number?.toLowerCase() === adm.toLowerCase())
      const num = number.toUpperCase(), date = isoDate(due)
      const why = !s ? `no student ${adm}` : !title || !num ? 'title or book number missing' : !date ? 'date not recognised' : out.has(num) ? `${num} is already out` : ''
      if (why) return bad.push(`Row ${i + 2}: ${why}`)
      out.add(num)
      good.push({ school_id: SCHOOL_ID, student_id: s.id, book_title: title, book_number: num, issued_on: today(), due_on: date })
    })
    setBatch({ good, bad })
  }

  async function issueBatch() {
    setBusy(true)
    const { error } = await supabase.from('book_loans').insert(batch.good)
    setBusy(false)
    if (error) return setMsg(`Nothing was issued. ${error.message}`)
    setMsg(`${batch.good.length} books issued.`); setBatch(null); load()
  }

  function template() {
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob([columns.join(',') + '\n'], { type: 'text/csv' }))
    a.download = 'library-books.csv'
    a.click()
  }

  function printGiven() {
    const given = loans.filter((l) => !classId || who(l.student_id).class_id === classId)
    printDocument({
      title: 'Books issued to students',
      head: ['Student', 'Adm. no.', 'Book', 'Book no.', 'Issued', 'Returned', 'Sign'],
      rows: given.map((l) => [who(l.student_id).full_name, who(l.student_id).admission_number, l.book_title, l.book_number, longDate(l.issued_on), l.returned_on ? longDate(l.returned_on) : l.status === 'lost' ? 'Lost' : '', '']),
      signers: ['Librarian', 'Class teacher'],
    })
  }

  async function mark(loan, status) {
    if (status === 'lost' && !window.confirm(`Mark ${loan.book_title} (${loan.book_number}) as lost?`)) return
    const { error } = await supabase.from('book_loans').update({ status, returned_on: status === 'returned' ? today() : null }).eq('id', loan.id)
    if (error) setMsg(error.message); else load()
  }

  const overdue = (l) => l.status === 'out' && l.due_on < today()
  const term = search.toLowerCase()
  const shown = loans.filter((l) => {
    const s = who(l.student_id)
    return (view === 'all' || (view === 'overdue' ? overdue(l) : l.status === view))
      && (!classId || s.class_id === classId)
      && `${l.book_title} ${l.book_number} ${s.full_name} ${s.admission_number}`.toLowerCase().includes(term)
  })

  const print = () => printDocument({
    title: 'Library and textbook list',
    head: ['Student', 'Adm. no.', 'Book', 'Book no.', 'Due', 'Status'],
    rows: shown.map((l) => [who(l.student_id).full_name, who(l.student_id).admission_number, l.book_title, l.book_number, longDate(l.due_on), overdue(l) ? 'overdue' : l.status]),
    signers: ['Librarian', 'Class teacher'],
  })

  return (
    <div className="hub">
      <header>
        <h1>Library and textbooks</h1>
        <p>{isStaff ? 'Issue books, record returns and follow up before closing day.' : 'Books issued to you.'}</p>
      </header>
      {msg && <p className="hub-msg" role="status">{msg}</p>}
      {isStaff && (
        <form onSubmit={issue} className="hub-card">
          <h2>Issue a book</h2>
          <label>Student<select required value={form.student_id} onChange={set('student_id')}><option value="">Choose a student</option>{students.map((s) => <option key={s.id} value={s.id}>{s.full_name} ({s.admission_number})</option>)}</select></label>
          <label>Book title<input required value={form.book_title} onChange={set('book_title')} /></label>
          <label>Book number<input required value={form.book_number} onChange={set('book_number')} /></label>
          <label>Return by<input type="date" required min={today()} value={form.due_on} onChange={set('due_on')} /></label>
          <button className="wide primary">Issue book</button>
        </form>
      )}
      {isStaff && (
        <div className="hub-card">
          <h2>Bulk upload</h2>
          <p>One row per book, with the headings {columns.join(', ')}. Save from Excel as CSV.</p>
          <nav>
            <button type="button" onClick={template}>Download template</button>
            <input type="file" accept=".csv" aria-label="Choose CSV file" onChange={readFile} />
          </nav>
          {batch && (
            <>
              <p>{batch.good.length} ready to issue, {batch.bad.length} skipped.</p>
              {batch.bad.map((b) => <small key={b}>{b}</small>)}
              {!!batch.good.length && <nav><button type="button" className="primary" disabled={busy} onClick={issueBatch}>Confirm and issue</button></nav>}
            </>
          )}
        </div>
      )}
      <nav>
        {[['out', 'Out'], ['overdue', `Overdue (${loans.filter(overdue).length})`], ['returned', 'Returned'], ['lost', 'Lost'], ['all', 'All']].map(([id, label]) => (
          <button key={id} type="button" className={view === id ? 'on' : ''} onClick={() => setView(id)}>{label}</button>
        ))}
        {isStaff && <select aria-label="Filter by class" value={classId} onChange={(e) => setClassId(e.target.value)}><option value="">All classes</option>{classes.map((c) => <option key={c.id} value={c.id}>{c.class_name} {c.stream || ''}</option>)}</select>}
      </nav>
      {isStaff && <input aria-label="Search" placeholder="Search by student, admission number or book" value={search} onChange={(e) => setSearch(e.target.value)} />}
      {isStaff && (
        <nav>
          <button type="button" disabled={!loans.length} onClick={printGiven}>Print books given</button>
          <button type="button" disabled={!shown.length} onClick={print}>Print this list</button>
        </nav>
      )}
      {!shown.length && <p className="hub-card">No books in this list.</p>}
      {shown.map((l) => (
        <article key={l.id} className="hub-card">
          <h3>{l.book_title} ({l.book_number})</h3>
          <small>{[isStaff && who(l.student_id).full_name, `Due ${longDate(l.due_on)}`, overdue(l) ? 'Overdue' : l.status].filter(Boolean).join(', ')}</small>
          {isStaff && l.status !== 'returned' && (
            <div>
              <button type="button" className="primary" onClick={() => mark(l, 'returned')}>Mark returned</button>
              {l.status === 'out' && <button type="button" onClick={() => mark(l, 'lost')}>Mark lost</button>}
            </div>
          )}
        </article>
      ))}
    </div>
  )
}
