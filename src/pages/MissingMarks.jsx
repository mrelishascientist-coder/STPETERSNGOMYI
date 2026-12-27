import { useEffect, useState } from 'react'
import { supabase, SCHOOL_ID } from '../lib/supabase'
import { fetchAll } from '../lib/fetchAll'
import { printDocument } from '../lib/document'

// Registered subjects that have no mark in the chosen exam.
export default function MissingMarks({ group, exam, students, subjects }) {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [check, setCheck] = useState(0)

  useEffect(() => {
    let current = true
    setData(null); setError('')
    Promise.all([
      fetchAll(() => supabase.from('marks').select('student_id, subject_id, score').eq('school_id', SCHOOL_ID).eq('exam_id', exam.id)),
      fetchAll(() => supabase.from('student_subjects').select('student_id, subject_id').eq('school_id', SCHOOL_ID)),
    ]).then(([marks, choices]) => {
      if (!current) return
      if (marks.error || choices.error) return setError((marks.error || choices.error).message)
      setData({ marks: marks.data, choices: choices.data })
    })
    return () => { current = false }
  }, [exam.id, check])

  const classes = new Map(group.classes.map((c) => [c.id, `${c.class_name} ${c.stream || ''}`.trim()]))
  const names = new Map(subjects.map((s) => [s.id, s.name]))
  const has = new Set((data?.marks || []).filter((m) => m.score !== null).map((m) => `${m.student_id}|${m.subject_id}`))
  const rows = !data ? [] : students
    .filter((s) => classes.has(s.class_id) && s.status !== 'inactive')
    .map((s) => {
      const chosen = data.choices.filter((c) => c.student_id === s.id)
      const missing = chosen.filter((c) => !has.has(`${s.id}|${c.subject_id}`)).map((c) => names.get(c.subject_id)).sort()
      return { s, text: chosen.length ? missing.join(', ') : 'No subjects registered', count: missing.length }
    })
    .filter((r) => r.text)

  const print = () => printDocument({
    title: 'Missing marks list',
    details: [['Class', group.label], ['Examination', `${exam.name}, ${exam.term} ${exam.year}`]],
    head: ['Adm. no.', 'Learner', 'Class', 'Missing subjects'],
    rows: rows.map(({ s, text }) => [s.admission_number, s.full_name, classes.get(s.class_id), text]),
    signers: ['Examinations officer', 'Principal'],
  })

  return (
    <div className="rounded-xl border p-4 space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-bold">Missing marks</h3>
        <div className="flex gap-2">
          <button className="rounded-lg border px-3 py-1" onClick={() => setCheck(check + 1)}>Check again</button>
          <button className="rounded-lg border px-3 py-1" disabled={!rows.length} onClick={print}>Print list</button>
        </div>
      </div>
      {error ? <p className="text-red-600">{error}</p>
        : !data ? <p>Checking…</p>
        : !rows.length ? <p className="text-green-700">No marks are missing.</p>
        : <>
          <p className="text-amber-700">{rows.length} learners need attention.</p>
          <ul className="text-sm">{rows.map(({ s, text }) => <li key={s.id} className="border-t py-1"><b>{s.full_name}:</b> {text}</li>)}</ul>
        </>}
    </div>
  )
}
