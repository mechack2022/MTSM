// ============================================================================
// STUDENT AGE POLICY (date of birth limits per tier)
// ============================================================================
// Age is in completed years on the day of enrolment. The bands follow the
// Nigerian 1-6-3-3 system with room for early/late starters and repeaters.
// Keep in step with backend StudentAgePolicy.
// ============================================================================

import type { SchoolSection } from '@/types/class-arm'

export interface AgeBand {
  /** Youngest allowed, in months (crèche takes infants from 3 months). */
  minMonths: number
  /** Oldest allowed, in completed years. */
  maxYears: number
  label: string
}

export const STUDENT_AGE_BANDS: Record<SchoolSection, AgeBand> = {
  EARLY_YEARS: { minMonths: 3, maxYears: 6, label: '3 months to 6 years' },
  PRIMARY: { minMonths: 5 * 12, maxYears: 13, label: '5 to 13 years' },
  JUNIOR_SECONDARY: { minMonths: 9 * 12, maxYears: 17, label: '9 to 17 years' },
  SENIOR_SECONDARY: { minMonths: 12 * 12, maxYears: 21, label: '12 to 21 years' },
}

const iso = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

/** min/max for <input type="date"> so the calendar only offers valid birth dates. */
export function dobBounds(section: SchoolSection, today = new Date()): { min: string; max: string } {
  const band = STUDENT_AGE_BANDS[section]
  const latest = new Date(today.getFullYear(), today.getMonth() - band.minMonths, today.getDate())
  // Oldest: the day after their (maxYears + 1)th birthday would fall today
  const earliest = new Date(today.getFullYear() - band.maxYears - 1, today.getMonth(), today.getDate() + 1)
  return { min: iso(earliest), max: iso(latest) }
}

/** "35 years" / "8 months". */
export function describeAge(dob: string, today = new Date()): string {
  const birth = new Date(`${dob}T00:00:00`)
  let months = (today.getFullYear() - birth.getFullYear()) * 12 + (today.getMonth() - birth.getMonth())
  if (today.getDate() < birth.getDate()) months -= 1
  if (months < 12) return `${months} month${months === 1 ? '' : 's'}`
  const years = Math.floor(months / 12)
  return `${years} year${years === 1 ? '' : 's'}`
}

const TIER_NAME: Record<SchoolSection, string> = {
  EARLY_YEARS: 'Early Years',
  PRIMARY: 'Primary',
  JUNIOR_SECONDARY: 'Junior Secondary',
  SENIOR_SECONDARY: 'Senior Secondary',
}

/** Error message when the date of birth is outside the tier's band, else null. */
export function dobError(section: SchoolSection, dob: string | null | undefined, today = new Date()): string | null {
  if (!dob) return null
  const { min, max } = dobBounds(section, today)
  if (dob > iso(today)) return 'Date of birth cannot be in the future'
  if (dob < min || dob > max) {
    return `${TIER_NAME[section]} learners must be ${STUDENT_AGE_BANDS[section].label} old. This date of birth makes the learner ${describeAge(dob, today)}.`
  }
  return null
}
