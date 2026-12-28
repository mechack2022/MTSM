// ============================================================================
// ATTENDANCE - DATA HOOKS
// ============================================================================
// /api/v1/attendance/students: overview (hub), a class arm's register for a
// day, one student's term record, and the school's attendance settings.
// ============================================================================

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import api from '@/lib/api-client'
import type { AttendanceSettings, AttendanceStatus, CalendarDay, Overview, Register, StudentRecord, MissedRegisters } from '@/lib/attendance/meta'

const base = '/attendance/students'

export const attendanceKeys = {
  all: ['attendance'] as const,
  overview: (date: string) => ['attendance', 'overview', date] as const,
  register: (armId: string, date: string) => ['attendance', 'register', armId, date] as const,
  student: (id: string) => ['attendance', 'student', id] as const,
  settings: ['attendance', 'settings'] as const,
  month: (month: string, source: 'learners' | 'staff' = 'learners') => ['attendance', 'month', source, month] as const,
}

const get = async <T,>(url: string) => (await api.get<T>(url)).data as T
const put = async <T,>(url: string, body: unknown) => (await api.put<T>(url, body)).data as T

export const useAttendanceOverview = (date: string) =>
  useQuery({ queryKey: attendanceKeys.overview(date), queryFn: () => get<Overview>(`${base}/overview?date=${date}`), placeholderData: (prev) => prev })

/** The date picker's month (YYYY-MM): open and closed days, and days with a register taken. */
export const useAttendanceMonth = (month: string, enabled: boolean, source: 'learners' | 'staff' = 'learners') =>
  useQuery({
    queryKey: attendanceKeys.month(month, source),
    queryFn: () => get<CalendarDay[]>(`/attendance/${source === 'staff' ? 'staff' : 'students'}/calendar?month=${month}`),
    enabled,
    staleTime: 60_000,
  })

export const useRegister = (armId: string | undefined, date: string) =>
  useQuery({
    queryKey: attendanceKeys.register(armId ?? '', date),
    queryFn: () => get<Register>(`${base}/arms/${armId}/register?date=${date}`),
    enabled: !!armId,
  })

export function useSaveRegister(armId: string, date: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (entries: { studentId: string; status: AttendanceStatus; reason: string | null }[]) =>
      put<Register>(`${base}/arms/${armId}/register?date=${date}`, { entries }),
    onSuccess: (saved) => {
      qc.setQueryData(attendanceKeys.register(armId, date), saved)
      qc.invalidateQueries({ queryKey: attendanceKeys.all })
    },
  })
}

export const useStudentAttendance = (studentId: string | null) =>
  useQuery({ queryKey: attendanceKeys.student(studentId ?? ''), queryFn: () => get<StudentRecord>(`${base}/students/${studentId}`), enabled: !!studentId })

/** Registers nobody took this term, up to yesterday. */
export const useMissedRegisters = () =>
  useQuery({ queryKey: ['attendance', 'missed'] as const, queryFn: () => get<MissedRegisters>(`${base}/missed`) })

export const useAttendanceSettings = () => useQuery({ queryKey: attendanceKeys.settings, queryFn: () => get<AttendanceSettings>(`${base}/settings`) })

export function useSaveAttendanceSettings() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (s: { notifyGuardianOnAbsence: boolean; teacherEditDays: number }) => put<AttendanceSettings>(`${base}/settings`, s),
    onSuccess: () => qc.invalidateQueries({ queryKey: attendanceKeys.all }),
  })
}
