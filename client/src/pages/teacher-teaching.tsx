// ============================================================================
// MY TEACHING
// ============================================================================
// The signed-in teacher's subjects and classes this term, as the School Admin,
// Principal or Head Teacher assigned them. Read-only.
// ============================================================================

import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { AttendanceShell, Card, CardHeader, EmptyState, Icon, Pill } from '@/components/attendance/ui'
import { CodeChip, periodsText } from '@/components/subjects/ui'
import { TablePager, usePagination } from '@/components/table/TablePager'
import { useMyTeaching } from '@/hooks/use-teaching'
import { useMySheets } from '@/hooks/use-scores'
import { SHEET_STATUS, sheetPath, type SheetSummary } from '@/lib/score/types'
import { errorText } from '@/lib/admissions/meta'
import { longDate } from '@/lib/attendance/meta'
import { TERM_STATUS_LABEL, type MyLine } from '@/lib/teaching/types'

export default function TeacherTeachingPage() {
  const q = useMyTeaching()
  const m = q.data
  const sheets = useMySheets(m?.term?.id ?? null)
  const sheetOf = (armId: string, subjectId: string) => sheets.data?.sheets.find((s) => s.armId === armId && s.subjectId === subjectId)
  const classes = useMemo(() => {
    const byArm = new Map<string, { armId: string; armName: string; levelLabel: string; learners: number; lines: MyLine[] }>()
    for (const l of m?.lines ?? []) {
      const c = byArm.get(l.armId) ?? { armId: l.armId, armName: l.armName, levelLabel: l.levelLabel, learners: l.learners, lines: [] }
      c.lines.push(l)
      byArm.set(l.armId, c)
    }
    return [...byArm.values()].sort((a, b) => a.armName.localeCompare(b.armName))
  }, [m])
  const subjects = new Set((m?.lines ?? []).map((l) => l.subjectId)).size
  const rows = useMemo(() => [...(m?.lines ?? [])].sort((a, b) => a.armName.localeCompare(b.armName) || a.subjectName.localeCompare(b.subjectName)), [m])
  const pager = usePagination(rows, { pageSize: 10 })

  return (
    <AttendanceShell
      title="My teaching"
      subtitle={m?.term ? `${m.term.name}, ${m.term.session} · ${TERM_STATUS_LABEL[m.term.status]}` : 'Your subjects and classes this term'}
      crumbs={[{ label: 'My Teaching' }]}
    >
      {q.isLoading ? (
        <div className="h-72 rounded-xl bg-slate-200/60 animate-pulse" />
      ) : q.isError || !m ? (
        <Card className="p-6 text-sm text-red-700">{errorText(q.error, 'Your teaching could not be loaded.')}</Card>
      ) : !m.linked ? (
        <Card>
          <EmptyState icon="badge" title="Your login is not linked to a staff record" body="Ask the School Admin to add you in the Staff Directory with this email address." />
        </Card>
      ) : m.lines.length === 0 ? (
        <Card>
          <EmptyState icon="menu_book" title="No subjects for you this term yet"
            body="The School Admin, Principal or Head Teacher gives teachers their subjects and classes. They will appear here once you have some." />
        </Card>
      ) : (
        <div className="flex flex-col gap-6">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Figure icon="meeting_room" label="Classes" value={classes.length} />
            <Figure icon="library_books" label="Subjects" value={subjects} />
            <Figure icon="schedule" label="Periods a week" value={m.periods}
              note={m.periods > m.maxTeacherPeriods ? `Over your limit of ${m.maxTeacherPeriods}: speak to the Head Teacher.` : `Your limit is ${m.maxTeacherPeriods}`} />
          </div>

          <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-4">
            {classes.map((c) => (
              <Card key={c.armId}>
                <CardHeader icon="meeting_room" title={c.armName} subtitle={`${c.learners} learner${c.learners === 1 ? '' : 's'}`} />
                <ul className="divide-y divide-slate-100">
                  {c.lines.map((l) => (
                    <li key={l.subjectId} className="px-5 py-3 flex items-center gap-3">
                      <Icon name={l.icon || 'menu_book'} className="text-[20px] text-blue-700" />
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-semibold text-slate-900">{l.subjectName}</p>
                        <p className="text-xs text-slate-500">{periodsText(l.periodsPerWeek)}{l.compulsory ? '' : ' · elective'}</p>
                      </div>
                      {m.term && <ScoreLink termId={m.term.id} armId={l.armId} subjectId={l.subjectId} s={sheetOf(l.armId, l.subjectId)} upcoming={m.term.status === 'UPCOMING'} />}
                    </li>
                  ))}
                </ul>
              </Card>
            ))}
          </div>

          <Card className="overflow-hidden">
            <CardHeader icon="list" title="All my subjects and classes"
              subtitle={m.term ? `${longDate(m.term.start)} to ${longDate(m.term.end)}` : undefined} />
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-[11px] font-bold uppercase tracking-wide text-slate-500 bg-slate-50 border-b border-slate-100">
                    <th className="px-5 py-2.5">Class</th>
                    <th className="px-3 py-2.5">Subject</th>
                    <th className="px-3 py-2.5">Load</th>
                    <th className="px-3 py-2.5 text-right">Learners</th>
                    <th className="px-5 py-2.5">Scores</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {pager.pageRows.map((l) => (
                    <tr key={l.armId + l.subjectId}>
                      <td className="px-5 py-2.5 font-semibold text-slate-900">{l.armName}</td>
                      <td className="px-3 py-2.5">
                        <span className="flex items-center gap-2 flex-wrap">{l.subjectName} <CodeChip code={l.code} />
                          {!l.compulsory && <Pill cls="bg-slate-100 text-slate-600">Elective</Pill>}</span>
                      </td>
                      <td className="px-3 py-2.5 text-xs text-slate-700 whitespace-nowrap">{periodsText(l.periodsPerWeek)}</td>
                      <td className="px-3 py-2.5 text-right">{l.learners}</td>
                      <td className="px-5 py-2.5">
                        {(() => { const s = sheetOf(l.armId, l.subjectId); return s ? <Pill cls={SHEET_STATUS[s.status].cls}>{SHEET_STATUS[s.status].label} · {s.complete}/{s.learners}</Pill> : null })()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <TablePager pager={pager} noun="subjects" />
          </Card>
          <p className="text-xs text-slate-500 flex items-center gap-1">
            <Icon name="info" className="text-[14px]" />
            Something wrong? Ask the School Admin, Principal or Head Teacher to change your teaching assignments.
          </p>
        </div>
      )}
    </AttendanceShell>
  )
}

function Figure({ icon, label, value, note }: { icon: string; label: string; value: number; note?: string }) {
  return (
    <Card className="p-5 flex items-start gap-4">
      <span className="w-10 h-10 rounded-lg bg-blue-50 text-blue-700 flex items-center justify-center shrink-0">
        <Icon name={icon} className="text-[22px]" />
      </span>
      <div>
        <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</p>
        <p className="text-2xl font-bold text-slate-900">{value}</p>
        {note && <p className="text-xs text-amber-700 mt-0.5">{note}</p>}
      </div>
    </Card>
  )
}

function ScoreLink({ termId, armId, subjectId, s, upcoming }: { termId: string; armId: string; subjectId: string; s?: SheetSummary; upcoming: boolean }) {
  if (upcoming) return <span className="text-xs text-slate-400">Opens when the term starts</span>
  const st = s ? SHEET_STATUS[s.status] : SHEET_STATUS.NOT_STARTED
  const label = !s || s.status === 'NOT_STARTED' ? 'Enter scores' : s.status === 'SUBMITTED' ? 'View scores' : 'Continue'
  return (
    <div className="flex flex-col items-end gap-1 shrink-0">
      <Link to={sheetPath(termId, armId, subjectId)} className="px-3 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700 flex items-center gap-1">
        <Icon name="edit_note" className="text-[16px]" /> {label}
      </Link>
      {s && s.status !== 'NOT_STARTED' && <span className={`text-[11px] font-semibold px-1.5 rounded ${st.cls}`}>{st.label} · {s.complete}/{s.learners}</span>}
    </div>
  )
}
