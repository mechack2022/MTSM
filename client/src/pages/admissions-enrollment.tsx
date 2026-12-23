// ============================================================================
// ADMISSIONS & ENROLLMENT - APPLICANT PIPELINE (school)
// ============================================================================
// Applicants are not students: they have no class seat, admission number or
// guardian account. They move through the tenant's admission pipeline and
// only become students when the School Admin confirms enrolment (which opens
// the real Enroll Student form, pre-filled from the application).
// Data: /api/v1/admissions/applications, intakes and the tenant pipeline.
// ============================================================================

import { useSchoolTiers } from '@/hooks/use-schools'
import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { CodeSetLabel } from '@/components/code-sets/CodeSetField'
import { useApplications, useIntakes, usePipeline } from '@/hooks/use-admissions'
import { TablePager, usePagination } from '@/components/table/TablePager'
import { AdmissionsShell, Card, EmptyState, Icon, Pill, Stat, StatusPill, btn, inputCls } from '@/components/admissions/ui'
import {
  CLASS_LEVELS,
  SECTIONS,
  SECTION_LABEL,
  STAGE_TYPE_META,
  activeStages,
  ageOn,
  errorText,
  fmtDate,
  fullName,
  offerLapsed,
  type Application,
} from '@/lib/admissions/meta'
import type { SchoolSection } from '@/types/class-arm'
import { formatPersonName } from '@/lib/format-name'

type View = 'all' | 'closed' | 'enrolled' | string

const CLOSED = ['NOT_ADMITTED', 'WITHDRAWN', 'DECLINED']

export default function AdmissionsEnrollmentPage() {
  const navigate = useNavigate()
  const { data: applications = [], isLoading, error } = useApplications()
  const { data: intakes = [] } = useIntakes()
  const schoolTiers = useSchoolTiers()
  const { data: pipeline } = usePipeline()
  const stages = activeStages(pipeline)
  const [intakeId, setIntakeId] = useState('ALL')
  // Default to the open intake once intakes have loaded. With several open (e.g. a First and a
  // Second Term intake) show them all, so no applicant is hidden behind an intake picked for you.
  const openIntakes = intakes.filter((i) => i.status === 'OPEN')
  const openIntakeId = openIntakes.length === 1 ? openIntakes[0].id : undefined
  const [defaulted, setDefaulted] = useState(false)
  useEffect(() => {
    if (!defaulted && intakes.length) {
      if (openIntakeId) setIntakeId(openIntakeId)
      setDefaulted(true)
    }
  }, [defaulted, intakes.length, openIntakeId])
  const [tier, setTier] = useState<'ALL' | SchoolSection>('ALL')
  const [search, setSearch] = useState('')
  const [view, setView] = useState<View>('all')

  const inIntake = applications.filter((a) => (intakeId === 'ALL' || a.intakeId === intakeId) && (tier === 'ALL' || a.section === tier))
  const open = inIntake.filter((a) => !CLOSED.includes(a.status) && a.status !== 'ENROLLED')
  const rows = useMemo(() => {
    const q = search.trim().toLowerCase()
    return inIntake
      .filter((a) => {
        if (view === 'all') return true
        if (view === 'closed') return CLOSED.includes(a.status)
        if (view === 'enrolled') return a.status === 'ENROLLED'
        return a.stageId === view && !CLOSED.includes(a.status) && a.status !== 'ENROLLED'
      })
      .filter((a) => !q || fullName(a).toLowerCase().includes(q) || a.ref.toLowerCase().includes(q) || a.guardian.phone.includes(q))
  }, [inIntake, view, search])
  const pager = usePagination(rows, { pageSize: 20, resetOn: [intakeId, tier, view, search] })

  const testStage = stages.find((s) => s.type === 'ENTRANCE_TEST')
  const awaitingResult = open.filter((a) => (a.stageType === 'ENTRANCE_TEST' || a.stageId === testStage?.id) && !a.result).length
  const offers = open.filter((a) => a.status === 'OFFERED' && !offerLapsed(a)).length

  return (
    <AdmissionsShell
      title="Admissions & Enrollment"
      subtitle="Applicants move through the admission pipeline set by your trust. They become learners only when the School Admin confirms enrolment."
      crumbs={[{ label: 'Admissions' }, { label: 'Applicant pipeline' }]}
      actions={
        <>
          <button type="button" className={btn.secondary} onClick={() => navigate('/admissions/tests')}>
            <span className="flex items-center gap-2">
              <Icon name="quiz" className="text-[18px]" />
              Entrance tests
            </span>
          </button>
          <button type="button" className={btn.primary} onClick={() => navigate('/admissions/new')}>
            <Icon name="person_add" className="text-[18px]" />
            Register applicant
          </button>
        </>
      }
    >

      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <Stat icon="inbox" label="Applications" value={inIntake.length} hint={`${open.length} in progress`} />
        <Stat icon="quiz" label="Awaiting test result" value={awaitingResult} tone="amber" />
        <Stat icon="mark_email_read" label="Offers outstanding" value={offers} tone="teal" />
        <Stat icon="school" label="Enrolled" value={inIntake.filter((a) => a.status === 'ENROLLED').length} tone="teal" />
        <Stat icon="block" label="Not admitted / withdrawn" value={inIntake.filter((a) => CLOSED.includes(a.status)).length} tone="slate" />
      </div>

      <Card>
        <div className="p-4 flex flex-wrap items-center gap-3 border-b border-slate-100">
          <div className="relative flex-1 min-w-[220px]">
            <Icon name="search" className="absolute left-3 top-1/2 -translate-y-1/2 text-[18px] text-slate-400" />
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search by name, reference or guardian phone" className={`${inputCls} pl-9`} />
          </div>
          <select value={intakeId} onChange={(e) => setIntakeId(e.target.value)} className={`${inputCls} w-auto`} aria-label="Intake">
            <option value="ALL">All intakes</option>
            {intakes.map((i) => (
              <option key={i.id} value={i.id}>
                {i.name}
                {i.status === 'CLOSED' ? ' (closed)' : ''} · {applications.filter((a) => a.intakeId === i.id).length}
              </option>
            ))}
          </select>
          <select value={tier} onChange={(e) => setTier(e.target.value as 'ALL' | SchoolSection)} className={`${inputCls} w-auto`} aria-label="Tier">
            <option value="ALL">All tiers</option>
            {schoolTiers.pick(SECTIONS).map((s) => (
              <option key={s} value={s}>
                {SECTION_LABEL[s]}
              </option>
            ))}
          </select>
          <button type="button" className={btn.ghost} onClick={() => navigate('/admissions/intakes')}>
            <Icon name="event_note" className="text-[18px]" />
            Manage intakes
          </button>
        </div>

        {/* Stage tabs */}
        <div className="px-4 pt-3 flex items-center gap-2 overflow-x-auto border-b border-slate-100">
          {[
            { id: 'all', label: 'All', icon: 'apps', n: inIntake.length },
            ...stages.map((s) => ({ id: s.id, label: s.name, icon: STAGE_TYPE_META[s.type].icon, n: open.filter((a) => a.stageId === s.id).length })),
            { id: 'enrolled', label: 'Enrolled', icon: 'school', n: inIntake.filter((a) => a.status === 'ENROLLED').length },
            { id: 'closed', label: 'Not admitted / withdrawn', icon: 'block', n: inIntake.filter((a) => CLOSED.includes(a.status)).length },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setView(t.id)}
              className={`px-3 py-2 rounded-t-lg text-sm font-semibold flex items-center gap-1.5 whitespace-nowrap border-b-2 -mb-px ${
                view === t.id ? 'border-blue-600 text-blue-700' : 'border-transparent text-slate-500 hover:text-slate-800'
              }`}
            >
              <Icon name={t.icon} className="text-[17px]" />
              {t.label}
              <span className={`px-1.5 rounded-full text-[11px] ${view === t.id ? 'bg-blue-100' : 'bg-slate-100'}`}>{t.n}</span>
            </button>
          ))}
        </div>

        {isLoading || error ? (
          <EmptyState icon={error ? 'error' : 'hourglass_empty'} title={error ? 'Could not load applicants' : 'Loading applicants…'} body={error ? errorText(error) : undefined} />
        ) : rows.length === 0 ? (
          <EmptyState
            icon="inbox"
            title="No applicants here"
            body={search ? 'No applicant matches your search.' : 'Register an applicant to start their admission.'}
            action={
              <button type="button" className={btn.primary} onClick={() => navigate('/admissions/new')}>
                <Icon name="person_add" className="text-[18px]" />
                Register applicant
              </button>
            }
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs font-semibold text-slate-500 uppercase tracking-wide bg-slate-50">
                  <th className="px-5 py-3">Applicant</th>
                  <th className="px-5 py-3">Applying for</th>
                  <th className="px-5 py-3">Guardian</th>
                  <th className="px-5 py-3">Stage</th>
                  <th className="px-5 py-3">Entrance test</th>
                  <th className="px-5 py-3">Payment</th>
                  <th className="px-5 py-3 text-right">Next step</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {pager.pageRows.map((a) => (
                  <Row key={a.id} a={a} onOpen={() => navigate(`/admissions/applications/${a.id}`)} stageName={a.stageName ?? '—'} />
                ))}
              </tbody>
            </table>
          </div>
        )}
        {!isLoading && !error && <TablePager pager={pager} noun="applicants" />}
      </Card>

      <p className="text-xs text-slate-500">
        Class levels this intake accepts:{' '}
        {(intakes.find((i) => i.id === intakeId)?.sections ?? schoolTiers.pick(SECTIONS)).map((s) => `${SECTION_LABEL[s]} (${CLASS_LEVELS[s][0]}–${CLASS_LEVELS[s][CLASS_LEVELS[s].length - 1]})`).join(' · ')}
      </p>
    </AdmissionsShell>
  )
}

function Row({ a, onOpen, stageName }: { a: Application; onOpen: () => void; stageName: string }) {
  const initials = `${a.firstName[0] ?? ""}${a.lastName[0] ?? ""}`.toUpperCase()
  const sit = a.sitting
  return (
    <tr className="hover:bg-slate-50 cursor-pointer" onClick={onOpen}>
      <td className="px-5 py-3">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-full bg-blue-100 text-blue-700 text-xs font-bold flex items-center justify-center">{initials}</div>
          <div>
            <p className="font-semibold text-slate-900">{fullName(a)}</p>
            <p className="text-xs text-slate-500">
              {a.ref} · {ageOn(a.dateOfBirth)} yrs · <CodeSetLabel codeSet="GENDER" value={a.gender} />
            </p>
          </div>
        </div>
      </td>
      <td className="px-5 py-3">
        <p className="font-medium text-slate-900">{a.level}</p>
        <p className="text-xs text-slate-500"><CodeSetLabel codeSet="ADMISSION_TYPE" value={a.admissionType} /></p>
      </td>
      <td className="px-5 py-3">
        <p className="text-slate-900">
          {formatPersonName(a.guardian.firstName)} {formatPersonName(a.guardian.lastName)}
        </p>
        <p className="text-xs text-slate-500">{a.guardian.phone}</p>
      </td>
      <td className="px-5 py-3">
        <p className="font-medium text-slate-900">{a.status === 'ENROLLED' ? 'Enrolled' : stageName}</p>
        <div className="mt-1">
          <StatusPill status={a.status} />
        </div>
        {a.offer?.answeredAt && a.status !== 'IN_PROGRESS' && (
          <p className="text-[11px] text-slate-500 mt-1">
            {a.offer.answeredVia === 'GUARDIAN_LINK' ? 'By the guardian online' : `Recorded by ${a.offer.answeredBy}`} · {fmtDate(a.offer.answeredAt.slice(0, 10))}
          </p>
        )}
        {a.status === 'OFFERED' && a.offer && (
          <p className={`text-[11px] mt-1 ${a.offer.linkState === 'OPEN' ? 'text-slate-500' : 'text-red-700 font-semibold'}`}>
            {a.offer.linkState === 'OPEN'
              ? `Waiting for the guardian · until ${fmtDate(a.offer.respondBy ?? '')}`
              : a.offer.linkState === 'EXPIRED'
                ? 'Offer lapsed: seat released'
                : 'Offer link locked: send a new one'}
          </p>
        )}
        {a.waitlistPosition && (
          <p className="text-[11px] mt-1 text-amber-800 font-semibold flex items-center gap-1">
            <Icon name="format_list_numbered" className="text-[13px]" />
            Waiting list #{a.waitlistPosition}
          </p>
        )}
      </td>
      <td className="px-5 py-3">
        {a.exemption ? (
          <Pill cls="bg-teal-100 text-teal-700">
            <Icon name="verified_user" className="text-[12px]" />
            Exempt
          </Pill>
        ) : a.result ? (
          <Pill cls={a.result.passed ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}>
            <Icon name="lock" className="text-[12px]" />
            {a.result.pct}% · {a.result.passed ? 'Passed' : 'Failed'}
          </Pill>
        ) : sit ? (
          <span className="text-xs text-slate-600">
            {sit.status === 'SUBMITTED' ? 'Sat · awaiting result' : sit.status === 'ABSENT' ? 'Absent' : sit.status === 'IN_PROGRESS' ? 'Writing now' : `Scheduled · ${sit.candidateNo}`}
          </span>
        ) : (
          <span className="text-xs text-slate-400">Not scheduled</span>
        )}
      </td>
      <td className="px-5 py-3">
        {a.payment.status === 'PAID' ? <Pill cls="bg-green-100 text-green-700">Paid</Pill> : <span className="text-xs text-slate-400">Not paid</span>}
      </td>
      <td className="px-5 py-3 text-right">
        <span className="inline-flex items-center gap-1 text-blue-700 font-semibold text-xs">
          Open
          <Icon name="chevron_right" className="text-[16px]" />
        </span>
        <p className="text-[11px] text-slate-400 mt-0.5">since {fmtDate(a.createdAt)}</p>
      </td>
    </tr>
  )
}
