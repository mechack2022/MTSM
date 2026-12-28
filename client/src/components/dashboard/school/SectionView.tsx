// One section's view on the School Admin dashboard. Each section keeps its own colours and extra panels.
import { useNavigate } from 'react-router-dom'
import { formatOrgName, formatPersonName } from '@/lib/format-name'
import { shortDay } from '@/lib/attendance/meta'
import type { SchoolSection } from '@/types/class-arm'
import { addCounts, type ClassFacts, type SchoolDashboard, type SectionFacts } from '@/hooks/use-school-dashboard'
import { BellTimeline, ClassTable, MetricCard, Panel, Sym, TaskList, dayLabel, leadName, num, pct, people, ratio, useBells } from './blocks'
import { LearnersToSupport, LessonsUncovered, ResultsProgress } from './cards'

interface Theme {
  title: string; eyebrow: string; icon: string; short: string
  banner: string; soft: string; head: string; box: string; tag: string; bar: string; link: string
  exam: { className: string; label: string; note: string } | null
}

export const THEMES: Record<SchoolSection, Theme> = {
  EARLY_YEARS: {
    title: 'Early Years / Nursery', eyebrow: 'Foundation Stage Section', icon: 'child_care', short: 'Nursery',
    banner: 'from-pink-500 via-purple-500 to-pink-600', soft: 'text-pink-100', head: 'bg-gradient-to-r from-pink-50 to-purple-50', box: 'bg-pink-100 text-pink-600', tag: 'bg-pink-50 text-pink-700', bar: 'bg-pink-600', link: 'text-pink-700 hover:text-pink-800', exam: null,
  },
  PRIMARY: {
    title: 'Primary Basic 1 to Basic 6 Section', eyebrow: 'Primary Education Track', icon: 'school', short: 'Primary',
    banner: 'from-blue-600 to-blue-700', soft: 'text-blue-100', head: 'bg-gradient-to-r from-blue-50 to-sky-50', box: 'bg-blue-100 text-blue-600', tag: 'bg-blue-50 text-blue-700', bar: 'bg-blue-600', link: 'text-blue-600 hover:text-blue-700',
    exam: { className: 'PRIMARY_6', label: 'Primary 6 Learners', note: 'NCEE class' },
  },
  JUNIOR_SECONDARY: {
    title: 'JSS 1 – JSS 3 Operational View', eyebrow: 'Junior Secondary School Section', icon: 'school', short: 'JSS',
    banner: 'from-purple-600 via-violet-600 to-purple-700', soft: 'text-purple-100', head: 'bg-gradient-to-r from-purple-50 to-violet-50', box: 'bg-purple-100 text-purple-600', tag: 'bg-violet-50 text-violet-700', bar: 'bg-purple-600', link: 'text-purple-600 hover:text-purple-700',
    exam: { className: 'JSS_3', label: 'JSS 3 Learners', note: 'BECE class' },
  },
  SENIOR_SECONDARY: {
    title: 'Senior Secondary School (SSS 1–3)', eyebrow: 'Collegiate Level Section', icon: 'workspace_premium', short: 'SSS',
    banner: 'from-orange-600 via-red-600 to-orange-700', soft: 'text-orange-100', head: 'bg-gradient-to-r from-orange-50 to-red-50', box: 'bg-orange-100 text-orange-600', tag: 'bg-orange-50 text-orange-700', bar: 'bg-orange-600', link: 'text-orange-700 hover:text-orange-800',
    exam: { className: 'SSS_3', label: 'SSS 3 Learners', note: 'WAEC / NECO class' },
  },
}

export function SectionView({ d, section, schoolName }: { d: SchoolDashboard; section: SchoolSection; schoolName: string }) {
  const navigate = useNavigate()
  const t = THEMES[section]
  const f = d.factsFor(section)
  const tasks = d.tasks.filter((x) => x.sections?.includes(section))
  const head = d.staff?.find((s) => s.schoolSection === section && s.employmentStatus === 'ACTIVE' && /principal|head ?(teacher|mistress|master)/i.test(s.primaryRoleDisplay ?? ''))
  const present = f.day ? f.day.present + f.day.late : null
  const queue = <TaskList tasks={tasks} ready={d.tasksReady} failed={d.failed} max={3} />
  const count = <span className={`px-3 py-1 rounded-full text-xs font-bold whitespace-nowrap ${t.tag}`}>{tasks.length} waiting</span>
  const lessons = <LessonsUncovered d={d} section={section} look={t} />
  const side = (
    <div className="lg:col-span-5 space-y-5">
      <BellPanel d={d} section={section} t={t} />
      <LearnersToSupport d={d} section={section} look={t} />
    </div>
  )
  const progress = <ResultsProgress d={d} section={section} look={t} />
  const roster = (
    <Panel icon="view_column" title={`${t.short} Classes (${f.classes.length})`} sub="Class teachers, learners, attendance and scores for each class" head="bg-gray-50" iconBox={t.box}
      aside={<button onClick={() => navigate('/classes-management')} className="px-4 py-2 rounded-lg bg-gray-100 hover:bg-gray-200 text-gray-700 text-sm font-medium whitespace-nowrap">Manage classes</button>}>
      <ClassTable classes={f.classes} accent={t} />
      <div className="px-5 py-2 border-t border-gray-100 flex flex-wrap justify-between gap-2 text-xs text-gray-500">
        <span>Capacity: <strong>{num(f.capacity)} seats</strong> · Filled: <strong>{f.capacity ? pct(Math.round((f.learners.length * 100) / f.capacity)) : '—'}</strong></span>
        {f.registers && <span>{dayLabel(d)}: {f.registers.taken} of {f.registers.expected} registers taken</span>}
      </div>
    </Panel>
  )

  return (
    <div className="space-y-5">
      <div className={`relative overflow-hidden rounded-2xl bg-gradient-to-r ${t.banner} px-6 py-4 shadow-lg text-white`}>
        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1 max-w-3xl">
            <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-white/15 backdrop-blur-md text-xs uppercase tracking-wider">
              <Sym name={t.icon} className="text-sm" /><span>{t.eyebrow}</span>
            </div>
            <h1 className="text-2xl font-bold tracking-tight">{t.title}</h1>
            <p className={`text-sm leading-relaxed ${t.soft}`}>
              <strong className="text-white font-semibold">{d.learnersLoaded ? people(f.learners.length) : '…'}</strong> in {f.classes.length} {f.classes.length === 1 ? 'class' : 'classes'}
              {f.teachers !== null && <> · {people(f.teachers, 'teacher')}</>}
              {head && <> · {head.primaryRoleDisplay}: <strong className="text-white">{formatPersonName(head.fullName)}</strong></>}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button onClick={() => navigate('/enroll-student')} className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white text-gray-900 text-sm font-semibold shadow hover:bg-gray-50 transition-all"><Sym name="person_add" className="text-lg" />Enrol learner</button>
            <button onClick={() => navigate('/results')} className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-sm font-medium backdrop-blur-sm transition-all"><Sym name="workspace_premium" className="text-lg" />Results</button>
          </div>
        </div>
        <div className="absolute -right-12 -top-12 w-64 h-64 rounded-full bg-white/10 blur-2xl pointer-events-none" />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <MetricCard to="/student-attendance" icon="how_to_reg" iconBox="bg-green-100 text-green-600" tag={dayLabel(d)} tagCls="bg-green-50 text-green-700"
          value={f.day?.marked ? `${present}/${f.day.marked}` : '—'} label={`${t.short} Attendance`} note={f.day?.marked ? `${f.day.rate}% attended` : f.registers ? 'No register taken' : 'Loading…'} noteCls={f.day?.marked ? 'text-green-700' : 'text-gray-600'} bar={f.day?.rate ?? null} barTone="bg-green-600" />
        <MetricCard to="/teaching-assignments" icon="supervisor_account" iconBox={t.box} tag={dayLabel(d)} tagCls={t.tag}
          value={num(f.teachers)} label={`${t.short} Teachers`} note={`${ratio(f.learners.length, f.teachers)} teacher to learners${f.teachersIn !== null ? ` · ${f.teachersIn} at work` : ''}`} />
        {section === 'EARLY_YEARS' ? <CareMetrics f={f} /> : (
          <>
            <ExamMetric f={f} exam={t.exam!} />
            <MetricCard to="/score-entry" icon="assignment_turned_in" iconBox="bg-amber-100 text-amber-600" tag="This term" tagCls="bg-amber-50 text-amber-700"
              value={f.sheets?.total ? pct(Math.round((f.sheets.submitted * 100) / f.sheets.total)) : '—'} label="Score Sheets Submitted" note={f.sheets ? `${f.sheets.submitted} of ${f.sheets.total} sheets` : 'Loading…'} bar={f.sheets?.total ? (f.sheets.submitted * 100) / f.sheets.total : null} barTone="bg-amber-500" />
          </>
        )}
      </div>

      {(section === 'EARLY_YEARS' || section === 'PRIMARY') && (
        <>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            <div className="lg:col-span-7 space-y-5">
            <Panel icon="pending_actions" title={`${t.short} Queue`} sub="Work waiting in this section" head={t.head} iconBox={t.box} aside={count}><div className="p-4">{queue}</div></Panel>
            {lessons}
            </div>
            {side}
          </div>
          {section === 'EARLY_YEARS' && <><ClassCards classes={f.classes} /><CareStrip d={d} f={f} /></>}
          {progress}
          {roster}
          {section === 'PRIMARY' && <DeskBanner schoolName={schoolName} />}
        </>
      )}

      {section === 'JUNIOR_SECONDARY' && (
        <>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            <div className="lg:col-span-7 space-y-5">
              <Panel icon="pending_actions" title="JSS Action Queue" sub="Work waiting in this section" head={t.head} iconBox={t.box} aside={count}><div className="p-4">{queue}</div></Panel>
              {lessons}
              <ExamCard f={f} />
              <SubjectPanel f={f} t={t} />
            </div>
            {side}
          </div>
          {progress}
          {roster}
        </>
      )}

      {section === 'SENIOR_SECONDARY' && (
        <>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            <div className="lg:col-span-7 space-y-5">
              <Panel icon="priority_high" title="Collegiate Action Queue" sub="Work waiting in this section" head={t.head} iconBox={t.box} aside={count}><div className="p-4">{queue}</div></Panel>
              {lessons}
              <TermTimeline d={d} t={t} />
              <SeniorControls t={t} />
            </div>
            {side}
          </div>
          <Cohorts f={f} t={t} label={dayLabel(d)} />
          {progress}
          {roster}
          <Rooms classes={f.classes} />
        </>
      )}
    </div>
  )
}

function ExamMetric({ f, exam }: { f: SectionFacts; exam: NonNullable<Theme['exam']> }) {
  const top = f.classes.filter((c) => c.arm.className === exam.className)
  return <MetricCard to="/student-directory" icon="workspace_premium" iconBox="bg-blue-100 text-blue-600" tag={exam.note} tagCls="bg-blue-50 text-blue-700"
    value={top.reduce((a, c) => a + c.learners, 0)} label={exam.label} note={top.length ? `${top.length} ${top.length === 1 ? 'class' : 'classes'}` : 'No class yet'} />
}

const withCare = (f: SectionFacts) => f.learners.filter((s) => s.allergies?.length || s.medicalConditions?.length).length

function CareMetrics({ f }: { f: SectionFacts }) {
  const linked = f.learners.filter((s) => s.guardian).length
  return (
    <>
      <MetricCard to="/student-directory" icon="family_restroom" iconBox="bg-blue-100 text-blue-600" tag="Guardians" tagCls="bg-blue-50 text-blue-700" value={`${linked}/${f.learners.length}`} label="Learners With a Guardian" note={linked === f.learners.length ? 'All linked' : `${f.learners.length - linked} without one`} />
      <MetricCard to="/student-directory" icon="health_and_safety" iconBox="bg-pink-100 text-pink-600" tag="Health" tagCls="bg-pink-50 text-pink-700" value={withCare(f)} label="Learners With Health Notes" note="Allergies or medical conditions" />
    </>
  )
}

function CareStrip({ d, f }: { d: SchoolDashboard; f: SectionFacts }) {
  const items = [
    { icon: 'sentiment_satisfied', cls: 'text-green-600', label: 'In school', value: f.day?.marked ? people(f.day.present + f.day.late) : '—' },
    { icon: 'event_busy', cls: 'text-orange-600', label: 'Absent or excused', value: f.day?.marked ? people(f.day.absent + f.day.excused) : '—' },
    { icon: 'medical_information', cls: 'text-blue-600', label: 'With health notes', value: people(withCare(f)) },
  ]
  return (
    <section className="bg-gradient-to-r from-purple-100 via-pink-100 to-purple-100 rounded-xl p-5 shadow-sm">
      <h3 className="text-sm font-bold text-gray-900 mb-3 flex items-center gap-2"><Sym name="favorite" className="text-purple-600" />Welfare · {dayLabel(d)}</h3>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {items.map((x) => (
          <div key={x.label} className="bg-white rounded-lg p-3 flex items-center gap-3"><Sym name={x.icon} className={`text-2xl ${x.cls}`} /><div><div className="text-xs text-gray-600">{x.label}</div><div className="font-bold text-gray-900">{x.value}</div></div></div>
        ))}
      </div>
    </section>
  )
}

function ClassCards({ classes }: { classes: ClassFacts[] }) {
  return (
    <section className="bg-white rounded-xl p-6 shadow-sm">
      <h3 className="text-lg font-bold text-gray-900 flex items-center gap-2 mb-4"><Sym name="door_open" className="text-pink-600" />Early Years Classrooms ({classes.length})</h3>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {classes.map((c) => (
          <div key={c.arm.id} className="border-2 border-pink-200 rounded-xl p-4 bg-pink-50">
            <h4 className="font-bold text-gray-900 mb-3 flex items-center gap-2"><Sym name="crib" className="text-pink-600" />{c.arm.fullName}</h4>
            <dl className="space-y-2 text-xs">
              {[['Learners', `${c.learners} / ${c.arm.capacity}`], ['Class teacher', leadName(c) ?? 'Not assigned'], ['Room', c.arm.room || 'Not set']].map(([k, v]) => <div key={k} className="flex justify-between gap-3"><dt className="text-gray-600">{k}</dt><dd className="font-semibold text-gray-900 text-right">{v}</dd></div>)}
            </dl>
            <p className="mt-3 pt-2 border-t border-pink-200 text-xs font-semibold text-gray-700">{c.day?.rate != null ? `${c.day.rate}% attended` : 'Register not taken'}</p>
          </div>
        ))}
      </div>
    </section>
  )
}

function BellPanel({ d, section, t, className }: { d: SchoolDashboard; section: SchoolSection; t: Theme; className?: string }) {
  const { heading } = useBells(d, section)
  return <Panel className={className} icon="schedule" title={`${t.short} Bell Schedule`} sub={heading} head={t.head} iconBox={t.box}><div className="p-4"><BellTimeline d={d} section={section} /></div></Panel>
}

function SubjectPanel({ f, t }: { f: SectionFacts; t: Theme }) {
  return (
    <Panel icon="menu_book" title="Subjects & Teachers" sub="Lessons a week and score sheets, by subject" head={t.head} iconBox={t.box}>
      <div className="p-4 grid grid-cols-1 md:grid-cols-2 gap-2 max-h-[340px] overflow-y-auto">
        {!f.subjects.length && <p className="text-sm text-gray-600">No subjects are set for these classes yet.</p>}
        {f.subjects.map((s) => (
          <div key={s.id} className="px-3 py-2 rounded-lg bg-gray-50 border border-gray-200 min-w-0">
            <div className="flex items-center justify-between gap-2">
              <h4 className="font-semibold text-gray-900 text-sm truncate" title={s.name}>{s.name}</h4>
              <span className={`text-[11px] font-medium px-1.5 py-0.5 rounded-full whitespace-nowrap ${t.tag}`} title="Lessons a week">{s.lessons}/week</span>
            </div>
            <div className="flex items-center justify-between gap-2 text-xs text-gray-600">
              <span className="truncate">{s.teachers.length ? s.teachers.map((n) => formatPersonName(n)).join(', ') : 'No teacher yet'}</span>
              {s.sheets > 0 && <span className="whitespace-nowrap text-gray-500">{s.submitted}/{s.sheets} scored</span>}
            </div>
          </div>
        ))}
      </div>
    </Panel>
  )
}

function ExamCard({ f }: { f: SectionFacts }) {
  const navigate = useNavigate()
  const top = f.classes.filter((c) => c.arm.className === 'JSS_3')
  const learners = top.reduce((a, c) => a + c.learners, 0)
  const sheets = top.reduce((a, c) => a + c.sheets, 0)
  const submitted = top.reduce((a, c) => a + c.submitted, 0)
  const scored = top.filter((c) => c.average !== null && c.learners)
  const weight = scored.reduce((a, c) => a + c.learners, 0)
  const avg = weight ? Math.round((scored.reduce((a, c) => a + c.average! * c.learners, 0) / weight) * 10) / 10 : null
  return (
    <div className="bg-gradient-to-br from-blue-600 via-indigo-600 to-purple-600 rounded-xl px-5 py-4 shadow-lg text-white">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="p-2 rounded-lg bg-white/20 backdrop-blur-md flex"><Sym name="workspace_premium" className="text-2xl" /></div>
          <div>
            <h3 className="text-base font-bold">JSS 3 · BECE Class</h3>
            <p className="text-xs text-blue-100 mb-1.5"><strong className="text-white">{people(learners)}</strong> in {top.length} {top.length === 1 ? 'class' : 'classes'}. BECE registration isn't kept in the system yet.</p>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
              <span className="flex items-center gap-2"><Sym name="trending_up" className="text-sm" />Average this term: {pct(avg)}</span>
              <span className="flex items-center gap-2"><Sym name="check_circle" className="text-sm" />{submitted}/{sheets} score sheets submitted</span>
            </div>
          </div>
        </div>
        <button onClick={() => navigate(top.length === 1 ? `/results/${top[0].arm.id}` : '/results')} className="inline-flex items-center gap-2 px-3 py-1.5 bg-white text-blue-600 rounded-lg hover:bg-blue-50 transition-colors text-xs font-semibold whitespace-nowrap"><Sym name="open_in_new" className="text-sm" />View JSS 3 results</button>
      </div>
    </div>
  )
}

function TermTimeline({ d, t }: { d: SchoolDashboard; t: Theme }) {
  const term = d.calendar?.currentTerm
  const next = d.calendar?.currentSession?.terms.find((x) => term && x.sequence > term.sequence)
  if (!term) return null
  const steps = [
    { title: `${term.name} starts`, from: term.startDate, to: term.startDate, text: `${term.weeks} weeks in the term` },
    ...(term.midTermStart && term.midTermEnd ? [{ title: 'Mid-term break', from: term.midTermStart, to: term.midTermEnd, text: `${shortDay(term.midTermStart)} to ${shortDay(term.midTermEnd)}` }] : []),
    { title: `${term.name} ends`, from: term.endDate, to: term.endDate, text: 'Scores, remarks and results are due by then' },
    ...(next ? [{ title: `${next.name} starts`, from: next.startDate, to: next.startDate, text: `Ends ${shortDay(next.endDate)}` }] : []),
  ]
  return (
    <Panel icon="timeline" title="Term Timeline" sub={`${term.name}, ${d.calendar?.currentSession?.name ?? ''}`} head={t.head} iconBox={t.box}>
      <div className="p-4 grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-3">
        {steps.map((s) => {
          const state = d.today > s.to ? 'done' : d.today >= s.from ? 'now' : 'next'
          const look = state === 'done' ? { label: 'Completed', cls: 'bg-green-100 text-green-700', icon: 'check_circle' } : state === 'now' ? { label: 'Now', cls: 'bg-blue-100 text-blue-700', icon: 'play_circle' } : { label: 'Upcoming', cls: 'bg-gray-100 text-gray-700', icon: 'schedule' }
          return (
            <div key={s.title} className="flex items-start gap-3">
              <div className={`w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 ${look.cls}`}><Sym name={look.icon} className="text-lg" /></div>
              <div className="min-w-0">
                <h4 className="font-semibold text-gray-900 text-sm flex items-center gap-2 flex-wrap">{s.title}<span className={`px-1.5 py-0.5 rounded-full text-[10px] font-medium ${look.cls}`}>{look.label}</span></h4>
                <p className="text-xs text-gray-600">{s.from === s.to ? `${shortDay(s.from)} · ` : ''}{s.text}</p>
              </div>
            </div>
          )
        })}
      </div>
    </Panel>
  )
}

function SeniorControls({ t }: { t: Theme }) {
  const navigate = useNavigate()
  const items = [
    { to: '/score-entry', icon: 'edit_document', title: 'Score Entry', sub: 'See which score sheets are in', row: 'bg-orange-50 border-orange-200 hover:bg-orange-100', box: 'bg-orange-100 text-orange-600' },
    { to: '/class-subjects', icon: 'assignment', title: 'Subjects per Class', sub: 'Science, Arts and Commercial subjects', row: 'bg-blue-50 border-blue-200 hover:bg-blue-100', box: 'bg-blue-100 text-blue-600' },
    { to: '/teaching-assignments', icon: 'school', title: 'Teaching Assignments', sub: 'Who teaches what', row: 'bg-purple-50 border-purple-200 hover:bg-purple-100', box: 'bg-purple-100 text-purple-600' },
    { to: '/results', icon: 'trending_up', title: 'Results', sub: 'Check and publish term results', row: 'bg-green-50 border-green-200 hover:bg-green-100', box: 'bg-green-100 text-green-600' },
  ]
  return (
    <Panel icon="admin_panel_settings" title="Senior Admin Controls" sub="Quick actions for SSS" head={t.head} iconBox={t.box}>
      <div className="p-4 grid grid-cols-1 md:grid-cols-2 gap-2">
        {items.map((x) => (
          <button key={x.to} onClick={() => navigate(x.to)} className={`w-full flex items-center justify-between px-3 py-2 rounded-lg border transition-colors ${x.row}`}>
            <span className="flex items-center gap-3 text-left"><span className={`p-2 rounded-lg flex ${x.box}`}><Sym name={x.icon} /></span><span><span className="block font-semibold text-gray-900 text-sm">{x.title}</span><span className="block text-xs text-gray-500">{x.sub}</span></span></span>
            <Sym name="chevron_right" className="text-gray-400" />
          </button>
        ))}
      </div>
    </Panel>
  )
}

const COHORTS = [
  { className: 'SSS_1', label: 'SSS 1', sub: 'Foundation Year', card: 'from-blue-50 to-cyan-50 border-blue-200', box: 'bg-blue-100 text-blue-600', big: 'text-blue-600', line: 'border-blue-200' },
  { className: 'SSS_2', label: 'SSS 2', sub: 'Middle Year', card: 'from-purple-50 to-violet-50 border-purple-200', box: 'bg-purple-100 text-purple-600', big: 'text-purple-600', line: 'border-purple-200' },
  { className: 'SSS_3', label: 'SSS 3', sub: 'Final Year', card: 'from-orange-50 to-red-50 border-orange-200', box: 'bg-orange-100 text-orange-600', big: 'text-orange-600', line: 'border-orange-200' },
]
const TRACKS: [string, string][] = [['SCIENCE', 'Science'], ['ARTS', 'Arts'], ['COMMERCIAL', 'Commercial']]

function Cohorts({ f, t, label }: { f: SectionFacts; t: Theme; label: string }) {
  return (
    <Panel icon="diversity_3" title="Senior Secondary Departmental Cohorts" sub="Learners by department" head={t.head} iconBox={t.box}>
      <div className="p-4 grid grid-cols-1 md:grid-cols-3 gap-4">
        {COHORTS.map((c) => {
          const mine = f.classes.filter((x) => x.arm.className === c.className)
          const ids = new Set(mine.map((x) => x.arm.id))
          const learners = f.learners.filter((s) => ids.has(s.classArmId))
          const day = addCounts(mine.flatMap((x) => (x.day ? [x.day] : [])))
          const known = TRACKS.map(([code, name]) => ({ name, n: learners.filter((s) => s.sssDepartment === code).length }))
          const other = learners.length - known.reduce((a, x) => a + x.n, 0)
          return (
            <div key={c.className} className={`p-4 rounded-xl bg-gradient-to-br border ${c.card}`}>
              <div className="flex items-center gap-3 mb-3"><div className={`p-2 rounded-lg flex ${c.box}`}><Sym name="group" className="text-xl" /></div><div><h4 className="text-lg font-bold text-gray-900">{c.label}</h4><p className="text-xs text-gray-500">{c.sub}</p></div><div className="ml-auto text-right"><div className={`text-2xl font-bold leading-tight ${c.big}`}>{learners.length}</div><div className="text-[11px] text-gray-600">learners</div></div></div>
              <div className="space-y-1">
                {[...known, ...(other ? [{ name: 'Other or not set', n: other }] : [])].map((x) => <div key={x.name} className="flex items-center justify-between text-xs"><span className="text-gray-600">{x.name}</span><span className="font-semibold text-gray-900">{people(x.n)}</span></div>)}
              </div>
              <p className={`mt-2 pt-2 border-t text-xs font-medium text-gray-700 ${c.line}`}>{day.rate !== null ? `${day.rate}% attended · ${label}` : `No register taken · ${label}`}</p>
            </div>
          )
        })}
      </div>
    </Panel>
  )
}

function Rooms({ classes }: { classes: ClassFacts[] }) {
  if (!classes.length) return null
  return (
    <div className="bg-gradient-to-br from-cyan-600 via-blue-600 to-indigo-600 rounded-xl px-5 py-4 shadow-lg text-white">
      <h3 className="text-base font-bold mb-3">SSS Classrooms</h3>
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-2">
        {classes.map((c) => (
          <div key={c.arm.id} className="px-3 py-2 rounded-lg bg-white/10 border border-white/20 min-w-0">
            <div className="flex items-center justify-between gap-2"><h4 className="text-sm font-semibold truncate">{c.arm.fullName}</h4><span className="text-xs text-cyan-100 whitespace-nowrap" title="Learners and seats">{c.learners}/{c.arm.capacity}</span></div>
            <p className="text-xs text-cyan-100 truncate" title={c.arm.room ?? undefined}>{c.arm.room || 'No room set'}</p>
          </div>
        ))}
      </div>
    </div>
  )
}

function DeskBanner({ schoolName }: { schoolName: string }) {
  const navigate = useNavigate()
  return (
    <div className="rounded-2xl bg-gray-100 p-5 flex flex-col md:flex-row items-center justify-between gap-4">
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-white text-blue-600 flex items-center justify-center shadow-sm shrink-0"><Sym name="admin_panel_settings" className="text-2xl" /></div>
        <div><h3 className="text-sm font-bold text-gray-900">{formatOrgName(schoolName)} Admin Desk</h3><p className="text-xs text-gray-600">Staff attendance and primary results</p></div>
      </div>
      <div className="flex items-center gap-2 shrink-0">
        <button onClick={() => navigate('/staff-attendance')} className="px-4 py-2 rounded-lg bg-white text-gray-700 hover:bg-gray-50 text-xs font-medium shadow-sm flex items-center gap-1.5"><Sym name="badge" className="text-lg" />Staff attendance</button>
        <button onClick={() => navigate('/results')} className="px-4 py-2 rounded-lg bg-blue-600 text-white text-xs font-medium shadow-sm hover:bg-blue-700 flex items-center gap-1.5"><Sym name="summarize" className="text-lg" />Primary results</button>
      </div>
    </div>
  )
}
