// ============================================================================
// SCHOOL HOOKS - React Query Hooks for School API
// ============================================================================

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import api from '@/lib/api-client'
import { queryKeys } from '@/lib/query-client'
import type { School, CreateSchoolRequest, UpdateSchoolRequest } from '@/types/school'
import { useCurrentContext } from '@/store'

// ============================================================================
// QUERY HOOKS
// ============================================================================

export function useSchools() {
  return useQuery({
    queryKey: queryKeys.schools.all,
    queryFn: async () => {
      const response = await api.get<School[]>('/schools')
      return response.data!
    },
    staleTime: 15 * 60 * 1000, // 15 minutes (schools don't change often)
    gcTime: 30 * 60 * 1000, // 30 minutes
  })
}

export function useSchool(schoolId: string | null) {
  return useQuery({
    queryKey: queryKeys.schools.detail(schoolId!),
    queryFn: async () => {
      const response = await api.get<School>(`/schools/${schoolId}`)
      return response.data!
    },
    enabled: !!schoolId,
    staleTime: 15 * 60 * 1000, // 15 minutes
  })
}

/**
 * Hook to get the current school admin's school from context
 * For school admins, this returns their assigned school
 */
export function useCurrentSchool() {
  const { selectedSchool } = useCurrentContext()

  return useQuery({
    queryKey: queryKeys.schools.detail(selectedSchool?.id!),
    queryFn: async () => {
      const response = await api.get<School>(`/schools/${selectedSchool?.id}`)
      return response.data!
    },
    enabled: !!selectedSchool?.id,
    staleTime: 15 * 60 * 1000, // 15 minutes
    // Show the store's copy while loading, but always fetch the full record:
    // the store's School has no topology / educational tiers.
    placeholderData: (selectedSchool as unknown as School | null) ?? undefined,
  })
}

// ============================================================================
// MUTATION HOOKS
// ============================================================================

export function useCreateSchool() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (data: CreateSchoolRequest & { tenantId?: string }) => {
      const { tenantId, ...schoolData } = data
      const params = tenantId ? { tenantId } : {}
      const response = await api.post<School>('/schools', schoolData, { params })
      return response.data!
    },

    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.schools.all })
      queryClient.invalidateQueries({ queryKey: ['tenant', 'dashboard'] })
      toast.success(`School "${data.name}" created successfully!`)
    },

    onError: (error: any) => {
      toast.error(error?.message || 'Failed to create school')
    },
  })
}

export function useUpdateSchool() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({
      id,
      data,
    }: {
      id: string
      data: UpdateSchoolRequest
    }) => {
      const response = await api.put<School>(`/schools/${id}`, data)
      return response.data!
    },

    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.schools.all })
      queryClient.invalidateQueries({ queryKey: ['tenant', 'dashboard'] })
      queryClient.invalidateQueries({ queryKey: queryKeys.schools.detail(data.id) })
      toast.success(`School "${data.name}" updated successfully!`)
    },

    onError: (error: any) => {
      toast.error(error?.message || 'Failed to update school')
    },
  })
}

export function useActivateSchool() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (id: string) => {
      const response = await api.post<School>(`/schools/${id}/activate`)
      return response.data!
    },

    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.schools.all })
      queryClient.invalidateQueries({ queryKey: ['tenant', 'dashboard'] })
      queryClient.invalidateQueries({ queryKey: queryKeys.schools.detail(data.id) })
      toast.success(`School "${data.name}" activated successfully!`)
    },

    onError: (error: any) => {
      toast.error(error?.message || 'Failed to activate school')
    },
  })
}

export function useDeactivateSchool() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (id: string) => {
      const response = await api.post<School>(`/schools/${id}/deactivate`)
      return response.data!
    },

    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.schools.all })
      queryClient.invalidateQueries({ queryKey: ['tenant', 'dashboard'] })
      queryClient.invalidateQueries({ queryKey: queryKeys.schools.detail(data.id) })
      toast.success(`School "${data.name}" deactivated successfully!`)
    },

    onError: (error: any) => {
      toast.error(error?.message || 'Failed to deactivate school')
    },
  })
}

// ============================================================================
// STATISTICS HOOKS
// ============================================================================

export function useSchoolStats() {
  const activeSchoolsQuery = useQuery({
    queryKey: ['schools', 'stats', 'active-count'],
    queryFn: async () => {
      const response = await api.get<number>('/schools/stats/active-count')
      return response.data!
    },
    staleTime: 5 * 60 * 1000, // 5 minutes
  })

  const totalStudentsQuery = useQuery({
    queryKey: ['schools', 'stats', 'total-students'],
    queryFn: async () => {
      const response = await api.get<number>('/schools/stats/total-students')
      return response.data!
    },
    staleTime: 5 * 60 * 1000, // 5 minutes
  })

  const totalTeachersQuery = useQuery({
    queryKey: ['schools', 'stats', 'total-teachers'],
    queryFn: async () => {
      const response = await api.get<number>('/schools/stats/total-teachers')
      return response.data!
    },
    staleTime: 5 * 60 * 1000, // 5 minutes
  })

  return {
    activeSchoolCount: activeSchoolsQuery.data ?? 0,
    totalStudents: totalStudentsQuery.data ?? 0,
    totalTeachers: totalTeachersQuery.data ?? 0,
    isLoading: activeSchoolsQuery.isLoading || totalStudentsQuery.isLoading || totalTeachersQuery.isLoading,
    isError: activeSchoolsQuery.isError || totalStudentsQuery.isError || totalTeachersQuery.isError,
  }
}

/**
 * The tiers the current school offers (its topology), e.g. only Junior and Senior Secondary.
 * Use it wherever a school screen lists tiers. `pick(all)` keeps `all`'s order. Until the school
 * has loaded (or if it has no tiers recorded) every tier is kept; the server refuses the rest.
 */
export function useSchoolTiers() {
  const { data: school } = useCurrentSchool()
  const tiers = ((school as { educationalTiers?: string[] } | undefined)?.educationalTiers ?? []) as string[]
  const known = tiers.length > 0
  return {
    known,
    schoolName: school?.name,
    offers: (tier: string) => !known || tiers.includes(tier),
    pick: <T extends string>(all: readonly T[]): T[] => (known ? all.filter((t) => tiers.includes(t)) : [...all]),
  }
}
