// ============================================================================
// SCHOOL ADMIN DASHBOARD - REAL DATA
// ============================================================================
// Puts together what the other school pages already load (learners, classes,
// staff, registers, scores, results, lesson notes, timetable, calendar) and
// works out the dashboard's figures per section. No endpoint of its own.
// A figure whose source has not loaded or has failed is null, never 0.
// ============================================================================

import { useMemo } from 'react'
import { useAttendanceOverview } from '@/hooks/use-attendance'
import { useStaffDay } from '@/hooks/use-staff-attendance'
import { useStudents, useLeavingNotices } from '@/hooks/use-students'
import { useClassArms } from '@/hooks/use-class-arms'
import { useStaff } from '@/hooks/use-staff'
import { useScoreProgress } from '@/hooks/use-scores'
import { useClassResults, useResultsOverview } from '@/hooks/use-results'
import type { ClassSummary } from '@/lib/result/types'
import { useReviewWeek } from '@/hooks/use-lesson-notes'
import { useTimetable } from '@/hooks/use-timetable'
import { useCalendarSummary } from '@/hooks/use-academic-calendar'
import { useParentRequests } from '@/hooks/use-requests'
import { useMeetings } from '@/hooks/use-meetings'
import { clock, hostName } from '@/lib/meetings/types'
import { dayOf } from '@/lib/platform/meta'
import { useApplications } from '@/hooks/use-admissions'
import { usePendingSubjectProposals } from '@/hooks/use-teacher-subjects'
import { isoDate, parseIso, type Counts } from '@/lib/attendance/meta'
import type { ClassArm, SchoolSection } from '@/types/class-arm'
import type { Student } from '@/types/student'
import type { Staff } from '@/types/staff'

export interface ClassFacts {
  arm: ClassArm
  learners: number
  taken: boolean
  /** The shown day's marks; null while loading */
  day: Counts | null
  sheets: number
  submitted: number
  average: number | null
  published: boolean
  /** Its line on the Results page; null until loaded */
  result: ClassSummary | null
}

export interface SubjectFacts {
  id: string
  name: string
  teachers: string[]
  /** Lessons a week over the section's classes */
  lessons: number
  sheets: number
  submitted: number
}

export interface SectionFacts {
  learners: Student[]
  classes: ClassFacts[]
  /** Teachers of the section's subjects and its class teachers; null until known */
  teachers: number | null
  /** Of those, signed in or marked present on the shown day */
  teachersIn: number | null
  day: Counts | null
  registers: { taken: number; expected: number } | null
  sheets: { total: number; submitted: number } | null
  /** Mean of the class averages, weighted by learners */
  average: number | null
  subjects: SubjectFacts[]
  capacity: number
}

export type Priority = 'HIGH' | 'MEDIUM' | 'LOW'

export interface DashboardTask {
  key: string
  priority: Priority
  icon: string
  title: string
  body: string
  action: string
  to: string
  /** Sections it belongs to; null = the whole school */
  sections: SchoolSection[] | null
}

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`
const listed = (names: string[], max = 3) => names.slice(0, max).join(', ') + (names.length > max ? ` and ${names.length - max} more` : '')

const sectionOfClass = (className: string): SchoolSection =>
  className.startsWith('JSS') ? 'JUNIOR_SECONDARY' : className.startsWith('SSS') ? 'SENIOR_SECONDARY' : className.startsWith('PRIMARY') ? 'PRIMARY' : 'EARLY_YEARS'

export function addCounts(list: Counts[]): Counts {
  const t = list.reduce((a, c) => ({ present: a.present + c.present, late: a.late + c.late, absent: a.absent + c.absent, excused: a.excused + c.excused, marked: a.marked + c.marked }), { present: 0, late: 0, absent: 0, excused: 0, marked: 0 })
  return { ...t, rate: t.marked ? Math.round(((t.present + t.late) * 100) / t.marked) : null }
}

export function useSchoolDashboard() {
  const today = isoDate(new Date())

  const students = useStudents()
  const arms = useClassArms()
  const staff = useStaff()
  const calendar = useCalendarSummary()
  const now = useAttendanceOverview(today)
  // On a closed day the figures are those of the last school day, and labelled so
  const closed = !!now.data && now.data.day.today && !now.data.day.schoolDay
  const shownDate = closed && now.data?.day.previousSchoolDay ? now.data.day.previousSchoolDay : today
  const attendance = useAttendanceOverview(shownDate)
  const staffDay = useStaffDay(shownDate, !!now.data)
  const scores = useScoreProgress(null)
  const results = useResultsOverview(null)
  const timetable = useTimetable(null)
  const review = useReviewWeek(null, null)
  const waitingWeek = review.data?.byWeek.find((w) => w.in > w.approved)?.week ?? null
  const waiting = useReviewWeek(null, waitingWeek)
  const applications = useApplications()
  const proposals = usePendingSubjectProposals()
  const notices = useLeavingNotices()
  const parents = useParentRequests()
  const meetings = useMeetings()
  const tomorrow = dayOf(Date.now() + 86_400_000)

  const active = useMemo(() => (arms.data ?? []).filter((a) => a.isActive && !a.deletedAt), [arms.data])
  const dayReady = attendance.data?.day.date === shownDate ? attendance.data : undefined
  const staffReady = staffDay.data?.day.date === shownDate ? staffDay.data : undefined

  const classes = useMemo<ClassFacts[]>(() => {
    const count = new Map<string, number>()
    for (const s of students.data ?? []) count.set(s.classArmId, (count.get(s.classArmId) ?? 0) + 1)
    return active
      .map((arm) => {
        const card = dayReady?.arms.find((x) => x.armId === arm.id)
        const res = results.data?.classes.find((x) => x.armId === arm.id)
        const sheets = (scores.data?.sheets ?? []).filter((x) => x.armId === arm.id && x.learners > 0)
        return {
          arm,
          learners: count.get(arm.id) ?? 0,
          taken: card?.taken ?? false,
          day: card?.day ?? null,
          sheets: sheets.length,
          submitted: sheets.filter((x) => x.status === 'SUBMITTED').length,
          average: res?.classAverage ?? null,
          published: res?.published ?? false,
          result: res ?? null,
        }
      })
      .sort((a, b) => a.arm.fullName.localeCompare(b.arm.fullName, undefined, { numeric: true }))
  }, [active, students.data, dayReady, results.data, scores.data])

  /** One section's figures, or the whole school's. */
  const factsFor = useMemo(() => {
    const cache = new Map<string, SectionFacts>()
    return (section: SchoolSection | null): SectionFacts => {
      const key = section ?? 'ALL'
      const hit = cache.get(key)
      if (hit) return hit
      const mine = classes.filter((c) => !section || c.arm.schoolSection === section)
      const sheets = (scores.data?.sheets ?? []).filter((s) => !section || s.section === section)
      const teacherIds = new Set<string>()
      sheets.forEach((s) => s.teacherId && teacherIds.add(s.teacherId))
      mine.forEach((c) => c.arm.leadCaregiverId && teacherIds.add(c.arm.leadCaregiverId))
      const withLearners = mine.filter((c) => c.learners > 0)
      const armIds = new Set(mine.map((c) => c.arm.id))
      const subjects = new Map<string, SubjectFacts>()
      for (const s of sheets) {
        const x = subjects.get(s.subjectId) ?? { id: s.subjectId, name: s.subjectName, teachers: [], lessons: 0, sheets: 0, submitted: 0 }
        if (s.teacherName && !x.teachers.includes(s.teacherName)) x.teachers.push(s.teacherName)
        if (s.learners > 0) {
          x.sheets++
          if (s.status === 'SUBMITTED') x.submitted++
        }
        subjects.set(s.subjectId, x)
      }
      for (const l of timetable.data?.lessons ?? []) {
        const x = armIds.has(l.armId) ? subjects.get(l.subjectId) : undefined
        if (x) x.lessons++
      }
      const scored = mine.filter((c) => c.average !== null && c.learners > 0)
      const weight = scored.reduce((a, c) => a + c.learners, 0)
      const counted = sheets.filter((s) => s.learners > 0)
      const facts: SectionFacts = {
        learners: (students.data ?? []).filter((s) => !section || s.schoolSection === section),
        classes: mine,
        teachers: scores.data && arms.data ? teacherIds.size : null,
        teachersIn: staffReady && scores.data ? staffReady.rows.filter((r) => teacherIds.has(r.staffId) && (r.status === 'PRESENT' || r.status === 'LATE')).length : null,
        day: dayReady ? addCounts(mine.flatMap((c) => (c.day ? [c.day] : []))) : null,
        registers: dayReady && students.data ? { taken: withLearners.filter((c) => c.taken).length, expected: withLearners.length } : null,
        sheets: scores.data ? { total: counted.length, submitted: counted.filter((s) => s.status === 'SUBMITTED').length } : null,
        average: weight ? Math.round((scored.reduce((a, c) => a + c.average! * c.learners, 0) / weight) * 10) / 10 : null,
        subjects: [...subjects.values()].sort((a, b) => a.name.localeCompare(b.name)),
        capacity: mine.reduce((a, c) => a + (c.arm.capacity ?? 0), 0),
      }
      cache.set(key, facts)
      return facts
    }
  }, [classes, scores.data, timetable.data, students.data, arms.data, staffReady, dayReady])

  const term = calendar.data?.currentTerm ?? null
  const tasks = useMemo<DashboardTask[]>(() => {
    const out: DashboardTask[] = []
    const add = (t: DashboardTask) => out.push(t)
    const sectionsOf = (list: ClassFacts[]) => [...new Set(list.map((c) => c.arm.schoolSection))]

    // One row per section, so each section's own queue counts only its classes
    const perSection = (key: string, list: ClassFacts[], make: (names: string[], n: number) => Omit<DashboardTask, 'key' | 'sections'>) => {
      for (const s of sectionsOf(list)) {
        const mine = list.filter((c) => c.arm.schoolSection === s)
        add({ key: `${key}-${s}`, sections: [s], ...make(mine.map((c) => c.arm.fullName), mine.length) })
      }
    }

    if (now.data?.day.schoolDay && dayReady && students.data) {
      perSection('registers', classes.filter((c) => c.learners > 0 && !c.taken), (names, n) => ({
        priority: 'HIGH', icon: 'how_to_reg', title: `${plural(n, 'register')} not taken today`, body: listed(names), action: 'Open attendance', to: '/student-attendance',
      }))
    }
    if (arms.data) {
      perSection('leads', classes.filter((c) => !c.arm.leadCaregiverId), (names, n) => ({
        priority: 'HIGH', icon: 'person_off', title: `${plural(n, 'class', 'classes')} without a class teacher`, body: listed(names), action: 'Choose teachers', to: '/classes-management',
      }))
    }
    const bySection = <T extends { section: string }>(list: T[]) => {
      const m = new Map<SchoolSection, T[]>()
      list.forEach((x) => m.set(x.section as SchoolSection, [...(m.get(x.section as SchoolSection) ?? []), x]))
      return m
    }
    bySection((scores.data?.sheets ?? []).filter((s) => !s.teacherId)).forEach((l, s) =>
      add({ key: `no-teacher-${s}`, sections: [s], priority: 'HIGH', icon: 'person_search', title: `${plural(l.length, 'subject')} without a teacher`, body: listed(l.map((x) => `${x.subjectName} (${x.armName})`)), action: 'Assign teachers', to: '/teaching-assignments' }))
    const notes = (waiting.data?.week.number === waitingWeek ? waiting.data?.rows ?? [] : []).filter((r) => r.status === 'SUBMITTED').map((r) => ({ ...r, section: sectionOfClass(r.className) }))
    bySection(notes).forEach((l, s) =>
      add({ key: `notes-${s}`, sections: [s], priority: 'MEDIUM', icon: 'menu_book', title: `${plural(l.length, 'lesson note')} waiting for review`, body: `Week ${waitingWeek} · ${listed([...new Set(l.map((x) => x.teacherName))])}`, action: 'Review notes', to: `/lesson-notes/review?term=${waiting.data!.term.id}&week=${waitingWeek}` }))
    bySection((results.data?.classes ?? []).filter((c) => c.ready && !c.published)).forEach((l, s) =>
      add({ key: `publish-${s}`, sections: [s], priority: 'MEDIUM', icon: 'workspace_premium', title: `${plural(l.length, 'class', 'classes')} ready to publish results`, body: listed(l.map((x) => x.armName)), action: 'Open results', to: '/results' }))
    bySection((scores.data?.sheets ?? []).filter((x) => x.learners > 0 && x.status !== 'SUBMITTED')).forEach((l, s) =>
      add({ key: `sheets-${s}`, sections: [s], priority: 'LOW', icon: 'edit_note', title: `${plural(l.length, 'score sheet')} not submitted`, body: listed(l.map((x) => `${x.subjectName} (${x.armName})`)), action: 'Open score entry', to: '/score-entry' }))

    const requests = staffReady?.pendingRequests ?? 0
    if (requests) add({ key: 'requests', sections: null, priority: 'MEDIUM', icon: 'edit_calendar', title: `${plural(requests, 'attendance correction')} from staff`, body: 'Staff asked for a past day to be corrected', action: 'Answer requests', to: '/staff-attendance' })
    const accepted = (applications.data ?? []).filter((a) => a.status === 'ACCEPTED')
    bySection(accepted).forEach((l, s) =>
      add({ key: `accepted-${s}`, sections: [s], priority: 'HIGH', icon: 'person_add', title: `${plural(l.length, 'accepted offer')} to enrol`, body: listed(l.map((a) => `${a.firstName} ${a.lastName}`)), action: 'Open applicants', to: '/admissions-enrollment' }))
    bySection((applications.data ?? []).filter((a) => a.status === 'IN_PROGRESS')).forEach((l, s) =>
      add({ key: `applicants-${s}`, sections: [s], priority: 'LOW', icon: 'assignment_ind', title: `${plural(l.length, 'applicant')} in the admissions pipeline`, body: listed(l.map((a) => `${a.firstName} ${a.lastName}`)), action: 'Open applicants', to: '/admissions-enrollment' }))
    // An absence or pick-up for today or tomorrow can't wait
    bySection((parents.data ?? []).filter((r) => r.ourTurn).map((r) => ({ ...r, section: r.section ?? '' }))).forEach((l, s) =>
      add({ key: `parents-${s}`, sections: s ? [s] : null, priority: l.some((r) => r.from && r.from <= tomorrow) ? 'HIGH' : 'MEDIUM', icon: 'inbox', title: `${plural(l.length, 'parent request')} to answer`, body: listed(l.map((r) => r.title)), action: 'Answer requests', to: '/parent-requests' }))
    // Teachers answer their own; one for tomorrow that nobody answered is the school's problem
    bySection((meetings.data ?? []).filter((m) => m.status === 'REQUESTED' && (m.mine || m.date <= tomorrow)).map((m) => ({ ...m, section: m.section ?? '' }))).forEach((l, s) =>
      add({ key: `meetings-${s}`, sections: s ? [s] : null, priority: l.some((m) => m.date <= tomorrow) ? 'HIGH' : 'MEDIUM', icon: 'event', title: `${plural(l.length, 'parent meeting')} to answer`, body: listed(l.map((m) => `${hostName(m.with)}, ${m.date === tomorrow ? 'tomorrow' : m.date.slice(8) + '/' + m.date.slice(5, 7)} at ${clock(m.time)}`)), action: 'Answer', to: '/meetings' }))
    if (notices.data?.length) add({ key: 'leaving', sections: null, priority: 'MEDIUM', icon: 'logout', title: `${plural(notices.data.length, 'learner')} leaving, says the parent`, body: 'Check and archive the learner, or dismiss the notice', action: 'Open directory', to: '/student-directory' })
    if (proposals.data?.length) add({ key: 'proposals', sections: null, priority: 'LOW', icon: 'school', title: `${plural(proposals.data.length, 'subject request')} from teachers`, body: 'Teachers asked to add subjects they can teach', action: 'Review requests', to: '/teaching-assignments' })
    const clashes = (timetable.data?.problems ?? []).filter((p) => p.kind === 'CLASH')
    if (clashes.length) add({ key: 'clashes', sections: null, priority: 'HIGH', icon: 'event_busy', title: `${plural(clashes.length, 'timetable clash', 'timetable clashes')}`, body: clashes[0].message, action: 'Open timetable', to: '/timetable' })
    if (timetable.data && !timetable.data.publishedAt && timetable.data.term.status !== 'COMPLETED') add({ key: 'unpublished', sections: null, priority: 'MEDIUM', icon: 'calendar_view_week', title: `${timetable.data.term.name} timetable is not published`, body: "Teachers and parents can't see it yet", action: 'Open timetable', to: '/timetable' })
    const rank: Record<Priority, number> = { HIGH: 0, MEDIUM: 1, LOW: 2 }
    return out.sort((a, b) => rank[a.priority] - rank[b.priority])
  }, [now.data, dayReady, students.data, classes, arms.data, scores.data, waiting.data, waitingWeek, results.data, staffReady, applications.data, notices.data, proposals.data, timetable.data, parents.data, meetings.data, tomorrow])

  const queries = [students, arms, staff, calendar, now, attendance, staffDay, scores, results, timetable, review, applications, proposals, notices, parents, meetings]
  const termStart = term ? parseIso(term.startDate) : null

  return {
    today,
    shownDate,
    closed,
    day: now.data?.day ?? null,
    attendance: dayReady ?? null,
    staffDay: staffReady ?? null,
    staff: (staff.data ?? null) as Staff[] | null,
    calendar: calendar.data ?? null,
    timetable: timetable.data ?? null,
    learnersLoaded: !!students.data,
    resultsLoaded: !!results.data,
    joinedThisTerm: students.data && termStart ? students.data.filter((s) => new Date(s.createdAt) >= termStart).length : null,
    factsFor,
    tasks,
    /** The queue is complete only when every source it reads has loaded */
    tasksReady: queries.every((q) => !q.isLoading),
    failed: queries.some((q) => q.isError && !q.data),
    retry: () => queries.filter((q) => q.isError).forEach((q) => q.refetch()),
  }
}

export type SchoolDashboard = ReturnType<typeof useSchoolDashboard>

// ---------------------------------------------------------------- learners to support

export const FAILS_TO_SUPPORT = 3
export const RATE_TO_SUPPORT = 75
/** Fewer marked days than this say nothing about a learner's attendance yet */
const MIN_MARKED = 5

export interface SupportRow {
  id: string
  name: string
  arm: string
  /** Subjects failed so far this term, when there are enough of them to follow up */
  subjects: string[]
  absent: number
  lowRate: number | null
}

/**
 * Learners failing several subjects or often absent this term, by name (never ranked). Reads the
 * class results, one request per class with learners, shared with the class results page's cache.
 */
export function useLearnersToSupport(d: SchoolDashboard, section: SchoolSection | null) {
  const arms = d.factsFor(section).classes.filter((c) => c.learners > 0).map((c) => c.arm)
  const queries = useClassResults(arms.map((a) => a.id), null, d.resultsLoaded)
  const found = new Map<string, SupportRow>()
  for (const q of queries) {
    if (!q.data) continue
    const names = new Map(q.data.subjects.map((s) => [s.subjectId, s.name]))
    for (const l of q.data.learners) {
      const failing = Object.values(l.subjects).filter((s) => s.complete && !s.exempt && s.passed === false).map((s) => names.get(s.subjectId) ?? '').filter(Boolean).sort()
      const rate = l.attendance.marked >= MIN_MARKED && l.attendance.rate !== null && l.attendance.rate < RATE_TO_SUPPORT ? l.attendance.rate : null
      if (failing.length < FAILS_TO_SUPPORT && rate === null) continue
      found.set(l.studentId, { id: l.studentId, name: l.name, arm: q.data.armName, subjects: failing.length >= FAILS_TO_SUPPORT ? failing : [], absent: rate !== null ? l.attendance.absent : 0, lowRate: rate })
    }
  }
  // The attendance page's own "often absent" list
  const here = new Set(d.factsFor(section).learners.map((s) => s.id))
  for (const s of d.attendance?.mostAbsent ?? []) {
    if (!here.has(s.studentId)) continue
    const row = found.get(s.studentId)
    if (row) row.absent = s.absent
    else found.set(s.studentId, { id: s.studentId, name: s.name, arm: s.arm ?? '', subjects: [], absent: s.absent, lowRate: null })
  }
  return {
    rows: [...found.values()].sort((a, b) => a.name.localeCompare(b.name)),
    loading: !d.failed && (!d.learnersLoaded || !d.resultsLoaded || queries.some((q) => q.isLoading)),
    failed: (d.failed && !d.resultsLoaded) || queries.some((q) => q.isError),
  }
}
