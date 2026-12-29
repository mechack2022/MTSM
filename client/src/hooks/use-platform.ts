import { useQuery } from '@tanstack/react-query'
import api from '@/lib/api-client'
import type { ActivityFilters, ActivityPage, ActivityQuery, PlatformCharts, PlatformOverview } from '@/lib/platform/types'

const LIVE = 60_000

export function usePlatformOverview() {
  return useQuery({
    queryKey: ['platform', 'overview'],
    queryFn: async () => (await api.get<PlatformOverview>('/platform/overview')).data!,
    refetchInterval: LIVE,
    retry: false,
  })
}

export function usePlatformCharts() {
  return useQuery({
    queryKey: ['platform', 'charts'],
    queryFn: async () => (await api.get<PlatformCharts>('/platform/charts')).data!,
    refetchInterval: 5 * LIVE,
    retry: false,
  })
}

export function usePlatformActivity(query: ActivityQuery) {
  return useQuery({
    queryKey: ['platform', 'activity', query],
    queryFn: async () => (await api.get<ActivityPage>('/platform/activity', { params: query })).data!,
    placeholderData: (prev) => prev,
    refetchInterval: LIVE,
    retry: false,
  })
}

export function useActivityFilters() {
  return useQuery({
    queryKey: ['platform', 'activity-filters'],
    queryFn: async () => (await api.get<ActivityFilters>('/platform/activity/filters')).data!,
    staleTime: 5 * LIVE,
    retry: false,
  })
}
