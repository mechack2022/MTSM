// The tenant admin's Staff & Appointees page (GET /appointees).

export type JobCode = 'PRINCIPAL' | 'VICE_PRINCIPAL' | 'HEAD_TEACHER' | 'BURSAR' | 'REGISTRAR'

export interface Appointee {
  id: string
  /** SCHOOL_ADMIN: the person named as the school's head, who has no staff record */
  kind: 'STAFF' | 'SCHOOL_ADMIN'
  /** false: the school's own staff, shown only */
  appointee: boolean
  name: string
  email: string
  phone: string | null
  job: string | null
  jobLabel: string
  accessLabel: string
  schoolId: string
  school: string
  staffNumber: string | null
  status: 'ACTIVE' | 'PENDING' | 'ON_LEAVE' | 'SUSPENDED' | 'INACTIVE' | 'TERMINATED'
  invitedAt: string | null
}

export interface AppointeeCampus { id: string; name: string; led: boolean; jobs: JobCode[] }
export interface AppointeeJob { code: JobCode; label: string; accessLabel: string }
export interface AppointeeOverview { people: Appointee[]; campuses: AppointeeCampus[]; jobs: AppointeeJob[] }
/** emailSent: null when no login email was due */
export interface AppointeeResult { person: Appointee; emailSent: boolean | null }

export interface AppointRequest { fullName: string; email: string; phone: string; schoolId: string; job: JobCode }
/** Someone already on a school's staff, by their id */
export interface AppointExistingRequest { id: string; schoolId: string; job: JobCode }
export interface EditAppointeeRequest { fullName: string; email: string; phone: string | null; job: string }
export interface ReassignRequest { schoolId: string; job: string; note: string; emailThem: boolean }

export const STATUS: Record<Appointee['status'], { label: string; pill: string; dot: string }> = {
  ACTIVE: { label: 'Active', pill: 'bg-emerald-50 text-emerald-700', dot: 'bg-emerald-500' },
  PENDING: { label: 'Pending', pill: 'bg-amber-50 text-amber-700', dot: 'bg-amber-500 animate-pulse' },
  ON_LEAVE: { label: 'On Leave', pill: 'bg-blue-50 text-blue-700', dot: 'bg-blue-500' },
  SUSPENDED: { label: 'Suspended', pill: 'bg-red-50 text-red-700', dot: 'bg-red-500' },
  INACTIVE: { label: 'Inactive', pill: 'bg-gray-100 text-gray-600', dot: 'bg-gray-400' },
  TERMINATED: { label: 'Left', pill: 'bg-gray-100 text-gray-600', dot: 'bg-gray-400' },
}

/** Their login is open, or will be once they first sign in. */
export const works = (p: Appointee) => p.status === 'ACTIVE' || p.status === 'PENDING' || p.status === 'ON_LEAVE'

export const initialsOf = (name: string) => {
  const w = name.trim().split(/\s+/).filter(Boolean)
  return ((w[0]?.[0] ?? '') + (w.length > 1 ? w[w.length - 1][0] : '')).toUpperCase()
}
