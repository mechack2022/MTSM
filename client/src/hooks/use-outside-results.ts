import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import api from '@/lib/api-client'
import type { ImportResult, LearnerOutside, OutsideRequest, OutsideSource, ResultSettings } from '@/lib/result/outside'

const fail = (error: any) => toast.error(error?.message || 'That did not work. Try again.')

export function useOutsideResults(studentId: string | undefined, enabled = true) {
  return useQuery({
    queryKey: ['outside-results', studentId],
    queryFn: async () => (await api.get<LearnerOutside>(`/students/${studentId}/outside-results`)).data!,
    enabled: !!studentId && enabled,
    retry: false,
  })
}

export function useOutsideAction(studentId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (a: { kind: 'create'; body: OutsideRequest } | { kind: 'update'; id: string; body: OutsideRequest } | { kind: 'delete'; id: string }) => {
      const url = `/students/${studentId}/outside-results`
      if (a.kind === 'create') return (await api.post<LearnerOutside>(url, a.body)).data!
      if (a.kind === 'update') return (await api.put<LearnerOutside>(`${url}/${a.id}`, a.body)).data!
      return (await api.delete<LearnerOutside>(`${url}/${a.id}`)).data!
    },
    onSuccess: (data) => qc.setQueryData(['outside-results', studentId], data),
    onError: fail,
  })
}

export function useImportOutside() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (a: { csv: string; apply: boolean; source: OutsideSource }) =>
      (await api.post<ImportResult>('/outside-results/import', a)).data!,
    onSuccess: (r) => { if (r.applied) qc.invalidateQueries({ queryKey: ['outside-results'] }) },
    onError: fail,
  })
}

export function useResultSettings() {
  return useQuery({
    queryKey: ['result-settings'],
    queryFn: async () => (await api.get<ResultSettings>('/result-settings')).data!,
  })
}

export function useSaveResultSettings() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (minTermsForSuggestion: number) => (await api.put<ResultSettings>('/result-settings', { minTermsForSuggestion })).data!,
    onSuccess: (d) => { qc.setQueryData(['result-settings'], d); toast.success('Saved') },
    onError: fail,
  })
}
