import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import api from '@/lib/api-client'
import type { MyRequest, NewRequest, RequestAnswer, SchoolRequest, SchoolRequestDetail } from '@/lib/requests/types'

const MINUTE = 60_000
const MINE = ['family', 'requests'] as const
const SCHOOL = ['parent-requests'] as const
const fail = (e: any) => toast.error((e?.details && Object.values(e.details as Record<string, string>)[0]) || e?.message || 'That did not work. Try again.')

// ---------------------------------------------------------------- parents

export const useMyRequests = () =>
  useQuery({ queryKey: MINE, queryFn: async () => (await api.get<MyRequest[]>('/family/requests')).data!, refetchInterval: MINUTE, staleTime: MINUTE / 2 })

function useMyChange<T>(send: (v: T) => Promise<{ data?: MyRequest }>) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (v: T) => (await send(v)).data!,
    // Refresh either way: it may have failed because the school finished it meanwhile
    onSettled: () => qc.invalidateQueries({ queryKey: MINE }),
    onError: fail,
  })
}
export const useSendRequest = () => useMyChange((v: NewRequest) => api.post<MyRequest>('/family/requests', v))
export const useWriteOnRequest = () => useMyChange(({ id, body }: { id: number; body: string }) => api.post<MyRequest>(`/family/requests/${id}/messages`, { body }))
export const useCancelRequest = () => useMyChange((id: number) => api.post<MyRequest>(`/family/requests/${id}/cancel`))

/** Shown as read at once; if saving fails it is unread again on the next load. */
export function useRequestSeen() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: number) => api.post(`/family/requests/${id}/seen`),
    onMutate: (id) => qc.setQueryData<MyRequest[]>(MINE, (old) => old?.map((r) => (r.id === id ? { ...r, unread: false } : r))),
  })
}

// ---------------------------------------------------------------- the school

export const useParentRequests = () =>
  useQuery({ queryKey: [...SCHOOL, 'list'], queryFn: async () => (await api.get<SchoolRequest[]>('/parent-requests')).data!, refetchInterval: MINUTE, staleTime: MINUTE / 2, retry: false })

export const useParentRequest = (id: string) =>
  useQuery({ queryKey: [...SCHOOL, 'one', id], queryFn: async () => (await api.get<SchoolRequestDetail>(`/parent-requests/${id}`)).data!, refetchInterval: MINUTE, retry: false })

export function useAnswerRequest(id: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (v: RequestAnswer) => (await api.post<SchoolRequestDetail>(`/parent-requests/${id}/answer`, v)).data!,
    onSettled: () => qc.invalidateQueries({ queryKey: SCHOOL }),
    onError: fail,
  })
}
