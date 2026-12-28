import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import api from '@/lib/api-client'
import type { GenerateResult, MyTimetable, PeriodKind, SchoolDay, TimetableOverview } from '@/lib/timetable/types'

const fail = (error: any) => toast.error(error?.message || 'That did not work. Try again.')

export function useSchoolDay() {
  return useQuery({
    queryKey: ['timetable', 'school-day'],
    queryFn: async () => (await api.get<SchoolDay>('/timetable/school-day')).data!,
  })
}

export function useSaveSectionDay() {
  const qc = useQueryClient()
  return useMutation({
    /** day: that weekday's own periods; left out, the section's usual day. */
    mutationFn: async (a: { section: string; day?: number; periods: { label: string; start: string; end: string; kind: PeriodKind }[] }) =>
      (await api.put<SchoolDay>(`/timetable/school-day/${a.section}${a.day ? `/days/${a.day}` : ''}`, { periods: a.periods })).data!,
    onSuccess: (data) => {
      qc.setQueryData(['timetable', 'school-day'], data)
      qc.invalidateQueries({ queryKey: ['timetable'] })
    },
    onError: fail,
  })
}

/** The weekday follows the section's usual day again. */
export function useRemoveOwnDay() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (a: { section: string; day: number }) =>
      (await api.delete<SchoolDay>(`/timetable/school-day/${a.section}/days/${a.day}`)).data!,
    onSuccess: (data) => {
      qc.setQueryData(['timetable', 'school-day'], data)
      qc.invalidateQueries({ queryKey: ['timetable'] })
    },
    onError: fail,
  })
}

export function useSaveSchoolDays() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (days: number[]) => (await api.put<SchoolDay>('/timetable/school-day/days', { days })).data!,
    onSuccess: (data) => {
      qc.setQueryData(['timetable', 'school-day'], data)
      qc.invalidateQueries({ queryKey: ['timetable'] })
    },
    onError: fail,
  })
}

/** termId null: the term in progress, else the next one. */
export function useTimetable(termId: string | null) {
  return useQuery({
    queryKey: ['timetable', 'term', termId ?? 'default'],
    queryFn: async () => (await api.get<TimetableOverview>('/timetable', { params: termId ? { termId } : {} })).data!,
    placeholderData: (prev) => prev,
  })
}

function useOverviewMutation<A>(fn: (a: A) => Promise<TimetableOverview>) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: fn,
    onSuccess: (data) => {
      qc.setQueryData(['timetable', 'term', data.term.id], data)
      qc.invalidateQueries({ queryKey: ['timetable', 'term', 'default'] })
      qc.invalidateQueries({ queryKey: ['timetable', 'mine'] })
    },
    onError: fail,
  })
}

export function useGenerateTimetable() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (termId: string) =>
      (await api.post<GenerateResult>(`/timetable/terms/${termId}/generate`, undefined, { timeout: 120000 })).data!,
    onSuccess: (data) => {
      qc.setQueryData(['timetable', 'term', data.overview.term.id], data.overview)
      qc.invalidateQueries({ queryKey: ['timetable', 'term', 'default'] })
    },
    onError: fail,
  })
}

export const useMoveLesson = () =>
  useOverviewMutation(async (a: { lessonId: string; day: number; periodId: string }) =>
    (await api.put<TimetableOverview>(`/timetable/lessons/${a.lessonId}/move`, { day: a.day, periodId: a.periodId })).data!)

export const useLockLesson = () =>
  useOverviewMutation(async (a: { lessonId: string; locked: boolean }) =>
    (await api.put<TimetableOverview>(`/timetable/lessons/${a.lessonId}/lock`, { locked: a.locked })).data!)

export const usePublishTimetable = () =>
  useOverviewMutation(async (a: { termId: string; publish: boolean }) =>
    (await api.post<TimetableOverview>(`/timetable/terms/${a.termId}/publish`, undefined, { params: { publish: a.publish } })).data!)

export const useClearTimetable = () =>
  useOverviewMutation(async (termId: string) => (await api.delete<TimetableOverview>(`/timetable/terms/${termId}/lessons`)).data!)

export function useMyTimetable() {
  return useQuery({
    queryKey: ['timetable', 'mine'],
    queryFn: async () => (await api.get<MyTimetable>('/timetable/mine')).data!,
  })
}
