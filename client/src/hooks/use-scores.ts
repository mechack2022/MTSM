import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import api from '@/lib/api-client'
import type { MySheets, Progress, RowRequest, Sheet } from '@/lib/score/types'

const fail = (error: any) => toast.error(error?.message || 'That did not work. Try again.')
const base = (t: string, a: string, s: string) => `/score-sheets/terms/${t}/arms/${a}/subjects/${s}`

export function useScoreSheet(termId: string, armId: string, subjectId: string) {
  return useQuery({
    queryKey: ['score-sheets', termId, armId, subjectId],
    queryFn: async () => (await api.get<Sheet>(base(termId, armId, subjectId))).data!,
    retry: false,
  })
}

export function useMySheets(termId: string | null) {
  return useQuery({
    queryKey: ['score-sheets', 'mine', termId ?? 'default'],
    queryFn: async () => (await api.get<MySheets>('/score-sheets/mine', { params: termId ? { termId } : {} })).data!,
  })
}

export function useScoreProgress(termId: string | null) {
  return useQuery({
    queryKey: ['score-sheets', 'progress', termId ?? 'default'],
    queryFn: async () => (await api.get<Progress>('/score-sheets/progress', { params: termId ? { termId } : {} })).data!,
    placeholderData: (prev) => prev,
  })
}

export function useSheetAction() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (a: { termId: string; armId: string; subjectId: string } & (
      { kind: 'save'; rows: RowRequest[] } | { kind: 'submit' } | { kind: 'send-back'; note: string })) => {
      const url = base(a.termId, a.armId, a.subjectId)
      if (a.kind === 'save') return (await api.put<Sheet>(url, { rows: a.rows })).data!
      if (a.kind === 'submit') return (await api.post<Sheet>(`${url}/submit`)).data!
      return (await api.post<Sheet>(`${url}/send-back`, { note: a.note })).data!
    },
    onSuccess: (data) => {
      qc.setQueryData(['score-sheets', data.term.id, data.armId, data.subjectId], data)
      qc.invalidateQueries({ queryKey: ['score-sheets', 'mine'] })
      qc.invalidateQueries({ queryKey: ['score-sheets', 'progress'] })
    },
    onError: fail,
  })
}
