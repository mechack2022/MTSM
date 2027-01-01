// ============================================================================
// PARENT & GUARDIAN - API TYPES (/api/v1/family)
// ============================================================================
// Mirrors backend family/dto/FamilyDtos. Values are ready to show (labels, not
// codes). Anything the school hasn't filled in is null; lists are empty.
// ============================================================================

export interface FamilyChild {
  id: string
  firstName: string
  lastName: string
  fullName: string
  gender: string | null
  dateOfBirth: string
  photoUrl: string | null
  admissionNumber: string
  schoolId: string
  schoolName: string | null
  section: string | null
  classArmId: string | null
  classArm: string | null
  /** How the signed-in guardian is related to the child, e.g. Mother */
  relationship: string | null
  /** The signed-in guardian is the child's main contact */
  primaryContact: boolean
  /** When the guardian told this school the child has left (still open) */
  leavingReportedAt: string | null
  /** Other children of this guardian, at another school, with the same name and date of birth */
  possiblySameAs: string[]
}

/** The child's record from one school, for the parent to take to a new school. */
export interface TransferPack {
  child: FamilyChild
  about: ChildProfile['about']
  school: ChildProfile['school']
  health: ChildProfile['health']
  term: ChildProfile['term']
  reportCards: { term: string | null; session: string | null; classArm: string | null; sentAt: string; sentTo: string }[]
  generatedAt: string
}

export interface ChildProfile {
  child: FamilyChild
  about: {
    fullName: string
    dateOfBirth: string
    gender: string | null
    nationality: string | null
    stateOfOrigin: string | null
    lga: string | null
    religion: string | null
    homeAddress: string | null
  }
  school: {
    schoolName: string | null
    section: string | null
    classArm: string | null
    admissionNumber: string
    admissionType: string | null
    classTeacher: { name: string | null; phone: string | null; email: string | null } | null
    enrolledOn: string | null
    residency: string | null
    transport: string | null
    mealPlan: string | null
    napSchedule: string | null
    attendanceSchedule: string | null
    sssDepartment: string | null
  }
  health: {
    bloodGroup: string | null
    genotype: string | null
    allergies: string[]
    conditions: string[]
    immunizations: string[]
    medicalNotes: string | null
  }
  family: {
    guardians: { name: string | null; relationship: string | null; phone: string | null; email: string | null; primary: boolean; you: boolean }[]
    emergencyContact: { phone: string; relationship: string | null } | null
  }
  term: {
    term: string | null
    session: string | null
    attendance: { present: number; late: number; absent: number; excused: number; marked: number; rate: number | null }
  }
}

// ---- Attendance page

export type MarkStatus = 'PRESENT' | 'LATE' | 'ABSENT' | 'EXCUSED'

/** One child's attendance this term (or the last one), from /family/children/{id}/attendance. */
export interface ChildAttendance {
  childId: string
  term: string | null
  session: string | null
  termStart: string | null
  termEnd: string | null
  /** Their first day in class this term: days before it don't count */
  since: string | null
  /** Today, or the term's last day once it has ended */
  upTo: string | null
  counts: { present: number; late: number; absent: number; excused: number; marked: number; rate: number | null }
  marks: { date: string; status: MarkStatus; reason: string | null }[]
  /** Weekdays of the term with no school, e.g. "Mid-term break." */
  closed: { date: string; reason: string | null }[]
  /** School days, up to yesterday, when the class register wasn't taken */
  notRecorded: string[]
  /** Every child of this guardian, with their rate this term */
  family: { childId: string; firstName: string; lastName: string; rate: number | null }[]
}

// ---- Timetable & Calendar page

export interface ChildTimetable {
  childId: string
  arm: string | null
  section: string | null
  term: string | null
  session: string | null
  termStart: string | null
  termEnd: string | null
  /** false: the school hasn't published this term's timetable yet (lessons empty) */
  published: boolean
  /** ISO days, Monday = 1 */
  days: number[]
  /** The class's school day: lessons and breaks, "08:00:00" */
  periods: { id: string; label: string; start: string; end: string; kind: 'LESSON' | 'BREAK' }[]
  /** Days with periods of their own, e.g. a short Friday */
  ownDays?: { day: number; periods: ChildTimetable['periods'] }[]
  lessons: { day: number; periodId: string; subject: string; code: string | null; teacher: string | null }[]
  events: { date: string; end: string | null; title: string; kind: 'TERM' | 'HOLIDAY' | 'EXAM' | 'EVENT'; detail: string | null }[]
}

// ---- Results & Report Cards page

export interface ChildTermResult {
  termId: string
  term: string
  session: string
  arm: string
  publishedAt: string | null
  /** RATINGS: Early Years, a rating and a comment per area instead of scores */
  mode: 'SCORES' | 'RATINGS'
  parts: { code: string; name: string; max: number }[]
  subjects: {
    name: string
    icon: string | null
    scores: Record<string, number>
    /** Parts the child missed; they count as 0 */
    absent: string[]
    /** Doesn't take this subject */
    exempt: boolean
    total: number | null
    grade: string | null
    remark: string | null
    passed: boolean | null
    classAverage: number | null
    rating: string | null
    comment: string | null
    teacher?: string | null
  }[]
  total: number | null
  average: number | null
  classAverage: number | null
  passed: number
  taken: number
  passMark: number
  attendance: ChildAttendance['counts']
  traits: { name: string; group: string; value: number }[]
  classTeacher: string | null
  classTeacherRemark: string | null
  /** Principal or Head Teacher */
  headTitle: string
  headRemark: string | null
  nextTermStarts: string | null
  /** Lowest to highest */
  ratingLevels?: string[]
}

/** Terms the school has published, newest first. */
export interface ChildResults { childId: string; terms: ChildTermResult[] }

// ---- The guardian

/** Settings: the emails a guardian gets from every school */
export interface EmailChoices { absence: boolean; results: boolean; announcements: boolean; requests: boolean }

export interface MyAccount { firstName: string | null; lastName: string | null; fullName: string | null; email: string | null; phone: string | null; emailVerified: boolean; linkedSince?: string | null }
