import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import api from '@/lib/api-client'
import type { CopyResult, MyTeaching, TeachingOverview } from '@/lib/teaching/types'

const fail = (error: any) => toast.error(error?.message || 'That did not work. Try again.')

/** termId null: the term in progress, else the next one, else the last. */
export function useTeachingOverview(termId: string | null) {
  return useQuery({
    queryKey: ['teaching-assignments', termId ?? 'default'],
    queryFn: async () =>
      (await api.get<TeachingOverview>('/teaching-assignments', { params: termId ? { termId } : {} })).data!,
    placeholderData: (prev) => prev,
  })
}

export function useAssignTeacher() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (a: { termId: string; armId: string; subjectId: string; staffId: string | null; reason?: string; note?: string }) =>
      (await api.put<TeachingOverview>(`/teaching-assignments/terms/${a.termId}/arms/${a.armId}/subjects/${a.subjectId}`, {
        staffId: a.staffId,
        reason: a.reason ?? null,
        note: a.note ?? null,
      })).data!,
    onSuccess: (data) => {
      qc.setQueryData(['teaching-assignments', data.term.id], data)
      qc.invalidateQueries({ queryKey: ['teaching-assignments', 'default'] })
      qc.invalidateQueries({ queryKey: ['teaching-assignments', 'mine'] })
    },
    onError: fail,
  })
}

export function useCopyPreviousTerm() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (termId: string) => (await api.post<CopyResult>(`/teaching-assignments/terms/${termId}/copy-previous`)).data!,
    onSuccess: (data) => {
      qc.setQueryData(['teaching-assignments', data.overview.term.id], data.overview)
      qc.invalidateQueries({ queryKey: ['teaching-assignments', 'default'] })
    },
    onError: fail,
  })
}

/** School Admin: the school's most periods a week for a teacher. */
export function useSetSchoolLimit() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (a: { termId: string; maxPeriods: number }) =>
      (await api.put<TeachingOverview>('/teaching-assignments/limits/school', { maxPeriods: a.maxPeriods }, { params: { termId: a.termId } })).data!,
    onSuccess: (data) => {
      qc.setQueryData(['teaching-assignments', data.term.id], data)
      qc.invalidateQueries({ queryKey: ['teaching-assignments'] })
    },
    onError: fail,
  })
}

/** A teacher's own most periods a week; null = the school's limit. */
export function useSetTeacherLimit() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (a: { termId: string; staffId: string; maxPeriods: number | null }) =>
      (await api.put<TeachingOverview>(`/teaching-assignments/limits/staff/${a.staffId}`, { maxPeriods: a.maxPeriods }, { params: { termId: a.termId } })).data!,
    onSuccess: (data) => {
      qc.setQueryData(['teaching-assignments', data.term.id], data)
      qc.invalidateQueries({ queryKey: ['teaching-assignments'] })
    },
    onError: fail,
  })
}

export function useMyTeaching() {
  return useQuery({
    queryKey: ['teaching-assignments', 'mine'],
    queryFn: async () => (await api.get<MyTeaching>('/teaching-assignments/mine')).data!,
  })
}
