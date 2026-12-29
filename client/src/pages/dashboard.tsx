// ============================================================================
// /dashboard - SENDS EACH ROLE TO ITS OWN HOME
// ============================================================================
// Everyone lands here after signing in. This page has no screen of its own:
// it forwards each role to its home page. A role the app does not know gets
// an "access not set up" message, never another role's dashboard.
// ============================================================================

import { Navigate } from 'react-router-dom'
import { isTeacherRole } from '@/lib/teacher/types'
import { useAuth } from '@/store'
import { useLogout } from '@/hooks'
import SchoolAdminDashboard from '@/pages/school-admin-dashboard'

const HOME: Record<string, string> = {
  PLATFORM_ADMIN: '/platform',
  SUPER_ADMIN: '/platform',
  TENANT_ADMIN: '/tenant-admin/dashboard',
  HEAD_TEACHER: '/school-overview',
  PRINCIPAL: '/school-overview',
  REGISTRAR: '/admissions-enrollment',
  STAFF: '/staff-attendance',
  GUARDIAN: '/family',
  PARENT: '/family',
}

export default function DashboardPage() {
  const { user } = useAuth()
  const logout = useLogout()
  const role = user?.roleName?.toUpperCase() ?? ''

  if (role === 'SCHOOL_ADMIN') return <SchoolAdminDashboard />
  if (isTeacherRole(user?.roleName)) return <Navigate to="/teacher" replace />
  if (HOME[role]) return <Navigate to={HOME[role]} replace />

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center px-6">
      <div className="max-w-md w-full bg-white rounded-2xl shadow-sm ring-1 ring-slate-200/70 p-8 text-center">
        <span className="material-symbols-outlined text-[40px] text-amber-500">manage_accounts</span>
        <h1 className="text-xl font-bold text-slate-900 mt-2">Your access isn’t set up yet</h1>
        <p className="text-sm text-slate-600 mt-2">
          You’re signed in{user?.fullName ? ` as ${user.fullName}` : ''}, but your account has no role in this app. Ask your school
          administrator to give you access, then sign in again.
        </p>
        <button
          onClick={() => logout.mutate()}
          className="mt-6 px-4 py-2.5 rounded-lg bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700"
        >
          Sign out
        </button>
      </div>
    </div>
  )
}
