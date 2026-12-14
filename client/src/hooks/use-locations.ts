// ============================================================================
// LOCATION HOOKS - Nigerian States and Local Government Areas
// ============================================================================

import { useQuery } from '@tanstack/react-query'
import api from '@/lib/api-client'
import type { State, LocalGovernment } from '@/types'

// ============================================================================
// QUERY HOOKS
// ============================================================================

/**
 * Fetch all Nigerian states
 */
export function useStates() {
  return useQuery({
    queryKey: ['locations', 'states'],
    queryFn: async () => {
      const response = await api.get<State[]>('/locations/states')
      return response.data!
    },
    staleTime: 60 * 60 * 1000, // 1 hour - states rarely change
    gcTime: 24 * 60 * 60 * 1000, // 24 hours
  })
}

/**
 * Fetch local governments for a specific state
 * @param stateId - The UUID of the state
 */
export function useLocalGovernments(stateId: string | null) {
  return useQuery({
    queryKey: ['locations', 'local-governments', stateId],
    queryFn: async () => {
      const response = await api.get<LocalGovernment[]>(`/locations/states/${stateId}/lgas`)
      return response.data!
    },
    enabled: !!stateId, // Only fetch when stateId is provided
    staleTime: 60 * 60 * 1000, // 1 hour
    gcTime: 24 * 60 * 60 * 1000, // 24 hours
  })
}

// ============================================================================
// REFERENCE DATA - states, LGAs and fixed platform enums in one query
// ============================================================================
// (Formerly `useCodeSets` in use-code-sets.ts. Application code sets now live
// in use-application-code-sets.ts.)

interface ReferenceItem {
  id: string
  name: string
}

export interface ReferenceData {
  states: State[]
  localGovernments: LocalGovernment[]
  topologies: ReferenceItem[]
  educationalTiers: ReferenceItem[]
}

const TOPOLOGIES: ReferenceItem[] = [
  { id: 'COMPOSITE', name: 'COMPOSITE' },
  { id: 'STANDALONE', name: 'STANDALONE' },
  { id: 'SATELLITE', name: 'SATELLITE' },
]

const EDUCATIONAL_TIERS: ReferenceItem[] = [
  { id: 'EARLY_YEARS', name: 'Early Years / Nursery (Crèche - Pre-Primary)' },
  { id: 'PRIMARY', name: 'Primary School (Basic 1 - Basic 6)' },
  { id: 'JUNIOR_SECONDARY', name: 'Junior Secondary (JSS1 - JSS3)' },
  { id: 'SENIOR_SECONDARY', name: 'Senior Secondary (SS1 - SS3)' },
]

export function useReferenceData() {
  return useQuery({
    queryKey: ['locations', 'reference-data'],
    queryFn: async () => {
      // States and LGAs in parallel (2 calls instead of one per state)
      const [statesRes, lgasRes] = await Promise.all([
        api.get<State[]>('/locations/states'),
        api.get<LocalGovernment[]>('/locations/lgas'),
      ])
      const result: ReferenceData = {
        states: statesRes.data || [],
        localGovernments: lgasRes.data || [],
        topologies: TOPOLOGIES,
        educationalTiers: EDUCATIONAL_TIERS,
      }
      return result
    },
    staleTime: 30 * 60 * 1000,
    gcTime: 60 * 60 * 1000,
  })
}
