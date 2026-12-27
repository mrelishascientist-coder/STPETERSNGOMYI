import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { printReportCards } from '../lib/reportCard'

// Row level security returns only the signed-in student's published cards.
export default function MyReportCard() {
  const [rows, setRows] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    supabase.from('published_report_cards').select('*').order('published_at', { ascending: false })
      .then(({ data, error }) => (error ? setError(error.message) : setRows(data)))
  }, [])

  return (
    <div className="rounded-2xl border bg-white p-4 shadow-sm space-y-4">
      <h2 className="font-bold text-lg">My report cards</h2>
      {error && <p className="text-red-600">{error}</p>}
      {rows && !rows.length && <p>No report card has been published for you yet.</p>}
      {rows?.map(({ exam_id, exam, card }) => (
        <div key={exam_id} className="rounded-xl border p-3 space-y-2">
          <div className="flex flex-wrap justify-between gap-2">
            <b>{exam.name} · {exam.term} {exam.year}</b>
            <button className="bg-blue-600 text-white rounded-lg px-4 py-2" onClick={() => printReportCards(exam, [card])}>Print / Save PDF</button>
          </div>
          <p>{card.stats.map(([label, value]) => `${label}: ${value}`).join(' · ')}</p>
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead><tr><th>Subject</th><th>Score</th><th>Grade</th><th>Position</th></tr></thead>
              <tbody>{card.subjects.map((s) => (
                <tr key={s.name} className="border-t"><td className="py-1">{s.name}</td><td>{s.score} / {s.max}</td><td>{s.grade}</td><td>{s.position}</td></tr>
              ))}</tbody>
            </table>
          </div>
          <p><b>Class teacher:</b> {card.teacher}</p>
          <p><b>Principal:</b> {card.principal}</p>
        </div>
      ))}
    </div>
  )
}
