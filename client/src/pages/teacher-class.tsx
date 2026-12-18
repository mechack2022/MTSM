// ============================================================================
// TEACHER - MY CLASS
// ============================================================================
// A class teacher's own class arm: every learner with today's mark, the term's
// attendance, the primary guardian's contact and a medical flag. A learner
// opens their school record (read-only) and their attendance.
// Data: GET /api/v1/teacher/classes/{armId}/learners, /teacher/learners/{id}
// ============================================================================

import { useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useClassLearners, useTeacherLearner } from '@/hooks/use-teacher'
import { useAttendanceOverview } from '@/hooks/use-attendance'
import { SECTION_LABEL, errorText } from '@/lib/admissions/meta'
import { isoDate, rateTone, type AttendanceStatus } from '@/lib/attendance/meta'
import { age, titleCase, type LearnerRow } from '@/lib/teacher/types'
import { formatPersonName } from '@/lib/format-name'
import { TablePager, usePagination } from '@/components/table/TablePager'
import {
  AttendanceShell,
  Card,
  CardHeader,
  CountUp,
  Dialog,
  EmptyState,
  Icon,
  Initials,
  RateRing,
  Rise,
  StatusChip,
  StudentRecordDialog,
  btn,
} from '@/components/attendance/ui'

type Filter = 'all' | 'absent' | 'low' | 'medical'

export default function TeacherClassPage() {
  const { armId } = useParams()
  const navigate = useNavigate()
  const { data: c, isLoading, error } = useClassLearners(armId)
  const card = useAttendanceOverview(isoDate(new Date())).data?.arms.find((a) => a.armId === armId)
  const [filter, setFilter] = useState<Filter>('all')
  const [q, setQ] = useState('')
  const [open, setOpen] = useState<string | null>(null)
  const [record, setRecord] = useState<string | null>(null)

  const rows = c?.learners ?? []
  const counts = {
    all: rows.length,
    absent: rows.filter((r) => r.today === 'ABSENT').length,
    low: rows.filter((r) => r.termRate !== null && r.termRate < 75).length,
    medical: rows.filter((r) => r.medicalNeeds).length,
  }
  const shown = useMemo(() => {
    const s = q.trim().toLowerCase()
    return rows
      .filter((r) =>
        filter === 'absent' ? r.today === 'ABSENT' : filter === 'low' ? r.termRate !== null && r.termRate < 75 : filter === 'medical' ? r.medicalNeeds : true,
      )
      .filter((r) => !s || `${r.firstName} ${r.lastName} ${r.admissionNumber} ${r.guardianName ?? ''}`.toLowerCase().includes(s))
      .sort((a, b) => a.lastName.localeCompare(b.lastName) || a.firstName.localeCompare(b.firstName))
  }, [rows, filter, q])
  const pager = usePagination(shown, { resetOn: [filter, q] })
  const boys = rows.filter((r) => r.gender?.toUpperCase() === 'MALE').length
  const girls = rows.filter((r) => r.gender?.toUpperCase() === 'FEMALE').length
  const today = rows.reduce((n, r) => (r.today === 'PRESENT' || r.today === 'LATE' ? n + 1 : n), 0)

  return (
    <AttendanceShell
      title={c?.arm ?? 'My class'}
      subtitle={c ? `${SECTION_LABEL[c.section]} · your class${c.term ? ` · ${c.term}` : ''}` : 'Your class'}
      crumbs={[{ label: 'My Class' }, { label: c?.arm ?? 'Learners' }]}
      actions={
        armId && (
          <>
          <button type="button" className={btn.secondary + ' flex items-center gap-2'} onClick={() => navigate(`/results/${armId}`)}>
            <Icon name="assignment" className="text-[18px]" /> Term results
          </button>
          <button type="button" className={btn.primary} onClick={() => navigate(`/student-attendance/register/${armId}`)}>
            <Icon name="fact_check" className="text-[18px]" />
            {c?.registerTaken ? "Open today's register" : "Take today's register"}
          </button>
          </>
        )
      }
    >
      {isLoading ? (
        <div className="h-96 rounded-xl bg-slate-200/60 animate-pulse" />
      ) : error || !c ? (
        <Card className="p-6 text-sm text-red-700">{errorText(error, 'This class could not be loaded.')}</Card>
      ) : (
        <>
          <div className="grid sm:grid-cols-2 xl:grid-cols-4 gap-4">
            <Tile i={0} icon="groups" label="Learners" value={rows.length} note={`${boys} boys · ${girls} girls`} />
            <Tile
              i={1}
              icon="fact_check"
              label="In school today"
              value={c.registerTaken ? today : null}
              note={c.registerTaken ? `${counts.absent} absent` : 'Register not taken yet'}
              warn={!c.registerTaken}
            />
            <Rise i={2}>
              <Card className="p-5 h-full flex items-center gap-4">
                <RateRing rate={card?.termRate ?? null} size={64} stroke={6}>
                  <span className={`text-sm font-bold tabular-nums ${rateTone(card?.termRate ?? null).text}`}>{card?.termRate == null ? '–' : `${card.termRate}%`}</span>
                </RateRing>
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Class attendance</p>
                  <p className="text-sm text-slate-600 mt-1">{c.term ?? 'This term'} so far</p>
                </div>
              </Card>
            </Rise>
            <Tile i={3} icon="medical_information" label="Medical needs" value={counts.medical} note="Conditions, allergies or notes" />
          </div>

          <Rise i={4}>
            <Card>
              <CardHeader icon="group" title="Learners" subtitle="The primary guardian of each learner. Open a learner for their record and attendance." />
              {rows.length === 0 ? (
                <EmptyState icon="person_off" title="No learners in this class yet" body="Learners appear here once they are enrolled into this class arm." />
              ) : (
                <>
                  <div className="px-5 py-3 flex flex-wrap items-center gap-3 border-b border-slate-100">
                    <div className="flex rounded-lg bg-slate-100 p-1 text-sm">
                      {(
                        [
                          ['all', 'All'],
                          ['absent', 'Absent today'],
                          ['low', 'Below 75%'],
                          ['medical', 'Medical needs'],
                        ] as [Filter, string][]
                      ).map(([k, l]) => (
                        <button
                          key={k}
                          type="button"
                          onClick={() => setFilter(k)}
                          className={`px-3 py-1.5 rounded-md font-semibold transition-colors ${filter === k ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'}`}
                        >
                          {l} <span className="text-slate-400 font-medium">{counts[k]}</span>
                        </button>
                      ))}
                    </div>
                    <div className="relative">
                      <Icon name="search" className="absolute left-3 top-1/2 -translate-y-1/2 text-[18px] text-slate-400" />
                      <input
                        value={q}
                        onChange={(e) => setQ(e.target.value)}
                        placeholder="Find a learner or guardian"
                        className="pl-9 pr-3 py-2 w-64 rounded-lg bg-slate-50 border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600/30 focus:border-blue-600"
                      />
                    </div>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="text-left text-[11px] font-bold uppercase tracking-wider text-slate-500 border-b border-slate-100">
                          <th className="px-5 py-3">Learner</th>
                          <th className="px-3 py-3">Age</th>
                          <th className="px-3 py-3">Today</th>
                          <th className="px-3 py-3 text-right">Term</th>
                          <th className="px-3 py-3 text-right">Absent</th>
                          <th className="px-3 py-3">Guardian</th>
                          <th className="px-5 py-3">Contact</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {pager.pageRows.map((r) => (
                          <Row key={r.studentId} r={r} onOpen={() => setOpen(r.studentId)} />
                        ))}
                        {shown.length === 0 && (
                          <tr>
                            <td colSpan={7} className="px-5 py-10 text-center text-sm text-slate-500">
                              No learner matches.
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                  <TablePager pager={pager} noun="learners" />
                </>
              )}
            </Card>
          </Rise>
        </>
      )}
      {open && (
        <LearnerDialog
          id={open}
          onClose={() => setOpen(null)}
          onAttendance={() => {
            setRecord(open)
            setOpen(null)
          }}
        />
      )}
      {record && <StudentRecordDialog studentId={record} onClose={() => setRecord(null)} />}
    </AttendanceShell>
  )
}

function Tile({ i, icon, label, value, note, warn }: { i: number; icon: string; label: string; value: number | null; note: string; warn?: boolean }) {
  return (
    <Rise i={i}>
      <Card className="p-5 h-full">
        <div className="flex items-start justify-between">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">{label}</p>
          <span className="w-8 h-8 rounded-lg bg-blue-50 text-blue-700 flex items-center justify-center">
            <Icon name={icon} className="text-[18px]" />
          </span>
        </div>
        <p className="text-3xl font-bold text-slate-900 tabular-nums mt-2">{value === null ? '–' : <CountUp value={value} />}</p>
        <p className={`text-xs mt-1 ${warn ? 'text-amber-700 font-semibold' : 'text-slate-500'}`}>{note}</p>
      </Card>
    </Rise>
  )
}

function Row({ r, onOpen }: { r: LearnerRow; onOpen: () => void }) {
  const name = formatPersonName(`${r.firstName} ${r.lastName}`)
  const a = age(r.dateOfBirth)
  return (
    <tr className="hover:bg-slate-50/70 cursor-pointer" onClick={onOpen}>
      <td className="px-5 py-3">
        <div className="flex items-center gap-3">
          <Initials name={name} />
          <div className="min-w-0">
            <p className="font-semibold text-slate-900 flex items-center gap-1.5">
              {name}
              {r.medicalNeeds && <Icon name="medical_information" className="text-[16px] text-red-500" />}
            </p>
            <p className="text-xs text-slate-500">
              {r.admissionNumber}
              {r.gender ? ` · ${titleCase(r.gender)}` : ''}
            </p>
          </div>
        </div>
      </td>
      <td className="px-3 py-3 text-slate-700 tabular-nums">{a ?? '–'}</td>
      <td className="px-3 py-3">{r.today ? <StatusChip status={r.today as AttendanceStatus} /> : <span className="text-xs text-slate-400">Not marked</span>}</td>
      <td className={`px-3 py-3 text-right font-semibold tabular-nums ${rateTone(r.termRate).text}`}>{r.termRate === null ? '–' : `${r.termRate}%`}</td>
      <td className="px-3 py-3 text-right tabular-nums text-slate-700">{r.absences}</td>
      <td className="px-3 py-3">
        {r.guardianName ? (
          <>
            <p className="text-slate-800">{formatPersonName(r.guardianName)}</p>
            <p className="text-xs text-slate-500">{titleCase(r.guardianRelationship)}</p>
          </>
        ) : (
          <span className="text-xs text-slate-400">No guardian linked</span>
        )}
      </td>
      <td className="px-5 py-3" onClick={(e) => e.stopPropagation()}>
        <div className="flex flex-col gap-0.5 text-xs">
          {r.guardianPhone && (
            <a href={`tel:${r.guardianPhone}`} className="text-blue-700 hover:underline flex items-center gap-1">
              <Icon name="call" className="text-[14px]" />
              {r.guardianPhone}
            </a>
          )}
          {r.guardianEmail && (
            <a href={`mailto:${r.guardianEmail}`} className="text-blue-700 hover:underline flex items-center gap-1 truncate max-w-[220px]">
              <Icon name="mail" className="text-[14px]" />
              {r.guardianEmail}
            </a>
          )}
        </div>
      </td>
    </tr>
  )
}

/** The learner's school record, read-only for the class teacher. */
function LearnerDialog({ id, onClose, onAttendance }: { id: string; onClose: () => void; onAttendance: () => void }) {
  const { data: s, isLoading, error } = useTeacherLearner(id)
  const field = (label: string, value: string | null | undefined) => (
    <div>
      <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">{label}</p>
      <p className="text-sm text-slate-900 mt-0.5">{value || '–'}</p>
    </div>
  )
  const medical = s ? [...s.medicalConditions, ...s.allergies.map((x) => `Allergy: ${x}`)] : []
  return (
    <Dialog
      title={s ? formatPersonName(s.fullName || `${s.firstName} ${s.lastName}`) : 'Learner'}
      icon="person"
      wide
      onClose={onClose}
      footer={
        <>
          <button type="button" className={btn.secondary} onClick={onClose}>
            Close
          </button>
          <button type="button" className={btn.primary} onClick={onAttendance}>
            <Icon name="event_available" className="text-[18px]" />
            Attendance record
          </button>
        </>
      }
    >
      {isLoading ? (
        <div className="h-48 rounded-lg bg-slate-100 animate-pulse" />
      ) : error || !s ? (
        <p className="text-sm text-red-700">{errorText(error, 'This learner could not be loaded.')}</p>
      ) : (
        <div className="space-y-5">
          <div className="flex items-center gap-4">
            {s.photoUrl ? (
              <img src={s.photoUrl} alt="" className="w-16 h-16 rounded-xl object-cover" />
            ) : (
              <Initials name={s.fullName || `${s.firstName} ${s.lastName}`} className="w-16 h-16 text-lg" />
            )}
            <div>
              <p className="text-sm text-slate-600">
                {s.admissionNumber} · {s.classArmName ?? ''}
              </p>
              <p className="text-sm text-slate-600">
                {titleCase(s.gender)}
                {age(s.dateOfBirth) !== null ? ` · ${age(s.dateOfBirth)} years` : ''}
              </p>
            </div>
          </div>
          <div className="grid sm:grid-cols-3 gap-4">
            {field('Date of birth', s.dateOfBirth)}
            {field('Blood group', s.bloodGroup)}
            {field('Genotype', s.genotype)}
            {field('Transport', titleCase(s.transportMode))}
            {field('Residency', titleCase(s.residencyStatus))}
            {field('Emergency contact', s.emergencyContactPhone ? `${s.emergencyContactPhone}${s.emergencyContactRelationship ? ` (${titleCase(s.emergencyContactRelationship)})` : ''}` : null)}
          </div>
          <div className={`rounded-lg p-4 ${medical.length || s.medicalNotes ? 'bg-red-50 ring-1 ring-red-100' : 'bg-slate-50'}`}>
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1">
              <Icon name="medical_information" className="text-[14px]" />
              Medical
            </p>
            {medical.length === 0 && !s.medicalNotes ? (
              <p className="text-sm text-slate-600 mt-1">Nothing recorded.</p>
            ) : (
              <>
                {medical.length > 0 && <p className="text-sm text-slate-900 mt-1">{medical.join(' · ')}</p>}
                {s.medicalNotes && <p className="text-sm text-slate-700 mt-1">{s.medicalNotes}</p>}
              </>
            )}
          </div>
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-2">Guardians</p>
            {s.guardians.length === 0 ? (
              <p className="text-sm text-slate-600">No guardian linked.</p>
            ) : (
              <ul className="divide-y divide-slate-100 rounded-lg ring-1 ring-slate-200">
                {s.guardians.map((g) => (
                  <li key={g.linkId} className="px-4 py-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
                    <span className="font-semibold text-slate-900">{formatPersonName(g.fullName)}</span>
                    <span className="text-slate-500">{titleCase(g.relationship)}</span>
                    {g.primary && <span className="text-[11px] font-bold text-blue-700 uppercase">Primary</span>}
                    <span className="ml-auto flex gap-4">
                      {g.phone && (
                        <a href={`tel:${g.phone}`} className="text-blue-700 hover:underline">
                          {g.phone}
                        </a>
                      )}
                      <a href={`mailto:${g.email}`} className="text-blue-700 hover:underline">
                        {g.email}
                      </a>
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <p className="text-xs text-slate-500">Changes to a learner's record are made by the School Admin.</p>
        </div>
      )}
    </Dialog>
  )
}
