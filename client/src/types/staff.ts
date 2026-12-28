export enum SchoolSection {
  EARLY_YEARS = 'EARLY_YEARS',
  PRIMARY = 'PRIMARY',
  JUNIOR_SECONDARY = 'JUNIOR_SECONDARY',
  SENIOR_SECONDARY = 'SENIOR_SECONDARY',
}

export enum StaffRole {
  PRINCIPAL = 'PRINCIPAL',
  VICE_PRINCIPAL = 'VICE_PRINCIPAL',
  HEAD_TEACHER = 'HEAD_TEACHER',
  REGISTRAR = 'REGISTRAR',
  BURSAR = 'BURSAR',
  HEAD_OF_DEPARTMENT = 'HEAD_OF_DEPARTMENT',
  SUBJECT_COORDINATOR = 'SUBJECT_COORDINATOR',
  LEVEL_COORDINATOR = 'LEVEL_COORDINATOR',
  EARLY_YEARS_CAREGIVER = 'EARLY_YEARS_CAREGIVER',
  MONTESSORI_LEAD = 'MONTESSORI_LEAD',
  EARLY_CHILDHOOD_EDUCATOR = 'EARLY_CHILDHOOD_EDUCATOR',
  NURSERY_TEACHER = 'NURSERY_TEACHER',
  PRIMARY_EDUCATOR = 'PRIMARY_EDUCATOR',
  PRIMARY_CORE_SPECIALIST = 'PRIMARY_CORE_SPECIALIST',
  PRIMARY_STEM_INSTRUCTOR = 'PRIMARY_STEM_INSTRUCTOR',
  UBE_CERTIFIED_TEACHER = 'UBE_CERTIFIED_TEACHER',
  PRIMARY_LITERACY_SPECIALIST = 'PRIMARY_LITERACY_SPECIALIST',
  JUNIOR_SECONDARY_EDUCATOR = 'JUNIOR_SECONDARY_EDUCATOR',
  BASIC_SCIENCE_TEACHER = 'BASIC_SCIENCE_TEACHER',
  CREATIVE_ARTS_INSTRUCTOR = 'CREATIVE_ARTS_INSTRUCTOR',
  PRE_VOCATIONAL_TECH_LEAD = 'PRE_VOCATIONAL_TECH_LEAD',
  FRENCH_TEACHER = 'FRENCH_TEACHER',
  BUSINESS_STUDIES_TEACHER = 'BUSINESS_STUDIES_TEACHER',
  AGRICULTURAL_SCIENCE_TEACHER = 'AGRICULTURAL_SCIENCE_TEACHER',
  BECE_COORDINATOR = 'BECE_COORDINATOR',
  MATHEMATICS_TEACHER = 'MATHEMATICS_TEACHER',
  PHYSICS_TEACHER = 'PHYSICS_TEACHER',
  CHEMISTRY_TEACHER = 'CHEMISTRY_TEACHER',
  BIOLOGY_TEACHER = 'BIOLOGY_TEACHER',
  ENGLISH_TEACHER = 'ENGLISH_TEACHER',
  LITERATURE_TEACHER = 'LITERATURE_TEACHER',
  ECONOMICS_TEACHER = 'ECONOMICS_TEACHER',
  COMMERCE_TEACHER = 'COMMERCE_TEACHER',
  ACCOUNTING_TEACHER = 'ACCOUNTING_TEACHER',
  GOVERNMENT_TEACHER = 'GOVERNMENT_TEACHER',
  GEOGRAPHY_TEACHER = 'GEOGRAPHY_TEACHER',
  HISTORY_TEACHER = 'HISTORY_TEACHER',
  CRS_TEACHER = 'CRS_TEACHER',
  IRS_TEACHER = 'IRS_TEACHER',
  COMPUTER_SCIENCE_TEACHER = 'COMPUTER_SCIENCE_TEACHER',
  TECHNICAL_DRAWING_TEACHER = 'TECHNICAL_DRAWING_TEACHER',
  FORM_TUTOR = 'FORM_TUTOR',
  SUBJECT_TEACHER = 'SUBJECT_TEACHER',
  COUNSELOR = 'COUNSELOR',
  LIBRARIAN = 'LIBRARIAN',
  LAB_TECHNICIAN = 'LAB_TECHNICIAN',
  ICT_COORDINATOR = 'ICT_COORDINATOR',
  SPORTS_COORDINATOR = 'SPORTS_COORDINATOR',
  EXAMINATION_OFFICER = 'EXAMINATION_OFFICER',
  TIMETABLE_OFFICER = 'TIMETABLE_OFFICER',
  ADMIN_STAFF = 'ADMIN_STAFF',
  SECURITY_STAFF = 'SECURITY_STAFF',
  MAINTENANCE_STAFF = 'MAINTENANCE_STAFF',
}

export interface StaffRoleInfo {
  code: string
  displayName: string
  category: string
  applicableTiers: string[]
}

export interface NextOfKin {
  name?: string
  phone?: string
  relationship?: string
}

export interface Staff {
  id: string
  userId: string | null
  schoolId: string
  tenantId: string
  staffNumber: string
  email: string
  firstName: string
  lastName: string
  fullName: string
  phone: string | null
  schoolSection: SchoolSection
  schoolSectionDisplay: string
  primaryRole: StaffRole
  primaryRoleDisplay: string
  /** STAFF_DEPARTMENT code set code */
  department: string | null
  /** QUALIFICATION code set code */
  highestQualification: string | null
  trcnLicenseNumber: string | null
  trcnVerified: boolean
  dateOfBirth: string | null
  gender: string | null
  nextOfKin: NextOfKin | null
  employmentType: string
  employmentStatus: string
  dateOfEmployment: string | null
  accountProvisioned: boolean
  hasUserAccount: boolean
  isPendingInvitation: boolean
  invitationSentAt: string | null
  invitationAcceptedAt: string | null
  accountActivatedAt: string | null
  createdAt: string
  updatedAt: string
  deletedAt: string | null
  createdBy: string | null
  updatedBy: string | null
}

export interface CreateStaffRequest {
  /** The day they started at the school (staff attendance counts from then). Empty: the day they are added. */
  dateOfEmployment?: string
  email: string
  firstName: string
  lastName: string
  phone?: string
  schoolSection: SchoolSection
  primaryRole: StaffRole
  /** What the login can do; empty = suggested from the job title */
  accessRole?: AccessRoleCode
  /** STAFF_DEPARTMENT code set code */
  department?: string
  /** QUALIFICATION code set code */
  highestQualification?: string
  trcnLicenseNumber?: string
  dateOfBirth?: string
  /** GENDER code set code */
  gender?: string
  nextOfKin?: NextOfKin
  /** EMPLOYMENT_TYPE code set code */
  employmentType: string
  employmentStatus: 'ACTIVE' | 'INACTIVE' | 'SUSPENDED' | 'TERMINATED' | 'ON_LEAVE'
  sendInvitationEmail?: boolean
}

export interface UpdateStaffRequest {
  email?: string
  firstName?: string
  lastName?: string
  phone?: string
  schoolSection?: SchoolSection
  primaryRole?: StaffRole
  /** STAFF_DEPARTMENT code set code */
  department?: string
  /** QUALIFICATION code set code */
  highestQualification?: string
  trcnLicenseNumber?: string
  trcnVerified?: boolean
  dateOfBirth?: string
  /** GENDER code set code */
  gender?: string
  nextOfKin?: NextOfKin
  /** EMPLOYMENT_TYPE code set code */
  employmentType?: string
  employmentStatus?: 'ACTIVE' | 'INACTIVE' | 'SUSPENDED' | 'TERMINATED' | 'ON_LEAVE'
}

export const SCHOOL_SECTION_LABELS: Record<SchoolSection, string> = {
  [SchoolSection.EARLY_YEARS]: 'Early Years',
  [SchoolSection.PRIMARY]: 'Primary',
  [SchoolSection.JUNIOR_SECONDARY]: 'Junior Secondary',
  [SchoolSection.SENIOR_SECONDARY]: 'Senior Secondary',
}

export const EMPLOYMENT_STATUS_LABELS = {
  ACTIVE: 'Active',
  INACTIVE: 'Inactive',
  SUSPENDED: 'Suspended',
  TERMINATED: 'Terminated',
  ON_LEAVE: 'On Leave',
}


// ---- Job titles and app access (GET /staff/role-options?section=) -------------------------

export type AccessRoleCode = 'SCHOOL_ADMIN' | 'PRINCIPAL' | 'HEAD_TEACHER' | 'REGISTRAR' | 'TEACHER' | 'STAFF'

export interface JobOption {
  code: StaffRole
  label: string
  category: string
  suggestedAccess: AccessRoleCode
}

export interface AccessOption {
  code: AccessRoleCode
  label: string
  description: string
  /** false: only the School Admin can give it */
  allowed: boolean
}

export interface RoleOptions {
  jobs: JobOption[]
  access: AccessOption[]
}

/** A staff member's login, as the School Admin sees it */
export interface StaffLoginStatus {
  /** NONE: never had a login; BROKEN: linked to a login that no longer exists */
  state: 'NONE' | 'BROKEN' | 'ACTIVE' | 'DISABLED'
  accessRole: AccessRoleCode | null
  accessRoleDisplay: string | null
  suggestedAccess: AccessRoleCode
  /** the recorded access and the login's roles disagree */
  recordMismatch: boolean
  invitationSentAt?: string | null
  accountActivatedAt?: string | null
  /** set after create/resend: whether the email went out */
  invitationSent?: boolean | null
}
