import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import api from '@/lib/api-client'
import type { Audience, EditAnnouncement, FamilyAnnouncement, NewAnnouncement, Reach, SchoolAnnouncement } from '@/lib/announcements/types'

const SCHOOL = ['announcements'] as const
const MINE = ['family', 'announcements'] as const
const fail = (e: any) => toast.error((e?.details && Object.values(e.details as Record<string, string>)[0]) || e?.message || 'That did not work. Try again.')

// ---------------------------------------------------------------- the school

/** Emails go in the background: until they have, or ten minutes have passed. */
export const stillEmailing = (a: SchoolAnnouncement) => a.emailToo && a.emailsSent === null && Date.now() - new Date(a.publishedAt).getTime() < 600_000

export const useAnnouncements = () =>
  useQuery({
    queryKey: [...SCHOOL, 'list'],
    queryFn: async () => (await api.get<SchoolAnnouncement[]>('/announcements')).data!,
    refetchInterval: (q) => (q.state.data?.some(stillEmailing) ? 5_000 : 60_000),
  })

export function useReach(audience: Audience, targets: string[]) {
  return useQuery({
    queryKey: [...SCHOOL, 'reach', audience, targets],
    queryFn: async () => (await api.get<Reach>('/announcements/reach', { params: { audience, ...(targets.length ? { targets: targets.join(',') } : {}) } })).data!,
    enabled: audience === 'SCHOOL' || targets.length > 0,
    retry: false,
  })
}

function useChange<T>(send: (v: T) => Promise<unknown>) {
  const qc = useQueryClient()
  return useMutation({ mutationFn: send, onSuccess: () => qc.invalidateQueries({ queryKey: SCHOOL }), onError: fail })
}
export const usePublishAnnouncement = () => useChange((v: NewAnnouncement) => api.post('/announcements', v))
export const useEditAnnouncement = () => useChange(({ id, ...v }: EditAnnouncement & { id: string }) => api.put(`/announcements/${id}`, v))
export const useWithdrawAnnouncement = () => useChange((id: string) => api.post(`/announcements/${id}/withdraw`))

// ---------------------------------------------------------------- parents

export const useFamilyAnnouncements = () =>
  useQuery({ queryKey: MINE, queryFn: async () => (await api.get<FamilyAnnouncement[]>('/family/announcements')).data!, staleTime: 30_000 })

/** Shown as read at once; if saving fails it is unread again on the next load, so nobody is bothered with an error. */
export function useMarkRead() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (ids: string[]) => api.post('/family/announcements/read', { ids }),
    onMutate: (ids) => qc.setQueryData<FamilyAnnouncement[]>(MINE, (old) => old?.map((a) => (ids.includes(a.id) ? { ...a, read: true } : a))),
    onError: () => qc.invalidateQueries({ queryKey: MINE }),
  })
}
