import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import api from '@/lib/api-client'
import type { ClassArmRef, ClassLevel, ClassSubjectsOverview, SchoolSubject, StreamCode, SubjectOptions, SubjectRequest, TenantSubject } from '@/lib/subjects/types'

const fail = (error: any) => toast.error(error?.message || 'That did not work. Try again.')

export function useSubjectOptions() {
  return useQuery({
    queryKey: ['subjects', 'options'],
    queryFn: async () => (await api.get<SubjectOptions>('/subjects/options')).data!,
    staleTime: 60 * 60 * 1000,
  })
}

export function useTenantSubjects() {
  return useQuery({
    queryKey: ['subjects', 'tenant'],
    queryFn: async () => (await api.get<TenantSubject[]>('/subjects/tenant')).data!,
  })
}

export function useSchoolSubjects(enabled = true) {
  return useQuery({
    queryKey: ['subjects', 'school'],
    queryFn: async () => (await api.get<SchoolSubject[]>('/subjects/school')).data!,
    enabled,
  })
}

/** Tenant Admin: add, edit, retire or restore a catalogue subject. */
export function useTenantSubjectAction() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (a: { kind: 'create' } & { body: SubjectRequest } | { kind: 'update'; id: string; body: SubjectRequest } | { kind: 'active'; id: string; active: boolean }) => {
      if (a.kind === 'create') return (await api.post<TenantSubject>('/subjects/tenant', a.body)).data!
      if (a.kind === 'update') return (await api.put<TenantSubject>(`/subjects/tenant/${a.id}`, a.body)).data!
      return (await api.put<TenantSubject>(`/subjects/tenant/${a.id}/active`, { active: a.active })).data!
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['subjects'] }),
    onError: fail,
  })
}

/** School Admin: offer / stop offering / re-time a tenant subject, or manage the school's own subjects. */
export function useSchoolSubjectAction() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (
      a:
        | { kind: 'setting'; id: string; offered: boolean; periodsPerWeek: number | null }
        | { kind: 'create'; body: SubjectRequest }
        | { kind: 'update'; id: string; body: SubjectRequest }
        | { kind: 'active'; id: string; active: boolean },
    ) => {
      if (a.kind === 'setting') return (await api.put<SchoolSubject>(`/subjects/school/${a.id}/setting`, { offered: a.offered, periodsPerWeek: a.periodsPerWeek })).data!
      if (a.kind === 'create') return (await api.post<SchoolSubject>('/subjects/school', a.body)).data!
      if (a.kind === 'update') return (await api.put<SchoolSubject>(`/subjects/school/${a.id}`, a.body)).data!
      return (await api.put<SchoolSubject>(`/subjects/school/${a.id}/active`, { active: a.active })).data!
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['subjects'] }),
    onError: fail,
  })
}

// ---- Subjects per class level

export function useClassSubjectsOverview() {
  return useQuery({
    queryKey: ['class-subjects'],
    queryFn: async () => (await api.get<ClassSubjectsOverview>('/class-subjects')).data!,
  })
}

export function useClassLevel(className: string | null) {
  return useQuery({
    queryKey: ['class-subjects', className],
    queryFn: async () => (await api.get<ClassLevel>(`/class-subjects/${className}`)).data!,
    enabled: !!className,
  })
}

export function useSaveClassLevel() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (a: { className: string; entries: { subjectId: string; stream: StreamCode; compulsory: boolean; periodsPerWeek?: number | null }[] }) =>
      (await api.put<ClassLevel>(`/class-subjects/${a.className}`, { entries: a.entries })).data!,
    onSuccess: (data) => {
      qc.setQueryData(['class-subjects', data.className], data)
      qc.invalidateQueries({ queryKey: ['class-subjects'], exact: true })
    },
    onError: fail,
  })
}

export function useSetArmStream() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (a: { armId: string; stream: StreamCode | null }) =>
      (await api.put<ClassArmRef>(`/class-subjects/arms/${a.armId}/stream`, { stream: a.stream })).data!,
    onSuccess: () => qc.invalidateQueries({ queryKey: ['class-subjects'] }),
    onError: fail,
  })
}
