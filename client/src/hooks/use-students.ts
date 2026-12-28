import { useEffect, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import api from '@/lib/api-client'
import type {
  EnrollGuardianDetails,
  EnrollStudentRequest,
  GuardianContactRequest,
  Student,
  StudentGuardianSummary,
  StudentHistoryEntry,
  UpdateStudentRequest,
} from '@/types/student'

export const studentKeys = {
  all: ['students'] as const,
  list: (includeArchived = false) => ['students', 'list', { includeArchived }] as const,
  detail: (id: string) => ['students', 'detail', id] as const,
  history: (id: string) => ['students', 'history', id] as const,
  guardians: (id: string) => ['students', 'guardians', id] as const,
}

export function useStudents(opts: { includeArchived?: boolean } = {}) {
  const includeArchived = !!opts.includeArchived
  return useQuery({
    queryKey: studentKeys.list(includeArchived),
    queryFn: async () =>
      (await api.get<Student[]>('/students', { params: includeArchived ? { includeArchived: true } : undefined })).data!,
    staleTime: 2 * 60 * 1000,
  })
}

export function useStudent(id: string | undefined) {
  return useQuery({
    queryKey: studentKeys.detail(id ?? ''),
    queryFn: async () => (await api.get<Student>(`/students/${id}`)).data!,
    enabled: !!id,
  })
}

export function useStudentHistory(id: string | undefined) {
  return useQuery({
    queryKey: studentKeys.history(id ?? ''),
    queryFn: async () => (await api.get<StudentHistoryEntry[]>(`/students/${id}/history`)).data!,
    enabled: !!id,
  })
}

/** Current guardians first, then removed ones (unlinkedAt set). */
export function useStudentGuardians(id: string | undefined) {
  return useQuery({
    queryKey: studentKeys.guardians(id ?? ''),
    queryFn: async () => (await api.get<StudentGuardianSummary[]>(`/students/${id}/guardians`)).data!,
    enabled: !!id,
  })
}

/** Every learner mutation refreshes lists, the profile, history, guardians and arm seat counts. */
function useStudentMutation<TVars, TResult>(fn: (vars: TVars) => Promise<TResult>) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: fn,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: studentKeys.all })
      queryClient.invalidateQueries({ queryKey: ['class-arms'] })
    },
  })
}

/** Enrolls a learner; the server creates (or links) the guardian's login account. */
export const useEnrollStudent = () =>
  useStudentMutation(async (input: EnrollStudentRequest) => (await api.post<Student>('/students', input)).data!)

export const useUpdateStudent = (id: string) =>
  useStudentMutation(async (input: UpdateStudentRequest) => (await api.put<Student>(`/students/${id}`, input)).data!)

export const useChangeStudentArm = (id: string) =>
  useStudentMutation(
    async (input: { classArmId: string; reason?: string }) => (await api.post<Student>(`/students/${id}/class-arm`, input)).data!
  )

export const useArchiveStudent = (id: string) =>
  useStudentMutation(
    async (input: { reason: string; note?: string }) => (await api.post<Student>(`/students/${id}/archive`, input)).data!
  )

export const useRestoreStudent = (id: string) =>
  useStudentMutation(
    async (input: { classArmId?: string; note?: string }) => (await api.post<Student>(`/students/${id}/restore`, input)).data!
  )

export const useDeleteStudent = (id: string) =>
  useStudentMutation(async (input: { reason: string }) => {
    await api.delete(`/students/${id}`, { data: input })
  })

// ---- Guardians

export const useAddGuardian = (id: string) =>
  useStudentMutation(
    async (input: { guardian: EnrollGuardianDetails; primary: boolean; reason?: string }) =>
      (await api.post<StudentGuardianSummary>(`/students/${id}/guardians`, input)).data!
  )

export const useReplaceGuardian = (id: string) =>
  useStudentMutation(
    async ({ linkId, ...input }: { linkId: string; guardian: EnrollGuardianDetails; reason: string; notifyRemovedGuardian: boolean }) =>
      (await api.post<StudentGuardianSummary>(`/students/${id}/guardians/${linkId}/replace`, input)).data!
  )

export const useRemoveGuardian = (id: string) =>
  useStudentMutation(async ({ linkId, ...input }: { linkId: string; reason: string; notifyRemovedGuardian: boolean }) => {
    await api.delete(`/students/${id}/guardians/${linkId}`, { data: input })
  })

export const useMakePrimaryGuardian = (id: string) =>
  useStudentMutation(async (linkId: string) => {
    await api.post(`/students/${id}/guardians/${linkId}/primary`)
  })

export const useUpdateGuardianRelationship = (id: string) =>
  useStudentMutation(
    async ({ linkId, relationship }: { linkId: string; relationship: string }) =>
      (await api.put<StudentGuardianSummary>(`/students/${id}/guardians/${linkId}`, { relationship })).data!
  )

export const useUpdateGuardianContact = (id: string) =>
  useStudentMutation(
    async ({ linkId, ...input }: GuardianContactRequest & { linkId: string }) =>
      (await api.put<StudentGuardianSummary>(`/students/${id}/guardians/${linkId}/contact`, input)).data!
  )

// ---- Same child already in the school? (enrolment form)

export interface PossibleMatch {
  id: string
  name: string
  admissionNumber: string
  status: string
  className: string | null
  dateOfBirth: string | null
  archivedAt: string | null
  reason: 'Same admission number' | 'Same name and date of birth'
}

/** Learners of this school who may be the one being enrolled. Waits for typing to stop (600 ms). */
export function usePossibleMatches(q: { firstName: string; lastName: string; dateOfBirth: string; admissionNumber: string }) {
  const key = JSON.stringify({
    firstName: q.firstName.trim(),
    lastName: q.lastName.trim(),
    dateOfBirth: q.dateOfBirth,
    admissionNumber: q.admissionNumber.trim(),
  })
  const [settled, setSettled] = useState(key)
  useEffect(() => {
    const t = setTimeout(() => setSettled(key), 600)
    return () => clearTimeout(t)
  }, [key])
  const p = JSON.parse(settled) as typeof q
  const ready = (!!p.firstName && !!p.lastName && !!p.dateOfBirth) || !!p.admissionNumber
  const query = useQuery({
    queryKey: [...studentKeys.all, 'possible-matches', settled],
    queryFn: async () =>
      (
        await api.get<PossibleMatch[]>('/students/possible-matches', {
          params: {
            firstName: p.firstName || undefined,
            lastName: p.lastName || undefined,
            dateOfBirth: p.dateOfBirth || undefined,
            admissionNumber: p.admissionNumber || undefined,
          },
        })
      ).data ?? [],
    enabled: ready,
    staleTime: 30 * 1000,
  })
  return { matches: ready ? (query.data ?? []) : [], checking: settled !== key || query.isFetching }
}

// ---- Parents' reports that a learner has left

export interface LeavingNotice {
  id: string
  studentId: string
  learnerName: string
  admissionNumber: string
  className: string | null
  reportedBy: string | null
  note: string | null
  reportedAt: string
}

export function useLeavingNotices() {
  return useQuery({
    queryKey: [...studentKeys.all, 'leaving-notices'],
    queryFn: async () => (await api.get<LeavingNotice[]>('/students/leaving-notices')).data ?? [],
    staleTime: 60 * 1000,
  })
}

export const useDismissLeavingNotice = () =>
  useStudentMutation(async (input: { id: string; note: string }) => {
    await api.post(`/students/leaving-notices/${input.id}/dismiss`, { note: input.note })
  })

// ---- Learner import and held-back guardian logins

export interface StudentImportRow {
  line: number
  name: string
  className: string | null
  admissionNumber: string | null
  guardianEmail: string | null
  /** READY / ERROR on a check; ADDED / FAILED / ERROR after an import */
  status: 'READY' | 'ERROR' | 'ADDED' | 'FAILED'
  problems: string[]
  /** Added, but something beside it failed (e.g. the second guardian) */
  warnings: string[]
}

export interface StudentImportResult {
  imported: boolean
  /** The session and term the learners join */
  session: string
  term: string
  total: number
  ready: number
  added: number
  failed: number
  guardianLoginsSent: boolean
  rows: StudentImportRow[]
}

/** check: true reads and checks the file, saving nothing; false enrols the good rows. */
export function useImportStudents() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ file, check, sendGuardianLogins }: { file: File; check: boolean; sendGuardianLogins: boolean }) => {
      const form = new FormData()
      form.append('file', file)
      const res = await api.post<StudentImportResult>('/students/import', form, {
        params: { check, sendGuardianLogins },
        headers: { 'Content-Type': 'multipart/form-data' },
        // Each learner may make a guardian login: a large file takes a few minutes
        timeout: 15 * 60 * 1000,
      })
      return res.data
    },
    onSuccess: (r) => {
      if (r.imported) {
        queryClient.invalidateQueries({ queryKey: studentKeys.all })
        queryClient.invalidateQueries({ queryKey: ['class-arms'] })
      }
    },
  })
}

export interface GuardianLoginsSent {
  sent: number
  /** Parents of these learners whose login had already been sent */
  alreadyHad: number
  failed: string[]
}

/** Emails the held-back logins of these learners' guardians (one email per parent). */
export function useSendGuardianLogins() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (studentIds: string[]) =>
      (await api.post<GuardianLoginsSent>('/students/guardian-logins/send', { studentIds }, { timeout: 10 * 60 * 1000 })).data,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: studentKeys.all }),
  })
}

/** An existing learner's "in class since": registers and figures count from that day. */
export const useChangeClassStart = (id: string) =>
  useStudentMutation(async (input: { date: string; reason?: string }) => (await api.put<Student>(`/students/${id}/class-start`, input)).data)
