// ============================================================================
// APPLICATION CODE SETS — hooks
// ============================================================================
// Management hooks for the Code Sets Hub (tenant admin) and lookup hooks for
// form fields. The server scopes everything to the caller's tenant/school.
//
// Form fields never fetch individually: they read from one cached "bundle"
// of all code sets (see below), persisted for offline use.
// ============================================================================

import { useCallback, useEffect } from 'react'
import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query'
import api, { apiClient } from '@/lib/api-client'
import { useAuth } from '@/store'
import type {
  ApplicationCodeSet,
  CodeSetBundle,
  CodeSetCategory,
  CodeSetImportResult,
  CodeSetLookup,
  CodeSetStatus,
  CreateCodeSetInput,
  CreateCodeValueInput,
  SeedDefaultsResult,
  UpdateCodeSetInput,
  UpdateCodeValueInput,
} from '@/types'

const BASE = '/application-code-sets'

export const codeSetKeys = {
  all: ['application-code-sets'] as const,
  list: (filters: CodeSetListFilters) => [...codeSetKeys.all, 'list', filters] as const,
  detail: (id: string) => [...codeSetKeys.all, 'detail', id] as const,
  bundle: (userKey: string, schoolId?: string | null) =>
    [...codeSetKeys.all, 'bundle', userKey, schoolId ?? null] as const,
}

export interface CodeSetListFilters {
  status?: CodeSetStatus
  category?: CodeSetCategory
  q?: string
}

// ----------------------------------------------------------------------------
// The bundle: ONE request for every code set the user can see
// ----------------------------------------------------------------------------
// A form with 10 code set fields must not make 10 requests. Instead:
//
//   1. The app loads the whole bundle once (GET /bundle) and every field reads
//      from that single cached query (React Query dedupes concurrent users).
//   2. The bundle is persisted in localStorage, so it's available instantly on
//      the next visit and offline on campus nodes.
//   3. Revalidation sends `If-None-Match: <version>`; when nothing changed the
//      server replies 304 with no body after reading only the code set rows.
//
// Result: ~1 small request per session (plus cheap 304 checks), regardless of
// how many fields or forms use code sets.
// ----------------------------------------------------------------------------

const bundleStorageKey = (userKey: string, schoolId?: string | null) =>
  `codeset-bundle:v1:${userKey}:${schoolId ?? '-'}`

function readBundle(key: string): CodeSetBundle | undefined {
  try {
    const raw = localStorage.getItem(key)
    return raw ? (JSON.parse(raw) as CodeSetBundle) : undefined
  } catch {
    return undefined
  }
}

function writeBundle(key: string, bundle: CodeSetBundle) {
  try {
    localStorage.setItem(key, JSON.stringify(bundle))
  } catch {
    // Storage full or blocked: the in-memory query cache still works
  }
}

/** Per signed-in user, so two tenants on one device never share options. */
function useCacheUserKey() {
  const { user } = useAuth()
  return user ? `${user.tenantId ?? 'no-tenant'}:${user.id}` : 'anonymous'
}

function bundleQueryOptions(userKey: string, schoolId: string | null | undefined, queryClient: QueryClient) {
  const storageKey = bundleStorageKey(userKey, schoolId)
  const queryKey = codeSetKeys.bundle(userKey, schoolId)
  return {
    queryKey,
    queryFn: async (): Promise<CodeSetBundle> => {
      const cached = queryClient.getQueryData<CodeSetBundle>(queryKey) ?? readBundle(storageKey)
      const res = await apiClient.get<CodeSetBundle>(`${BASE}/bundle`, {
        params: { schoolId: schoolId ?? undefined },
        headers: cached ? { 'If-None-Match': `"${cached.version}"` } : undefined,
        validateStatus: (status) => status === 200 || status === 304,
      })
      if (res.status === 304 && cached) return cached
      writeBundle(storageKey, res.data)
      return res.data
    },
    initialData: () => readBundle(storageKey),
    // Treat stored data as stale so it's revalidated (cheaply) once online
    initialDataUpdatedAt: 0,
    staleTime: 5 * 60 * 1000,
    gcTime: Infinity,
    refetchOnWindowFocus: true,
    retry: 1,
  }
}

/** The whole bundle. Most code should use `useCodeSetOptions` instead. */
export function useCodeSetBundle<T = CodeSetBundle>(
  opts: { schoolId?: string | null; select?: (b: CodeSetBundle) => T; enabled?: boolean } = {}
) {
  const userKey = useCacheUserKey()
  const queryClient = useQueryClient()
  return useQuery({
    ...bundleQueryOptions(userKey, opts.schoolId, queryClient),
    select: opts.select,
    enabled: opts.enabled ?? true,
  })
}

/** Warm the bundle right after sign-in so forms open with options ready. */
export function usePrefetchCodeSetBundle() {
  const userKey = useCacheUserKey()
  const queryClient = useQueryClient()
  useEffect(() => {
    if (userKey === 'anonymous') return
    queryClient.prefetchQuery(bundleQueryOptions(userKey, null, queryClient))
  }, [userKey, queryClient])
}

// ----------------------------------------------------------------------------
// Field-level helpers (all read from the single bundle — no extra requests)
// ----------------------------------------------------------------------------

export interface CodeSetOptionsResult {
  data: CodeSetLookup | undefined
  isLoading: boolean
  isError: boolean
  /** Bundle loaded but this code set isn't published for the tenant. */
  isMissing: boolean
}

/**
 * Options for one form field, e.g. `useCodeSetOptions('BLOOD_GROUP')`.
 * Retired values are dropped unless `includeRetired` (for showing existing records).
 */
export function useCodeSetOptions(
  code: string,
  opts: { schoolId?: string | null; includeRetired?: boolean; enabled?: boolean } = {}
): CodeSetOptionsResult {
  const includeRetired = !!opts.includeRetired
  const select = useCallback(
    (b: CodeSetBundle): CodeSetLookup | null => {
      const set = b.codeSets[code]
      if (!set) return null
      return includeRetired ? set : { ...set, options: set.options.filter((o) => o.active) }
    },
    [code, includeRetired]
  )
  const q = useCodeSetBundle({ schoolId: opts.schoolId, select, enabled: opts.enabled })
  return {
    data: q.data ?? undefined,
    isLoading: q.isLoading,
    isError: q.isError && !q.data,
    isMissing: q.isSuccess && q.data === null,
  }
}

/** Several code sets at once, e.g. for a whole form. Still the same single request. */
export function useCodeSetOptionsMany(codes: string[], opts: { schoolId?: string | null } = {}) {
  const key = codes.join(',')
  const select = useCallback(
    (b: CodeSetBundle) => {
      const out: Record<string, CodeSetLookup> = {}
      for (const c of key.split(',')) {
        const set = b.codeSets[c]
        if (set) out[c] = { ...set, options: set.options.filter((o) => o.active) }
      }
      return out
    },
    [key]
  )
  return useCodeSetBundle({ schoolId: opts.schoolId, select })
}

// ----------------------------------------------------------------------------
// Management (Code Sets Hub)
// ----------------------------------------------------------------------------

export function useApplicationCodeSets(filters: CodeSetListFilters = {}) {
  return useQuery({
    queryKey: codeSetKeys.list(filters),
    queryFn: async () => {
      const res = await api.get<ApplicationCodeSet[]>(BASE, { params: filters })
      return res.data
    },
    staleTime: 30 * 1000,
  })
}

export function useApplicationCodeSet(id: string | null) {
  return useQuery({
    queryKey: codeSetKeys.detail(id ?? ''),
    queryFn: async () => {
      const res = await api.get<ApplicationCodeSet>(`${BASE}/${id}`)
      return res.data
    },
    enabled: !!id,
    staleTime: 10 * 1000,
  })
}

/**
 * Every mutation returns the updated code set: put it straight into the detail
 * cache and refresh lists + lookups (labels/options may have changed).
 */
function useCodeSetMutation<TVars>(fn: (vars: TVars) => Promise<ApplicationCodeSet>) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: fn,
    onSuccess: (set) => {
      queryClient.setQueryData(codeSetKeys.detail(set.id), set)
      queryClient.invalidateQueries({ queryKey: [...codeSetKeys.all, 'list'] })
      // One cheap revalidation of the bundle refreshes every form field
      queryClient.invalidateQueries({ queryKey: [...codeSetKeys.all, 'bundle'] })
    },
  })
}

const post = async (url: string, body?: unknown) => (await api.post<ApplicationCodeSet>(url, body)).data
const put = async (url: string, body?: unknown) => (await api.put<ApplicationCodeSet>(url, body)).data

export const useCreateApplicationCodeSet = () =>
  useCodeSetMutation((input: CreateCodeSetInput) => post(BASE, input))

export const useUpdateApplicationCodeSet = () =>
  useCodeSetMutation(({ id, input }: { id: string; input: UpdateCodeSetInput }) => put(`${BASE}/${id}`, input))

export const usePublishCodeSet = () => useCodeSetMutation((id: string) => post(`${BASE}/${id}/publish`))
export const useArchiveCodeSet = () => useCodeSetMutation((id: string) => post(`${BASE}/${id}/archive`))
export const useRestoreCodeSet = () => useCodeSetMutation((id: string) => post(`${BASE}/${id}/restore`))

export const useDuplicateCodeSet = () =>
  useCodeSetMutation(({ id, name, code }: { id: string; name: string; code?: string }) =>
    post(`${BASE}/${id}/duplicate`, { name, code: code || undefined })
  )

export function useDeleteCodeSet() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => {
      await api.delete(`${BASE}/${id}`)
      return id
    },
    onSuccess: (id) => {
      queryClient.removeQueries({ queryKey: codeSetKeys.detail(id) })
      queryClient.invalidateQueries({ queryKey: [...codeSetKeys.all, 'list'] })
    },
  })
}

export const useAddCodeValue = () =>
  useCodeSetMutation(({ setId, input }: { setId: string; input: CreateCodeValueInput }) =>
    post(`${BASE}/${setId}/values`, input)
  )

export const useBulkAddCodeValues = () =>
  useCodeSetMutation(({ setId, values }: { setId: string; values: CreateCodeValueInput[] }) =>
    post(`${BASE}/${setId}/values/bulk`, { values })
  )

export const useAddSchoolCodeValue = () =>
  useCodeSetMutation(({ setId, input }: { setId: string; input: CreateCodeValueInput }) =>
    post(`${BASE}/${setId}/school-values`, input)
  )

export const useUpdateCodeValue = () =>
  useCodeSetMutation(
    ({ setId, valueId, input }: { setId: string; valueId: string; input: UpdateCodeValueInput }) =>
      put(`${BASE}/${setId}/values/${valueId}`, input)
  )

export const useRetireCodeValue = () =>
  useCodeSetMutation(({ setId, valueId }: { setId: string; valueId: string }) =>
    post(`${BASE}/${setId}/values/${valueId}/retire`)
  )

export const useRestoreCodeValue = () =>
  useCodeSetMutation(({ setId, valueId }: { setId: string; valueId: string }) =>
    post(`${BASE}/${setId}/values/${valueId}/restore`)
  )

export const useDeleteCodeValue = () =>
  useCodeSetMutation(async ({ setId, valueId }: { setId: string; valueId: string }) =>
    (await api.delete<ApplicationCodeSet>(`${BASE}/${setId}/values/${valueId}`)).data
  )

export const useReorderCodeValues = () =>
  useCodeSetMutation(({ setId, valueIds }: { setId: string; valueIds: string[] }) =>
    put(`${BASE}/${setId}/values/order`, { valueIds })
  )

export function useSeedDefaultCodeSets() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async () => (await api.post<SeedDefaultsResult>(`${BASE}/seed-defaults`)).data,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: codeSetKeys.all }),
  })
}

// ----------------------------------------------------------------------------
// Excel import / export
// ----------------------------------------------------------------------------

/**
 * Upload an Excel file of code sets. `dryRun: true` previews the outcome without
 * saving. Re-uploading the same file is safe: existing sets/values are skipped.
 */
export function useImportCodeSets() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ file, publish, dryRun }: { file: File; publish: boolean; dryRun: boolean }) => {
      const form = new FormData()
      form.append('file', file)
      const res = await apiClient.post<CodeSetImportResult>(`${BASE}/import`, form, {
        params: { publish, dryRun },
        headers: { 'Content-Type': 'multipart/form-data' },
        timeout: 120_000,
      })
      return res.data
    },
    onSuccess: (result) => {
      if (!result.dryRun) queryClient.invalidateQueries({ queryKey: codeSetKeys.all })
    },
  })
}

/** Downloads the import template or an export of the tenant's current code sets. */
export async function downloadCodeSetWorkbook(kind: 'template' | 'export', opts: { includeArchived?: boolean } = {}) {
  const url = kind === 'template' ? `${BASE}/import/template` : `${BASE}/export`
  const res = await apiClient.get<Blob>(url, {
    responseType: 'blob',
    params: kind === 'export' ? { includeArchived: opts.includeArchived || undefined } : undefined,
  })
  const date = new Date().toISOString().slice(0, 10)
  const filename = kind === 'template' ? 'code-sets-template.xlsx' : `code-sets-${date}.xlsx`
  const href = URL.createObjectURL(res.data)
  const a = document.createElement('a')
  a.href = href
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(href), 1000)
}

// ----------------------------------------------------------------------------
// Code preview (mirrors backend CodeGenerator; the server stays authoritative)
// ----------------------------------------------------------------------------

export const CODE_PATTERN = /^[A-Z][A-Z0-9_]{0,39}$/

export function previewCode(label: string): string {
  let s = label.trim().normalize('NFKD').replace(/\p{M}+/gu, '')
  s = s.replace(/([A-Za-z0-9])\s*[-−–]\s*$/, '$1_NEG')
  s = s.replace(/&/g, ' AND ').replace(/\+/g, '_POS ')
  s = s.toUpperCase().replace(/[^A-Z0-9]+/g, '_').replace(/^_+|_+$/g, '')
  if (!s) return ''
  if (/^\d/.test(s)) s = `N_${s}`
  return s.slice(0, 40).replace(/_+$/, '')
}
