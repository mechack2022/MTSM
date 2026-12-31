// "Moving school?" on the Child Profile: the parent carries the child's record to the new school
// (transfer pack) and tells the old school the child has left. Schools never see each other.

import { useState } from 'react'
import toast from 'react-hot-toast'
import { Card, Icon } from '@/components/attendance/ui'
import { fetchTransferPack, useReportLeaving } from '@/hooks/use-family'
import type { FamilyChild, TransferPack } from '@/lib/family/types'

const esc = (v: unknown) =>
  String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!)
const day = (s: string | null | undefined) =>
  s ? new Date(s).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }) : '—'

/** A printable page (Print, or Save as PDF) of the transfer pack, opened in a new window. */
export function printPack(p: TransferPack) {
  const row = (k: string, v: unknown) => (v === null || v === undefined || v === '' ? '' : `<tr><th>${esc(k)}</th><td>${esc(v)}</td></tr>`)
  const list = (xs: string[]) => (xs.length ? xs.join(', ') : 'None recorded')
  const att = p.term.attendance
  const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>Transfer pack – ${esc(p.child.fullName)}</title>
<style>
 body{font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;color:#0f172a;margin:40px;max-width:760px}
 h1{font-size:22px;margin:0} h2{font-size:14px;text-transform:uppercase;letter-spacing:.06em;color:#475569;margin:28px 0 8px;border-bottom:1px solid #e2e8f0;padding-bottom:6px}
 .sub{color:#475569;margin:4px 0 0} table{width:100%;border-collapse:collapse;font-size:14px} th{text-align:left;color:#64748b;font-weight:500;width:38%;padding:5px 0;vertical-align:top} td{padding:5px 0}
 .note{font-size:12px;color:#64748b;margin-top:32px;border-top:1px solid #e2e8f0;padding-top:10px}
 .bar{margin-bottom:24px} button{padding:8px 14px;border-radius:8px;border:0;background:#0f172a;color:#fff;font-weight:600;cursor:pointer}
 @media print{.bar{display:none} body{margin:16mm}}
</style></head><body>
<div class="bar"><button onclick="window.print()">Print or save as PDF</button></div>
<h1>${esc(p.child.fullName)}</h1>
<p class="sub">Record from ${esc(p.school.schoolName)}, downloaded by the parent on ${esc(day(p.generatedAt))}</p>
<h2>Learner</h2><table>
${row('Date of birth', day(p.about.dateOfBirth))}${row('Gender', p.about.gender)}${row('Nationality', p.about.nationality)}
${row('State of origin', [p.about.stateOfOrigin, p.about.lga].filter(Boolean).join(', '))}${row('Religion', p.about.religion)}</table>
<h2>At ${esc(p.school.schoolName)}</h2><table>
${row('Admission number', p.school.admissionNumber)}${row('Class', p.school.classArm)}${row('Section', p.school.section)}
${row('Enrolled', day(p.school.enrolledOn))}${row('Department', p.school.sssDepartment)}</table>
<h2>Attendance${p.term.term ? ` · ${esc(p.term.term)}, ${esc(p.term.session)}` : ''}</h2><table>
${att.marked ? row('Attendance rate', att.rate === null ? '—' : `${att.rate}%`) + row('Present / late / absent / excused', `${att.present} / ${att.late} / ${att.absent} / ${att.excused}`) : row('Registers', 'None marked yet')}</table>
<h2>Health</h2><table>
${row('Blood group', p.health.bloodGroup)}${row('Genotype', p.health.genotype)}${row('Allergies', list(p.health.allergies))}
${row('Medical conditions', list(p.health.conditions))}${p.health.immunizations.length ? row('Immunisations', list(p.health.immunizations)) : ''}${row('Notes', p.health.medicalNotes)}</table>
<h2>Report cards</h2>
${p.reportCards.length
  ? `<table>${p.reportCards.map((r) => row(`${r.term ?? ''} ${r.session ?? ''}`.trim(), `${r.classArm ?? ''} · emailed to ${r.sentTo} on ${day(r.sentAt)}`)).join('')}</table><p class="sub">Attach the latest report card from that email.</p>`
  : '<p class="sub">The school hasn\u2019t emailed a report card yet. Ask the school for the latest one.</p>'}
<p class="note">This is a copy of the school's record, for the new school's admission. It was downloaded by the child's parent or guardian from the MTSMS parent portal; the school has not shared it with any other school.</p>
</body></html>`
  const w = window.open('', '_blank')
  if (!w) {
    toast.error('Allow pop-ups for this site to open the transfer pack.')
    return
  }
  w.document.open()
  w.document.write(html)
  w.document.close()
}

/** "Is this the same child?" when one child appears at two schools. */
export function SameChildNotice({ child, all }: { child: FamilyChild; all: FamilyChild[] }) {
  const others = all.filter((c) => child.possiblySameAs?.includes(c.id))
  if (others.length === 0) return null
  return (
    <Card className="p-5 ring-1 ring-amber-200 bg-amber-50">
      <p className="font-semibold text-amber-900 flex items-center gap-2">
        <Icon name="person_search" className="text-[20px]" /> Is this the same child?
      </p>
      <p className="text-sm text-amber-900/90 mt-1">
        {child.fullName} is at {child.schoolName ?? 'this school'}, and a child with the same name and date of birth is at{' '}
        {others.map((o) => o.schoolName ?? 'another school').join(' and ')}. If {child.firstName} has moved, tell the school they left (under
        “Moving school?”) on the old school’s profile, so they stop being marked absent. Use the switcher above to choose the right school.
      </p>
    </Card>
  )
}

export function MovingSchoolCard({ child }: { child: FamilyChild }) {
  const [opening, setOpening] = useState(false)
  const [confirming, setConfirming] = useState(false)
  const [note, setNote] = useState('')
  const report = useReportLeaving()

  const openPack = async () => {
    setOpening(true)
    try {
      printPack(await fetchTransferPack(child.id))
    } catch (e: any) {
      toast.error(e?.message || 'Could not get the transfer pack')
    } finally {
      setOpening(false)
    }
  }

  return (
    <Card className="p-5">
      <p className="text-xs font-bold uppercase text-slate-500 mb-1">Moving school?</p>
      <p className="text-sm text-slate-600">Take {child.firstName}’s record to the new school yourself. Schools don’t share records with each other.</p>
      <button
        onClick={openPack}
        disabled={opening}
        className="mt-3 w-full px-3.5 py-2 rounded-lg bg-slate-900 text-white text-sm font-semibold flex items-center justify-center gap-1.5 disabled:opacity-60"
      >
        <Icon name={opening ? 'progress_activity' : 'download'} className={`text-[18px] ${opening ? 'animate-spin' : ''}`} />
        Transfer pack
      </button>

      <div className="mt-4 pt-4 border-t border-slate-100">
        {child.leavingReportedAt ? (
          <p className="text-sm text-teal-800 flex items-start gap-1.5">
            <Icon name="check_circle" className="text-[18px]" />
            You told {child.schoolName ?? 'the school'} on {day(child.leavingReportedAt)} that {child.firstName} has left. They’ll archive the record.
          </p>
        ) : !confirming ? (
          <button onClick={() => setConfirming(true)} className="text-sm font-semibold text-red-700 hover:underline flex items-center gap-1">
            <Icon name="logout" className="text-[18px]" /> Tell the school my child has left
          </button>
        ) : (
          <div className="space-y-2">
            <p className="text-sm text-slate-700">
              {child.schoolName ?? 'The school'} will be told {child.firstName} has left, so they stop marking them absent. They won’t be told where{' '}
              {child.firstName} has gone.
            </p>
            <input
              value={note}
              onChange={(e) => setNote(e.target.value)}
              maxLength={500}
              placeholder="Note for the school (optional), e.g. we moved to Kano"
              className="w-full px-3 py-2 rounded-lg ring-1 ring-slate-200 text-sm"
            />
            <div className="flex gap-2">
              <button
                onClick={() =>
                  report.mutate(
                    { id: child.id, note: note.trim() },
                    { onSuccess: () => { setConfirming(false); toast.success(`${child.schoolName ?? 'The school'} has been told`) } }
                  )
                }
                disabled={report.isPending}
                className="px-3.5 py-2 rounded-lg bg-red-600 text-white text-sm font-semibold disabled:opacity-60"
              >
                Tell the school
              </button>
              <button onClick={() => setConfirming(false)} className="px-3.5 py-2 rounded-lg bg-slate-100 text-slate-700 text-sm font-semibold">
                Cancel
              </button>
            </div>
          </div>
        )}
      </div>
    </Card>
  )
}
