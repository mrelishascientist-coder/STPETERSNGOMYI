import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { printReportCards } from '../lib/reportCard'

export default function ParentPortal({ fallback }) {
  const [children, setChildren] = useState(null)

  useEffect(() => {
    supabase.rpc('my_children').then(({ data }) => setChildren(data || []))
  }, [])

  if (!children) return <div className="screen-center">Loading…</div>
  if (!children.length) return fallback

  return (
    <main style={{ maxWidth: 720, margin: '0 auto', padding: 16 }} className="space-y-4">
      <header className="flex justify-between items-center gap-2">
        <h1 className="text-xl font-bold">Parent portal</h1>
        <button className="border rounded-lg px-3 py-1" onClick={() => supabase.auth.signOut()}>Sign out</button>
      </header>
      {children.map((c) => (
        <section key={c.id} className="rounded-2xl border bg-white p-4 space-y-3">
          <h2 className="font-bold text-lg">{c.name} <small>{c.adm}</small></h2>
          <p><b>Fee balance:</b> KES {Math.max(c.due - c.paid, 0).toLocaleString()} (paid {Number(c.paid).toLocaleString()} of {Number(c.due).toLocaleString()})</p>
          <p><b>Attendance:</b> {Object.entries(c.attendance).map(([k, n]) => `${k} ${n}`).join(', ') || 'No records yet'}</p>
          <h3 className="font-bold">Report cards</h3>
          {!c.cards.length && <p>None published yet.</p>}
          {c.cards.map((r) => (
            <div key={r.exam_id} className="flex flex-wrap justify-between gap-2 border-t pt-2">
              <span>{r.exam.name} · {r.exam.term} {r.exam.year}</span>
              <button className="bg-blue-600 text-white rounded-lg px-3 py-1" onClick={() => printReportCards(r.exam, [r.card])}>View / Save PDF</button>
            </div>
          ))}
        </section>
      ))}
    </main>
  )
}
