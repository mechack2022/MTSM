// ============================================================================
// PARENT & GUARDIAN - MY CHILDREN and CHILD PROFILE
// ============================================================================

import { useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Card, Icon, RateRing, Rise } from '@/components/attendance/ui'
import { Bar, ChildAvatar, ChildBanner, FamilyShell, SampleNotice, TONE, Tag, fmt, setChild, useChild } from '@/components/family/ui'
import {
  CHILDREN, CO_GUARDIAN, GUARDIAN, HOMEWORK, PICKUP_PEOPLE, ageOf, feeTotals, naira,
} from '@/lib/family/dummy'

// ---------------------------------------------------------------- My Children

export function FamilyChildrenPage() {
  return (
    <FamilyShell title="My Children" subtitle="Every child linked to your account. Choose one to see their profile and progress." actions={<SampleNotice />}>
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
        {CHILDREN.map((c, i) => {
          const t = TONE[c.tone]
          const fee = feeTotals(c.id)
          const work = HOMEWORK.filter((h) => h.child === c.id && h.status !== 'GRADED' && h.status !== 'SUBMITTED').length
          return (
            <Rise key={c.id} i={i}>
              <Card className="overflow-hidden h-full flex flex-col">
                <div className={`h-24 bg-gradient-to-br ${t.grad} relative`}>
                  <div className="absolute inset-0 opacity-20" style={{ backgroundImage: 'radial-gradient(circle at 1px 1px, white 1px, transparent 0)', backgroundSize: '16px 16px' }} />
                  <span className="absolute right-4 top-4 px-2.5 py-1 rounded-full bg-white/20 text-white text-[11px] font-bold backdrop-blur">{c.section}</span>
                </div>
                <div className="relative px-5 -mt-10 flex items-start gap-3">
                  <ChildAvatar child={c} size="xl" ring />
                  <div className="pt-11 min-w-0">
                    <p className="text-lg font-bold text-slate-900 leading-tight truncate">{c.firstName} {c.lastName}</p>
                    <p className="text-sm text-slate-500">{ageOf(c.dob)} years · {c.gender}</p>
                  </div>
                </div>
                <div className="p-5 flex-1 flex flex-col gap-4">
                  <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
                    <Fact k="Class" v={c.arm} />
                    <Fact k="Admission no." v={c.admissionNumber} />
                    <Fact k="School" v={c.school} />
                    <Fact k="Class teacher" v={c.classTeacher} />
                  </dl>
                  <div className="flex items-center gap-4 rounded-xl bg-slate-50 p-3">
                    <RateRing rate={c.attendanceRate} size={56} stroke={6} />
                    <div className="flex-1 grid grid-cols-3 gap-2 text-center">
                      <div><p className="text-[10px] font-semibold uppercase text-slate-500">Average</p><p className="font-bold text-slate-900">{c.average === null ? '—' : `${c.average}%`}</p></div>
                      <div><p className="text-[10px] font-semibold uppercase text-slate-500">Homework</p><p className="font-bold text-slate-900">{work}</p></div>
                      <div><p className="text-[10px] font-semibold uppercase text-slate-500">Fees due</p><p className={`font-bold ${fee.balance ? 'text-amber-700' : 'text-teal-700'}`}>{fee.balance ? naira(fee.balance) : 'Paid'}</p></div>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {c.allergies.map((a) => <Tag key={a} cls="bg-red-50 text-red-700"><Icon name="warning" className="text-[13px]" />{a} allergy</Tag>)}
                    {c.conditions.map((a) => <Tag key={a} cls="bg-amber-50 text-amber-800"><Icon name="medical_information" className="text-[13px]" />{a.split(' (')[0]}</Tag>)}
                    {c.transport && <Tag cls="bg-sky-50 text-sky-700"><Icon name="directions_bus" className="text-[13px]" />Bus</Tag>}
                    {c.clubs.map((a) => <Tag key={a}>{a}</Tag>)}
                  </div>
                  <div className="mt-auto grid grid-cols-3 gap-2">
                    {[
                      { to: '/family/profile', icon: 'badge', label: 'Profile' },
                      { to: '/family/results', icon: 'workspace_premium', label: 'Results' },
                      { to: '/family/attendance', icon: 'event_available', label: 'Attendance' },
                    ].map((l) => (
                      <Link key={l.to} to={l.to} onClick={() => setChild(c.id)} className="flex flex-col items-center gap-1 py-2.5 rounded-lg ring-1 ring-slate-200 text-slate-700 hover:bg-slate-50 hover:ring-blue-300 text-xs font-semibold">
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

const TABS = [
  { id: 'about', label: 'About', icon: 'person' },
  { id: 'school', label: 'School', icon: 'school' },
  { id: 'health', label: 'Medical', icon: 'medical_information' },
  { id: 'family', label: 'Guardians & pick-up', icon: 'family_restroom' },
] as const

export function FamilyChildProfilePage() {
  const [child] = useChild()
  const [tab, setTab] = useState<(typeof TABS)[number]['id']>('about')
  const t = TONE[child.tone]

  return (
    <FamilyShell title="Child Profile" perChild subtitle="What the school holds about your child. Ask for a change if anything is wrong.">
      <Rise>
        <ChildBanner child={child} right={
          <div className="flex items-center gap-2">
            <Link to="/family/requests" className="px-3.5 py-2 rounded-lg bg-white ring-1 ring-slate-200 text-slate-700 text-sm font-semibold hover:bg-slate-50 flex items-center gap-1.5"><Icon name="edit_note" className="text-[18px]" />Ask for a change</Link>
            <button className="px-3.5 py-2 rounded-lg bg-slate-900 text-white text-sm font-semibold hover:bg-slate-700 flex items-center gap-1.5"><Icon name="badge" className="text-[18px]" />ID card</button>
          </div>
        }>
          <div className="flex flex-wrap gap-1.5 mt-2">
            <Tag cls={`${t.soft} ${t.text}`}>{child.section}</Tag>
            <Tag>{ageOf(child.dob)} years old</Tag>
            {child.house !== '—' && <Tag>{child.house}</Tag>}
            <Tag cls="bg-teal-50 text-teal-700"><Icon name="check_circle" className="text-[13px]" />Enrolled since {fmt.dayYear(child.joined)}</Tag>
          </div>
        </ChildBanner>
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

          <Rise key={tab + child.id}>
            {tab === 'about' && (
              <Card className="p-6">
                <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-5">
                  <Row icon="person" k="Full name" v={`${child.firstName} ${child.otherName ?? ''} ${child.lastName}`.replace(/\s+/g, ' ')} />
                  <Row icon="cake" k="Date of birth" v={`${fmt.dayYear(child.dob)} (${ageOf(child.dob)} years)`} />
                  <Row icon="wc" k="Gender" v={child.gender} />
                  <Row icon="flag" k="Nationality" v="Nigerian" />
                  <Row icon="location_on" k="State of origin" v="Ogun State" />
                  <Row icon="translate" k="Languages" v="English, Yoruba" />
                  <Row icon="church" k="Religion" v="Christianity" />
                  <Row icon="home" k="Home address" v={GUARDIAN.address} />
                </dl>
              </Card>
            )}
            {tab === 'school' && (
              <Card className="p-6">
                <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-5">
                  <Row icon="school" k="School" v={child.school} />
                  <Row icon="account_tree" k="Section" v={child.section} />
                  <Row icon="groups" k="Class" v={child.arm} />
                  <Row icon="tag" k="Admission number" v={child.admissionNumber} />
                  <Row icon="person_pin" k="Class teacher" v={<>{child.classTeacher}<span className="block text-xs text-slate-500">{child.classTeacherPhone}</span></>} />
                  <Row icon="shield" k="House" v={child.house} />
                  <Row icon="event" k="Joined" v={fmt.dayYear(child.joined)} />
                  <Row icon="directions_bus" k="Transport" v={child.transport ?? 'Parent drop-off'} />
                  <Row icon="restaurant" k="Meals" v={child.meals ?? 'Packed lunch'} />
                  <Row icon="sports_soccer" k="Clubs" v={child.clubs.join(', ')} />
                </dl>
              </Card>
            )}
            {tab === 'health' && (
              <Card className="p-6 flex flex-col gap-5">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {[['bloodtype', 'Blood group', child.bloodGroup], ['genetics', 'Genotype', child.genotype], ['warning', 'Allergies', String(child.allergies.length)], ['medication', 'Conditions', String(child.conditions.length)]].map(([i, k, v]) => (
                    <div key={k} className="rounded-xl bg-slate-50 p-4">
                      <Icon name={i} className="text-[22px] text-rose-500" />
                      <p className="text-[11px] font-semibold uppercase text-slate-500 mt-2">{k}</p>
                      <p className="text-xl font-bold text-slate-900">{v}</p>
                    </div>
                  ))}
                </div>
                <div>
                  <p className="text-xs font-bold uppercase text-slate-500 mb-2">Allergies and conditions</p>
                  {child.allergies.length + child.conditions.length === 0 ? <p className="text-sm text-slate-500">None recorded.</p> : (
                    <ul className="flex flex-col gap-2">
                      {child.allergies.map((a) => <li key={a} className="flex items-center gap-3 rounded-lg bg-red-50 px-3 py-2.5 text-sm"><Icon name="warning" className="text-red-600 text-[20px]" /><b className="text-red-800">{a}</b><span className="text-red-700">Kitchen and class teacher informed</span></li>)}
                      {child.conditions.map((a) => <li key={a} className="flex items-center gap-3 rounded-lg bg-amber-50 px-3 py-2.5 text-sm"><Icon name="medical_information" className="text-amber-700 text-[20px]" /><b className="text-amber-900">{a}</b></li>)}
                    </ul>
                  )}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <Row icon="local_hospital" k="Family doctor" v={<>Dr. Ade Coker, Reddington Clinic<span className="block text-xs text-slate-500">0701 555 0160</span></>} />
                  <Row icon="health_and_safety" k="HMO" v="AXA Mansard · Plan 22917" />
                </div>
                <Link to="/family/health" className="text-sm font-semibold text-blue-700 hover:underline flex items-center gap-1">See clinic visits and immunisations <Icon name="arrow_forward" className="text-[16px]" /></Link>
              </Card>
            )}
            {tab === 'family' && (
              <div className="flex flex-col gap-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <Person name={`${GUARDIAN.title} ${GUARDIAN.firstName} ${GUARDIAN.lastName}`} role={`${GUARDIAN.relationship} · you`} phone={GUARDIAN.phone} email={GUARDIAN.email} primary />
                  <Person name={CO_GUARDIAN.name} role={CO_GUARDIAN.relationship} phone={CO_GUARDIAN.phone} email={CO_GUARDIAN.email} />
                </div>
                <Card>
                  <div className="px-5 py-4 border-b border-slate-100">
                    <h3 className="text-sm font-bold text-slate-900">Allowed to collect {child.firstName}</h3>
                    <p className="text-xs text-slate-500">School staff check the photo before letting your child go with anyone.</p>
                  </div>
                  <ul className="divide-y divide-slate-100">
                    {PICKUP_PEOPLE.map((p) => (
                      <li key={p.name} className="px-5 py-3 flex items-center gap-3">
                        <span className="w-10 h-10 rounded-full bg-slate-100 text-slate-600 font-bold text-sm flex items-center justify-center">{p.name.split(' ').slice(1).map((w) => w[0]).join('')}</span>
                        <div className="flex-1"><p className="text-sm font-semibold text-slate-900">{p.name}</p><p className="text-xs text-slate-500">{p.relationship} · {p.phone}</p></div>
                        {p.photo ? <Tag cls="bg-teal-50 text-teal-700"><Icon name="photo_camera" className="text-[13px]" />Photo on file</Tag> : <Tag cls="bg-amber-50 text-amber-800">Photo needed</Tag>}
                      </li>
                    ))}
                  </ul>
                </Card>
              </div>
            )}
          </Rise>
        </div>

        {/* side */}
        <div className="flex flex-col gap-5">
          <Rise i={1}>
            <Card className="p-5">
              <p className="text-xs font-bold uppercase text-slate-500 mb-3">This term at a glance</p>
              <div className="flex items-center gap-4">
                <RateRing rate={child.attendanceRate} size={76} stroke={7} />
                <div className="text-sm">
                  <p className="font-semibold text-slate-900">Attendance</p>
                  <p className="text-slate-500">{child.attendanceRate >= 95 ? 'Excellent' : child.attendanceRate >= 90 ? 'Good' : 'Could be better'}</p>
                </div>
              </div>
              <div className="mt-4 flex flex-col gap-3 text-sm">
                <div>
                  <div className="flex justify-between"><span className="text-slate-600">Average</span><b>{child.average === null ? 'Ratings' : `${child.average}%`}</b></div>
                  {child.average !== null && <Bar value={child.average} tone={t.bg} className="h-1.5 mt-1" />}
                </div>
                <div className="flex justify-between"><span className="text-slate-600">Fees (Second Term)</span><b className={feeTotals(child.id).balance ? 'text-amber-700' : 'text-teal-700'}>{feeTotals(child.id).balance ? `${naira(feeTotals(child.id).balance)} due` : 'Paid'}</b></div>
              </div>
            </Card>
          </Rise>
          <Rise i={2}>
            <Card className="p-5">
              <p className="text-xs font-bold uppercase text-slate-500 mb-3">Documents</p>
              <ul className="flex flex-col gap-2">
                {['Birth certificate', 'Admission letter', 'Immunisation card', 'Passport photo'].map((d, i) => (
                  <li key={d} className="flex items-center gap-3 text-sm">
                    <span className="w-8 h-8 rounded-lg bg-slate-100 text-slate-500 flex items-center justify-center"><Icon name={i === 3 ? 'image' : 'description'} className="text-[18px]" /></span>
                    <span className="flex-1 text-slate-800">{d}</span>
                    {i < 3 || child.id !== 'dami' ? <Icon name="check_circle" className="text-teal-600 text-[18px]" /> : <Tag cls="bg-amber-50 text-amber-800">Missing</Tag>}
                  </li>
                ))}
              </ul>
            </Card>
          </Rise>
        </div>
      </div>
    </FamilyShell>
  )
}

function Row({ icon, k, v }: { icon: string; k: string; v: ReactNode }) {
  return (
    <div className="flex gap-3">
      <span className="w-9 h-9 rounded-lg bg-slate-50 text-slate-500 flex items-center justify-center shrink-0"><Icon name={icon} className="text-[19px]" /></span>
      <div className="min-w-0">
        <dt className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">{k}</dt>
        <dd className="text-sm text-slate-900 font-medium">{v}</dd>
      </div>
    </div>
  )
}

function Person({ name, role, phone, email, primary }: { name: string; role: string; phone: string; email: string; primary?: boolean }) {
  return (
    <Card className="p-5">
      <div className="flex items-center gap-3">
        <span className="w-11 h-11 rounded-full bg-blue-50 text-blue-700 font-bold flex items-center justify-center">{name.split(' ').slice(1).map((w) => w[0]).join('')}</span>
        <div className="flex-1 min-w-0"><p className="font-semibold text-slate-900 truncate">{name}</p><p className="text-xs text-slate-500">{role}</p></div>
        {primary && <Tag cls="bg-blue-50 text-blue-700">Main contact</Tag>}
      </div>
      <div className="mt-3 flex flex-col gap-1.5 text-sm text-slate-600">
        <span className="flex items-center gap-2"><Icon name="call" className="text-[16px] text-slate-400" />{phone}</span>
        <span className="flex items-center gap-2 truncate"><Icon name="mail" className="text-[16px] text-slate-400" />{email}</span>
      </div>
    </Card>
  )
}

