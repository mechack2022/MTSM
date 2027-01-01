// ============================================================================
// PARENT & GUARDIAN - DATA HOOKS
// ============================================================================
// /api/v1/family: the signed-in guardian's own children only.
// ============================================================================

import { useSyncExternalStore } from 'react'
import { useMutation, useQueries, useQuery, useQueryClient } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import api from '@/lib/api-client'
import { useAppStore } from '@/store'
import type { ChildAttendance, ChildProfile, ChildResults, ChildTimetable, EmailChoices, FamilyChild, MyAccount, TransferPack } from '@/lib/family/types'

export const familyKeys = {
  children: ['family', 'children'] as const,
  me: ['family', 'me'] as const,
  profile: (id: string) => ['family', 'child', id] as const,
  attendance: (id: string) => ['family', 'child', id, 'attendance'] as const,
  timetable: (id: string) => ['family', 'child', id, 'timetable'] as const,
  results: (id: string) => ['family', 'child', id, 'results'] as const,
}

const get = async <T,>(url: string) => (await api.get<T>(url)).data as T

export const useFamilyChildren = () =>
  useQuery({ queryKey: familyKeys.children, queryFn: () => get<FamilyChild[]>('/family/children'), staleTime: 60_000 })

export const useChildProfile = (id: string | null | undefined) =>
  useQuery({ queryKey: familyKeys.profile(id ?? ''), queryFn: () => get<ChildProfile>(`/family/children/${id}`), enabled: !!id })

export const useChildAttendance = (id: string | null | undefined) =>
  useQuery({ queryKey: familyKeys.attendance(id ?? ''), queryFn: () => get<ChildAttendance>(`/family/children/${id}/attendance`), enabled: !!id })

export const useChildTimetable = (id: string | null | undefined) =>
  useQuery({ queryKey: familyKeys.timetable(id ?? ''), queryFn: () => get<ChildTimetable>(`/family/children/${id}/timetable`), enabled: !!id })

export const useChildResults = (id: string | null | undefined) =>
  useQuery({ queryKey: familyKeys.results(id ?? ''), queryFn: () => get<ChildResults>(`/family/children/${id}/results`), enabled: !!id })

/** The signed-in guardian's own details. */
export const useMyAccount = () => useQuery({ queryKey: familyKeys.me, queryFn: () => get<MyAccount>('/family/me'), staleTime: 60_000 })

/** Saves the guardian's own name, phone and email. A new email becomes their login once they confirm it. */
export function useUpdateMyAccount() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (r: { firstName: string; lastName: string; email: string; phone: string }) => (await api.put<MyAccount>('/family/me', r)).data as MyAccount,
    onSuccess: (me) => {
      qc.setQueryData(familyKeys.me, me)
      qc.invalidateQueries({ queryKey: ['family', 'child'] })
      // The name in the top bar comes from sign-in; keep it in step until the next one
      useAppStore.setState((s) => (s.user ? { user: { ...s.user, fullName: me.fullName ?? s.user.fullName } } : {}))
    },
  })
}

export const useEmailChoices = () => useQuery({ queryKey: ['family', 'settings'], queryFn: () => get<EmailChoices>('/family/settings') })

/** The switch moves at once and goes back if it couldn't be saved. */
export function useSaveEmailChoices() {
  const qc = useQueryClient()
  const key = ['family', 'settings']
  return useMutation({
    mutationFn: async (c: EmailChoices) => (await api.put<EmailChoices>('/family/settings', c)).data!,
    onMutate: (c) => { const before = qc.getQueryData(key); qc.setQueryData(key, c); return { before } },
    onError: (_e, _c, ctx) => { qc.setQueryData(key, ctx?.before); toast.error('That choice could not be saved. Try again.') },
  })
}

/** Every child's profile at once (My Account: other guardians and home address). */
export const useChildProfiles = (ids: string[]) =>
  useQueries({ queries: ids.map((id) => ({ queryKey: familyKeys.profile(id), queryFn: () => get<ChildProfile>(`/family/children/${id}`) })) })

/** Every child's attendance, results and calendar at once (the dashboard), in the same cache as each child's own pages. */
export function useFamilyGlance(ids: string[]) {
  const attendance = useQueries({ queries: ids.map((id) => ({ queryKey: familyKeys.attendance(id), queryFn: () => get<ChildAttendance>(`/family/children/${id}/attendance`) })) })
  const results = useQueries({ queries: ids.map((id) => ({ queryKey: familyKeys.results(id), queryFn: () => get<ChildResults>(`/family/children/${id}/results`) })) })
  const calendar = useQueries({ queries: ids.map((id) => ({ queryKey: familyKeys.timetable(id), queryFn: () => get<ChildTimetable>(`/family/children/${id}/timetable`) })) })
  return { attendance, results, calendar }
}

/** Downloads one published report card (PDF). */
export function useReportCardDownload() {
  return useMutation({
    mutationFn: async (c: { childId: string; termId: string; fileName: string }) => {
      const res = await api.get<Blob>(`/family/children/${c.childId}/results/${c.termId}/report-card`, { responseType: 'blob', timeout: 180_000 } as any)
      const url = URL.createObjectURL(res.data as Blob)
      const a = document.createElement('a')
      a.href = url
      a.download = c.fileName
      a.click()
      setTimeout(() => URL.revokeObjectURL(url), 10_000)
    },
    onError: () => toast.error('The report card could not be downloaded. Try again, or ask the school.'),
  })
}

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

// ---- moving school ---------------------------------------------------------------------------

/** The child's record from this school, to hand to a new one (fetched when the parent asks). */
export const fetchTransferPack = (id: string) => get<TransferPack>(`/family/children/${id}/transfer-pack`)

/** "My child has left this school": the school is told (never where the child went). */
export function useReportLeaving() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (input: { id: string; note?: string }) =>
      (await api.post<FamilyChild>(`/family/children/${input.id}/leaving`, { note: input.note || undefined })).data!,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: familyKeys.children })
      qc.invalidateQueries({ queryKey: ['family', 'child'] })
    },
  })
}
