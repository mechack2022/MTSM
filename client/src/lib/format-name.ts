// ============================================================================
// DISPLAY NAME FORMATTING
// ============================================================================
// Names are shown in one consistent style, whatever was typed when the record
// was saved: "ID INTERNATIONAL SCHOOL" and "fagg secondary school kano" show as
// "ID International School" and "Fagg Secondary School Kano".
//
// DISPLAY ONLY. Never use these for form values or request bodies: the stored
// value must stay exactly as entered (enrolment compares fields with the
// admission application, and identity edits are audited).
//
//   formatPersonName('ADEBAYO')                -> 'Adebayo'
//   formatPersonName("o'brien ade-ola")        -> "O'Brien Ade-Ola"
//   formatOrgName('ID INTERNATIONAL SCHOOL')   -> 'ID International School'
//   formatOrgName('government college OF kano')-> 'Government College of Kano'
// ============================================================================

// Joining words kept lowercase inside organisation names (not as first word)
const SMALL_WORDS = new Set(['of', 'and', 'the', 'for', 'in', 'at', 'on', 'by', 'to', 'a', 'an', '&'])

// Titles and abbreviations that are written in Title Case even when typed in capitals
const TITLE_WORDS = new Set(['st', 'mr', 'mrs', 'ms', 'dr', 'prof', 'rev', 'engr', 'barr', 'chief', 'alhaji', 'alhaja'])

const hasLower = (s: string) => s !== s.toUpperCase()
const hasUpper = (s: string) => s !== s.toLowerCase()

/** "ADE" / "ade" -> "Ade"; also capitalises after - and ' ("ade-ola" -> "Ade-Ola", "o'brien" -> "O'Brien") */
function capitalise(word: string): string {
  return word
    .toLowerCase()
    .replace(/(^|[-'’])(\p{L})/gu, (_m, sep: string, ch: string) => sep + ch.toUpperCase())
}

function formatWord(word: string, index: number, isOrg: boolean): string {
  const bare = word.replace(/[^\p{L}\p{N}&]/gu, '').toLowerCase()

  // Deliberate mixed case such as "McDonald" or "DeGraft": keep it as typed
  if (hasLower(word) && hasUpper(word.slice(1))) return word

  if (isOrg) {
    if (index > 0 && SMALL_WORDS.has(bare)) return word.toLowerCase()
    // Codes and classes with digits stay in capitals: "JSS1", "SS2", "LGEA2"
    if (/\d/.test(word)) return word.toUpperCase()
    // Short words typed in capitals are acronyms: "ID", "FGC", "ABU" (titles excepted)
    if (bare.length > 0 && bare.length <= 3 && !hasLower(word) && !TITLE_WORDS.has(bare) && !SMALL_WORDS.has(bare)) return word
    // Roman numerals: "II", "III", "IV"
    if (/^(i{1,3}|iv|vi{0,3}|ix|x)$/i.test(bare) && index > 0) return word.toUpperCase()
  }
  return capitalise(word)
}

function format(value: string | null | undefined, isOrg: boolean): string {
  if (!value) return ''
  return value
    .trim()
    .split(/\s+/)
    .map((w, i) => formatWord(w, i, isOrg))
    .join(' ')
}

/** People: first, middle, last and full names. No acronym rule ("ADA" -> "Ada"). */
export const formatPersonName = (value: string | null | undefined) => format(value, false)

/** Organisations and places: schools, tenants, campuses, states, LGAs. Keeps short acronyms. */
export const formatOrgName = (value: string | null | undefined) => format(value, true)

/** "firstName lastName" from parts, formatted, skipping blanks. */
export const formatFullName = (...parts: Array<string | null | undefined>) =>
  parts.map((p) => formatPersonName(p)).filter(Boolean).join(' ')
