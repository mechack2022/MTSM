// ============================================================================
// STAFF ATTENDANCE - DATA HOOKS
// ============================================================================
// /api/v1/attendance/staff: my sign-in and sign-out, the daily staff register
// (School Admin, Head Teacher, Principal), one staff member's term, settings.
// ============================================================================

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import api from '@/lib/api-client'
import type { CorrectionRequest, MyAttendance, StaffDay, StaffEntry, StaffRecord, StaffSettings } from '@/lib/attendance/staff'

const base = '/attendance/staff'

export const staffAttendanceKeys = {
  all: ['attendance', 'staff'] as const,
  me: ['attendance', 'staff', 'me'] as const,
  day: (date: string) => ['attendance', 'staff', 'day', date] as const,
  member: (id: string) => ['attendance', 'staff', 'member', id] as const,
  settings: ['attendance', 'staff', 'settings'] as const,
  requests: ['attendance', 'staff', 'requests'] as const,
}

const get = async <T,>(url: string) => (await api.get<T>(url)).data as T

export const useMyAttendance = () => useQuery({ queryKey: staffAttendanceKeys.me, queryFn: () => get<MyAttendance>(`${base}/me`) })

export const useStaffDay = (date: string, enabled: boolean) =>
  useQuery({ queryKey: staffAttendanceKeys.day(date), queryFn: () => get<StaffDay>(`${base}/register?date=${date}`), enabled, placeholderData: (prev) => prev })

export const useStaffRecord = (id: string) => useQuery({ queryKey: staffAttendanceKeys.member(id), queryFn: () => get<StaffRecord>(`${base}/members/${id}`) })

export const useStaffSettings = (enabled: boolean) =>
  useQuery({ queryKey: staffAttendanceKeys.settings, queryFn: () => get<StaffSettings>(`${base}/settings`), enabled })

function useAfter() {
  const qc = useQueryClient()
  return () => qc.invalidateQueries({ queryKey: ['attendance'] })
}

export function useSignIn() {
  const done = useAfter()
  return useMutation({ mutationFn: async () => (await api.post<MyAttendance>(`${base}/me/sign-in`)).data as MyAttendance, onSuccess: done })
}

export function useSignOut() {
  const done = useAfter()
  return useMutation({ mutationFn: async () => (await api.post<MyAttendance>(`${base}/me/sign-out`)).data as MyAttendance, onSuccess: done })
}

export function useSaveStaffRegister(date: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (entries: StaffEntry[]) => (await api.put<StaffDay>(`${base}/register?date=${date}`, { entries })).data as StaffDay,
    onSuccess: (saved) => {
      qc.setQueryData(staffAttendanceKeys.day(date), saved)
      qc.invalidateQueries({ queryKey: ['attendance'] })
    },
  })
}

/** Close a day: everyone not signed in or marked becomes absent (on leave: excused). */
export function useCloseStaffDay(date: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async () =>
      (await api.post<{ absent: number; excused: number; day: StaffDay }>(`${base}/register/close?date=${date}`)).data,
    onSuccess: (r) => {
      qc.setQueryData(staffAttendanceKeys.day(date), r.day)
      qc.invalidateQueries({ queryKey: ['attendance'] })
    },
  })
}

export function useSaveStaffSettings() {
  const done = useAfter()
  return useMutation({
    mutationFn: async (body: { startTime: string; graceMinutes: number; selfSignIn: boolean; editDays: number; closeTime?: string; autoClose?: boolean }) =>
      (await api.put<StaffSettings>(`${base}/settings`, body)).data as StaffSettings,
    onSuccess: done,
  })
}

// ---- Correction requests ------------------------------------------------------------------

export function useRequestCorrection() {
  const done = useAfter()
  return useMutation({
    mutationFn: async (body: { date: string; signInAt: string; signOutAt: string | null; reason: string }) =>
      (await api.post<MyAttendance>(`${base}/me/requests`, body)).data as MyAttendance,
    onSuccess: done,
  })
}

export function useWithdrawRequest() {
  const done = useAfter()
  return useMutation({ mutationFn: async (id: string) => (await api.post<MyAttendance>(`${base}/me/requests/${id}/withdraw`)).data as MyAttendance, onSuccess: done })
}

export const usePendingRequests = (enabled: boolean) =>
  useQuery({ queryKey: staffAttendanceKeys.requests, queryFn: () => get<CorrectionRequest[]>(`${base}/requests`), enabled })

export function useAnswerRequest() {
  const done = useAfter()
  return useMutation({
    mutationFn: async ({ id, approve, note }: { id: string; approve: boolean; note: string | null }) =>
      (await api.post<CorrectionRequest>(`${base}/requests/${id}/${approve ? 'approve' : 'reject'}`, { note })).data as CorrectionRequest,
    onSuccess: done,
  })
}
