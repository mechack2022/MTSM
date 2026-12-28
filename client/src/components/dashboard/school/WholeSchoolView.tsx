// The whole-school view on the School Admin dashboard.
import { useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { CountUp, TrendBars } from '@/components/attendance/ui'
import type { SchoolSection } from '@/types/class-arm'
import type { SchoolDashboard } from '@/hooks/use-school-dashboard'
import { Bar, BellTimeline, Sym, TaskList, dayLabel, num, pct, people, ratio, useBells } from './blocks'
import { ComingUp, LearnersToSupport, LessonsUncovered, ResultsProgress, type CardLook } from './cards'

const PLAIN: Omit<CardLook, 'box'> = { head: 'bg-white', tag: 'bg-gray-100 text-gray-700' }

const LOOK: Record<SchoolSection, { title: string; short: string; icon: string; card: string; solid: string }> = {
  EARLY_YEARS: { title: 'Early Years / Nursery', short: 'Nursery', icon: 'child_care', card: 'from-pink-50 to-pink-100/50 border-pink-200', solid: 'bg-pink-600' },
  PRIMARY: { title: 'Primary Basic 1–6', short: 'Primary', icon: 'school', card: 'from-blue-50 to-blue-100/50 border-blue-200', solid: 'bg-blue-600' },
  JUNIOR_SECONDARY: { title: 'Junior Secondary (JSS 1–3)', short: 'JSS', icon: 'menu_book', card: 'from-purple-50 to-purple-100/50 border-purple-200', solid: 'bg-purple-600' },
  SENIOR_SECONDARY: { title: 'Senior Secondary (SSS 1–3)', short: 'SSS', icon: 'workspace_premium', card: 'from-orange-50 to-orange-100/50 border-orange-200', solid: 'bg-orange-600' },
}

export function WholeSchoolView({ d, sections, onOpen }: { d: SchoolDashboard; sections: SchoolSection[]; onOpen: (s: SchoolSection) => void }) {
  const navigate = useNavigate()
  const all = d.factsFor(null)
  const [bell, setBell] = useState<SchoolSection | null>(null)
  const bellSection = bell && sections.includes(bell) ? bell : sections[0] ?? null
  const { heading } = useBells(d, bellSection)
  const c = d.staffDay?.counts
  const onLeave = d.staff?.filter((s) => s.employmentStatus === 'ON_LEAVE').length ?? null
  const high = d.tasks.filter((t) => t.priority === 'HIGH').length
  const label = dayLabel(d)

  return (
    <>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <Vital to="/student-directory" edge="border-blue-600" box="bg-blue-100 text-blue-600" icon="groups" tag={d.joinedThisTerm ? `+${d.joinedThisTerm} this term` : 'Enrolled'} tagCls="bg-green-100 text-green-700"
          label="Total Learners Enrolled" value={<CountUp value={d.learnersLoaded ? all.learners.length : null} />} note={`${sections.length} ${sections.length === 1 ? 'section' : 'sections'} · ${all.classes.length} ${all.classes.length === 1 ? 'class' : 'classes'}`} />
        <Vital to="/student-attendance" edge="border-green-600" box="bg-green-100 text-green-600" icon="how_to_reg" tag={label} tagCls="bg-green-100 text-green-700"
          label="Attendance Rate" value={<CountUp value={all.day?.rate ?? null} suffix="%" />}
          note={all.day?.marked ? `${all.day.present + all.day.late} attended · ${all.day.absent + all.day.excused} away · ${all.registers?.taken ?? 0} of ${all.registers?.expected ?? 0} registers` : all.registers ? `0 of ${all.registers.expected} registers taken` : d.failed ? "Couldn't load" : 'Loading…'} />
        <Vital to="/staff-attendance" edge="border-purple-600" box="bg-purple-100 text-purple-600" icon="badge" tag={label} tagCls="bg-purple-100 text-purple-700"
          label="Staff On Duty" value={c && d.staffDay ? `${c.present + c.late}/${d.staffDay.staff}` : '—'}
          note={[onLeave ? `${onLeave} on leave` : '', d.staffDay?.notMarked ? `${d.staffDay.notMarked} not marked` : ''].filter(Boolean).join(' · ') || (d.staffDay ? 'Everyone is marked' : d.failed ? "Couldn't load" : 'Loading…')} />
        <Vital edge="border-orange-600" box="bg-orange-100 text-orange-600" icon="pending_actions" tag={high ? `${high} urgent` : 'None urgent'} tagCls={high ? 'bg-orange-100 text-orange-700' : 'bg-green-100 text-green-700'}
          label="Pending Actions" value={d.tasksReady || d.tasks.length ? <CountUp value={d.tasks.length} /> : '—'} note={d.tasks.length ? 'Listed below' : d.tasksReady ? 'Nothing is waiting' : 'Checking…'}
          onClick={() => document.getElementById('admin-queue')?.scrollIntoView({ behavior: 'smooth' })} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
      <section id="admin-queue" className="lg:col-span-2 bg-white rounded-xl p-6 shadow-sm scroll-mt-20">
        <Heading icon="warning" box="bg-red-100 text-red-600" title="Urgent Administrative Queue" sub="Work across the school that needs you, most urgent first" />
        <TaskList tasks={d.tasks} ready={d.tasksReady} failed={d.failed} showSection={sections.length > 1} />
      </section>
        <div className="bg-white rounded-xl p-5 shadow-sm">
          <h3 className="text-sm font-bold text-gray-900 flex items-center gap-2 mb-4"><Sym name="bolt" className="text-gray-600 text-lg" />Quick Actions</h3>
          <div className="space-y-2">
            {[['how_to_reg', 'Mark Attendance', '/student-attendance'], ['person_add', 'Register New Learner', '/enroll-student'], ['description', 'Results & Report Cards', '/results'], ['calendar_month', 'Class Timetables', '/timetable']].map(([icon, text, to], i) => (
              <button key={to} onClick={() => navigate(to)} className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-semibold transition-all text-left ${i === 0 ? 'bg-blue-50 hover:bg-blue-100 text-blue-700' : 'bg-gray-50 hover:bg-gray-100 text-gray-700'}`}><Sym name={icon} className="text-lg" />{text}</button>
            ))}
            <div className="w-full flex items-center gap-3 px-3 py-2.5 bg-gray-50 text-gray-500 rounded-lg text-sm font-semibold"><Sym name="payments" className="text-lg" />Fee Management<span className="ml-auto text-xs font-medium">Coming later</span></div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        <LessonsUncovered d={d} section={null} look={{ ...PLAIN, box: 'bg-red-100 text-red-600' }} className="lg:col-span-2" />
        <ComingUp d={d} look={{ ...PLAIN, box: 'bg-teal-100 text-teal-700' }} />
      </div>

      <section className="bg-white rounded-xl p-6 shadow-sm">
        <Heading icon="bar_chart" box="bg-blue-100 text-blue-600" title="Academic Section Performance Matrix" sub={`Attendance: ${label}. Averages: this term's scores so far`} />
        <div className={`grid grid-cols-1 gap-4 ${sections.length > 1 ? 'md:grid-cols-2' : ''}`}>
          {sections.map((s) => {
            const f = d.factsFor(s)
            const x = LOOK[s]
            return (
              <button key={s} onClick={() => onOpen(s)} className={`text-left p-4 bg-gradient-to-br rounded-xl border hover:shadow-md transition-shadow ${x.card}`}>
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2"><div className={`w-8 h-8 rounded-lg flex items-center justify-center ${x.solid}`}><Sym name={x.icon} className="text-white text-lg" /></div><h4 className="text-sm font-bold text-gray-900">{x.title}</h4></div>
                  <span className={`px-2 py-1 rounded-full text-white text-xs font-bold ${x.solid}`}>{d.learnersLoaded ? people(f.learners.length) : '…'}</span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  {[['Attendance', pct(f.day?.rate)], ['Average Score', pct(f.average)], ['Scores In', f.sheets ? `${f.sheets.submitted}/${f.sheets.total}` : '—'], ['Classes', num(f.classes.length)], ['Teachers', num(f.teachers)], ['Teacher Ratio', ratio(f.learners.length, f.teachers)]].map(([k, v]) => (
                    <div key={k} className="bg-white/60 rounded-lg p-2"><p className="text-xs text-gray-600 mb-1">{k}</p><p className="text-lg font-bold text-gray-900">{v}</p></div>
                  ))}
                </div>
                {!!f.sheets?.total && <Bar value={(f.sheets.submitted * 100) / f.sheets.total} tone={x.solid} className="mt-3" />}
              </button>
            )
          })}
        </div>
      </section>

      <ResultsProgress d={d} section={null} look={{ ...PLAIN, box: 'bg-green-100 text-green-600' }} />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        <div className="lg:col-span-2 space-y-6">
        <div className="bg-white rounded-xl p-6 shadow-sm">
          <Heading icon="monitoring" box="bg-green-100 text-green-600" title="Attendance Trend" sub={`Recent school days${d.attendance?.termToDate.rate != null ? ` · ${d.attendance.termToDate.rate}% so far this term` : ''}`} />
          {d.attendance ? <TrendBars points={d.attendance.trend} /> : <div className="h-40 rounded-lg bg-gray-100 animate-pulse" />}
        </div>
          <LearnersToSupport d={d} section={null} look={{ ...PLAIN, box: 'bg-amber-100 text-amber-700' }} />
        </div>
        <div className="bg-white rounded-xl p-5 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <h3 className="text-sm font-bold text-gray-900 flex items-center gap-2"><Sym name="schedule" className="text-gray-600 text-lg" />Campus Bell Rhythm</h3>
            {sections.length > 1 && <div className="flex gap-1">{sections.map((s) => <button key={s} onClick={() => setBell(s)} aria-pressed={s === bellSection} className={`px-3 py-1 rounded-full text-xs font-semibold ${s === bellSection ? 'bg-blue-600 text-white' : 'bg-gray-100 text-gray-700 hover:bg-gray-200'}`}>{LOOK[s].short}</button>)}</div>}
          </div>
          <p className="text-xs text-gray-600 -mt-2 mb-4">{heading}</p>
          <BellTimeline d={d} section={bellSection} />
        </div>
      </div>
    </>
  )
}

function Heading({ icon, box, title, sub }: { icon: string; box: string; title: string; sub: string }) {
  return (
    <div className="flex items-center gap-3 mb-5">
      <div className={`w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 ${box}`}><Sym name={icon} className="text-lg" /></div>
      <div><h3 className="text-lg font-bold text-gray-900">{title}</h3><p className="text-xs text-gray-600">{sub}</p></div>
    </div>
  )
}

function Vital({ to, onClick, edge, box, icon, tag, tagCls, label, value, note }: { to?: string; onClick?: () => void; edge: string; box: string; icon: string; tag: string; tagCls: string; label: string; value: ReactNode; note: string }) {
  const navigate = useNavigate()
  return (
    <button onClick={onClick ?? (() => to && navigate(to))} className={`flex flex-col items-stretch justify-start text-left bg-white rounded-xl p-5 shadow-sm border-l-4 hover:shadow-md hover:-translate-y-0.5 transition-all ${edge}`}>
      <div className="flex items-center justify-between mb-3"><div className={`w-10 h-10 rounded-lg flex items-center justify-center ${box}`}><Sym name={icon} className="text-xl" /></div><span className={`px-2 py-0.5 rounded-full text-xs font-bold ${tagCls}`}>{tag}</span></div>
      <p className="text-xs text-gray-500 uppercase tracking-wider font-semibold">{label}</p>
      <p className="text-3xl font-bold text-gray-900 my-1">{value}</p>
      <p className="text-xs text-gray-600">{note}</p>
    </button>
  )
}
