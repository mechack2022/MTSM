// "Does this guardian email already have an account?" (GET /guardians/lookup).
// The server decides what a school may see: the details and children only when the parent
// already has a child in this school; otherwise just that an account exists.

import { useEffect, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import api from '@/lib/api-client'

export type GuardianLookupStatus = 'NEW' | 'HERE' | 'ELSEWHERE' | 'UNUSABLE'

export interface GuardianLookup {
  status: GuardianLookupStatus
  message: string | null
  firstName: string | null
  lastName: string | null
  phone: string | null
  relationship: string | null
  children: { name: string; className: string | null }[]
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

/** Looks the email up once the user stops typing (700 ms). `enabled` false skips it (e.g. a locked form). */
export function useGuardianLookup(email: string, enabled = true) {
  const clean = email.trim().toLowerCase()
  const [settled, setSettled] = useState(clean)
  useEffect(() => {
    const t = setTimeout(() => setSettled(clean), 700)
    return () => clearTimeout(t)
  }, [clean])
  const ready = enabled && settled === clean && EMAIL_RE.test(clean)
  const q = useQuery({
    queryKey: ['guardian-lookup', settled],
    queryFn: async () => (await api.get<GuardianLookup>('/guardians/lookup', { params: { email: settled } })).data!,
    enabled: ready,
    staleTime: 5 * 60 * 1000,
    retry: false,
  })
  return {
    result: ready ? q.data : undefined,
    checking: enabled && EMAIL_RE.test(clean) && (settled !== clean || q.isFetching),
  }
}

/** The parent's details come from their account (they keep them up to date): the school needn't type them. */
export const detailsFromAccount = (r: GuardianLookup | undefined) => r?.status === 'ELSEWHERE'
