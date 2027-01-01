// The tenant admin's leaders in every school of the tenant.

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import api from '@/lib/api-client'
import type { AppointeeOverview, AppointeeResult, AppointExistingRequest, AppointRequest, EditAppointeeRequest, ReassignRequest } from '@/lib/appointees/types'

const KEY = ['appointees']

export const useAppointees = () =>
  useQuery({ queryKey: KEY, queryFn: async () => (await api.get<AppointeeOverview>('/appointees')).data as AppointeeOverview })

function useChange<T>(send: (v: T) => Promise<{ data?: unknown }>) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (v: T) => (await send(v)).data as AppointeeResult,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: KEY })
      qc.invalidateQueries({ queryKey: ['tenant', 'dashboard'] })
    },
  })
}

export const useAppoint = () => useChange((r: AppointRequest) => api.post('/appointees', r))
export const useAppointExisting = () => useChange(({ id, ...r }: AppointExistingRequest) => api.post(`/appointees/${id}/appoint`, r))
export const useEditAppointee = () => useChange(({ id, ...r }: EditAppointeeRequest & { id: string }) => api.put(`/appointees/${id}`, r))
export const useReassignAppointee = () => useChange(({ id, ...r }: ReassignRequest & { id: string }) => api.post(`/appointees/${id}/reassign`, r))
export const useSuspendAppointee = () => useChange((r: { id: string; suspend: boolean }) => api.post(`/appointees/${r.id}/${r.suspend ? 'suspend' : 'restore'}`))
export const useResendAppointee = () => useChange((id: string) => api.post(`/appointees/${id}/resend`))
