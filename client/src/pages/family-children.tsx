// ============================================================================
// PARENT & GUARDIAN - MY CHILDREN and CHILD PROFILE
// ============================================================================

import { useState, type ReactNode } from 'react'
import { useQueries } from '@tanstack/react-query'
import api from '@/lib/api-client'
import { Link } from 'react-router-dom'
import { AttendanceShell, Card, EmptyState, Icon, RateRing, Rise } from '@/components/attendance/ui'
import { FamilyShell, TONE, Tag, fmt } from '@/components/family/ui'
import { familyKeys, useChildProfile, useChosenChild } from '@/hooks/use-family'
import { MovingSchoolCard, SameChildNotice } from '@/components/family/MovingSchool'
import type { ChildProfile, FamilyChild } from '@/lib/family/types'
import type { Tone } from '@/lib/family/dummy'
import { ageOf } from '@/lib/family/dummy'

// ---------------------------------------------------------------- My Children

export function FamilyChildrenPage() {
  const { children, list, choose } = useChosenChild()
  // Each child's profile carries the facts a card needs (teacher, health, transport, this term)
  const profiles = useQueries({
    queries: list.map((c) => ({ queryKey: familyKeys.profile(c.id), queryFn: async () => (await api.get<ChildProfile>(`/family/children/${c.id}`)).data! })),
  })
  return (
    <FamilyShell title="My Children" subtitle="Every child linked to your account. Choose one to see their profile and progress.">
      {children.isLoading ? (
        <Card className="p-10 flex items-center justify-center text-sm text-slate-500 gap-2"><Icon name="progress_activity" className="animate-spin text-[20px]" />Loading your children…</Card>
      ) : children.isError ? (
        <Card><EmptyState icon="error" title="We couldn’t load your children" body="Check your connection and try again. If it keeps happening, contact the school." action={<button onClick={() => children.refetch()} className="px-4 py-2 rounded-lg bg-slate-900 text-white text-sm font-semibold">Try again</button>} /></Card>
      ) : list.length === 0 ? (
        <Card><EmptyState icon="family_restroom" title="No children linked to your account yet" body="The school links children to your account using the email and phone number on their records. Ask the school office." /></Card>
      ) : (
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
        {list.map((c, i) => {
          const t = TONE[TONES[i % TONES.length]]
          const p = profiles[i]?.data
          const rate = p?.term.attendance.rate ?? null
          const transport = p?.school.transport ?? null
          return (
            <Rise key={c.id} i={i}>
              <Card className="overflow-hidden h-full flex flex-col">
                <div className={`h-24 bg-gradient-to-br ${t.grad} relative`}>
                  <div className="absolute inset-0 opacity-20" style={{ backgroundImage: 'radial-gradient(circle at 1px 1px, white 1px, transparent 0)', backgroundSize: '16px 16px' }} />
                  {c.section && <span className="absolute right-4 top-4 px-2.5 py-1 rounded-full bg-white/20 text-white text-[11px] font-bold backdrop-blur">{c.section}</span>}
                </div>
                <div className="relative px-5 -mt-10 flex items-start gap-3">
                  <Photo child={c} tone={t} size="xl" />
                  <div className="pt-11 min-w-0">
                    <p className="text-lg font-bold text-slate-900 leading-tight truncate">{c.firstName} {c.lastName}</p>
                    <p className="text-sm text-slate-500">{ageOf(c.dateOfBirth, today())} years{c.gender ? ` · ${c.gender}` : ''}</p>
                  </div>
                </div>
                <div className="p-5 flex-1 flex flex-col gap-4">
                  <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
                    <Fact k="Class" v={c.classArm ?? '—'} />
                    <Fact k="Admission no." v={c.admissionNumber} />
                    <Fact k="School" v={c.schoolName ?? '—'} />
                    <Fact k="Class teacher" v={p ? p.school.classTeacher?.name ?? 'Not assigned yet' : '…'} />
                  </dl>
                  <div className="flex items-center gap-4 rounded-xl bg-slate-50 p-3">
                    <RateRing rate={rate} size={56} stroke={6} />
                    <div className="flex-1 grid grid-cols-3 gap-2 text-center">
                      <div><p className="text-[10px] font-semibold uppercase text-slate-500">Attendance</p><p className="font-bold text-slate-900">{rate == null ? '—' : `${rate}%`}</p></div>
                      <div><p className="text-[10px] font-semibold uppercase text-slate-500">Days marked</p><p className="font-bold text-slate-900">{p ? p.term.attendance.marked : '—'}</p></div>
                      <div><p className="text-[10px] font-semibold uppercase text-slate-500">Absent</p><p className={`font-bold ${p && p.term.attendance.absent ? 'text-amber-700' : 'text-slate-900'}`}>{p ? p.term.attendance.absent : '—'}</p></div>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {c.relationship && <Tag cls={`${t.soft} ${t.text}`}><Icon name="family_restroom" className="text-[13px]" />{c.relationship}{c.primaryContact ? ' · main contact' : ''}</Tag>}
                    {p?.health.allergies.map((a) => <Tag key={a} cls="bg-red-50 text-red-700"><Icon name="warning" className="text-[13px]" />{a} allergy</Tag>)}
                    {p?.health.conditions.map((a) => <Tag key={a} cls="bg-amber-50 text-amber-800"><Icon name="medical_information" className="text-[13px]" />{a.split(' (')[0]}</Tag>)}
                    {transport && <Tag cls="bg-sky-50 text-sky-700"><Icon name={/bus/i.test(transport) ? 'directions_bus' : 'commute'} className="text-[13px]" />{transport}</Tag>}
                    {c.possiblySameAs?.length > 0 && <Tag cls="bg-amber-50 text-amber-800"><Icon name="person_search" className="text-[13px]" />Same child at another school? See Profile</Tag>}
                    {c.leavingReportedAt && <Tag cls="bg-slate-100 text-slate-600"><Icon name="logout" className="text-[13px]" />Leaving reported</Tag>}
                  </div>
                  <div className="mt-auto grid grid-cols-3 gap-2">
                    {[
                      { to: '/family/profile', icon: 'badge', label: 'Profile' },
                      { to: '/family/timetable', icon: 'calendar_month', label: 'Timetable' },
                      { to: '/family/attendance', icon: 'event_available', label: 'Attendance' },
                    ].map((l) => (
                      <Link key={l.to} to={l.to} onClick={() => choose(c.id)} className="flex flex-col items-center gap-1 py-2.5 rounded-lg ring-1 ring-slate-200 text-slate-700 hover:bg-slate-50 hover:ring-blue-300 text-xs font-semibold">
                        <Icon name={l.icon} className={`text-[20px] ${t.text}`} />{l.label}
                      </Link>
                    ))}
                  </div>
                </div>
              </Card>
            </Rise>
          )
        })}
      </div>
      )}
      <Rise i={4}>
        <Card className="p-5 flex flex-wrap items-center gap-4 border-dashed">
          <span className="w-11 h-11 rounded-xl bg-blue-50 text-blue-700 flex items-center justify-center"><Icon name="person_add" className="text-[22px]" /></span>
          <div className="flex-1 min-w-[240px]">
            <p className="font-semibold text-slate-900">A child missing from this list?</p>
            <p className="text-sm text-slate-500">The school links children to your account using the email and phone number on their records. Ask the school office, or send a request.</p>
          </div>
          <Link to="/family/requests" className="px-4 py-2.5 rounded-lg bg-slate-900 text-white text-sm font-semibold hover:bg-slate-700">Ask to link a child</Link>
        </Card>
      </Rise>
    </FamilyShell>
  )
}

function Fact({ k, v }: { k: string; v: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">{k}</dt>
      <dd className="text-slate-800 font-medium truncate">{v}</dd>
    </div>
  )
}

// ---------------------------------------------------------------- Child Profile
// Live data from /api/v1/family. Fields the school hasn't recorded show as "Not recorded".

const TABS = [
  { id: 'about', label: 'About', icon: 'person' },
  { id: 'school', label: 'School', icon: 'school' },
  { id: 'health', label: 'Medical', icon: 'medical_information' },
  { id: 'family', label: 'Guardians', icon: 'family_restroom' },
] as const

/** Each child keeps one colour, by their place in the family (oldest first). */
const TONES: Tone[] = ['violet', 'teal', 'rose', 'blue', 'amber', 'sky']

export function FamilyChildProfilePage() {
  const { children, list, child, choose } = useChosenChild()
  const profile = useChildProfile(child?.id)
  const [tab, setTab] = useState<(typeof TABS)[number]['id']>('about')
  const tone = TONE[TONES[Math.max(0, list.findIndex((c) => c.id === child?.id)) % TONES.length]]

  const switcher = list.length > 1 && child && (
    <div className="flex items-center gap-1.5 rounded-full bg-white border border-slate-200 p-1 shadow-sm" role="tablist" aria-label="Choose a child">
      {list.map((c, i) => {
        const sel = c.id === child.id
        return (
          <button key={c.id} role="tab" aria-selected={sel} onClick={() => choose(c.id)}
            className={`flex items-center gap-2 rounded-full pl-1 pr-3 py-1 text-sm font-semibold transition-colors ${sel ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'}`}>
            <Photo child={c} tone={TONE[TONES[i % TONES.length]]} size="xs" />
            {c.firstName}
          </button>
        )
      })}
    </div>
  )

  return (
    <AttendanceShell
      title="Child Profile"
      subtitle="What the school holds about your child. Ask for a change if anything is wrong."
      crumbs={[{ label: 'Home', to: '/family' }, { label: 'Child Profile' }]}
      actions={switcher || undefined}
    >
      {children.isLoading || (child && profile.isLoading) ? (
        <Card className="p-10 flex items-center justify-center text-sm text-slate-500 gap-2"><Icon name="progress_activity" className="animate-spin text-[20px]" />Loading your child’s profile…</Card>
      ) : children.isError || profile.isError ? (
        <Card><EmptyState icon="error" title="We couldn’t load this profile" body="Check your connection and try again. If it keeps happening, contact the school." action={<button onClick={() => { children.refetch(); profile.refetch() }} className="px-4 py-2 rounded-lg bg-slate-900 text-white text-sm font-semibold">Try again</button>} /></Card>
      ) : !child || !profile.data ? (
        <Card><EmptyState icon="family_restroom" title="No children linked to your account yet" body="The school links children to your account using the email and phone number on their records. Ask the school office." action={<Link to="/family/requests" className="px-4 py-2 rounded-lg bg-slate-900 text-white text-sm font-semibold">Ask to link a child</Link>} /></Card>
      ) : (
        <Profile p={profile.data} all={list} tone={tone} tab={tab} setTab={setTab} />
      )}
    </AttendanceShell>
  )
}

type ToneStyle = (typeof TONE)[Tone]

function Profile({ p, all, tone, tab, setTab }: { p: ChildProfile; all: FamilyChild[]; tone: ToneStyle; tab: (typeof TABS)[number]['id']; setTab: (t: (typeof TABS)[number]['id']) => void }) {
  const c = p.child
  const att = p.term.attendance
  const issues = p.health.allergies.length + p.health.conditions.length
  return (
    <>
      <SameChildNotice child={c} all={all} />
      <Rise>
        <Card className="overflow-hidden">
          <div className={`h-20 bg-gradient-to-r ${tone.grad} relative`}>
            <div className="absolute inset-0 opacity-20" style={{ backgroundImage: 'radial-gradient(circle at 20% 50%, white 1px, transparent 1px)', backgroundSize: '18px 18px' }} />
          </div>
          <div className="relative px-6 pb-5 -mt-10 flex flex-wrap items-start gap-5">
            <Photo child={c} tone={tone} size="xl" />
            <div className="flex-1 min-w-[220px] pt-12">
              <p className="text-xl font-bold text-slate-900">{c.fullName}</p>
              <p className="text-sm text-slate-600">{[c.classArm, c.schoolName, c.admissionNumber].filter(Boolean).join(' · ')}</p>
              <div className="flex flex-wrap gap-1.5 mt-2">
                {c.section && <Tag cls={`${tone.soft} ${tone.text}`}>{c.section}</Tag>}
                <Tag>{ageOf(c.dateOfBirth, today())} years old</Tag>
                {c.relationship && <Tag>You: {c.relationship}{c.primaryContact ? ' · main contact' : ''}</Tag>}
                {p.school.enrolledOn && <Tag cls="bg-teal-50 text-teal-700"><Icon name="check_circle" className="text-[13px]" />Enrolled since {fmt.dayYear(p.school.enrolledOn)}</Tag>}
              </div>
            </div>
            <div className="pt-12">
              <Link to="/family/requests" className="px-3.5 py-2 rounded-lg bg-white ring-1 ring-slate-200 text-slate-700 text-sm font-semibold hover:bg-slate-50 flex items-center gap-1.5"><Icon name="edit_note" className="text-[18px]" />Ask for a change</Link>
            </div>
          </div>
        </Card>
      </Rise>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 flex flex-col gap-5">
          <div className="flex gap-1 bg-white rounded-xl ring-1 ring-slate-200/70 p-1 shadow-sm w-fit">
            {TABS.map((x) => (
              <button key={x.id} onClick={() => setTab(x.id)} className={`px-3.5 py-2 rounded-lg text-sm font-semibold flex items-center gap-1.5 transition-colors ${tab === x.id ? 'bg-blue-600 text-white shadow-sm' : 'text-slate-600 hover:bg-slate-100'}`}>
                <Icon name={x.icon} className="text-[18px]" />{x.label}
              </button>
            ))}
          </div>

          <Rise key={tab + c.id}>
            {tab === 'about' && (
              <Card className="p-6">
                <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-5">
                  <Row icon="person" k="Full name" v={p.about.fullName} />
                  <Row icon="cake" k="Date of birth" v={`${fmt.dayYear(p.about.dateOfBirth)} (${ageOf(p.about.dateOfBirth, today())} years)`} />
                  <Row icon="wc" k="Gender" v={p.about.gender} />
                  <Row icon="flag" k="Nationality" v={p.about.nationality} />
                  <Row icon="location_on" k="State of origin" v={[p.about.stateOfOrigin, p.about.lga].filter(Boolean).join(' · ') || null} />
                  <Row icon="church" k="Religion" v={p.about.religion} />
                  <Row icon="home" k="Home address" v={p.about.homeAddress} />
                </dl>
              </Card>
            )}
            {tab === 'school' && (
              <Card className="p-6">
                <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-5">
                  <Row icon="school" k="School" v={p.school.schoolName} />
                  <Row icon="account_tree" k="Section" v={p.school.section} />
                  <Row icon="groups" k="Class" v={p.school.classArm} />
                  <Row icon="tag" k="Admission number" v={p.school.admissionNumber} />
                  <Row icon="person_pin" k="Class teacher" v={p.school.classTeacher?.name ? <>{p.school.classTeacher.name}{p.school.classTeacher.phone && <span className="block text-xs text-slate-500">{p.school.classTeacher.phone}</span>}</> : 'Not assigned yet'} />
                  <Row icon="event" k="Joined" v={p.school.enrolledOn ? fmt.dayYear(p.school.enrolledOn) : null} />
                  <Row icon="how_to_reg" k="Admission type" v={p.school.admissionType} />
                  <Row icon="hotel" k="Residency" v={p.school.residency} />
                  <Row icon="directions_bus" k="Transport" v={p.school.transport} />
                  <Row icon="restaurant" k="Meals" v={p.school.mealPlan} />
                  {p.school.napSchedule && <Row icon="bedtime" k="Nap time" v={p.school.napSchedule} />}
                  {p.school.attendanceSchedule && <Row icon="schedule" k="Attendance" v={p.school.attendanceSchedule} />}
                  {p.school.sssDepartment && <Row icon="science" k="Department" v={p.school.sssDepartment} />}
                </dl>
              </Card>
            )}
            {tab === 'health' && (
              <Card className="p-6 flex flex-col gap-5">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {([['bloodtype', 'Blood group', p.health.bloodGroup ?? '—'], ['genetics', 'Genotype', p.health.genotype ?? '—'], ['warning', 'Allergies', String(p.health.allergies.length)], ['medication', 'Conditions', String(p.health.conditions.length)]] as const).map(([i, k, v]) => (
                    <div key={k} className="rounded-xl bg-slate-50 p-4">
                      <Icon name={i} className="text-[22px] text-rose-500" />
                      <p className="text-[11px] font-semibold uppercase text-slate-500 mt-2">{k}</p>
                      <p className="text-xl font-bold text-slate-900">{v}</p>
                    </div>
                  ))}
                </div>
                <div>
                  <p className="text-xs font-bold uppercase text-slate-500 mb-2">Allergies and conditions</p>
                  {issues === 0 ? <p className="text-sm text-slate-500">None recorded.</p> : (
                    <ul className="flex flex-col gap-2">
                      {p.health.allergies.map((a) => <li key={a} className="flex items-center gap-3 rounded-lg bg-red-50 px-3 py-2.5 text-sm"><Icon name="warning" className="text-red-600 text-[20px]" /><b className="text-red-800">{a}</b></li>)}
                      {p.health.conditions.map((a) => <li key={a} className="flex items-center gap-3 rounded-lg bg-amber-50 px-3 py-2.5 text-sm"><Icon name="medical_information" className="text-amber-700 text-[20px]" /><b className="text-amber-900">{a}</b></li>)}
                    </ul>
                  )}
                </div>
                <div>
                  <p className="text-xs font-bold uppercase text-slate-500 mb-2">Immunisations</p>
                  {p.health.immunizations.length === 0 ? <p className="text-sm text-slate-500">None recorded.</p> : (
                    <div className="flex flex-wrap gap-1.5">{p.health.immunizations.map((x) => <Tag key={x} cls="bg-teal-50 text-teal-700"><Icon name="vaccines" className="text-[13px]" />{x}</Tag>)}</div>
                  )}
                </div>
                {p.health.medicalNotes && (
                  <div className="rounded-lg bg-slate-50 px-4 py-3 text-sm text-slate-700"><p className="text-[11px] font-semibold uppercase text-slate-400 mb-1">Notes from the school</p>{p.health.medicalNotes}</div>
                )}
              </Card>
            )}
            {tab === 'family' && (
              <div className="flex flex-col gap-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {p.family.guardians.map((g, i) => (
                    <Person key={i} name={g.name ?? 'Guardian'} role={[g.relationship, g.you ? 'you' : null].filter(Boolean).join(' · ')} phone={g.phone} email={g.email} primary={g.primary} />
                  ))}
                </div>
                {p.family.emergencyContact && (
                  <Card className="p-5 flex items-center gap-3">
                    <span className="w-10 h-10 rounded-full bg-rose-50 text-rose-600 flex items-center justify-center"><Icon name="emergency" className="text-[20px]" /></span>
                    <div className="flex-1"><p className="text-sm font-semibold text-slate-900">Emergency contact</p><p className="text-xs text-slate-500">{[p.family.emergencyContact.relationship, p.family.emergencyContact.phone].filter(Boolean).join(' · ')}</p></div>
                  </Card>
                )}
              </div>
            )}
          </Rise>
        </div>

        {/* side */}
        <div className="flex flex-col gap-5">
          <Rise i={1}>
            <Card className="p-5">
              <p className="text-xs font-bold uppercase text-slate-500 mb-3">{p.term.term ? `${p.term.term}${p.term.session ? ` ${p.term.session}` : ''}` : 'This term'} at a glance</p>
              <div className="flex items-center gap-4">
                <RateRing rate={att.rate} size={76} stroke={7} />
                <div className="text-sm">
                  <p className="font-semibold text-slate-900">Attendance</p>
                  <p className="text-slate-500">{att.rate === null ? 'No registers marked yet' : att.rate >= 95 ? 'Excellent' : att.rate >= 90 ? 'Good' : 'Could be better'}</p>
                </div>
              </div>
              {att.marked > 0 && (
                <div className="mt-4 grid grid-cols-4 gap-2 text-center">
                  {([['Present', att.present, 'text-teal-700'], ['Late', att.late, 'text-amber-700'], ['Absent', att.absent, 'text-red-700'], ['Excused', att.excused, 'text-slate-700']] as const).map(([k, v, cls]) => (
                    <div key={k} className="rounded-lg bg-slate-50 py-2"><p className={`text-lg font-bold ${cls}`}>{v}</p><p className="text-[10px] font-semibold uppercase text-slate-500">{k}</p></div>
                  ))}
                </div>
              )}
              <Link to="/family/attendance" className="mt-4 text-sm font-semibold text-blue-700 hover:underline flex items-center gap-1">See attendance <Icon name="arrow_forward" className="text-[16px]" /></Link>
            </Card>
          </Rise>
          <Rise i={2}>
            <MovingSchoolCard child={c} />
          </Rise>
          {p.school.classTeacher?.name && (
            <Rise i={2}>
              <Card className="p-5">
                <p className="text-xs font-bold uppercase text-slate-500 mb-3">Class teacher</p>
                <div className="flex items-center gap-3">
                  <span className={`w-11 h-11 rounded-full ${tone.soft} ${tone.text} font-bold flex items-center justify-center`}>{initials(p.school.classTeacher.name)}</span>
                  <div className="min-w-0"><p className="font-semibold text-slate-900 truncate">{p.school.classTeacher.name}</p><p className="text-xs text-slate-500">{p.school.classArm}</p></div>
                </div>
                <div className="mt-3 flex flex-col gap-1.5 text-sm text-slate-600">
                  {p.school.classTeacher.phone && <span className="flex items-center gap-2"><Icon name="call" className="text-[16px] text-slate-400" />{p.school.classTeacher.phone}</span>}
                  {p.school.classTeacher.email && <span className="flex items-center gap-2 truncate"><Icon name="mail" className="text-[16px] text-slate-400" />{p.school.classTeacher.email}</span>}
                </div>
              </Card>
            </Rise>
          )}
        </div>
      </div>
    </>
  )
}

const today = () => new Date().toISOString().slice(0, 10)
const initials = (name: string) => name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase()

/** The child's passport photo, or their initials on the child's colour. */
function Photo({ child, tone, size }: { child: FamilyChild; tone: ToneStyle; size: 'xs' | 'xl' }) {
  const s = size === 'xs' ? 'w-6 h-6 text-[10px]' : 'w-20 h-20 text-2xl ring-4 ring-white shadow-md'
  return child.photoUrl
    ? <img src={child.photoUrl} alt="" className={`${s} rounded-full object-cover shrink-0 bg-white`} />
    : <span className={`${s} rounded-full bg-gradient-to-br ${tone.grad} text-white font-bold flex items-center justify-center shrink-0`} aria-hidden="true">{child.firstName[0]}{child.lastName[0]}</span>
}

function Row({ icon, k, v }: { icon: string; k: string; v: ReactNode }) {
  return (
    <div className="flex gap-3">
      <span className="w-9 h-9 rounded-lg bg-slate-50 text-slate-500 flex items-center justify-center shrink-0"><Icon name={icon} className="text-[19px]" /></span>
      <div className="min-w-0">
        <dt className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">{k}</dt>
        <dd className="text-sm text-slate-900 font-medium">{v === null || v === undefined || v === '' ? <span className="text-slate-400 font-normal">Not recorded</span> : v}</dd>
      </div>
    </div>
  )
}

function Person({ name, role, phone, email, primary }: { name: string; role: string; phone: string | null; email: string | null; primary?: boolean }) {
  return (
    <Card className="p-5">
      <div className="flex items-center gap-3">
        <span className="w-11 h-11 rounded-full bg-blue-50 text-blue-700 font-bold flex items-center justify-center">{initials(name)}</span>
        <div className="flex-1 min-w-0"><p className="font-semibold text-slate-900 truncate">{name}</p><p className="text-xs text-slate-500">{role}</p></div>
        {primary && <Tag cls="bg-blue-50 text-blue-700">Main contact</Tag>}
      </div>
      <div className="mt-3 flex flex-col gap-1.5 text-sm text-slate-600">
        {phone && <span className="flex items-center gap-2"><Icon name="call" className="text-[16px] text-slate-400" />{phone}</span>}
        {email && <span className="flex items-center gap-2 truncate"><Icon name="mail" className="text-[16px] text-slate-400" />{email}</span>}
      </div>
    </Card>
  )
}
