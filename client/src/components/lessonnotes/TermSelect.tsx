// A term picker grouped by session, newest session first.
import type { TermRef } from '@/lib/teaching/types'
import { TERM_STATUS_LABEL } from '@/lib/teaching/types'

export function TermSelect({ id, terms, value, onChange }: { id: string; terms: TermRef[]; value: string; onChange: (termId: string) => void }) {
  const sessions: { name: string; terms: TermRef[] }[] = []
  for (const t of terms) {
    const g = sessions.find((s) => s.name === t.session)
    if (g) g.terms.push(t)
    else sessions.push({ name: t.session, terms: [t] })
  }
  sessions.reverse()
  return (
    <>
      <label className="sr-only" htmlFor={id}>Term</label>
      <select id={id} className="px-3 py-2.5 rounded-lg border border-slate-300 bg-white text-sm text-slate-900" value={value} onChange={(e) => onChange(e.target.value)}>
        {sessions.map((s) => (
          <optgroup key={s.name} label={`${s.name} session`}>
            {s.terms.map((t) => <option key={t.id} value={t.id}>{t.name} {s.name} ({TERM_STATUS_LABEL[t.status]})</option>)}
          </optgroup>
        ))}
      </select>
    </>
  )
}
