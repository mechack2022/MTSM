// ============================================================================
// TEACHER - MY PROFILE
// ============================================================================
// The teacher's own staff record (read-only: the School Admin keeps it), the
// classes they lead, and their attendance this term.
// Data: /api/v1/teacher/me, /attendance/staff/me
// ============================================================================

import { useNavigate } from 'react-router-dom'
import { MySubjectsCard } from '@/components/staff/TeacherSubjectsCard'
import { useTeacherHome } from '@/hooks/use-teacher'
import { useMyTeaching } from '@/hooks/use-teaching'
import { useMyAttendance } from '@/hooks/use-staff-attendance'
import { SECTION_LABEL, errorText } from '@/lib/admissions/meta'
import { longDate, rateTone } from '@/lib/attendance/meta'
import { titleCase } from '@/lib/teacher/types'
import { formatPersonName } from '@/lib/format-name'
import { AttendanceShell, Card, CardHeader, EmptyState, Icon, Initials, RateRing, Rise, StatusBar, btn } from '@/components/attendance/ui'

export default function TeacherProfilePage() {
  const navigate = useNavigate()
  const { data: h, isLoading, error } = useTeacherHome()
  const me = useMyAttendance().data
  const p = h?.profile

  const field = (label: string, value: string | null | undefined) => (
    <div>
      <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">{label}</p>
      <p className="text-sm text-slate-900 mt-0.5">{value || '–'}</p>
    </div>
  )

  return (
    <AttendanceShell title="My profile" subtitle="Your staff record at this school" crumbs={[{ label: 'My Profile' }]}>
      {isLoading ? (
        <div className="h-96 rounded-xl bg-slate-200/60 animate-pulse" />
      ) : error || !h ? (
        <Card className="p-6 text-sm text-red-700">{errorText(error, 'Your profile could not be loaded.')}</Card>
      ) : !p ? (
        <Card>
          <EmptyState icon="badge" title="Your login is not linked to a staff record" body="Ask the School Admin to add you in the Staff Directory with this email address." />
        </Card>
      ) : (
        <div className="grid lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-6">
            <Rise>
              <Card>
                <div className="p-6 flex items-center gap-5 border-b border-slate-100">
                  <Initials name={`${p.firstName} ${p.lastName}`} className="w-16 h-16 text-xl" />
                  <div>
                    <p className="text-xl font-bold text-slate-900">{formatPersonName(`${p.firstName} ${p.lastName}`)}</p>
                    <p className="text-sm text-slate-600">
                      {p.role ?? 'Staff'}
                      {p.section ? ` · ${SECTION_LABEL[p.section]}` : ''}
                      {p.school ? ` · ${p.school}` : ''}
                    </p>
                  </div>
                </div>
                <div className="p-6 grid sm:grid-cols-3 gap-5">
                  {field('Staff number', p.staffNumber)}
                  {field('Email', p.email)}
                  {field('Phone', p.phone)}
                  {field('Department', p.department)}
                  {field('Highest qualification', titleCase(p.qualification))}
                  {field('TRCN number', p.trcnNumber ? `${p.trcnNumber}${p.trcnVerified ? ' (verified)' : ''}` : null)}
                  {field('Employment', [titleCase(p.employmentType), titleCase(p.employmentStatus)].filter(Boolean).join(' · '))}
                  {field('Employed since', p.dateOfEmployment ? longDate(p.dateOfEmployment) : null)}
                  {field('Gender', titleCase(p.gender))}
                </div>
                <p className="px-6 pb-5 text-xs text-slate-500 flex items-center gap-1">
                  <Icon name="info" className="text-[14px]" />
                  Something wrong? Ask the School Admin to correct your staff record.
                </p>
              </Card>
            </Rise>
            <Rise i={1}>
              <Card>
                <CardHeader icon="assignment_ind" title="What I teach" />
                <div className="p-5 space-y-4">
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-2">Class teacher of</p>
                    {h.classes.length === 0 ? (
                      <p className="text-sm text-slate-600">No class yet.</p>
                    ) : (
                      <div className="flex flex-wrap gap-2">
                        {h.classes.map((c) => (
                          <button
                            key={c.armId}
                            type="button"
                            onClick={() => navigate(`/teacher/classes/${c.armId}`)}
                            className="px-3 py-2 rounded-lg bg-blue-50 text-blue-800 text-sm font-semibold hover:bg-blue-100 flex items-center gap-2"
                          >
                            {c.name}
                            <span className="text-xs font-medium text-blue-600">{c.learners} learners</span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">Subjects</p>
                    <MySubjects onOpen={() => navigate('/teacher/teaching')} />
                  </div>
                </div>
              </Card>
            </Rise>
            <Rise i={1}>
              <MySubjectsCard />
            </Rise>
          </div>
          {me?.staffId && (
            <Rise i={2}>
              <Card>
                <CardHeader icon="event_available" title="My attendance" subtitle={me.term ?? 'This term'} />
                <div className="p-5 flex items-center gap-4">
                  <RateRing rate={me.termToDate.rate} size={72} stroke={7}>
                    <span className={`text-base font-bold tabular-nums ${rateTone(me.termToDate.rate).text}`}>{me.termToDate.rate == null ? '–' : `${me.termToDate.rate}%`}</span>
                  </RateRing>
                  <div className="text-sm text-slate-600 space-y-0.5">
                    <p>
                      <b className="text-slate-900">{me.termToDate.present}</b> on time · <b className="text-slate-900">{me.termToDate.late}</b> late
                    </p>
                    <p>
                      <b className="text-slate-900">{me.termToDate.absent}</b> absent · <b className="text-slate-900">{me.termToDate.excused}</b> excused
                    </p>
                  </div>
                </div>
                <div className="px-5 pb-5">
                  <StatusBar counts={me.termToDate} />
                  <button type="button" className={`${btn.ghost} mt-3 -ml-3`} onClick={() => navigate('/staff-attendance')}>
                    Sign in and my full record
                    <Icon name="arrow_forward" className="text-[16px]" />
                  </button>
                </div>
              </Card>
            </Rise>
          )}
        </div>
      )}
    </AttendanceShell>
  )
}

function MySubjects({ onOpen }: { onOpen: () => void }) {
  const { data } = useMyTeaching()
  if (!data) return <p className="text-sm text-slate-500">Loading…</p>
  if (data.lines.length === 0) return <p className="text-sm text-slate-600">No subjects this term yet.</p>
  return (
    <div className="flex flex-wrap items-center gap-2">
      {data.lines.map((l) => (
        <span key={l.armId + l.subjectId} className="px-3 py-1.5 rounded-lg bg-slate-100 text-sm text-slate-800">
          <b className="font-semibold">{l.armName}</b> {l.subjectName}
        </span>
      ))}
      <button type="button" onClick={onOpen} className="text-sm font-semibold text-blue-700 hover:underline">
        {data.periods} periods a week · see all
      </button>
    </div>
  )
}
