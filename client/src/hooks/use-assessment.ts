import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import api from '@/lib/api-client'
import type { Scheme, SchemeRequest, SchoolScheme, TenantScheme } from '@/lib/assessment/types'

const fail = (error: any) => toast.error(error?.message || 'That did not work. Try again.')

export function useTenantSchemes() {
  return useQuery({
    queryKey: ['assessment-schemes', 'tenant'],
    queryFn: async () => (await api.get<TenantScheme[]>('/assessment-schemes/tenant')).data!,
  })
}

export function useSaveTenantScheme() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (a: { section: string; body: SchemeRequest }) =>
      (await api.put<TenantScheme>(`/assessment-schemes/tenant/${a.section}`, a.body)).data!,
    onSuccess: () => qc.invalidateQueries({ queryKey: ['assessment-schemes', 'tenant'] }),
    onError: fail,
  })
}

export function useSchoolSchemes() {
  return useQuery({
    queryKey: ['assessment-schemes', 'school'],
    queryFn: async () => (await api.get<SchoolScheme[]>('/assessment-schemes/school')).data!,
  })
}

export function useSchoolSchemeAction() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (a: { kind: 'save'; section: string; body: SchemeRequest } | { kind: 'use-group'; section: string }) =>
      a.kind === 'save'
        ? (await api.put<SchoolScheme>(`/assessment-schemes/school/${a.section}`, a.body)).data!
        : (await api.post<SchoolScheme>(`/assessment-schemes/school/${a.section}/use-group`)).data!,
    onSuccess: () => qc.invalidateQueries({ queryKey: ['assessment-schemes'] }),
    onError: fail,
  })
}

export function useEffectiveScheme(section: string | null) {
  return useQuery({
    queryKey: ['assessment-schemes', 'effective', section],
    queryFn: async () => (await api.get<Scheme>(`/assessment-schemes/effective/${section}`)).data!,
    enabled: !!section,
  })
}
