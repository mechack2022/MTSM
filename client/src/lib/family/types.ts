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
