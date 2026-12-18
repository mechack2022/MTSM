// ============================================================================
// ADMISSIONS - PRINTABLE DOCUMENTS
// ============================================================================
// Opened in a new tab from the application page or a paper's Candidates tab.
// Print or "Save as PDF" from the toolbar; the toolbar is hidden on paper.
//  - /admissions/applications/:id/print/letter  admission letter
//  - /admissions/applications/:id/print/slip    the applicant's exam slip
//  - /admissions/tests/:id/print/slips          every candidate's slip, one per page
// Everything printed comes from the school's records: no made-up fees or text.
// ============================================================================

import type { ReactNode } from 'react'
import { useParams } from 'react-router-dom'
import { useApplication, useCandidates, useIntakes, usePaper } from '@/hooks/use-admissions'
import { useCurrentSchool } from '@/hooks/use-schools'
import { Icon } from '@/components/admissions/ui'
import { SECTION_LABEL, fmtDate, fullName, shortTime, type Application, type Candidate, type TestPaper } from '@/lib/admissions/meta'
import { formatFullName, formatOrgName, formatPersonName } from '@/lib/format-name'

type SchoolInfo = { name: string; address: string; contact: string; head: string | null }

function useSchoolInfo(): SchoolInfo {
  const { data: s } = useCurrentSchool()
  const place = [s?.physicalAddress, s?.localGovernmentName, s?.stateName].filter(Boolean).join(', ')
  return {
    name: formatOrgName(s?.name) || 'School',
    address: place,
    contact: [s?.schoolHeadPhone, s?.schoolHeadEmail].filter(Boolean).join(' · '),
    head: s?.schoolHeadName ? formatPersonName(s.schoolHeadName) : null,
  }
}

/** Grey screen with A4 sheets; on paper only the sheets print. */
function PrintShell({ title, ready, missing, children }: { title: string; ready: boolean; missing?: string | null; children: ReactNode }) {
  return (
    <div className="min-h-screen bg-slate-100 print:bg-white">
      <style>{'@page { size: A4; margin: 14mm; }'}</style>
      <div className="sticky top-0 z-10 bg-white border-b border-slate-200 px-6 py-3 flex items-center gap-3 print:hidden">
        <Icon name="description" className="text-[20px] text-slate-500" />
        <p className="font-semibold text-slate-900 flex-1">{title}</p>
        <button type="button" onClick={() => window.close()} className="px-3.5 py-2 rounded-lg text-sm font-semibold text-slate-700 hover:bg-slate-100">
          Close
        </button>
        <button
          type="button"
          disabled={!ready}
          onClick={() => window.print()}
          className="px-4 py-2 rounded-lg text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-50 flex items-center gap-2"
        >
          <Icon name="print" className="text-[18px]" />
          Print or save as PDF
        </button>
      </div>
      <div className="py-8 flex flex-col items-center gap-8 print:p-0 print:gap-0">
        {missing ? (
          <p className="text-sm text-slate-600 bg-white rounded-xl p-6 ring-1 ring-slate-200">{missing}</p>
        ) : !ready ? (
          <p className="text-sm text-slate-500">Loading…</p>
        ) : (
          children
        )}
      </div>
    </div>
  )
}

function Sheet({ children, last }: { children: ReactNode; last?: boolean }) {
  return (
    <section
      className={`w-[210mm] min-h-[297mm] bg-white shadow-sm ring-1 ring-slate-200 px-[16mm] py-[14mm] text-[13px] leading-relaxed text-slate-900 print:w-auto print:min-h-0 print:shadow-none print:ring-0 print:p-0 ${
        last ? '' : 'print:break-after-page'
      }`}
    >
      {children}
    </section>
  )
}

function Letterhead({ school, doc }: { school: SchoolInfo; doc: string }) {
  return (
    <header className="flex items-start justify-between gap-6 border-b-2 border-slate-900 pb-4 mb-6">
      <div>
        <p className="text-xl font-bold tracking-tight">{school.name}</p>
        {school.address && <p className="text-xs text-slate-600 mt-0.5">{school.address}</p>}
        {school.contact && <p className="text-xs text-slate-600">{school.contact}</p>}
      </div>
      <p className="text-xs font-semibold uppercase tracking-widest text-slate-500 whitespace-nowrap pt-1">{doc}</p>
    </header>
  )
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <tr>
      <td className="py-1.5 pr-4 text-slate-500 w-44 align-top">{label}</td>
      <td className="py-1.5 font-semibold align-top">{children}</td>
    </tr>
  )
}

// ---- Admission letter -------------------------------------------------------

export function AdmissionLetterPrintPage() {
  const { id } = useParams()
  const { data, isLoading } = useApplication(id)
  const { data: intakes = [] } = useIntakes()
  const school = useSchoolInfo()
  const a = data?.application
  const intake = intakes.find((i) => i.id === a?.intakeId)
  const offered = a && (a.status === 'OFFERED' || a.status === 'ACCEPTED' || a.status === 'ENROLLED')
  const missing = !isLoading && !a ? 'Application not found.' : a && !offered ? 'An admission letter can be printed once an offer of admission has been issued.' : null
  const g = a?.guardian

  return (
    <PrintShell title={a ? `Admission letter: ${fullName(a)}` : 'Admission letter'} ready={!!a} missing={missing}>
      {a && g && (
        <Sheet last>
          <Letterhead school={school} doc="Offer of admission" />
          <div className="flex justify-between text-xs text-slate-600 mb-6">
            <span>
              Ref: <b className="font-mono text-slate-900">{a.ref}</b>
            </span>
            <span>{fmtDate(a.offer?.issuedAt ?? new Date().toISOString())}</span>
          </div>
          <p className="mb-4">
            {formatFullName(g.firstName, g.lastName)}
            <br />
            <span className="text-slate-600">
              {g.phone}
              {g.email ? ` · ${g.email}` : ''}
            </span>
          </p>
          <p className="mb-4">Dear {formatFullName(g.firstName, g.lastName)},</p>
          <p className="font-bold uppercase tracking-wide mb-4">
            Offer of admission into {a.level}
            {intake ? `, ${intake.session} session` : ''}
          </p>
          <p className="mb-4">
            We are pleased to offer <b>{fullName(a)}</b> admission into <b>{a.level}</b> ({SECTION_LABEL[a.section]}) at {school.name}
            {intake ? `, in the ${intake.name}` : ''}.{' '}
            {a.exemption
              ? 'The offer is made on the strength of the records presented, without an entrance test.'
              : a.result
                ? `The offer follows the entrance test, in which ${formatPersonName(a.firstName)} scored ${a.result.pct}%.`
                : ''}
          </p>
          <table className="mb-5">
            <tbody>
              <Row label="Applicant">{fullName(a)}</Row>
              <Row label="Date of birth">{fmtDate(a.dateOfBirth)}</Row>
              <Row label="Class offered">{a.level}</Row>
              {intake && <Row label="Session">{intake.session}</Row>}
              <Row label="Application number">{a.ref}</Row>
              {a.status === 'OFFERED' && a.offer?.respondBy && <Row label="Please answer by">{fmtDate(a.offer.respondBy)}</Row>}
            </tbody>
          </table>
          {a.status === 'OFFERED' ? (
            <p className="mb-4">
              Please accept or decline this offer by <b>{fmtDate(a.offer?.respondBy ?? '')}</b> using the private link sent to your email, or by contacting the school
              office. An offer that is not answered by that date lapses, and the place may be offered to another applicant.
            </p>
          ) : (
            <p className="mb-4">
              {a.status === 'ENROLLED' ? 'The offer was accepted and the enrolment is complete.' : 'Thank you for accepting this offer.'} The school office will contact
              you about the acceptance fee, documents and resumption.
            </p>
          )}
          <p className="mb-12">We look forward to welcoming {formatPersonName(a.firstName)} to {school.name}.</p>
          <div className="w-64">
            <div className="border-b border-slate-400 h-10" />
            <p className="mt-1.5 font-semibold">{school.head ?? 'Head of School'}</p>
            <p className="text-xs text-slate-500">For {school.name}</p>
          </div>
        </Sheet>
      )}
    </PrintShell>
  )
}

// ---- Exam slips -------------------------------------------------------------

function Slip({ school, paper, c, last }: { school: SchoolInfo; paper: TestPaper; c: Pick<Candidate, 'ref' | 'firstName' | 'lastName' | 'sitting'>; last?: boolean }) {
  const cbt = paper.mode === 'CBT'
  return (
    <Sheet last={last}>
      <Letterhead school={school} doc="Entrance test exam slip" />
      <p className="text-lg font-bold mb-1">{fullName(c)}</p>
      <p className="text-slate-600 mb-5">
        Application {c.ref} · {paper.level}
      </p>
      <div className="grid grid-cols-2 gap-4 mb-6">
        <div className="rounded-lg border-2 border-slate-900 p-4">
          <p className="text-[11px] uppercase tracking-widest text-slate-500">Candidate number</p>
          <p className="text-2xl font-bold font-mono mt-1">{c.sitting.candidateNo}</p>
        </div>
        {cbt && (
          <div className="rounded-lg border-2 border-slate-900 p-4">
            <p className="text-[11px] uppercase tracking-widest text-slate-500">Access code</p>
            <p className="text-2xl font-bold font-mono mt-1">{c.sitting.accessCode ?? '—'}</p>
          </div>
        )}
      </div>
      <table className="mb-6">
        <tbody>
          <Row label="Test">{paper.name}</Row>
          <Row label="Date">{fmtDate(paper.testDate)}</Row>
          <Row label="Start time">{shortTime(paper.startTime)}</Row>
          <Row label="Duration">{paper.durationMinutes} minutes</Row>
          <Row label="Format">{cbt ? 'Computer-based test' : 'Written (paper) test'}</Row>
          <Row label="Where">{paper.venue === 'REMOTE' ? 'Online, from home' : `At ${school.name}`}</Row>
        </tbody>
      </table>
      <div className="rounded-lg bg-slate-50 p-4 text-[12px] print:border print:border-slate-300 print:bg-white">
        <p className="font-semibold mb-1">Please note</p>
        <ul className="list-disc pl-5 space-y-0.5">
          <li>Bring this slip{paper.venue === 'SCHOOL' ? ' and arrive 30 minutes before the start time' : ''}.</li>
          {cbt && <li>Sign in at {window.location.origin}/exam with the candidate number and access code. The code works for this test only.</li>}
          {cbt && <li>Keep the access code private. If a new slip is issued, this code stops working.</li>}
          {paper.instructions && <li>{paper.instructions}</li>}
        </ul>
      </div>
    </Sheet>
  )
}

export function ExamSlipPrintPage() {
  const { id } = useParams()
  const { data, isLoading } = useApplication(id)
  const a: Application | undefined = data?.application
  const paperId = a?.sitting?.paperId
  const { data: paper } = usePaper(paperId)
  const { data: candidates } = useCandidates(paperId)
  const school = useSchoolInfo()
  const c = candidates?.find((x) => x.applicationId === a?.id)
  const missing = !isLoading && !a ? 'Application not found.' : a && !a.sitting ? 'This applicant is not scheduled for an entrance test yet.' : null
  return (
    <PrintShell title={a ? `Exam slip: ${fullName(a)}` : 'Exam slip'} ready={!!(paper && c)} missing={missing}>
      {paper && c && <Slip school={school} paper={paper} c={c} last />}
    </PrintShell>
  )
}

export function PaperSlipsPrintPage() {
  const { id } = useParams()
  const { data: paper, isLoading } = usePaper(id)
  const { data: candidates } = useCandidates(id)
  const school = useSchoolInfo()
  const open = (candidates ?? []).filter((c) => c.sitting.status === 'SCHEDULED' || c.sitting.status === 'IN_PROGRESS')
  const missing = !isLoading && !paper ? 'Test paper not found.' : candidates && open.length === 0 ? 'No candidate on this paper is waiting to write it.' : null
  return (
    <PrintShell title={paper ? `Exam slips: ${paper.name} (${open.length})` : 'Exam slips'} ready={!!(paper && candidates)} missing={missing}>
      {paper && open.map((c, i) => <Slip key={c.applicationId} school={school} paper={paper} c={c} last={i === open.length - 1} />)}
    </PrintShell>
  )
}
