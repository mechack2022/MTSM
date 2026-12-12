// ============================================================================
// CURRENT SESSION TEXT
// ============================================================================
// Renders the signed-in user's current academic session/term (academic_sessions
// + academic_terms via /academic-calendar/summary) into a text template, so
// headers never hardcode "2024/2025 Term 1".
//
//   <CurrentSessionText format="{session} Session • {term} ({week})" />
//     -> "2026/2027 Session • First Term (Week 14)"
//
// Tokens: {session} "2026/2027"  {label} "2026/2027 Academic Session"
//         {term} "First Term"    {week} "Week 14" (or "Break")
// One cached request serves every instance on the page.
// ============================================================================

import { useCalendarSummary } from '@/hooks/use-academic-calendar'

export function CurrentSessionText({ format, fallback = 'No active session' }: { format: string; fallback?: string }) {
  const { data, isLoading } = useCalendarSummary()
  if (isLoading) return <>…</>

  const session = data?.currentSession
  if (!session) return <>{fallback}</>

  const term = data?.currentTerm
  const week = session.onBreak ? 'Break' : term?.currentWeek ? `Week ${term.currentWeek}` : session.currentWeek ? `Week ${session.currentWeek}` : ''

  const text = format
    .replace(/\{session\}/g, session.name)
    .replace(/\{label\}/g, session.label)
    .replace(/\{term\}/g, term?.name ?? 'No active term')
    .replace(/\{week\}/g, week)
    // Drop separators/brackets left empty when there is no week
    .replace(/\s*\(\s*\)/g, '')
    .replace(/\s*[·•]\s*$/g, '')
    .trim()
  return <>{text}</>
}
