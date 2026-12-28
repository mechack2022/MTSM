// ============================================================================
// TOPOLOGY-AWARE SCHOOL ADMIN DASHBOARD
// ============================================================================
// Dynamically renders based on school's topology configuration
// Only shows sections enabled for this specific school. Figures are real:
// hooks/use-school-dashboard.ts; the views are in components/dashboard/school/.
// ============================================================================

import { SessionStartBanner } from '@/components/academic-calendar/SessionStartBanner'
import { useState } from 'react'
import { PageHeader, UnifiedSidebar } from '@/components/layout'
import { useCurrentSchool } from '@/hooks/use-schools'
import { EducationalTier } from '@/types/school'
import { useAppStore } from '@/store'
import { CurrentSessionText } from '@/components/academic/CurrentSessionText'
import { useStudents } from '@/hooks/use-students'
import { useCalendarSummary } from '@/hooks/use-academic-calendar'
import type { SchoolSection } from '@/types/class-arm'
import { useSchoolDashboard } from '@/hooks/use-school-dashboard'
import { SectionView } from '@/components/dashboard/school/SectionView'
import { WholeSchoolView } from '@/components/dashboard/school/WholeSchoolView'
import { shortDay } from '@/lib/attendance/meta'

import { PageFooter } from '@/components/layout/PageFooter'
import { formatOrgName, formatPersonName } from '@/lib/format-name'

type SectionKey = 'ey' | 'pri' | 'jss' | 'sss'
const SECTION_OF: Record<SectionKey, SchoolSection> = { ey: 'EARLY_YEARS', pri: 'PRIMARY', jss: 'JUNIOR_SECONDARY', sss: 'SENIOR_SECONDARY' }
const KEY_OF: Record<SchoolSection, SectionKey> = { EARLY_YEARS: 'ey', PRIMARY: 'pri', JUNIOR_SECONDARY: 'jss', SENIOR_SECONDARY: 'sss' }

export default function SchoolAdminDashboard() {
  // Fetch the current school admin's school
  const { data: school, isLoading: isLoadingSchool } = useCurrentSchool()
  const user = useAppStore((state) => state.user)

  // Real pupil counts: this school's active (non-archived) students, by section
  const { data: students, isLoading: isLoadingStudents } = useStudents()
  const sectionCounts = (students ?? []).reduce<Record<SchoolSection, number>>(
    (acc, st) => { acc[st.schoolSection] = (acc[st.schoolSection] ?? 0) + 1; return acc },
    { EARLY_YEARS: 0, PRIMARY: 0, JUNIOR_SECONDARY: 0, SENIOR_SECONDARY: 0 },
  )
  const countText = (n: number) => (isLoadingStudents ? '…' : n.toLocaleString())

  const dash = useSchoolDashboard()

  // Current term week, e.g. "Week 6 of 13" (hidden when there is no active term)
  const { data: calendar } = useCalendarSummary()
  const weekText = calendar?.currentSession?.onBreak
    ? 'On break'
    : calendar?.currentTerm?.currentWeek
      ? `Week ${calendar.currentTerm.currentWeek} of ${calendar.currentTerm.weeks}`
      : null

  // Greeting for the signed-in user, by the time of day on this device
  const hour = new Date().getHours()
  const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening'
  const firstName = formatPersonName(user?.fullName).split(' ')[0]

  // Topology label from the school record (nothing shown until it is known)
  const topologyLabel =
    school?.topology === 'COMPOSITE' ? 'Composite (All-in-One Campus)'
    : school?.topology === 'STANDALONE' ? 'Standalone School'
    : school?.topology === 'SATELLITE' ? 'Satellite Campus'
    : null

  // Map topology from backend to UI format
  const getTopologyType = () => {
    if (!school) return 'all-in-one'
    if (school.topology === 'COMPOSITE') return 'all-in-one'
    if (school.topology === 'STANDALONE') return 'standalone'
    if (school.topology === 'SATELLITE') return 'distributed'
    return 'all-in-one'
  }

  // Map educational tiers to enabled sections
  const getEnabledSections = () => {
    if (!school?.educationalTiers) {
      return {
        nursery: false,
        primary: false,
        juniorSecondary: false,
        seniorSecondary: false,
      }
    }
    return {
      nursery: school.educationalTiers.includes(EducationalTier.EARLY_YEARS),
      primary: school.educationalTiers.includes(EducationalTier.PRIMARY),
      juniorSecondary: school.educationalTiers.includes(EducationalTier.JUNIOR_SECONDARY),
      seniorSecondary: school.educationalTiers.includes(EducationalTier.SENIOR_SECONDARY),
    }
  }

  const schoolTopology = {
    type: getTopologyType(),
    enabledSections: getEnabledSections(),
    schoolName: school?.name || 'Loading...',
    branch: school?.localGovernmentName || school?.stateName || '',
    campusCode: school?.campusCode || '',
  }

  const [selectedSection, setSelectedSection] = useState<'all' | 'ey' | 'pri' | 'jss' | 'sss'>('all')

  // The sections this school offers, in order
  const sections = (Object.keys(KEY_OF) as SchoolSection[]).filter((s) => school?.educationalTiers?.some((t) => String(t) === s))
  const shown = selectedSection !== 'all' && sections.includes(SECTION_OF[selectedSection]) ? selectedSection : 'all'
  const closedNote = !dash.closed ? null
    : `School is closed today${dash.day?.closedReason ? ` (${dash.day.closedReason})` : ''}. ${dash.shownDate !== dash.today ? `Attendance below is for ${shortDay(dash.shownDate)}, the last school day. ` : ''}${dash.day?.nextSchoolDay ? `School opens again on ${shortDay(dash.day.nextSchoolDay)}.` : ''}`

  // Calculate totals based on real school data
  const getTotalPupils = () => {
    return students?.length ?? 0
  }

  const getEnabledSectionsCount = () => {
    return Object.values(schoolTopology.enabledSections).filter(Boolean).length
  }

  // Loading state
  if (isLoadingSchool || !school) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <div className="w-12 h-12 border-4 border-blue-600 border-t-transparent rounded-full animate-spin"></div>
          <span className="text-gray-600 font-medium">Loading school information...</span>
        </div>
      </div>
    )
  }

  const handleSectionSwitch = (section: 'all' | 'ey' | 'pri' | 'jss' | 'sss') => {
    setSelectedSection(section)
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <UnifiedSidebar />

      {/* Main Content */}
      <div className="pl-72">
        <PageHeader />

        {/* Main Content Area */}
        <main className="w-full pt-[88px] bg-gray-50 min-h-screen px-6 pb-6">
          <div className="flex flex-col w-full space-y-6 pb-12">
            <SessionStartBanner />
            {/* Top Global Institutional Context Bar */}
            <section className="bg-white rounded-xl p-5 shadow-sm space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-xl bg-blue-600 flex items-center justify-center text-white shadow-sm flex-shrink-0">
                    <svg className="w-7 h-7" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
                    </svg>
                  </div>
                  <div className="flex flex-col">
                    <div className="flex items-center gap-2">
                      <span className="text-lg font-bold text-gray-900">{formatOrgName(schoolTopology.schoolName)}</span>
                      {schoolTopology.branch && <span className="px-2.5 py-0.5 rounded-full bg-green-100/50 text-green-800 text-xs font-bold">{schoolTopology.branch}</span>}
                    </div>
                    <span className="text-sm text-gray-600 flex items-center gap-1.5 mt-0.5">
                      <svg className="w-4 h-4 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                      </svg>
                      {topologyLabel
                        ? `${topologyLabel} · ${getEnabledSectionsCount()} ${getEnabledSectionsCount() === 1 ? 'section' : 'sections'}`
                        : '…'}
                    </span>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  <div className="flex items-center bg-gray-100 px-3 py-1.5 rounded-lg gap-2">
                    <svg className="w-4 h-4 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                    </svg>
                    <div className="flex flex-col">
                      <span className="text-[11px] text-gray-500 uppercase tracking-wider font-semibold">Session & Term</span>
                      <span className="text-sm text-gray-900 font-bold"><CurrentSessionText format="{session} · {term}" /></span>
                    </div>
                  </div>
                  {weekText && (
                    <div className="inline-flex items-center gap-2 px-3 py-2 rounded-lg bg-gray-100 text-gray-900 text-xs font-semibold">
                      <span className="w-2 h-2 rounded-full bg-green-600"></span>
                      <span>{weekText}</span>
                    </div>
                  )}
                </div>
              </div>

              {/* Academic Section Switcher Pill Bar - ONLY SHOWS ENABLED SECTIONS */}
              <div className="pt-2">
                <div className="flex items-center justify-between flex-wrap gap-2 mb-2">
                  <span className="text-xs text-gray-500 uppercase tracking-wider font-semibold">Context Filter & Scope</span>
                  <span className="text-sm text-gray-600">Switch between whole-compound or section-isolated view</span>
                </div>
                <div className="flex items-center gap-2 overflow-x-auto pb-1">
                  {/* All Sections - Always show if more than 1 section is enabled */}
                  {getEnabledSectionsCount() > 1 && (
                    <button
                      onClick={() => handleSectionSwitch('all')}
                      className={`flex items-center gap-2 px-4 py-2 rounded-full text-sm font-semibold transition-all flex-shrink-0 ${
                        selectedSection === 'all'
                          ? 'bg-blue-600 text-white shadow-sm'
                          : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                      }`}
                    >
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
                      </svg>
                      <span>Whole School (All Sections)</span>
                      <span className={`ml-1 px-2 py-0.5 rounded-full text-xs font-bold ${
                        selectedSection === 'all'
                          ? 'bg-white/20 text-white'
                          : 'bg-gray-200 text-gray-700'
                      }`}>
                        {countText(getTotalPupils())} learners
                      </span>
                    </button>
                  )}

                  {/* Early Years / Nursery - Only show if enabled */}
                  {schoolTopology.enabledSections.nursery && (
                    <button
                      onClick={() => handleSectionSwitch('ey')}
                      className={`flex items-center gap-2 px-4 py-2 rounded-full text-sm font-semibold transition-all flex-shrink-0 ${
                        selectedSection === 'ey'
                          ? 'bg-blue-600 text-white shadow-sm'
                          : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                      }`}
                    >
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14.828 14.828a4 4 0 01-5.656 0M9 10h.01M15 10h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                      </svg>
                      <span>Early Years / Nursery</span>
                      <span className={`ml-1 px-2 py-0.5 rounded-full text-xs font-bold ${
                        selectedSection === 'ey'
                          ? 'bg-white/20 text-white'
                          : 'bg-gray-200 text-gray-600'
                      }`}>
                        {countText(sectionCounts.EARLY_YEARS)}
                      </span>
                    </button>
                  )}

                  {/* Primary - Only show if enabled */}
                  {schoolTopology.enabledSections.primary && (
                    <button
                      onClick={() => handleSectionSwitch('pri')}
                      className={`flex items-center gap-2 px-4 py-2 rounded-full text-sm font-semibold transition-all flex-shrink-0 ${
                        selectedSection === 'pri'
                          ? 'bg-blue-600 text-white shadow-sm'
                          : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                      }`}
                    >
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path d="M12 14l9-5-9-5-9 5 9 5z" />
                        <path d="M12 14l6.16-3.422a12.083 12.083 0 01.665 6.479A11.952 11.952 0 0012 20.055a11.952 11.952 0 00-6.824-2.998 12.078 12.078 0 01.665-6.479L12 14z" />
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 14l9-5-9-5-9 5 9 5zm0 0l6.16-3.422a12.083 12.083 0 01.665 6.479A11.952 11.952 0 0012 20.055a11.952 11.952 0 00-6.824-2.998 12.078 12.078 0 01.665-6.479L12 14zm-4 6v-7.5l4-2.222" />
                      </svg>
                      <span>Primary Basic 1–6</span>
                      <span className={`ml-1 px-2 py-0.5 rounded-full text-xs font-bold ${
                        selectedSection === 'pri'
                          ? 'bg-white/20 text-white'
                          : 'bg-gray-200 text-gray-600'
                      }`}>
                        {countText(sectionCounts.PRIMARY)}
                      </span>
                    </button>
                  )}

                  {/* Junior Secondary - Only show if enabled */}
                  {schoolTopology.enabledSections.juniorSecondary && (
                    <button
                      onClick={() => handleSectionSwitch('jss')}
                      className={`flex items-center gap-2 px-4 py-2 rounded-full text-sm font-semibold transition-all flex-shrink-0 ${
                        selectedSection === 'jss'
                          ? 'bg-blue-600 text-white shadow-sm'
                          : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                      }`}
                    >
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
                      </svg>
                      <span>Junior Secondary (JSS)</span>
                      <span className={`ml-1 px-2 py-0.5 rounded-full text-xs font-bold ${
                        selectedSection === 'jss'
                          ? 'bg-white/20 text-white'
                          : 'bg-gray-200 text-gray-600'
                      }`}>
                        {countText(sectionCounts.JUNIOR_SECONDARY)}
                      </span>
                    </button>
                  )}

                  {/* Senior Secondary - Only show if enabled */}
                  {schoolTopology.enabledSections.seniorSecondary && (
                    <button
                      onClick={() => handleSectionSwitch('sss')}
                      className={`flex items-center gap-2 px-4 py-2 rounded-full text-sm font-semibold transition-all flex-shrink-0 ${
                        selectedSection === 'sss'
                          ? 'bg-blue-600 text-white shadow-sm'
                          : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                      }`}
                    >
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" />
                      </svg>
                      <span>Senior Secondary (SSS)</span>
                      <span className={`ml-1 px-2 py-0.5 rounded-full text-xs font-bold ${
                        selectedSection === 'sss'
                          ? 'bg-white/20 text-white'
                          : 'bg-gray-200 text-gray-600'
                      }`}>
                        {countText(sectionCounts.SENIOR_SECONDARY)}
                      </span>
                    </button>
                  )}
                </div>
              </div>
            </section>

            {/* Welcome & Topology Banner (a section view has its own banner) */}
            {shown === 'all' && <section className="bg-gradient-to-r from-blue-600 to-blue-700 rounded-xl p-6 text-white shadow-md flex flex-col md:flex-row items-start md:items-center justify-between gap-6 relative overflow-hidden">
              <div className="absolute right-0 top-0 w-80 h-full bg-gradient-to-l from-white/10 to-transparent pointer-events-none"></div>
              <div className="flex flex-col space-y-1 relative z-10 max-w-2xl">
                {topologyLabel && (
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="px-2.5 py-0.5 rounded-full bg-white/15 text-white text-xs tracking-wider uppercase backdrop-blur-sm font-semibold">
                      Topology: {topologyLabel}
                    </span>
                  </div>
                )}
                <h1 className="text-3xl font-bold text-white mt-2">
                  {greeting}{firstName ? `, ${firstName}` : ''}
                </h1>
                <p className="text-sm text-white/80">
                  {(() => {
                    const names = [
                      schoolTopology.enabledSections.nursery && 'Nursery',
                      schoolTopology.enabledSections.primary && 'Primary',
                      schoolTopology.enabledSections.juniorSecondary && 'Junior Secondary',
                      schoolTopology.enabledSections.seniorSecondary && 'Senior Secondary',
                    ].filter(Boolean) as string[]
                    if (names.length === 0) return 'No school sections are set up yet. '
                    const list = names.length === 1 ? names[0] : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`
                    return `${list} ${names.length === 1 ? 'section' : 'sections'} · `
                  })()}
                  <CurrentSessionText format="{term}, {session} session" fallback="No active academic session" />
                </p>
              </div>
              {schoolTopology.campusCode && (
                <div className="flex items-center gap-3 relative z-10 flex-shrink-0">
                  <div className="bg-white/10 backdrop-blur-md rounded-xl p-3 flex flex-col text-left">
                    <span className="text-xs text-white/70 uppercase font-semibold">Campus code</span>
                    <span className="text-sm font-bold text-white">{schoolTopology.campusCode}</span>
                  </div>
                </div>
              )}
            </section>}

            {closedNote && (
              <div className="rounded-xl border border-blue-200 bg-blue-50 p-4 text-sm text-blue-900 flex items-center gap-3">
                <span className="material-symbols-outlined" aria-hidden="true">event_busy</span>
                <span>{closedNote}</span>
              </div>
            )}
            {dash.failed && (
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900 flex items-center gap-3">
                <span className="material-symbols-outlined" aria-hidden="true">cloud_off</span>
                <span className="flex-1">Some figures didn't load, so they show as “—”.</span>
                <button onClick={dash.retry} className="px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold">Try again</button>
              </div>
            )}

            {shown === 'all' ? (
              <WholeSchoolView d={dash} sections={sections} onOpen={(s) => setSelectedSection(KEY_OF[s])} />
            ) : (
              <SectionView key={shown} d={dash} section={SECTION_OF[shown]} schoolName={schoolTopology.schoolName} />
            )}
          </div>
        </main>
        <PageFooter />
      </div>
    </div>
  )
}
