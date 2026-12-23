// Assessment set-up: how each section is assessed (score components, grades, pass mark, Early Years ratings).

import type { Section } from '@/lib/subjects/types'

export type AssessmentMode = 'SCORES' | 'RATINGS'

export interface Component {
  code: string | null
  name: string
  maxScore: number
}

export interface Band {
  grade: string
  min: number
  max: number
  remark: string
}

export interface RatingLevel {
  code: string | null
  label: string
  description: string | null
}

export interface Scheme {
  section: Section
  sectionLabel: string
  mode: AssessmentMode
  modeLabel: string
  /** Only Early Years may use ratings */
  ratingsAllowed: boolean
  passMark: number
  components: Component[]
  bands: Band[]
  ratingLevels: RatingLevel[]
  updatedAt: string | null
}

export interface TenantScheme {
  scheme: Scheme
  locked: boolean
  schoolsCustom: number
}

export type SchemeSource = 'INHERITED' | 'CUSTOM' | 'LOCKED'

export interface SchoolScheme {
  scheme: Scheme
  source: SchemeSource
  tenant: Scheme
  hasArchived: boolean
}

export interface SchemeRequest {
  mode?: AssessmentMode
  passMark?: number
  components?: Component[]
  bands?: Band[]
  ratingLevels?: RatingLevel[]
  locked?: boolean
}

export const componentsText = (s: Scheme) => s.components.map((c) => `${c.name} ${c.maxScore}`).join(' · ')

/** The same checks the server makes, so problems show while editing. */
export function problems(d: { mode: AssessmentMode; passMark: number; components: Component[]; bands: Band[]; ratingLevels: RatingLevel[] }): string[] {
  const out: string[] = []
  const total = d.components.reduce((n, c) => n + (Number(c.maxScore) || 0), 0)
  if (d.components.length === 0) out.push('Add at least one assessment.')
  else if (total !== 100) out.push(`The assessments add up to ${total} marks; they must add up to 100.`)
  if (d.components.some((c) => !c.name.trim())) out.push('Give every assessment a name.')
  const names = d.components.map((c) => c.name.trim().toLowerCase()).filter(Boolean)
  if (new Set(names).size !== names.length) out.push('Two assessments have the same name.')

  const bands = [...d.bands].sort((a, b) => b.min - a.min)
  if (bands.some((b) => !b.grade.trim() || !b.remark.trim())) out.push('Give every grade a name and a remark.')
  if (bands.some((b) => b.min > b.max || b.min < 0 || b.max > 100)) out.push('Each grade must run from a lower to a higher mark between 0 and 100.')
  else {
    let top = 100
    for (const b of bands) {
      if (b.max < top) { out.push(`No grade covers ${b.max + 1 === top ? `the mark ${top}` : `marks ${b.max + 1} to ${top}`}.`); break }
      if (b.max > top) { out.push(`Two grades cover ${top + 1 === b.max ? `the mark ${b.max}` : `marks ${top + 1} to ${b.max}`}.`); break }
      top = b.min - 1
    }
    if (!out.length && top !== -1) out.push(`No grade covers ${top === 0 ? 'the mark 0' : `marks 0 to ${top}`}.`)
  }
  const inside = d.bands.find((b) => d.passMark >= b.min && d.passMark <= b.max)
  if (d.passMark < 1 || d.passMark > 100) out.push('The pass mark must be between 1 and 100.')
  else if (inside && inside.min !== d.passMark) out.push(`The pass mark falls inside grade ${inside.grade} (${inside.min}–${inside.max}); make it ${inside.min}, where the grade starts.`)

  if (d.ratingLevels.length < 2 || d.ratingLevels.length > 6) out.push('Use 2 to 6 rating levels.')
  if (d.ratingLevels.some((l) => !l.label.trim())) out.push('Give every rating level a name.')
  return out
}
