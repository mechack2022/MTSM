// ============================================================================
// TEACHER - DATA HOOKS
// ============================================================================
// /api/v1/teacher: the signed-in teacher's home (profile, classes they lead,
// the term), and the learners of a class they lead.
// ============================================================================

import { useQuery } from '@tanstack/react-query'
import api from '@/lib/api-client'
import type { Student } from '@/types/student'
import type { ClassLearners, TeacherHome } from '@/lib/teacher/types'

export const teacherKeys = {
  home: ['teacher', 'home'] as const,
  learners: (armId: string) => ['teacher', 'learners', armId] as const,
  learner: (id: string) => ['teacher', 'learner', id] as const,
}

const get = async <T,>(url: string) => (await api.get<T>(url)).data as T

export const useTeacherHome = (enabled = true) =>
  useQuery({ queryKey: teacherKeys.home, queryFn: () => get<TeacherHome>('/teacher/me'), enabled, staleTime: 60_000 })

export const useClassLearners = (armId: string | undefined) =>
  useQuery({ queryKey: teacherKeys.learners(armId ?? ''), queryFn: () => get<ClassLearners>(`/teacher/classes/${armId}/learners`), enabled: !!armId })

export const useTeacherLearner = (id: string | null) =>
  useQuery({ queryKey: teacherKeys.learner(id ?? ''), queryFn: () => get<Student>(`/teacher/learners/${id}`), enabled: !!id })
