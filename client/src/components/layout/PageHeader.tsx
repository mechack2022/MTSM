// ============================================================================
// PAGE HEADER: the one top bar for every page inside the app shell
// ============================================================================
// Fixed to the top, beside the 18rem (w-72) sidebar. Shows real data only:
//   left   where you are: school (+ LGA, current session/term/week), tenant,
//          or platform, depending on the signed-in role; optional back link/title
//   right  connection status and the user menu (name, role, sign out)
// Pages give their content `pt-16` (64px) so it starts below the bar.
//
//   <PageHeader />
//   <PageHeader title="Edit Learner Profile" back={{ label: 'Learner Directory', to: '/student-directory' }} />
// ============================================================================

import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '@/store'
import { useCurrentSchool } from '@/hooks/use-schools'
import { useLogout } from '@/hooks/use-auth'
import { HelpButton } from '@/components/support/ui'
import { CurrentSessionText } from '@/components/academic/CurrentSessionText'
import { formatOrgName, formatPersonName } from '@/lib/format-name'

const ROLE_LABEL: Record<string, string> = {
  PLATFORM_ADMIN: 'Platform Administrator',
  TENANT_ADMIN: 'Tenant Administrator',
  SCHOOL_ADMIN: 'School Administrator',
  PRINCIPAL: 'Principal',
  HEAD_TEACHER: 'Head Teacher',
  TEACHER: 'Teacher',
  CLASS_TEACHER: 'Class Teacher',
  SUBJECT_TEACHER: 'Subject Teacher',
  GUARDIAN: 'Guardian',
}

export const roleLabel = (role?: string | null) =>
  role ? ROLE_LABEL[role.toUpperCase()] ?? role.replace(/_/g, ' ').toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase()) : 'User'

const initials = (name?: string | null) =>
  (name ?? 'U')
    .split(' ')
    .filter(Boolean)
    .map((n) => n[0])
    .join('')
    .substring(0, 2)
    .toUpperCase()

function useOnline() {
  const [online, setOnline] = useState(typeof navigator === 'undefined' ? true : navigator.onLine)
  useEffect(() => {
    const on = () => setOnline(true)
    const off = () => setOnline(false)
    window.addEventListener('online', on)
    window.addEventListener('offline', off)
    return () => {
      window.removeEventListener('online', on)
      window.removeEventListener('offline', off)
    }
  }, [])
  return online
}

export interface PageHeaderProps {
  /** Page title shown next to the context, e.g. "Edit Staff Dossier". */
  title?: string
  /** Back link shown before the title. */
  back?: { label: string; to: string }
  /** Left offset matching the sidebar width. Default 'left-72'. */
  offsetClassName?: string
}

export function PageHeader({ title, back, offsetClassName = 'left-72' }: PageHeaderProps) {
  const navigate = useNavigate()
  const { user, tenant } = useAuth()
  const role = (user?.roleName ?? '').toUpperCase()
  const isPlatform = role === 'PLATFORM_ADMIN' || !!user?.isPlatformAdmin
  const isTenant = role === 'TENANT_ADMIN'
  const { data: school } = useCurrentSchool()
  const online = useOnline()
  const logout = useLogout()
  const [menuOpen, setMenuOpen] = useState(false)
  const menuRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!menuOpen) return
    const close = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setMenuOpen(false)
    }
    document.addEventListener('mousedown', close)
    return () => document.removeEventListener('mousedown', close)
  }, [menuOpen])

  const contextName = isPlatform ? 'Platform Administration' : isTenant ? formatOrgName(tenant?.name) || 'Tenant Administration' : formatOrgName(school?.name ?? tenant?.name)
  const contextChip = isPlatform ? null : isTenant ? 'Tenant Administration' : formatOrgName((school as { localGovernmentName?: string } | undefined)?.localGovernmentName) || null

  return (
    <header
      className={`fixed top-0 ${offsetClassName} right-0 h-16 bg-white/90 backdrop-blur-xl shadow-sm z-40 flex items-center justify-between gap-6 px-6`}
    >
      <div className="flex items-center gap-4 min-w-0">
        {back && (
          <button
            onClick={() => navigate(back.to)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-gray-50 text-sm font-medium text-gray-700 hover:bg-gray-100 flex-shrink-0"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
            </svg>
            {back.label}
          </button>
        )}
        <div className="flex flex-col min-w-0">
          <div className="flex items-center gap-2 min-w-0">
            <span className="text-base font-bold text-gray-900 tracking-tight truncate">{title ?? contextName}</span>
            {!title && contextChip && (
              <span className="px-2 py-0.5 rounded-full bg-gray-100 text-gray-900 text-[11px] font-bold flex-shrink-0">{contextChip}</span>
            )}
          </div>
          <div className="flex items-center gap-2 text-xs text-gray-600 min-w-0">
            {title && contextName && <span className="truncate">{contextName}</span>}
            {title && contextName && !isPlatform && <span>•</span>}
            {!isPlatform ? (
              <>
                <svg className="w-3.5 h-3.5 text-blue-600 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                </svg>
                <span className="truncate">
                  <CurrentSessionText format="{session} · {term} · {week}" />
                </span>
              </>
            ) : (
              !title && <span>{new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</span>
            )}
          </div>
        </div>
      </div>

      <div className="flex items-center gap-4 flex-shrink-0">
        <div
          className={`hidden md:flex items-center gap-2 px-3 py-1 rounded-full text-xs font-bold ${
            online ? 'bg-teal-100 text-teal-700' : 'bg-orange-100 text-orange-700'
          }`}
          title={online ? 'Connected' : 'No connection: changes will sync when you are back online'}
        >
          <span className={`w-2 h-2 rounded-full ${online ? 'bg-teal-600' : 'bg-orange-500 animate-pulse'}`} />
          {online ? 'Online' : 'Offline'}
        </div>

        <HelpButton role={role} />

        <div className="relative" ref={menuRef}>
          <button
            onClick={() => setMenuOpen((v) => !v)}
            className="flex items-center gap-3 pl-2 pr-1 py-1 rounded-xl hover:bg-gray-50"
            aria-haspopup="menu"
            aria-expanded={menuOpen}
          >
            <div className="text-right hidden lg:block">
              <p className="text-sm font-semibold text-gray-900 leading-tight">{formatPersonName(user?.fullName) || 'User'}</p>
              <p className="text-xs text-gray-600">{roleLabel(user?.roleName)}</p>
            </div>
            <div className="w-9 h-9 rounded-full bg-blue-600 text-white text-sm font-bold flex items-center justify-center ring-2 ring-blue-100">
              {initials(user?.fullName)}
            </div>
            <svg className="w-4 h-4 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
            </svg>
          </button>
          {menuOpen && (
            <div role="menu" className="absolute right-0 mt-2 w-64 bg-white rounded-xl shadow-xl ring-1 ring-gray-100 py-2 z-50">
              <div className="px-4 py-2 border-b border-gray-100">
                <p className="text-sm font-semibold text-gray-900 truncate">{formatPersonName(user?.fullName)}</p>
                <p className="text-xs text-gray-500 truncate">{user?.username}</p>
                <p className="text-xs text-blue-600 font-semibold mt-0.5">{roleLabel(user?.roleName)}</p>
              </div>
              <button
                role="menuitem"
                onClick={() => logout.mutate()}
                disabled={logout.isPending}
                className="w-full text-left px-4 py-2.5 text-sm text-red-600 hover:bg-red-50 flex items-center gap-2 disabled:opacity-50"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
                </svg>
                {logout.isPending ? 'Signing out…' : 'Sign out'}
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  )
}

/** Same component under a clearer name for new code. */
export const AppHeader = PageHeader
