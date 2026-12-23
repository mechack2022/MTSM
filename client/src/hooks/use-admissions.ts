// ============================================================================
// ADMISSIONS API HOOKS
// ============================================================================
// Pipeline (tenant), question bank (tenant-shared), intakes, applicants and
// entrance-test papers (school). Every mutation refreshes the admissions
// queries so lists, details and candidate tables stay in step.
// The candidate exam portal uses its own client (examApi) because candidates
// have no account: no bearer token, no Keycloak redirect.
// ============================================================================

import axios from 'axios'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import api, { apiClient } from '@/lib/api-client'
import type {
  Application,
  ApplicationDetail,
  Candidate,
  Documents,
  ExamSession,
  GuardianMessage,
  Intake,
  IntakeInput,
  IntakeSeats,
  OfferView,
  PaperStatus,
  Pipeline,
  PipelineStage,
  Question,
  QuestionImportResult,
  QuestionStatus,
  RegisterApplicantInput,
  SaveQuestionInput,
  SavePaperInput,
  TestPaper,
} from '@/lib/admissions/meta'
import type { SchoolSection } from '@/types/class-arm'

export const admissionKeys = {
  all: ['admissions'] as const,
  pipeline: ['admissions', 'pipeline'] as const,
  pipelineVersions: ['admissions', 'pipeline', 'versions'] as const,
  questions: ['admissions', 'questions'] as const,
  intakes: ['admissions', 'intakes'] as const,
  seats: ['admissions', 'intakes', 'seats'] as const,
  applications: ['admissions', 'applications'] as const,
  application: (id: string) => ['admissions', 'applications', id] as const,
  papers: ['admissions', 'papers'] as const,
  paper: (id: string) => ['admissions', 'papers', id] as const,
  candidates: (id: string) => ['admissions', 'papers', id, 'candidates'] as const,
  eligible: (id: string) => ['admissions', 'papers', id, 'eligible'] as const,
}

const get = async <T,>(url: string) => (await api.get<T>(url)).data as T
const post = async <T,>(url: string, body?: unknown) => (await api.post<T>(url, body ?? {})).data as T
const put = async <T,>(url: string, body?: unknown) => (await api.put<T>(url, body ?? {})).data as T

function useAdmissionMutation<TVars, TResult>(fn: (vars: TVars) => Promise<TResult>) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: fn,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: admissionKeys.all }),
  })
}

// ---- Pipeline ----------------------------------------------------------------

export const usePipeline = () => useQuery({ queryKey: admissionKeys.pipeline, queryFn: () => get<Pipeline>('/admission-pipeline') })

export const usePipelineVersions = () =>
  useQuery({ queryKey: admissionKeys.pipelineVersions, queryFn: () => get<Pipeline[]>('/admission-pipeline/versions') })

export const usePublishPipeline = () =>
  useAdmissionMutation((input: { stages: PipelineStage[]; note: string }) => post<Pipeline>('/admission-pipeline', input))

// ---- Question bank -----------------------------------------------------------

export const useQuestions = (enabled = true) =>
  useQuery({ queryKey: admissionKeys.questions, queryFn: () => get<Question[]>('/admission-questions'), enabled })

export const useSaveQuestion = () =>
  useAdmissionMutation(({ id, input }: { id?: string; input: SaveQuestionInput }) =>
    id ? put<Question>(`/admission-questions/${id}`, input) : post<Question>('/admission-questions', input),
  )

/** Tenant only: APPROVED, DRAFT (returned with a note) or RETIRED. */
export const useReviewQuestion = () =>
  useAdmissionMutation(({ id, status, note }: { id: string; status: QuestionStatus; note?: string }) =>
    post<Question>(`/admission-questions/${id}/review`, { status, note }),
  )

/** Tenant only: approve every question awaiting approval, in one tier (section) or all tiers. */
export const useApproveAllQuestions = () =>
  useAdmissionMutation((section: SchoolSection | null) =>
    post<{ approved: number; skippedNoClass: number }>('/admission-questions/approve-all', { section }),
  )

/** Upload an Excel/CSV of questions. dryRun previews without saving. */
export function useImportQuestions() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ file, dryRun, asDraft }: { file: File; dryRun: boolean; asDraft: boolean }) => {
      const form = new FormData()
      form.append('file', file)
      const res = await apiClient.post<QuestionImportResult>('/admission-questions/import', form, {
        params: { dryRun, asDraft },
        headers: { 'Content-Type': 'multipart/form-data' },
      })
      return res.data
    },
    onSuccess: (result) => {
      if (!result.dryRun) queryClient.invalidateQueries({ queryKey: admissionKeys.questions })
    },
  })
}

export async function downloadQuestionTemplate() {
  const res = await apiClient.get('/admission-questions/import/template', { responseType: 'blob' })
  const url = URL.createObjectURL(res.data as Blob)
  const a = document.createElement('a')
  a.href = url
  a.download = 'entrance-questions-template.xlsx'
  document.body.appendChild(a)
  a.click()
  a.remove()
  URL.revokeObjectURL(url)
}

// ---- Intakes -----------------------------------------------------------------

export const useIntakes = () => useQuery({ queryKey: admissionKeys.intakes, queryFn: () => get<Intake[]>('/admissions/intakes') })

export const useSaveIntake = () =>
  useAdmissionMutation(({ id, input }: { id?: string; input: IntakeInput }) =>
    id ? put<Intake>(`/admissions/intakes/${id}`, input) : post<Intake>('/admissions/intakes', input),
  )

/** Seats taken, free and waiting per class, for every intake. */
export const useIntakeSeats = () => useQuery({ queryKey: admissionKeys.seats, queryFn: () => get<IntakeSeats[]>('/admissions/intakes/seats') })

// ---- Applications ------------------------------------------------------------

export const useApplications = () =>
  useQuery({ queryKey: admissionKeys.applications, queryFn: () => get<Application[]>('/admissions/applications') })

export const useApplication = (id: string | undefined | null) =>
  useQuery({
    queryKey: admissionKeys.application(id ?? ''),
    queryFn: () => get<ApplicationDetail>(`/admissions/applications/${id}`),
    enabled: !!id,
  })

export const useRegisterApplicant = () =>
  useAdmissionMutation((input: RegisterApplicantInput) => post<ApplicationDetail>('/admissions/applications', input))

const appAction = <TVars,>(build: (id: string, vars: TVars) => Promise<ApplicationDetail>) =>
  function useAction(id: string) {
    return useAdmissionMutation((vars: TVars) => build(id, vars))
  }

/** Correct the applicant's details (child, class before a test, guardian). */
export const useUpdateApplicant = appAction((id, input: Omit<RegisterApplicantInput, 'intakeId' | 'documents'>) =>
  put<ApplicationDetail>(`/admissions/applications/${id}`, input),
)
export const useSetDocuments = appAction((id, d: Documents) => put<ApplicationDetail>(`/admissions/applications/${id}/documents`, d))
export const useAdvanceApplication = appAction((id, _: void) => post<ApplicationDetail>(`/admissions/applications/${id}/advance`))
/** respondBy: last day the guardian can answer online (default 14 days). */
export const useIssueOffer = appAction((id, respondBy: string | null) =>
  post<ApplicationDetail>(`/admissions/applications/${id}/offer`, { respondBy }),
)
/** Emails a new private link; the old one stops working. */
export const useResendOfferLink = appAction((id, respondBy: string | null) =>
  post<ApplicationDetail>(`/admissions/applications/${id}/offer-link`, { respondBy }),
)
/** Fallback when the guardian cannot use the link: the note says how they answered. */
export const useRecordOfferAnswer = appAction((id, v: { accepted: boolean; note: string }) =>
  post<ApplicationDetail>(`/admissions/applications/${id}/offer-answer`, v),
)
export const useSetPayment = appAction((id, p: { paid: boolean; note?: string }) =>
  put<ApplicationDetail>(`/admissions/applications/${id}/payment`, p),
)
/** School Admin: skip the entrance test (transfer, sibling, staff child, other), with a reason. */
export const useExemptApplicant = appAction((id, v: { kind: string; reason: string }) =>
  post<ApplicationDetail>(`/admissions/applications/${id}/exempt`, v),
)
/** Move a candidate from {@code fromPaperId} to another scheduled paper: new date, resit or reopening (School Admin). */
export const useRescheduleCandidate = (fromPaperId: string) =>
  useAdmissionMutation(({ applicationId, paperId, reason }: { applicationId: string; paperId: string; reason: string }) =>
    post<ApplicationDetail>(`/admissions/papers/${fromPaperId}/candidates/${applicationId}/reschedule`, { paperId, reason }),
  )
export const useWithdrawApplication = appAction((id, reason: string) =>
  post<ApplicationDetail>(`/admissions/applications/${id}/withdraw`, { reason }),
)

export const useMessageGuardian = (id: string) =>
  useAdmissionMutation((m: { subject: string; body: string }) => post<GuardianMessage>(`/admissions/applications/${id}/messages`, m))

// ---- Test papers -------------------------------------------------------------

export const usePapers = () => useQuery({ queryKey: admissionKeys.papers, queryFn: () => get<TestPaper[]>('/admissions/papers') })

export const usePaper = (id: string | undefined) =>
  useQuery({ queryKey: admissionKeys.paper(id ?? ''), queryFn: () => get<TestPaper>(`/admissions/papers/${id}`), enabled: !!id })

export const useSavePaper = () =>
  useAdmissionMutation(({ id, input }: { id?: string; input: SavePaperInput }) =>
    id ? put<TestPaper>(`/admissions/papers/${id}`, input) : post<TestPaper>('/admissions/papers', input),
  )

export const useSetPaperStatus = (id: string) =>
  useAdmissionMutation((status: PaperStatus) => post<TestPaper>(`/admissions/papers/${id}/status`, { status }))

export const usePublishResults = (id: string) =>
  useAdmissionMutation((confirm: string) => post<TestPaper>(`/admissions/papers/${id}/publish-results`, { confirm }))

export const useCandidates = (paperId: string | undefined) =>
  useQuery({
    queryKey: admissionKeys.candidates(paperId ?? ''),
    queryFn: () => get<Candidate[]>(`/admissions/papers/${paperId}/candidates`),
    enabled: !!paperId,
  })

export const useEligible = (paperId: string | undefined, enabled = true) =>
  useQuery({
    queryKey: admissionKeys.eligible(paperId ?? ''),
    queryFn: () => get<Application[]>(`/admissions/papers/${paperId}/eligible`),
    enabled: !!paperId && enabled,
  })

export const useScheduleCandidates = (paperId: string) =>
  useAdmissionMutation((applicationIds: string[]) => post<Candidate[]>(`/admissions/papers/${paperId}/candidates`, { applicationIds }))

export const useResendSlip = (paperId: string) =>
  useAdmissionMutation((applicationId: string) => post<Candidate[]>(`/admissions/papers/${paperId}/candidates/${applicationId}/resend-slip`))

export const useMarkAbsent = (paperId: string) =>
  useAdmissionMutation((applicationId: string) => post<Candidate[]>(`/admissions/papers/${paperId}/candidates/${applicationId}/absent`))

export const useSetPaperScore = (paperId: string) =>
  useAdmissionMutation(({ applicationId, sectionId, score }: { applicationId: string; sectionId: string; score: number | null }) =>
    put<Candidate[]>(`/admissions/papers/${paperId}/candidates/${applicationId}/score`, { sectionId, score }),
  )

// ---- Exam portal (public) ----------------------------------------------------

const examClient = axios.create({
  // Same server as the staff client, but without the staff token
  baseURL: apiClient.defaults.baseURL,
  timeout: 20000,
  headers: { 'Content-Type': 'application/json' },
})

/** Turns any exam API failure into an Error carrying the server's message. */
async function exam<T>(fn: () => Promise<{ data: T }>): Promise<T> {
  try {
    return (await fn()).data
  } catch (e) {
    if (axios.isAxiosError(e)) {
      const msg = (e.response?.data as { message?: string } | undefined)?.message
      if (msg && msg !== 'Validation failed') throw new Error(msg)
      if (!e.response) throw new Error('No connection to the exam server. Check the network and try again.')
      throw new Error('Please fill in every field.')
    }
    throw e
  }
}

const auth = (token: string) => ({ headers: { 'X-Exam-Token': token } })

export const examApi = {
  login: (candidateNo: string, accessCode: string, pin: string) =>
    exam(() => examClient.post<{ token: string }>('/exam/login', { candidateNo, accessCode, pin })).then((r) => r.token),
  session: (token: string) => exam(() => examClient.get<ExamSession>('/exam/session', auth(token))),
  start: (token: string) => exam(() => examClient.post<ExamSession>('/exam/start', {}, auth(token))),
  answer: (token: string, questionId: string, optionIds: string[]) =>
    exam(() => examClient.put<void>('/exam/answers', { questionId, optionIds }, auth(token))),
  tabSwitch: (token: string) => exam(() => examClient.post<void>('/exam/tab-switch', {}, auth(token))),
  submit: (token: string) => exam(() => examClient.post<void>('/exam/submit', {}, auth(token))),
}

// ---- Offer portal (public: the guardian's private link) ---------------------

export const offerApi = {
  view: (token: string) => exam(() => examClient.get<OfferView>(`/admission-offer/${encodeURIComponent(token)}`)),
  respond: (token: string, dateOfBirth: string, accept: boolean, reason?: string) =>
    exam(() => examClient.post<OfferView>(`/admission-offer/${encodeURIComponent(token)}/respond`, { dateOfBirth, accept, reason })),
}
