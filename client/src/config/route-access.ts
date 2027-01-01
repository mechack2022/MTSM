// ============================================================================
// ROUTE ACCESS - which signed-in users may open each page
// ============================================================================
// Every protected route in App.tsx must have a rule here. A page with no rule is
// refused (fail closed), so a new page stays hidden until it is listed.
// Keep these in step with the sidebar (config/sidebar-menu.ts) and with the
// backend @PreAuthorize rules: this guard only stops the page from opening,
// the backend still decides what data comes back.
// ============================================================================

import { matchPath } from 'react-router-dom'
import type { AccessScope } from '@/config/sidebar-menu'
import type { User } from '@/types'

/** App role (user.roleName) → access scope. The one place this mapping lives. */
const ROLE_SCOPE: Record<string, AccessScope> = {
  PLATFORM_ADMIN: 'SYSTEM',
  SUPER_ADMIN: 'SYSTEM',
  TENANT_ADMIN: 'TENANT',
  SCHOOL_ADMIN: 'ASSIGNED_SCHOOLS',
  PRINCIPAL: 'LEADERSHIP',
  HEAD_TEACHER: 'LEADERSHIP',
  TEACHER: 'TEACHING',
  CLASS_TEACHER: 'TEACHING',
  SUBJECT_TEACHER: 'TEACHING',
  REGISTRAR: 'REGISTRY',
  STAFF: 'OWN',
  GUARDIAN: 'FAMILY',
  PARENT: 'FAMILY',
}

/** The user's access scope; undefined for a login with no app role (e.g. USER, STUDENT). */
export function accessScopeOf(user: Pick<User, 'roleName'> & { accessScope?: string } | null | undefined): AccessScope | undefined {
  if (!user) return undefined
  if (user.accessScope) return user.accessScope as AccessScope
  return user.roleName ? ROLE_SCOPE[user.roleName.toUpperCase()] : undefined
}

/** Anyone signed in, whatever their role (the page itself sorts them out). */
const ANYONE = 'ANYONE' as const

const SYSTEM: AccessScope[] = ['SYSTEM']
const TENANT: AccessScope[] = ['TENANT']
const ADMIN: AccessScope[] = ['ASSIGNED_SCHOOLS']
const ADMIN_LEADERS: AccessScope[] = ['ASSIGNED_SCHOOLS', 'LEADERSHIP']
const CLASSROOM: AccessScope[] = ['ASSIGNED_SCHOOLS', 'LEADERSHIP', 'TEACHING']
const ADMISSIONS: AccessScope[] = ['ASSIGNED_SCHOOLS', 'LEADERSHIP', 'REGISTRY']
const ALL_STAFF: AccessScope[] = ['ASSIGNED_SCHOOLS', 'LEADERSHIP', 'TEACHING', 'REGISTRY', 'OWN']
const OWN_PROFILE: AccessScope[] = ['LEADERSHIP', 'TEACHING', 'REGISTRY', 'OWN']
const FAMILY: AccessScope[] = ['FAMILY']

type Rule = [pattern: string, allowed: AccessScope[] | typeof ANYONE]

const RULES: Rule[] = [
  // Everyone lands here after sign-in; it forwards each role to its home
  ['/dashboard', ANYONE],

  // Platform admin
  ['/tenants', SYSTEM],
  ['/platform', SYSTEM],
  ['/platform/activity', SYSTEM],
  ['/platform/help-desk', SYSTEM],
  ['/platform/help-desk/:id', SYSTEM],
  ['/platform/code-sets', SYSTEM],
  ['/create-tenant', SYSTEM],
  ['/update-tenant/:id', SYSTEM],

  // Tenant admin
  ['/tenant-admin/*', TENANT],
  ['/tenant-config/*', TENANT],

  // Help & Support: school and tenant admins write to the platform admin
  ['/help', [...ADMIN, ...TENANT]],
  ['/help/:id', [...ADMIN, ...TENANT]],

  // School admin and school leaders
  ['/school-overview', ['LEADERSHIP']],
  ['/staff-directory', ADMIN_LEADERS],
  ['/edit-staff/:staffId', ADMIN_LEADERS],
  ['/add-staff', ADMIN],
  ['/staff-onboarding', ADMIN],
  ['/staff-onboarding/success', ADMIN],
  ['/teaching-assignments', ADMIN_LEADERS],
  ['/timetable', ADMIN_LEADERS],
  ['/classes-management', ADMIN_LEADERS],
  ['/class-streams/:classId', ADMIN_LEADERS],
  ['/class-subjects', ADMIN_LEADERS],
  ['/school-settings/subjects', ADMIN_LEADERS],
  ['/school-settings/academic-calendar', ADMIN],
  ['/school-settings', ADMIN],
  ['/school-settings/:module', ADMIN],
  ['/assessment-setup', ADMIN_LEADERS],
  ['/score-entry', ADMIN_LEADERS],
  ['/results', ADMIN_LEADERS],
  ['/results/import', ADMIN],
  ['/student-directory', ADMIN_LEADERS],
  ['/students/:id', ADMIN_LEADERS],
  ['/students/:id/edit', ADMIN_LEADERS],
  ['/enroll-student', ADMIN_LEADERS],
  ['/direct-enrolments', [...ADMIN_LEADERS, ...TENANT]],
  ['/student-attendance', ADMIN_LEADERS],
  ['/announcements', ADMIN_LEADERS],
  ['/parent-requests', ADMIN_LEADERS],
  ['/parent-requests/:id', ADMIN_LEADERS],
  ['/lesson-notes/review', ADMIN_LEADERS],
  ['/lesson-notes/template', ADMIN_LEADERS],
  ['/classes-sections', ADMIN],
  ['/academic-records-grades', ADMIN],
  ['/discipline-behavior', ADMIN],
  ['/documents-ids', ADMIN],
  ['/import-export', ADMIN],

  // Classroom: teachers, plus the leaders and admin who oversee them
  ['/teacher', ['TEACHING']],
  ['/teacher/classes/:armId', ['TEACHING', 'LEADERSHIP']],
  ['/teacher/teaching', ['TEACHING', 'LEADERSHIP']],
  ['/teacher/timetable', ['TEACHING', 'LEADERSHIP']],
  ['/teacher/profile', OWN_PROFILE],
  ['/student-attendance/register/:armId', CLASSROOM],
  ['/scores/:termId/:armId/:subjectId', CLASSROOM],
  ['/results/:armId', CLASSROOM],
  ['/lesson-notes', ['TEACHING', 'LEADERSHIP']],
  ['/lesson-notes/view/:id', CLASSROOM],
  ['/lesson-notes/:termId/:className/:subjectId/:week', ['TEACHING', 'LEADERSHIP']],
  ['/scheme-of-work', CLASSROOM],
  ['/scheme-of-work/:termId/:className/:subjectId', CLASSROOM],
  ['/staff-attendance', ALL_STAFF],
  ['/meetings', ALL_STAFF],

  // Admissions
  ['/admissions-enrollment', ADMISSIONS],
  ['/admissions/new', ['ASSIGNED_SCHOOLS', 'REGISTRY']],
  ['/admissions/intakes', ADMISSIONS],
  ['/admissions/tests', ADMISSIONS],
  ['/admissions/tests/:id', ADMISSIONS],
  ['/admissions/tests/:id/print/slips', ADMISSIONS],
  ['/admissions/question-bank', ADMISSIONS],
  ['/admissions/applications/:id', ADMISSIONS],
  ['/admissions/applications/:id/print/letter', ADMISSIONS],
  ['/admissions/applications/:id/print/slip', ADMISSIONS],

  // Parents and guardians
  ['/family', FAMILY],
  ['/family/*', FAMILY],
]

/**
 * May this user open this path? Exact patterns win over wildcards, so a specific
 * rule (e.g. /results/import) is never shadowed by a broader one.
 */
export function canOpen(pathname: string, scope: AccessScope | undefined): boolean {
  const exact = RULES.find(([p]) => !p.endsWith('*') && matchPath({ path: p, end: true }, pathname))
  const rule = exact ?? RULES.find(([p]) => p.endsWith('*') && matchPath({ path: p, end: true }, pathname))
  if (!rule) {
    console.warn(`[route-access] No access rule for ${pathname}: refused. Add it to config/route-access.ts`)
    return false
  }
  const allowed = rule[1]
  if (allowed === ANYONE) return true
  return !!scope && allowed.includes(scope)
}
