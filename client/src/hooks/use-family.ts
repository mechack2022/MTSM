// ============================================================================
// PARENT & GUARDIAN - DATA HOOKS
// ============================================================================
// /api/v1/family: the signed-in guardian's own children only.
// ============================================================================

import { useSyncExternalStore } from 'react'
import { useQuery } from '@tanstack/react-query'
import api from '@/lib/api-client'
import type { ChildProfile, FamilyChild } from '@/lib/family/types'

export const familyKeys = {
  children: ['family', 'children'] as const,
  profile: (id: string) => ['family', 'child', id] as const,
}

const get = async <T,>(url: string) => (await api.get<T>(url)).data as T

export const useFamilyChildren = () =>
  useQuery({ queryKey: familyKeys.children, queryFn: () => get<FamilyChild[]>('/family/children'), staleTime: 60_000 })

export const useChildProfile = (id: string | null | undefined) =>
  useQuery({ queryKey: familyKeys.profile(id ?? ''), queryFn: () => get<ChildProfile>(`/family/children/${id}`), enabled: !!id })

// ---- the chosen (real) child, remembered between visits ------------------------------------

const KEY = 'family.childId'
const listeners = new Set<() => void>()
let chosen: string | null = (typeof localStorage !== 'undefined' && localStorage.getItem(KEY)) || null

function choose(id: string) {
  chosen = id
  try { localStorage.setItem(KEY, id) } catch { /* private mode */ }
  listeners.forEach((l) => l())
}

/** The guardian's children and the one being looked at (the first, until they pick another). */
export function useChosenChild() {
  const children = useFamilyChildren()
  const id = useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l) }, () => chosen)
  const list = children.data ?? []
  const child = list.find((c) => c.id === id) ?? list[0] ?? null
  return { children, list, child, choose }
}
