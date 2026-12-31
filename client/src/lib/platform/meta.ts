import type { Outcome } from './types'

const AREA: Record<string, { icon: string; box: string }> = {
  TENANTS: { icon: 'domain', box: 'bg-indigo-50 text-indigo-700' },
  LEARNERS: { icon: 'school', box: 'bg-blue-50 text-blue-700' },
  STAFF: { icon: 'badge', box: 'bg-cyan-50 text-cyan-700' },
  ATTENDANCE: { icon: 'event_available', box: 'bg-teal-50 text-teal-700' },
  RESULTS: { icon: 'workspace_premium', box: 'bg-violet-50 text-violet-700' },
  LESSON_NOTES: { icon: 'menu_book', box: 'bg-fuchsia-50 text-fuchsia-700' },
  CLASSES: { icon: 'meeting_room', box: 'bg-sky-50 text-sky-700' },
  TEACHING: { icon: 'co_present', box: 'bg-emerald-50 text-emerald-700' },
  TIMETABLE: { icon: 'calendar_view_week', box: 'bg-lime-50 text-lime-700' },
  CALENDAR: { icon: 'calendar_month', box: 'bg-orange-50 text-orange-700' },
  ADMISSIONS: { icon: 'how_to_reg', box: 'bg-pink-50 text-pink-700' },
  FAMILY: { icon: 'family_restroom', box: 'bg-rose-50 text-rose-700' },
  CODE_SETS: { icon: 'database', box: 'bg-slate-100 text-slate-700' },
  ACCOUNTS: { icon: 'account_circle', box: 'bg-slate-100 text-slate-700' },
  ANNOUNCEMENTS: { icon: 'campaign', box: 'bg-blue-50 text-blue-700' },
  REQUESTS: { icon: 'inbox', box: 'bg-rose-50 text-rose-700' },
  MEETINGS: { icon: 'event', box: 'bg-cyan-50 text-cyan-700' },
  SUPPORT: { icon: 'support_agent', box: 'bg-amber-50 text-amber-800' },
  FILES: { icon: 'image', box: 'bg-slate-100 text-slate-700' },
}
export const areaMeta = (area: string) => AREA[area] ?? { icon: 'bolt', box: 'bg-slate-100 text-slate-700' }

export const OUTCOME: Record<Outcome, { label: string; icon: string; cls: string; meaning: string }> = {
  DONE: { label: 'Done', icon: 'check_circle', cls: 'bg-emerald-50 text-emerald-800', meaning: 'It worked and was saved.' },
  REFUSED: { label: 'Refused', icon: 'block', cls: 'bg-red-100 text-red-800', meaning: 'This person is not allowed to do it. Nothing was changed.' },
  REJECTED: { label: 'Not accepted', icon: 'rule', cls: 'bg-amber-100 text-amber-900', meaning: 'A rule or a mistake in the form stopped it. Nothing was changed.' },
  ERROR: { label: 'App error', icon: 'error', cls: 'bg-red-100 text-red-800', meaning: 'The app itself failed. This may need a developer.' },
}

const LAGOS = 'Africa/Lagos'
const day = new Intl.DateTimeFormat('en-CA', { timeZone: LAGOS, year: 'numeric', month: '2-digit', day: '2-digit' })
export const dayOf = (iso: string | number) => day.format(new Date(iso))
export const timeOf = (iso: string) => new Date(iso).toLocaleTimeString('en-GB', { timeZone: LAGOS, hour: '2-digit', minute: '2-digit' })
export const fullTime = (iso: string) =>
  new Date(iso).toLocaleString('en-GB', { timeZone: LAGOS, weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit' })

export function dayTitle(iso: string) {
  const d = dayOf(iso)
  if (d === dayOf(Date.now())) return 'Today'
  if (d === dayOf(Date.now() - 86_400_000)) return 'Yesterday'
  return new Date(iso).toLocaleDateString('en-GB', { timeZone: LAGOS, weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
}

export function ago(iso: string | null) {
  if (!iso) return 'Never'
  const min = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60_000))
  if (min < 1) return 'Just now'
  if (min < 60) return `${min} min ago`
  const h = Math.round(min / 60)
  if (h < 24) return `${h} hour${h === 1 ? '' : 's'} ago`
  const d = Math.round(h / 24)
  return `${d} day${d === 1 ? '' : 's'} ago`
}

/** "Chrome on Mac", from the browser's own long description. */
export function deviceName(ua: string | null) {
  if (!ua) return null
  const browser = /Edg\//.test(ua) ? 'Edge' : /OPR\//.test(ua) ? 'Opera' : /Chrome\//.test(ua) ? 'Chrome' : /Firefox\//.test(ua) ? 'Firefox' : /Safari\//.test(ua) ? 'Safari' : 'Another app'
  const on = /iPhone/.test(ua) ? 'iPhone' : /iPad/.test(ua) ? 'iPad' : /Android/.test(ua) ? 'Android' : /Windows/.test(ua) ? 'Windows' : /Mac OS/.test(ua) ? 'Mac' : /Linux/.test(ua) ? 'Linux' : null
  return on ? `${browser} on ${on}` : browser
}
