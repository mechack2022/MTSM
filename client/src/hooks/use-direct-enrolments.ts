import { useQuery } from '@tanstack/react-query'
import api from '@/lib/api-client'

export interface DirectEnrolmentRow {
  studentId: string
  name: string
  admissionNumber: string
  schoolId: string
  schoolName: string | null
  className: string | null
  route: string
  routeLabel: string
  note: string | null
  enrolledAt: string
  enrolledBy: string | null
  status: string
}

export interface DirectEnrolmentReport {
  from: string
  to: string
  total: number
  byRoute: { key: string; label: string; count: number }[]
  bySchool: { key: string; label: string; count: number }[]
  rows: DirectEnrolmentRow[]
}

/** Learners who joined without Admissions, enrolled between the two dates (tenant admin: every school). */
export function useDirectEnrolments(from: string, to: string) {
  return useQuery({
    queryKey: ['direct-enrolments', from, to],
    queryFn: async () => (await api.get<DirectEnrolmentReport>('/students/direct-enrolments', { params: { from, to } })).data!,
    enabled: !!from && !!to && from <= to,
  })
}
