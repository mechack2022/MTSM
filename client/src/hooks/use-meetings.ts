import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import api from '@/lib/api-client'
import type { FreeDay, MeetingAnswer, MeetingPerson, MyMeeting, NewMeeting, SchoolMeeting, Slot } from '@/lib/meetings/types'

const MINUTE = 60_000
const MINE = ['family', 'meetings'] as const
const SCHOOL = ['meetings'] as const
const fail = (e: any) => toast.error((e?.details && Object.values(e.details as Record<string, string>)[0]) || e?.message || 'That did not work. Try again.')

// ---------------------------------------------------------------- parents

export const useMyMeetings = () =>
  useQuery({ queryKey: [...MINE, 'list'], queryFn: async () => (await api.get<MyMeeting[]>('/family/meetings')).data!, refetchInterval: MINUTE, staleTime: MINUTE / 2 })

export const useMeetingPeople = (childId: string) =>
  useQuery({ queryKey: [...MINE, 'people', childId], queryFn: async () => (await api.get<MeetingPerson[]>(`/family/meetings/people?childId=${childId}`)).data!, enabled: !!childId, staleTime: 5 * MINUTE })

/** staffId null: the school's leaders; undefined: nobody chosen yet. Always fetched again, since others book too. */
export const useFreeTimes = (childId: string, staffId: string | null | undefined) =>
  useQuery({
    queryKey: [...MINE, 'times', childId, staffId], enabled: !!childId && staffId !== undefined, staleTime: 0,
    queryFn: async () => (await api.get<FreeDay[]>(`/family/meetings/times?childId=${childId}${staffId ? `&staffId=${staffId}` : ''}`)).data!,
  })

function useMyChange<T>(send: (v: T) => Promise<{ data?: MyMeeting }>) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (v: T) => (await send(v)).data!,
    // Refresh either way: it may have failed because someone else took the time
    onSettled: () => qc.invalidateQueries({ queryKey: MINE }),
    onError: fail,
  })
}
export const useAskForMeeting = () => useMyChange((v: NewMeeting) => api.post<MyMeeting>('/family/meetings', v))
export const useChangeMeeting = () => useMyChange(({ id, ...slot }: Slot & { id: number }) => api.post<MyMeeting>(`/family/meetings/${id}/change`, slot))
export const useAcceptMeeting = () => useMyChange((id: number) => api.post<MyMeeting>(`/family/meetings/${id}/accept`))
export const useCancelMeeting = () => useMyChange((id: number) => api.post<MyMeeting>(`/family/meetings/${id}/cancel`))

// ---------------------------------------------------------------- the school

export const useMeetings = () =>
  useQuery({ queryKey: [...SCHOOL, 'list'], queryFn: async () => (await api.get<SchoolMeeting[]>('/meetings')).data!, refetchInterval: MINUTE, staleTime: MINUTE / 2, retry: false })

export const useMeetingTimes = (id: number, on: boolean) =>
  useQuery({ queryKey: [...SCHOOL, 'times', id], queryFn: async () => (await api.get<FreeDay[]>(`/meetings/${id}/times`)).data!, enabled: on, staleTime: 0 })

export function useAnswerMeeting(id: number) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (v: MeetingAnswer) => (await api.post<SchoolMeeting>(`/meetings/${id}/answer`, v)).data!,
    onSettled: () => qc.invalidateQueries({ queryKey: SCHOOL }),
    onError: fail,
  })
}
