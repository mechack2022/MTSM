import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import api from '@/lib/api-client'
import type { EarlierNote, MyNotes, Note, NoteRequest, ReviewWeek, Scheme, SchemeOverview, Section, Settings, DueRule } from '@/lib/lessonnote/types'

const fail = (error: any) => toast.error(error?.message || 'That did not work. Try again.')
const B = '/lesson-notes'

export function useLessonNoteSettings() {
  return useQuery({ queryKey: ['lesson-notes', 'settings'], queryFn: async () => (await api.get<Settings>(`${B}/settings`)).data!, retry: false })
}

export function useSaveLessonNoteSettings() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (body: { sections: Section[]; dueRule: DueRule }) => (await api.put<Settings>(`${B}/settings`, body)).data!,
    onSuccess: (data) => { qc.setQueryData(['lesson-notes', 'settings'], data); qc.invalidateQueries({ queryKey: ['lesson-notes'], predicate: (q) => q.queryKey[1] !== 'settings' }) },
    onError: fail,
  })
}

export function useSchemeOverview(termId: string | null) {
  return useQuery({
    queryKey: ['lesson-notes', 'schemes', termId ?? 'default'],
    queryFn: async () => (await api.get<SchemeOverview>(`${B}/schemes`, { params: termId ? { termId } : {} })).data!,
    placeholderData: (prev) => prev,
    retry: false,
  })
}

const schemeUrl = (t: string, c: string, s: string) => `${B}/schemes/terms/${t}/levels/${c}/subjects/${s}`

export function useScheme(termId: string, className: string, subjectId: string) {
  return useQuery({ queryKey: ['lesson-notes', 'scheme', termId, className, subjectId], queryFn: async () => (await api.get<Scheme>(schemeUrl(termId, className, subjectId))).data!, retry: false })
}

export function useSchemeAction() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (a: { termId: string; className: string; subjectId: string } & (
      { kind: 'save'; weeks: { week: number; topic: string; details: string | null }[] } | { kind: 'confirm'; weeks?: number[] } | { kind: 'copy'; fromTermId: string })) => {
      const url = schemeUrl(a.termId, a.className, a.subjectId)
      if (a.kind === 'save') return (await api.put<Scheme>(url, { weeks: a.weeks })).data!
      if (a.kind === 'confirm') return (await api.post<Scheme>(`${url}/confirm`, { weeks: a.weeks ?? [] })).data!
      return (await api.post<Scheme>(`${url}/copy`, undefined, { params: { fromTermId: a.fromTermId } })).data!
    },
    onSuccess: (data) => {
      qc.setQueryData(['lesson-notes', 'scheme', data.term.id, data.className, data.subjectId], data)
      qc.invalidateQueries({ queryKey: ['lesson-notes'], predicate: (q) => q.queryKey[1] !== 'scheme' })
    },
    onError: fail,
  })
}

export function useMyNotes(termId: string | null) {
  return useQuery({
    queryKey: ['lesson-notes', 'mine', termId ?? 'default'],
    queryFn: async () => (await api.get<MyNotes>(`${B}/mine`, { params: termId ? { termId } : {} })).data!,
    placeholderData: (prev) => prev,
    retry: false,
  })
}

const noteUrl = (t: string, c: string, s: string, w: number) => `${B}/mine/terms/${t}/levels/${c}/subjects/${s}/weeks/${w}`

export function useMyNote(termId: string, className: string, subjectId: string, week: number) {
  return useQuery({ queryKey: ['lesson-notes', 'note', termId, className, subjectId, week], queryFn: async () => (await api.get<Note>(noteUrl(termId, className, subjectId, week))).data!, retry: false })
}

export function useNoteById(id: string) {
  return useQuery({ queryKey: ['lesson-notes', 'by-id', id], queryFn: async () => (await api.get<Note>(`${B}/${id}`)).data!, retry: false })
}

export function useEarlierNotes(subjectId: string | null) {
  return useQuery({
    queryKey: ['lesson-notes', 'earlier', subjectId],
    queryFn: async () => (await api.get<EarlierNote[]>(`${B}/mine/earlier`, { params: { subjectId } })).data!,
    enabled: !!subjectId,
    retry: false,
  })
}

/** Loads an earlier note, to copy its content. */
export async function fetchNote(id: string) {
  return (await api.get<Note>(`${B}/${id}`)).data!
}

export function useNoteAction() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (a: { termId: string; className: string; subjectId: string; week: number } & (
      { kind: 'save' | 'submit'; body: NoteRequest } | { kind: 'withdraw' })) => {
      const url = noteUrl(a.termId, a.className, a.subjectId, a.week)
      if (a.kind === 'save') return (await api.put<Note>(url, a.body)).data!
      if (a.kind === 'submit') return (await api.post<Note>(`${url}/submit`, a.body)).data!
      return (await api.post<Note>(`${url}/withdraw`)).data!
    },
    onSuccess: (data) => {
      qc.setQueryData(['lesson-notes', 'note', data.term.id, data.className, data.subjectId, data.week], data)
      qc.invalidateQueries({ queryKey: ['lesson-notes'], predicate: (q) => q.queryKey[1] !== 'note' })
    },
    onError: fail,
  })
}

/** One teacher's term so far: notes expected up to this week, and how many came in. */
export function useTeacherNotes(staffId: string) {
  return useQuery({
    queryKey: ['lesson-notes', 'staff-term', staffId],
    queryFn: async () => (await api.get<{ term: string; session: string; expected: number; in: number }>(`${B}/staff/${staffId}/term`)).data!,
    retry: false,
  })
}

export function useReviewWeek(termId: string | null, week: number | null) {
  return useQuery({
    queryKey: ['lesson-notes', 'review', termId ?? 'default', week ?? 'current'],
    queryFn: async () => (await api.get<ReviewWeek>(`${B}/review`, { params: { ...(termId ? { termId } : {}), ...(week ? { week } : {}) } })).data!,
    placeholderData: (prev) => prev,
    retry: false,
  })
}

export function useReviewAction() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (a: { id: string; kind: 'approve' | 'return'; comment: string | null }) =>
      (await api.post<Note>(`${B}/${a.id}/${a.kind}`, { comment: a.comment })).data!,
    onSuccess: (data) => {
      if (data.id) qc.setQueryData(['lesson-notes', 'by-id', data.id], data)
      qc.invalidateQueries({ queryKey: ['lesson-notes'], predicate: (q) => q.queryKey[1] !== 'by-id' })
    },
    onError: fail,
  })
}
