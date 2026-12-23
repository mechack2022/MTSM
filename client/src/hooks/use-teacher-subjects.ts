// "Subjects I can teach": each teacher's list. Leaders keep it on the staff profile; a teacher
// proposes additions from their own profile; teaching assignments read it.

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import api from '@/lib/api-client'

export interface SubjectRef {
  subjectId: string
  code: string
  name: string
  icon: string | null
  section: string
  sectionLabel: string
}

export interface ListedSubject {
  id: string
  subject: SubjectRef
  /** JOB_TITLE, ASSIGNED, LEADER, TEACHER, IMPORT */
  source: string | null
  addedAt: string
}

export interface SubjectProposal {
  id: string
  staffId: string
  staffName: string
  subject: SubjectRef
  status: 'PROPOSED' | 'DECLINED'
  note: string | null
  proposedAt: string
  decisionNote: string | null
  decidedAt: string | null
}

export interface TeacherSubjectsProfile {
  staffId: string
  staffName: string
  jobTitle: string | null
  section: string | null
  sectionLabel: string | null
  subjects: ListedSubject[]
  proposals: SubjectProposal[]
  /** What the job title suggests and isn't on the list yet */
  suggestions: SubjectRef[]
  /** Every subject the school offers */
  offered: SubjectRef[]
  canEdit: boolean
  canPropose: boolean
  policy: 'GUIDE' | 'STRICT'
}

export const SOURCE_LABEL: Record<string, string> = {
  JOB_TITLE: 'From job title',
  ASSIGNED: 'Already taught',
  LEADER: 'Added by a leader',
  TEACHER: 'Asked by the teacher',
  IMPORT: 'From the staff file',
}

const keys = {
  all: ['teacher-subjects'] as const,
  staff: (id: string) => ['teacher-subjects', 'staff', id] as const,
  mine: ['teacher-subjects', 'mine'] as const,
  pending: ['teacher-subjects', 'pending'] as const,
}

const fail = (error: any) => toast.error(error?.message || 'That did not work. Try again.')

function useRefresh() {
  const qc = useQueryClient()
  return () => {
    qc.invalidateQueries({ queryKey: keys.all })
    qc.invalidateQueries({ queryKey: ['teaching-assignments'] })
  }
}

export function useStaffSubjects(staffId: string | null) {
  return useQuery({
    queryKey: keys.staff(staffId ?? ''),
    queryFn: async () => (await api.get<TeacherSubjectsProfile>(`/teacher-subjects/staff/${staffId}`)).data!,
    enabled: !!staffId,
  })
}

export function useMySubjects() {
  return useQuery({
    queryKey: keys.mine,
    queryFn: async () => (await api.get<TeacherSubjectsProfile>('/teacher-subjects/mine')).data!,
  })
}

export function usePendingSubjectProposals(enabled = true) {
  return useQuery({
    queryKey: keys.pending,
    queryFn: async () => (await api.get<SubjectProposal[]>('/teacher-subjects/proposals')).data!,
    enabled,
  })
}

export function useSetStaffSubjects(staffId: string) {
  const refresh = useRefresh()
  return useMutation({
    mutationFn: async (subjectIds: string[]) =>
      (await api.put<TeacherSubjectsProfile>(`/teacher-subjects/staff/${staffId}`, { subjectIds })).data!,
    onSuccess: refresh,
    onError: fail,
  })
}

export function useDecideProposal() {
  const refresh = useRefresh()
  return useMutation({
    mutationFn: async ({ id, approve, note }: { id: string; approve: boolean; note?: string }) =>
      (await api.post<TeacherSubjectsProfile>(`/teacher-subjects/proposals/${id}/${approve ? 'approve' : 'decline'}`, approve ? {} : { note })).data!,
    onSuccess: refresh,
    onError: fail,
  })
}

export function useProposeSubject() {
  const refresh = useRefresh()
  return useMutation({
    mutationFn: async ({ subjectId, note }: { subjectId: string; note?: string }) =>
      (await api.post<TeacherSubjectsProfile>('/teacher-subjects/mine/proposals', { subjectId, note })).data!,
    onSuccess: refresh,
    onError: fail,
  })
}

export function useWithdrawProposal() {
  const refresh = useRefresh()
  return useMutation({
    mutationFn: async (id: string) => (await api.delete<TeacherSubjectsProfile>(`/teacher-subjects/mine/proposals/${id}`)).data!,
    onSuccess: refresh,
    onError: fail,
  })
}

export function useSetSubjectPolicy() {
  const refresh = useRefresh()
  return useMutation({
    mutationFn: async (policy: 'GUIDE' | 'STRICT') => (await api.put<{ policy: string }>('/teacher-subjects/policy', { policy })).data!,
    onSuccess: refresh,
    onError: fail,
  })
}
