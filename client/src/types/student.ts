// ============================================================================
// STUDENT TYPES - mirror backend /api/v1/students
// ============================================================================
// Code-set-backed fields hold the code value's `code` (e.g. gender "MALE").
// ============================================================================

import type { SchoolSection } from './class-arm'

export interface EnrollGuardianDetails {
  firstName: string
  lastName: string
  email: string
  phone: string
  /** RELATIONSHIP code */
  relationship: string
}

export interface EnrollStudentRequest {
  schoolSection: SchoolSection
  classArmId: string
  academicSessionId: string
  academicTermId: string
  residencyStatus?: string
  transportMode?: string
  sssDepartment?: string
  mealPlan?: string
  napSchedule?: string
  attendanceSchedule?: string

  firstName: string
  lastName: string
  gender: string
  /** YYYY-MM-DD */
  dateOfBirth: string
  nin?: string
  /** Key from POST /files/images?category=STUDENT_PHOTO */
  photoKey?: string
  stateOfOriginId?: string
  lgaId?: string
  bloodGroup?: string
  genotype?: string
  religion?: string
  nationality?: string
  admissionType?: string
  /** Direct enrolment only: how the learner is joining (required then). */
  joiningRoute?: string
  joiningNote?: string
  /** Existing or returning learner: the number the school already gave them. */
  existingAdmissionNumber?: string
  /** Existing learner only: the day they started in the class, earlier this term (yyyy-mm-dd). Empty = today. */
  classStartDate?: string
  /** The school confirmed this is a different child from a learner with the same name and date of birth. */
  confirmNotDuplicate?: boolean

  guardian: EnrollGuardianDetails
  emergencyContactPhone?: string
  emergencyContactRelationship?: string
  residentialAddress?: string
  medicalConditions?: string[]
  allergies?: string[]
  immunizations?: string[]
  medicalNotes?: string
  /** Set when enrolling from an admission application (Confirm enrol). */
  admissionApplicationId?: string
}

export interface StudentGuardianSummary {
  /** student_guardians.id: pass to the guardian endpoints */
  linkId: string
  userId: string
  primary: boolean
  linkedAt: string
  /** Set on removed guardians (history) */
  unlinkedAt: string | null
  unlinkReason: string | null
  fullName: string
  email: string
  phone: string | null
  relationship: string | null
  emailVerified: boolean
  /** true when this enrollment created the guardian's account and sent the verification email */
  accountCreated: boolean
  /** Their login was made but not emailed yet (learner import); "Send guardian logins" sends it */
  loginPending?: boolean
}

export interface Student {
  id: string
  tenantId: string
  schoolId: string
  admissionNumber: string
  schoolSection: SchoolSection
  classArmId: string
  classArmName: string | null
  academicSessionId: string
  academicTermId: string
  residencyStatus: string | null
  transportMode: string | null
  sssDepartment: string | null
  mealPlan: string | null
  napSchedule: string | null
  attendanceSchedule: string | null
  firstName: string
  lastName: string
  fullName: string
  gender: string | null
  dateOfBirth: string
  nin: string | null
  photoKey: string | null
  /** Short-lived presigned URL */
  photoUrl: string | null
  stateOfOriginId: string | null
  lgaId: string | null
  bloodGroup: string | null
  genotype: string | null
  religion: string | null
  nationality: string | null
  admissionType: string | null
  joiningRoute: string | null
  joiningRouteLabel: string | null
  /** First day in their class here: registers and figures count from it (single-learner responses) */
  inClassSince?: string | null
  /** Set when an existing learner's start may still be moved: the dates allowed */
  inClassSinceEarliest?: string | null
  inClassSinceLatest?: string | null
  joiningNote: string | null
  /** Primary guardian */
  guardian: StudentGuardianSummary | null
  /** All current guardians, primary first */
  guardians: StudentGuardianSummary[]
  emergencyContactPhone: string | null
  emergencyContactRelationship: string | null
  residentialAddress: string | null
  medicalConditions: string[]
  allergies: string[]
  immunizations: string[]
  medicalNotes: string | null
  status: StudentStatus
  /** EXIT_REASON code */
  archiveReason: string | null
  archiveNote: string | null
  archivedAt: string | null
  createdAt: string
  updatedAt: string
}

export type StudentStatus = 'ACTIVE' | 'ARCHIVED'

/** PUT /students/{id}: the full editable set. Identity fields need a School Admin + reason when changed. */
export interface UpdateStudentRequest {
  firstName: string
  lastName: string
  gender: string
  dateOfBirth: string
  nin?: string
  reason?: string
  photoKey?: string
  stateOfOriginId?: string
  lgaId?: string
  bloodGroup?: string
  genotype?: string
  religion?: string
  nationality?: string
  residencyStatus?: string
  transportMode?: string
  sssDepartment?: string
  mealPlan?: string
  napSchedule?: string
  attendanceSchedule?: string
  emergencyContactPhone?: string
  emergencyContactRelationship?: string
  residentialAddress?: string
  medicalConditions?: string[]
  allergies?: string[]
  immunizations?: string[]
  medicalNotes?: string
}

export type StudentHistoryAction =
  | 'ENROLLED'
  | 'PROFILE_UPDATED'
  | 'IDENTITY_CORRECTED'
  | 'CLASS_CHANGED'
  | 'ARCHIVED'
  | 'RESTORED'
  | 'DELETED'
  | 'GUARDIAN_LINKED'
  | 'GUARDIAN_UNLINKED'
  | 'GUARDIAN_REPLACED'
  | 'GUARDIAN_PRIMARY_CHANGED'
  | 'GUARDIAN_UPDATED'

export interface StudentFieldChange {
  field: string
  label: string
  from: string | null
  to: string | null
  /** Code set of the values, to show labels */
  codeSet: string | null
}

export interface StudentHistoryEntry {
  id: string
  action: StudentHistoryAction
  summary: string
  changes: StudentFieldChange[]
  reason: string | null
  actorId: string | null
  actorName: string | null
  createdAt: string
}

export interface GuardianContactRequest {
  firstName: string
  lastName: string
  email: string
  phone: string
  reason?: string
}
