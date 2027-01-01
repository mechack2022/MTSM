import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import api from '@/lib/api-client'
import type { DeskDetail, DeskPage, DeskQuery, DeskSummary, MyTicket, MyTicketDetail, NewTicket, Priority, TicketStatus } from '@/lib/support/types'

const MINUTE = 60_000
const fail = (e: any) => toast.error((e?.details && Object.values(e.details as Record<string, string>)[0]) || e?.message || 'That did not work. Try again.')

// ---------------------------------------------------------------- school and tenant admins

export function useMyTickets() {
  return useQuery({ queryKey: ['support', 'mine'], queryFn: async () => (await api.get<MyTicket[]>('/support/tickets')).data!, refetchInterval: MINUTE, retry: false })
}

export function useUnreadHelp(enabled: boolean) {
  return useQuery({ queryKey: ['support', 'unread'], queryFn: async () => (await api.get<{ count: number }>('/support/tickets/unread')).data!.count, enabled, refetchInterval: MINUTE, staleTime: MINUTE / 2, retry: false })
}

/** Loading it also marks the answers as read, so the badge and the list follow. */
export function useMyTicket(id: string) {
  const qc = useQueryClient()
  return useQuery({
    queryKey: ['support', 'ticket', id],
    queryFn: async () => {
      const d = (await api.get<MyTicketDetail>(`/support/tickets/${id}`)).data!
      qc.invalidateQueries({ queryKey: ['support', 'unread'] })
      qc.invalidateQueries({ queryKey: ['support', 'mine'] })
      return d
    },
    refetchInterval: MINUTE,
    retry: false,
  })
}

function useMyChange<T>(send: (v: T) => Promise<{ data?: MyTicketDetail }>) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (v: T) => (await send(v)).data!,
    onSuccess: (d) => {
      qc.setQueryData(['support', 'ticket', String(d.ticket.id)], d)
      qc.invalidateQueries({ queryKey: ['support', 'mine'] })
    },
    onError: fail,
  })
}
export const useSendTicket = () => useMyChange((v: NewTicket) => api.post<MyTicketDetail>('/support/tickets', v))
export const useReplyTicket = (id: string) => useMyChange((v: { body: string; imageKey: string | null }) => api.post<MyTicketDetail>(`/support/tickets/${id}/messages`, v))
export const useSolveTicket = (id: string) => useMyChange((_: void) => api.post<MyTicketDetail>(`/support/tickets/${id}/solved`))

// ---------------------------------------------------------------- the platform admin

export function useDeskSummary(enabled = true) {
  return useQuery({ queryKey: ['desk', 'summary'], queryFn: async () => (await api.get<DeskSummary>('/platform/support/summary')).data!, enabled, refetchInterval: MINUTE, staleTime: MINUTE / 2, retry: false })
}

export function useDeskTickets(query: DeskQuery) {
  return useQuery({ queryKey: ['desk', 'list', query], queryFn: async () => (await api.get<DeskPage>('/platform/support/tickets', { params: query })).data!, placeholderData: (prev) => prev, refetchInterval: MINUTE, retry: false })
}

export function useDeskTicket(id: string) {
  return useQuery({ queryKey: ['desk', 'ticket', id], queryFn: async () => (await api.get<DeskDetail>(`/platform/support/tickets/${id}`)).data!, refetchInterval: MINUTE, retry: false })
}

function useDeskChange<T>(id: string, send: (v: T) => Promise<{ data?: DeskDetail }>) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (v: T) => (await send(v)).data!,
    onSuccess: (d) => {
      qc.setQueryData(['desk', 'ticket', id], d)
      qc.invalidateQueries({ queryKey: ['desk', 'list'] })
      qc.invalidateQueries({ queryKey: ['desk', 'summary'] })
    },
    onError: fail,
  })
}
export const useDeskReply = (id: string) => useDeskChange(id, (v: { body: string; note: boolean; waiting: boolean }) => api.post<DeskDetail>(`/platform/support/tickets/${id}/messages`, v))
export const useDeskUpdate = (id: string) => useDeskChange(id, (v: { status?: TicketStatus; priority?: Priority }) => api.put<DeskDetail>(`/platform/support/tickets/${id}`, v))
