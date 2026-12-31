import { useMutation, useQueries, useQuery, useQueryClient } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import api from '@/lib/api-client'
import type { ClassResult, RemarkRow, ResultsOverview } from '@/lib/result/types'

const fail = (error: any) => toast.error(error?.message || 'That did not work. Try again.')

export function useResultsOverview(termId: string | null) {
  return useQuery({
    queryKey: ['results', 'overview', termId ?? 'default'],
    queryFn: async () => (await api.get<ResultsOverview>('/results', { params: termId ? { termId } : {} })).data!,
    placeholderData: (prev) => prev,
    retry: false,
  })
}

export function useClassResult(armId: string, termId: string | null) {
  return useQuery({
    queryKey: ['results', 'class', armId, termId ?? 'default'],
    queryFn: async () => (await api.get<ClassResult>(`/results/arms/${armId}`, { params: termId ? { termId } : {} })).data!,
    retry: false,
  })
}

/** Several classes' results at once, one request each, in the same cache as useClassResult. */
export function useClassResults(armIds: string[], termId: string | null, enabled = true) {
  return useQueries({
    queries: armIds.map((armId) => ({
      queryKey: ['results', 'class', armId, termId ?? 'default'],
      queryFn: async () => (await api.get<ClassResult>(`/results/arms/${armId}`, { params: termId ? { termId } : {} })).data!,
      enabled,
      staleTime: 5 * 60 * 1000,
      retry: false,
    })),
  })
}

export function useResultAction() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (a: { termId: string; armId: string } & (
      { kind: 'remarks'; rows: RemarkRow[] } | { kind: 'publish' } | { kind: 'unpublish'; reason: string })) => {
      const url = `/results/terms/${a.termId}/arms/${a.armId}`
      if (a.kind === 'remarks') return (await api.put<ClassResult>(`${url}/remarks`, { rows: a.rows })).data!
      if (a.kind === 'publish') return (await api.post<ClassResult>(`${url}/publish`)).data!
      return (await api.post<ClassResult>(`${url}/unpublish`, { reason: a.reason })).data!
    },
    onSuccess: (data) => {
      qc.setQueryData(['results', 'class', data.armId, data.term.id], data)
      qc.invalidateQueries({ queryKey: ['results'], predicate: (q) => !(q.queryKey[1] === 'class' && q.queryKey[3] === data.term.id && q.queryKey[2] === data.armId) })
      qc.invalidateQueries({ queryKey: ['score-sheets'] })
    },
    onError: fail,
  })
}

// ---------------------------------------------------------------------------- report cards

export interface LearnerDelivery {
  studentId: string
  name: string
  admissionNumber: string | null
  guardianName: string | null
  guardianEmail: string | null
  lastStatus: 'SENT' | 'FAILED' | null
  lastSentAt: string | null
  lastSentTo: string | null
  lastError: string | null
}
export interface Deliveries { published: boolean; canEmail: boolean; learners: LearnerDelivery[] }
export interface EmailResult { sent: number; failed: number; noEmail: string[]; optedOut?: string[]; failures: string[]; deliveries: Deliveries }

const cardsBase = (t: string, a: string) => `/report-cards/terms/${t}/arms/${a}`

/** Opens (or downloads) a report card PDF. The tab is opened first so pop-up blockers allow it. */
export async function openReportPdf(termId: string, armId: string, studentId?: string, download = false) {
  const win = download ? null : window.open('', '_blank')
  if (win) win.document.write('<p style="font-family:sans-serif;padding:24px;color:#475569">Making the report card…</p>')
  try {
    const res = await api.get<Blob>(`${cardsBase(termId, armId)}/pdf`, { params: { ...(studentId ? { studentId } : {}), download }, responseType: 'blob', timeout: 180_000 } as any)
    const url = URL.createObjectURL(res.data as Blob)
    if (download) {
      const a = document.createElement('a')
      a.href = url
      a.download = studentId ? 'report-card.pdf' : 'report-cards.pdf'
      a.click()
      setTimeout(() => URL.revokeObjectURL(url), 10_000)
    } else if (win) {
      win.location.href = url
    }
  } catch (e: any) {
    win?.close()
    toast.error(e?.message && !/^Request failed|^An error occurred/i.test(e.message) ? e.message : 'The report card could not be made. Check that the class has learners and subjects.')
  }
}

export function useReportDeliveries(termId: string, armId: string, enabled: boolean) {
  return useQuery({
    queryKey: ['report-cards', termId, armId],
    queryFn: async () => (await api.get<Deliveries>(`${cardsBase(termId, armId)}/deliveries`)).data!,
    enabled,
  })
}

export function useEmailReportCards() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (a: { termId: string; armId: string; studentIds?: string[] }) =>
      (await api.post<EmailResult>(`${cardsBase(a.termId, a.armId)}/email`, { studentIds: a.studentIds ?? [] }, { timeout: 600_000 })).data!,
    onSuccess: (r, a) => qc.setQueryData(['report-cards', a.termId, a.armId], r.deliveries),
    onError: fail,
  })
}
