import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import api from '@/lib/api-client'
import type { ClassResult, RemarkRow, ResultsOverview } from '@/lib/result/types'

const fail = (error: any) => toast.error(error?.message || 'That did not work. Try again.')

export function useResultsOverview(termId: string | null) {
  return useQuery({
    queryKey: ['results', 'overview', termId ?? 'default'],
    queryFn: async () => (await api.get<ResultsOverview>('/results', { params: termId ? { termId } : {} })).data!,
    placeholderData: (prev) => prev,
    retry: false,
  })
}

export function useClassResult(armId: string, termId: string | null) {
  return useQuery({
    queryKey: ['results', 'class', armId, termId ?? 'default'],
    queryFn: async () => (await api.get<ClassResult>(`/results/arms/${armId}`, { params: termId ? { termId } : {} })).data!,
    retry: false,
  })
}

export function useResultAction() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (a: { termId: string; armId: string } & (
      { kind: 'remarks'; rows: RemarkRow[] } | { kind: 'publish' } | { kind: 'unpublish'; reason: string })) => {
      const url = `/results/terms/${a.termId}/arms/${a.armId}`
      if (a.kind === 'remarks') return (await api.put<ClassResult>(`${url}/remarks`, { rows: a.rows })).data!
      if (a.kind === 'publish') return (await api.post<ClassResult>(`${url}/publish`)).data!
      return (await api.post<ClassResult>(`${url}/unpublish`, { reason: a.reason })).data!
    },
    onSuccess: (data) => {
      qc.setQueryData(['results', 'class', data.armId, data.term.id], data)
      qc.invalidateQueries({ queryKey: ['results'], predicate: (q) => !(q.queryKey[1] === 'class' && q.queryKey[3] === data.term.id && q.queryKey[2] === data.armId) })
      qc.invalidateQueries({ queryKey: ['score-sheets'] })
    },
    onError: fail,
  })
}
