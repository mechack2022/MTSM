/**
 * Session and term date rules: a copy of the backend's CalendarRules
 * (backend/.../academiccalendar/service/CalendarRules.java). Change both together; the server
 * stays the final authority and answers with the same field keys.
 *
 * Dates are ISO "YYYY-MM-DD" strings, so plain string comparison orders them.
 */

export interface TermDates {
  name: string
  start: string
  end: string
  midStart: string
  midEnd: string
}

export interface OtherSession {
  name: string
  start: string
  end: string
}

/** Field key → message. Keys match the API: startDate, endDate, terms[1].startDate, ... */
export type DateErrors = Record<string, string>

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

/** "8 Sep 2025", the same wording as the server's messages. */
export const fmtDay = (iso: string) => {
  const [y, m, d] = iso.split('-').map(Number)
  return `${d} ${MONTHS[m - 1]} ${y}`
}

/** The ISO date `days` after (or before, if negative) `iso`. */
export function addDays(iso: string, days: number): string {
  const d = new Date(`${iso}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + days)
  return d.toISOString().slice(0, 10)
}

export const termKey = (i: number, field: 'startDate' | 'endDate' | 'midTermStart' | 'midTermEnd') =>
  `terms[${i}].${field}`

/** The dates a session may use: 2026/2027 → 1 Jan 2026 to 31 Dec 2027. */
export const sessionYearRange = (firstYear: number) => ({
  min: `${firstYear}-01-01`,
  max: `${firstYear + 1}-12-31`,
})

/** @param firstYear the session's first year (2026 for "2026/2027"); null skips the year check */
export function checkCalendar(
  firstYear: number | null,
  start: string,
  end: string,
  terms: TermDates[],
  others: OtherSession[]
): DateErrors {
  const errors: DateErrors = {}

  // ---- session
  if (!start) errors.startDate = 'Session start date is required.'
  if (!end) errors.endDate = 'Session end date is required.'
  let sessionOk = !!start && !!end
  if (firstYear != null) {
    const { min, max } = sessionYearRange(firstYear)
    const range = ` (${firstYear}/${firstYear + 1} runs from 1 Jan ${firstYear} to 31 Dec ${firstYear + 1}).`
    if (start && (start < min || start > max)) {
      errors.startDate = `Session start date must fall within the session's years${range}`
      sessionOk = false
    }
    if (end && (end < min || end > max)) {
      errors.endDate = `Session end date must fall within the session's years${range}`
      sessionOk = false
    }
  }
  if (sessionOk && end <= start) {
    errors.endDate = 'Session end date must be after the start date.'
    sessionOk = false
  }
  if (sessionOk) {
    const clash = others.find((o) => end >= o.start && start <= o.end)
    if (clash) {
      const msg = `These dates overlap the ${clash.name} session (${fmtDay(clash.start)} – ${fmtDay(clash.end)}).`
      errors.startDate = msg
      errors.endDate = msg
    }
  }

  // ---- terms
  let previousEnd = ''
  let previousName = ''
  terms.forEach((t, i) => {
    const s = termKey(i, 'startDate')
    const e = termKey(i, 'endDate')
    if (!t.start) errors[s] = `${t.name}: start date is required.`
    if (!t.end) errors[e] = `${t.name}: end date is required.`

    if (t.start) {
      if (previousEnd && t.start <= previousEnd) {
        errors[s] = `${t.name} must start after ${previousName} ends (${fmtDay(previousEnd)}).`
      } else if (i === 0 && start && t.start < start) {
        errors[s] = `${t.name} can't start before the session starts (${fmtDay(start)}).`
      } else if (end && t.start >= end) {
        errors[s] = `${t.name} must start before the session ends (${fmtDay(end)}).`
      }
    }
    if (t.end) {
      if (t.start && t.end <= t.start) {
        errors[e] = `${t.name}: end date must be after the start date.`
      } else if (end && t.end > end) {
        errors[e] = `${t.name} must end on or before the session end date (${fmtDay(end)}).`
      }
    }

    checkMidTerm(t, i, errors)

    if (t.end) {
      previousEnd = t.end
      previousName = t.name
    }
  })
  return errors
}

function checkMidTerm(t: TermDates, i: number, errors: DateErrors) {
  const ms = termKey(i, 'midTermStart')
  const me = termKey(i, 'midTermEnd')
  if (!t.midStart && !t.midEnd) return
  if (!t.midStart) {
    errors[ms] = `${t.name}: give the mid-term break start too, or clear both.`
    return
  }
  if (!t.midEnd) {
    errors[me] = `${t.name}: give the mid-term break end too, or clear both.`
    return
  }
  if (t.midEnd < t.midStart) {
    errors[me] = `${t.name}: the mid-term break ends before it starts.`
    return
  }
  if (!t.start || !t.end || t.end <= t.start) return
  if (t.midStart <= t.start) {
    errors[ms] = `${t.name}: the mid-term break must start after the term starts (${fmtDay(t.start)}).`
  }
  if (t.midEnd >= t.end) {
    errors[me] = `${t.name}: the mid-term break must end before the term ends (${fmtDay(t.end)}).`
  }
}

/**
 * A suggested mid-term break: the Monday-to-Friday week around the middle of the term.
 * Only a suggestion: the school can move it, shorten it or clear it. Terms shorter than
 * three weeks get none. Nothing assumes a fixed term length.
 */
export function suggestMidTerm(start: string, end: string): { midStart: string; midEnd: string } | null {
  if (!start || !end || end <= start) return null
  const days = Math.round((Date.parse(`${end}T00:00:00Z`) - Date.parse(`${start}T00:00:00Z`)) / 86_400_000) + 1
  if (days < 21) return null
  const middle = addDays(start, Math.floor((days - 1) / 2))
  const dow = new Date(`${middle}T00:00:00Z`).getUTCDay() // 0 = Sunday
  const monday = addDays(middle, dow === 0 ? -6 : 1 - dow)
  const friday = addDays(monday, 4)
  if (monday <= start || friday >= end) return null
  return { midStart: monday, midEnd: friday }
}

const dayOfWeek = (iso: string) => new Date(`${iso}T00:00:00Z`).getUTCDay() // 0 = Sunday

const daysBetween = (start: string, end: string) =>
  Math.round((Date.parse(`${end}T00:00:00Z`) - Date.parse(`${start}T00:00:00Z`)) / 86_400_000) + 1

/** Saturday or Sunday → the Monday after. */
const weekdayOnOrAfter = (iso: string) => {
  const d = dayOfWeek(iso)
  return d === 6 ? addDays(iso, 2) : d === 0 ? addDays(iso, 1) : iso
}
/** Saturday or Sunday → the Friday before. */
const weekdayOnOrBefore = (iso: string) => {
  const d = dayOfWeek(iso)
  return d === 6 ? addDays(iso, -1) : d === 0 ? addDays(iso, -2) : iso
}
/** The Monday on or after `iso`. */
const mondayOnOrAfter = (iso: string) => addDays(iso, (8 - dayOfWeek(iso)) % 7)
/** The Friday on or before `iso`. */
const fridayOnOrBefore = (iso: string) => addDays(iso, -((dayOfWeek(iso) + 2) % 7))

/**
 * Suggested term dates that fill the session: `count` terms of equal length with a holiday
 * between each pair. The holiday is about 6.5% of the session, between one and four weeks
 * (a September–July session gets three weeks). Inner terms start on a Monday and end on a Friday;
 * the first term starts with the session and the last ends with it. Nothing assumes a fixed term
 * length: the dates scale with the session. Returns null when the session is too short to split.
 */
export function suggestTerms(start: string, end: string, count = 3): { start: string; end: string }[] | null {
  if (!start || !end || end <= start || count < 1) return null
  const total = daysBetween(start, end)
  const gap = count > 1 ? Math.min(28, Math.max(7, Math.round(total * 0.065))) : 0
  const termDays = Math.floor((total - gap * (count - 1)) / count)
  if (termDays < 14) return null

  const terms: { start: string; end: string }[] = []
  for (let i = 0; i < count; i++) {
    const rawStart = addDays(start, i * (termDays + gap))
    const rawEnd = i === count - 1 ? end : addDays(rawStart, termDays - 1)
    const s = i === 0 ? weekdayOnOrAfter(start) : mondayOnOrAfter(rawStart)
    const e = i === count - 1 ? weekdayOnOrBefore(end) : fridayOnOrBefore(rawEnd)
    if (e <= s) return null
    terms.push({ start: s, end: e })
  }
  return terms
}
