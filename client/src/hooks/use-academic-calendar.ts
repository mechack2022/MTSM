// ============================================================================
// ACADEMIC CALENDAR — hooks for /api/v1/academic-calendar
// ============================================================================
// Reads: any signed-in user (tenant from the token); school users read the sessions their
// school runs on. Writes: the tenant admin on the tenant calendar, a school admin on their
// school's own sessions (the server checks which).
// Every write refreshes the session list, the summary and the affected session.
// ============================================================================

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import api from '@/lib/api-client'
import type {
  AcademicSession,
  CalendarHoliday,
  CalendarSummary,
  HolidayInput,
  SchoolCalendar,
  SessionInput,
  SessionStatus,
} from '@/types'

const BASE = '/academic-calendar'

export const calendarKeys = {
  all: ['academic-calendar'] as const,
  summary: () => [...calendarKeys.all, 'summary'] as const,
  sessions: (status?: SessionStatus) => [...calendarKeys.all, 'sessions', status ?? 'all'] as const,
  session: (id: string) => [...calendarKeys.all, 'session', id] as const,
  holidays: (sessionId: string) => [...calendarKeys.all, 'holidays', sessionId] as const,
  school: () => [...calendarKeys.all, 'school'] as const,
}

/** School admin: the school's sessions (own + tenant) and the tenant calendar. */
export function useSchoolCalendar() {
  return useQuery({
    queryKey: calendarKeys.school(),
    queryFn: async () => (await api.get<SchoolCalendar>(`${BASE}/school`)).data,
    staleTime: 60 * 1000,
  })
}

// ----------------------------------------------------------------------------
// Queries
// ----------------------------------------------------------------------------

/** Current session + term, e.g. for the header ("2024/2025 Session • Term 2 Active"). */
export function useCalendarSummary() {
  return useQuery({
    queryKey: calendarKeys.summary(),
    queryFn: async () => (await api.get<CalendarSummary>(`${BASE}/summary`)).data,
    staleTime: 5 * 60 * 1000,
  })
}

/** All sessions (newest first), optionally filtered by status. */
export function useAcademicSessions(status?: SessionStatus) {
  return useQuery({
    queryKey: calendarKeys.sessions(status),
    queryFn: async () =>
      (await api.get<AcademicSession[]>(`${BASE}/sessions`, { params: status ? { status } : undefined })).data,
    staleTime: 60 * 1000,
  })
}

/**
 * Sessions for dropdowns: the calendar list plus the session the user is actually
 * on (a school with its own calendar gets it from the summary), with the current
 * session and term pre-resolved. Sorted newest first.
 */
export function useSessionOptions() {
  const sessionsQuery = useAcademicSessions()
  const summaryQuery = useCalendarSummary()
  const current = summaryQuery.data?.currentSession ?? null
  const list = sessionsQuery.data ?? []
  const sessions = current && !list.some((s) => s.id === current.id) ? [current, ...list] : list
  return {
    sessions: [...sessions].sort((a, b) => b.startDate.localeCompare(a.startDate)),
    currentSession: current,
    currentTerm: summaryQuery.data?.currentTerm ?? null,
    isLoading: sessionsQuery.isLoading || summaryQuery.isLoading,
    isError: sessionsQuery.isError && summaryQuery.isError,
  }
}

/** "(Current)", "(Upcoming)", "(Archived)" suffix for session options. */
export const sessionStatusSuffix = (status: SessionStatus) =>
  status === 'CURRENT' ? ' (Current)' : status === 'UPCOMING' ? ' (Upcoming)' : ' (Archived)'

export function useAcademicSession(id: string | null) {
  return useQuery({
    queryKey: calendarKeys.session(id ?? ''),
    queryFn: async () => (await api.get<AcademicSession>(`${BASE}/sessions/${id}`)).data,
    enabled: !!id,
  })
}

export function useSessionHolidays(sessionId: string | null) {
  return useQuery({
    queryKey: calendarKeys.holidays(sessionId ?? ''),
    queryFn: async () => (await api.get<CalendarHoliday[]>(`${BASE}/sessions/${sessionId}/holidays`)).data,
    enabled: !!sessionId,
  })
}

// ----------------------------------------------------------------------------
// Mutations
// ----------------------------------------------------------------------------

/** Session writes can change several sessions (activation archives another), so refresh the lot. */
function useCalendarMutation<TVars, TResult>(fn: (vars: TVars) => Promise<TResult>) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: fn,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: calendarKeys.all }),
  })
}

export const useCreateSession = () =>
  useCalendarMutation(async (input: SessionInput) => (await api.post<AcademicSession>(`${BASE}/sessions`, input)).data)

/** Replaces details and terms. */
export const useUpdateSession = () =>
  useCalendarMutation(
    async ({ id, input }: { id: string; input: SessionInput }) =>
      (await api.put<AcademicSession>(`${BASE}/sessions/${id}`, input)).data
  )

/** Set as current; the previous current session is archived. */
export const useActivateSession = () =>
  useCalendarMutation(async (id: string) => (await api.post<AcademicSession>(`${BASE}/sessions/${id}/activate`)).data)

export const useArchiveSession = () =>
  useCalendarMutation(async (id: string) => (await api.post<AcademicSession>(`${BASE}/sessions/${id}/archive`)).data)

/** Only sessions that were never current. */
export const useDeleteSession = () =>
  useCalendarMutation(async (id: string) => {
    await api.delete(`${BASE}/sessions/${id}`)
    return id
  })

export const useAddHoliday = () =>
  useCalendarMutation(
    async ({ sessionId, input }: { sessionId: string; input: HolidayInput }) =>
      (await api.post<CalendarHoliday>(`${BASE}/sessions/${sessionId}/holidays`, input)).data
  )

export const useUpdateHoliday = () =>
  useCalendarMutation(
    async ({ sessionId, holidayId, input }: { sessionId: string; holidayId: string; input: HolidayInput }) =>
      (await api.put<CalendarHoliday>(`${BASE}/sessions/${sessionId}/holidays/${holidayId}`, input)).data
  )

export const useDeleteHoliday = () =>
  useCalendarMutation(async ({ sessionId, holidayId }: { sessionId: string; holidayId: string }) => {
    await api.delete(`${BASE}/sessions/${sessionId}/holidays/${holidayId}`)
    return holidayId
  })

/** Adds missing Nigerian public holidays to the session. Safe to repeat. */
export const useGenerateStatutoryHolidays = () =>
  useCalendarMutation(
    async (sessionId: string) =>
      (await api.post<CalendarHoliday[]>(`${BASE}/sessions/${sessionId}/holidays/statutory`)).data
  )

/** School admin: a session of the school's own calendar. */
export const useCreateSchoolSession = () =>
  useCalendarMutation(async (input: SessionInput) => (await api.post<AcademicSession>(`${BASE}/school/sessions`, input)).data)

/** School admin: back to the tenant calendar (unused own sessions deleted, the current one archived). */
export const useReturnToTenantCalendar = () =>
  useCalendarMutation(async () => (await api.post<SchoolCalendar>(`${BASE}/school/return-to-tenant`)).data)

// ----------------------------------------------------------------------------
// Tenant Admin: the group calendar across its schools
// ----------------------------------------------------------------------------

export interface TenantCalendarOverview {
  /** ALLOW: schools may run their own calendar. ENFORCE: every school uses the group calendar */
  policy: 'ALLOW' | 'ENFORCE'
  schools: {
    id: string
    name: string
    tiers: string
    location: string
    /** Runs its own calendar (School Settings › Academic Calendar) */
    ownCalendar: boolean
    ownCurrent: string | null
    ownSince: string | null
    /** Active learners */
    learners: number
  }[]
  /** Per group-calendar session */
  sessions: {
    sessionId: string
    learners: number
    schools: number
    archivedBy: string | null
    archivedAt: string | null
    createdBy: string | null
    checksum: string | null
  }[]
}

export function useTenantCalendarOverview() {
  return useQuery({
    queryKey: [...calendarKeys.all, 'tenant-overview'],
    queryFn: async () => (await api.get<TenantCalendarOverview>(`${BASE}/tenant-overview`)).data,
    staleTime: 30 * 1000,
  })
}

/** ENFORCE moves every school with its own calendar back onto the group calendar. */
export const useSetCalendarPolicy = () =>
  useCalendarMutation(
    async (policy: 'ALLOW' | 'ENFORCE') =>
      (await api.put<{ policy: string; schoolsMoved: number }>(`${BASE}/policy`, { policy })).data
  )
