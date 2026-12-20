// ============================================================================
// UNIFIED SIDEBAR - Dynamic Role-Based Navigation
// ============================================================================
// Single sidebar component that filters menu items based on user role/permissions
// ============================================================================

import { useState, useEffect } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { useAuth, useCurrentContext } from '@/store'
import { useLogout } from '@/hooks/use-auth'
import { SIDEBAR_MENU, TEACHER_CLASS_MENU, type MenuItem, type IconName, type AccessScope } from '@/config/sidebar-menu'
import { useTeacherHome } from '@/hooks/use-teacher'
import { CurrentSessionText } from '@/components/academic/CurrentSessionText'

// Icon rendering function
const renderIcon = (iconName: IconName, size: 'sm' | 'md' = 'md') => {
  const sizeClass = size === 'sm' ? 'w-[18px] h-[18px]' : 'w-5 h-5'

  const icons: Record<IconName, JSX.Element> = {
    dashboard: (
      <svg className={sizeClass} fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 5a1 1 0 011-1h4a1 1 0 011 1v7a1 1 0 01-1 1H5a1 1 0 01-1-1V5zM14 5a1 1 0 011-1h4a1 1 0 011 1v7a1 1 0 01-1 1h-4a1 1 0 01-1-1V5zM4 16a1 1 0 011-1h4a1 1 0 011 1v3a1 1 0 01-1 1H5a1 1 0 01-1-1v-3zM14 16a1 1 0 011-1h4a1 1 0 011 1v3a1 1 0 01-1 1h-4a1 1 0 01-1-1v-3z" />
      </svg>
    ),
    schools: (
      <svg className={sizeClass} fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
      </svg>
    ),
    staff: (
      <svg className={sizeClass} fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H5a2 2 0 00-2 2v9a2 2 0 002 2h14a2 2 0 002-2V8a2 2 0 00-2-2h-5m-4 0V5a2 2 0 114 0v1m-4 0a2 2 0 104 0m-5 8a2 2 0 100-4 2 2 0 000 4zm0 0c1.306 0 2.417.835 2.83 2M9 14a3.001 3.001 0 00-2.83 2M15 11h3m-3 4h2" />
      </svg>
    ),
    students: (
      <svg className={sizeClass} fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
      </svg>
    ),
    classes: (
      <svg className={sizeClass} fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
      </svg>
    ),
    attendance: (
      <svg className={sizeClass} fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" />
      </svg>
    ),
    billing: (
      <svg className={sizeClass} fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z" />
      </svg>
    ),
    auditLogs: (
      <svg className={sizeClass} fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
      </svg>
    ),
    settings: (
      <svg className={sizeClass} fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
      </svg>
    ),
    calendar: (
      <svg className={sizeClass} fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
      </svg>
    ),
    database: (
      <svg className={sizeClass} fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 7v10c0 2.21 3.582 4 8 4s8-1.79 8-4V7M4 7c0 2.21 3.582 4 8 4s8-1.79 8-4M4 7c0-2.21 3.582-4 8-4s8 1.79 8 4m0 5c0 2.21-3.582 4-8 4s-8-1.79-8-4" />
      </svg>
    ),
    book: (
      <svg className={sizeClass} fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
      </svg>
    ),
    house: (
      <svg className={sizeClass} fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
      </svg>
    ),
    money: (
      <svg className={sizeClass} fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
      </svg>
    ),
    clipboard: (
      <svg className={sizeClass} fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-3 7h3m-3 4h3m-6-4h.01M9 16h.01" />
      </svg>
    ),
    userAdd: (
      <svg className={sizeClass} fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M18 9v3m0 0v3m0-3h3m-3 0h-3m-2-5a4 4 0 11-8 0 4 4 0 018 0zM3 20a6 6 0 0112 0v1H3v-1z" />
      </svg>
    ),
    checkCircle: (
      <svg className={sizeClass} fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
      </svg>
    ),
    userGroup: (
      <svg className={sizeClass} fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
      </svg>
    ),
    document: (
      <svg className={sizeClass} fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z" />
      </svg>
    ),
    upload: (
      <svg className={sizeClass} fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 1 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
      </svg>
    ),
    warning: (
      <svg className={sizeClass} fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
      </svg>
    ),
    academicRecords: (
      <svg className={sizeClass} fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
      </svg>
    ),
  }

  return icons[iconName] || icons.dashboard
}

export function UnifiedSidebar() {
  const navigate = useNavigate()
  const location = useLocation()
  const { user, tenant } = useAuth()
  const { selectedSchool } = useCurrentContext()
  const { mutate: logout } = useLogout()

  // Derive accessScope from roleName if not set
  const getUserAccessScope = (): AccessScope | undefined => {
    // If accessScope is explicitly set, use it
    if (user?.accessScope) return user.accessScope

    // Otherwise, derive from roleName
    if (!user?.roleName) return undefined

    const roleToScopeMap: Record<string, AccessScope> = {
      'SCHOOL_ADMIN': 'ASSIGNED_SCHOOLS',
      'TENANT_ADMIN': 'TENANT',
      'PLATFORM_ADMIN': 'SYSTEM',
      'TEACHER': 'TEACHING',
      'CLASS_TEACHER': 'TEACHING',
      'SUBJECT_TEACHER': 'TEACHING',
      'HEAD_TEACHER': 'LEADERSHIP',
      'PRINCIPAL': 'LEADERSHIP',
      'REGISTRAR': 'REGISTRY',
      'STAFF': 'OWN',
      'GUARDIAN': 'FAMILY',
      'PARENT': 'FAMILY',
    }

    return roleToScopeMap[user.roleName]
  }

  const effectiveAccessScope = getUserAccessScope()
  const isTeacher = effectiveAccessScope === 'TEACHING'
  const isFamily = effectiveAccessScope === 'FAMILY'
  const isLeader = effectiveAccessScope === 'LEADERSHIP'
  const teacherHome = useTeacherHome(isTeacher || isLeader)

  // A teacher's "My Class": each class arm they lead (learners, register)
  const myClassChildren = (): MenuItem[] => {
    const classes = teacherHome.data?.classes ?? []
    const many = classes.length > 1
    return classes.flatMap((c) => [
      { id: `class-${c.armId}`, label: many ? `${c.name} · Learners` : 'Learners', icon: 'userGroup' as IconName, path: `/teacher/classes/${c.armId}` },
      { id: `register-${c.armId}`, label: many ? `${c.name} · Register` : 'Register', icon: 'clipboard' as IconName, path: `/student-attendance/register/${c.armId}` },
    ])
  }

  // Track which collapsible sections are open
  const [openSections, setOpenSections] = useState<Record<string, boolean>>({})

  // Helper function to check if user has access to a menu item
  const hasAccess = (item: MenuItem): boolean => {
    // Platform admin has access to everything
    if (user?.isPlatformAdmin) return true

    // Check role-based access
    if (item.roles && item.roles.length > 0) {
      if (!user?.roleName || !item.roles.includes(user.roleName)) {
        return false
      }
    }

    // Check access scope (use effective access scope)
    if (item.accessScopes && item.accessScopes.length > 0) {
      if (!effectiveAccessScope || !item.accessScopes.includes(effectiveAccessScope)) {
        return false
      }
    }

    // Check platform admin requirement
    if (item.requirePlatformAdmin && !user?.isPlatformAdmin) {
      return false
    }

    return true
  }

  // Filter menu items based on user permissions
  const filteredMenu = SIDEBAR_MENU.map((source) => {
    if (!hasAccess(source)) return null
    const item = source.id === TEACHER_CLASS_MENU ? { ...source, children: myClassChildren() } : source

    // If item has children, filter them too (create new object to avoid mutation)
    if (item.children) {
      const filteredChildren = item.children.filter(hasAccess)
      // Don't show parent if all children are filtered out
      if (filteredChildren.length === 0) return null

      return {
        ...item,
        children: filteredChildren,
      }
    }

    return item
  }).filter((item): item is MenuItem => item !== null)

  // Check if current page is within a specific menu section
  const isInSection = (item: MenuItem): boolean => {
    if (item.path && location.pathname.startsWith(item.path)) return true

    if (item.children) {
      return item.children.some((child) =>
        child.path && location.pathname.startsWith(child.path)
      )
    }

    return false
  }

  // Auto-open sections that contain the current page
  useEffect(() => {
    const newOpenSections: Record<string, boolean> = {}

    filteredMenu.forEach((item) => {
      if (item.collapsible && (isInSection(item) || item.id === TEACHER_CLASS_MENU)) {
        newOpenSections[item.id] = true
      }
    })

    setOpenSections(newOpenSections)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.pathname, teacherHome.data])

  // Check if a path is active
  const isActive = (path?: string) => {
    if (!path) return false
    if (path === '/family') return location.pathname === path // the family dashboard; its pages live under it
    return location.pathname === path || location.pathname.startsWith(path + '/')
  }

  // Toggle collapsible section
  const toggleSection = (itemId: string) => {
    setOpenSections((prev) => ({
      ...prev,
      [itemId]: !prev[itemId],
    }))
  }

  // Determine if we're in tenant admin or school admin mode
  const isTenantAdmin = effectiveAccessScope === 'TENANT'

  return (
    <aside className="fixed left-0 top-0 h-full w-72 bg-white shadow-sm z-50 flex flex-col justify-between">
      <div className="flex flex-col flex-1 min-h-0">
        {/* Logo & Context Info */}
        <div className="p-6 flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-blue-600 flex items-center justify-center text-white shadow-sm flex-shrink-0">
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path d="M12 14l9-5-9-5-9 5 9 5z" />
              <path d="M12 14l6.16-3.422a12.083 12.083 0 01.665 6.479A11.952 11.952 0 0012 20.055a11.952 11.952 0 00-6.824-2.998 12.078 12.078 0 01.665-6.479L12 14z" />
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 14l9-5-9-5-9 5 9 5zm0 0l6.16-3.422a12.083 12.083 0 01.665 6.479A11.952 11.952 0 0012 20.055a11.952 11.952 0 00-6.824-2.998 12.078 12.078 0 01.665-6.479L12 14zm-4 6v-7.5l4-2.222" />
            </svg>
          </div>
          <div className="flex flex-col overflow-hidden">
            <span className="text-base font-bold text-gray-900 leading-tight truncate">
              {isTenantAdmin
                ? (tenant?.name?.split(' ')[0] || 'Tenant')
                : (selectedSchool?.name?.split(' ')[0] || 'School')}
            </span>
            <span className="text-[11px] font-bold text-gray-500 uppercase tracking-wider truncate">
              {isTenantAdmin
                ? `Tenant Admin · ${tenant?.code || 'N/A'}`
                : `${isTeacher ? 'Teacher' : isLeader ? (user?.roleName?.toUpperCase() === 'PRINCIPAL' ? 'Principal' : 'Head Teacher') : effectiveAccessScope === 'REGISTRY' ? 'Registrar' : isFamily ? 'Parent / Guardian' : effectiveAccessScope === 'OWN' ? 'Staff' : 'School Admin'} · ${selectedSchool?.code || 'CAMPUS'}`}
            </span>
          </div>
        </div>

        {/* Platform Info (for school admin) */}
        {!isTenantAdmin && !isFamily && (
          <>
            <div className="px-4 py-2">
              <div className="text-[10px] font-bold text-gray-400 uppercase tracking-wider px-3 mb-2">
                Platform Info
              </div>
              <div className="px-3 py-2 rounded-lg bg-gray-50 flex items-center justify-between">
                <span className="text-xs text-gray-700 font-medium">
                  Multi-Tier School Management System
                </span>
              </div>
            </div>

            <div className="px-4 py-1 my-2">
              <div className="h-px bg-gray-200"></div>
            </div>
          </>
        )}

        {/* Navigation Menu */}
        <nav className="flex-1 px-4 py-2 space-y-1 overflow-y-auto">
          {filteredMenu.map((item) => (
            <div key={item.id}>
              {/* Always-open labelled group */}
              {item.heading ? (
                <div className="pt-3 first:pt-0">
                  {!(item.children?.length === 1 && item.children[0].label === item.label) && (
                    <p className="px-3 pb-1 text-[10px] font-bold uppercase tracking-wider text-gray-400">{item.label}</p>
                  )}
                  <div className="space-y-0.5">
                    {item.children?.map((child) => (
                      <button
                        key={child.id}
                        onClick={() => child.path && navigate(child.path)}
                        className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg transition-all font-medium text-sm text-left ${
                          isActive(child.path) ? 'bg-blue-50 text-blue-700' : 'text-gray-600 hover:bg-gray-100 hover:text-gray-900'
                        }`}
                      >
                        {child.symbol ? <span className="material-symbols-outlined text-[19px]">{child.symbol}</span> : renderIcon(child.icon, 'sm')}
                        <span>{child.label}</span>
                        {child.badge && (
                          <span className="ml-auto px-2 py-0.5 rounded-full bg-blue-600 text-white text-[10px] font-bold">{child.badge}</span>
                        )}
                      </button>
                    ))}
                  </div>
                </div>
              ) : item.collapsible ? (
                <>
                  <button
                    onClick={() => toggleSection(item.id)}
                    className="w-full flex items-center justify-between px-3 py-2 text-gray-600 hover:text-gray-900 transition-all text-xs font-semibold uppercase tracking-wider"
                  >
                    <span>{item.label}</span>
                    <svg
                      className={`w-4 h-4 transition-transform ${openSections[item.id] ? 'rotate-180' : ''}`}
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                    </svg>
                  </button>

                  {/* Collapsible Section Children */}
                  {openSections[item.id] && item.children && (
                    <div className="pl-3 pr-2 mt-1 space-y-1">
                      {item.children.map((child) => (
                        <button
                          key={child.id}
                          onClick={() => child.path && navigate(child.path)}
                          className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg transition-all font-medium text-sm text-left ${
                            isActive(child.path)
                              ? 'bg-blue-50 text-blue-700'
                              : 'text-gray-600 hover:bg-gray-100 hover:text-gray-900'
                          }`}
                        >
                          {renderIcon(child.icon, 'sm')}
                          <span>{child.label}</span>
                          {child.badge && (
                            <span className="ml-auto px-2 py-0.5 rounded-full bg-blue-100 text-blue-700 text-xs font-bold">
                              {child.badge}
                            </span>
                          )}
                        </button>
                      ))}
                    </div>
                  )}
                </>
              ) : (
                /* Regular Menu Item */
                <button
                  onClick={() => item.path && navigate(item.path)}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg transition-all font-medium text-sm text-left ${
                    isActive(item.path)
                      ? 'bg-blue-50 text-blue-700'
                      : 'text-gray-600 hover:bg-gray-100 hover:text-gray-900'
                  }`}
                >
                  {item.symbol ? <span className="material-symbols-outlined text-[20px]">{item.symbol}</span> : renderIcon(item.icon)}
                  <span>{item.label}</span>
                  {item.badge && (
                    <span className="ml-auto px-2 py-0.5 rounded-full bg-blue-100 text-blue-700 text-xs font-bold">
                      {item.badge}
                    </span>
                  )}
                </button>
              )}
            </div>
          ))}
        </nav>
      </div>

      {/* Bottom Context Info */}
      {!isTenantAdmin && selectedSchool && (
        <div className="p-4">
          <div className="p-3 rounded-xl bg-gray-50 flex flex-col gap-1">
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-teal-500 flex-shrink-0 animate-pulse"></span>
              <span className="text-xs font-bold text-gray-900 truncate">
                Campus: {selectedSchool.code || 'N/A'}
              </span>
            </div>
            <div className="pl-4">
              <span className="text-xs text-gray-600"><CurrentSessionText format="{term} Active · {session}" /></span>
            </div>
            <div className="mt-1 pt-1 border-t border-gray-200 flex items-center justify-between">
              <span className="text-[11px] font-bold text-gray-500 uppercase">Trust Registry</span>
              <span className="text-[11px] font-bold text-blue-600">
                {selectedSchool.code || 'N/A'}
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Tenant Plan Info (for tenant admin) */}
      {isTenantAdmin && tenant && (
        <div className="p-4 m-4 rounded-xl bg-gray-50 shadow-sm">
          <div className="flex items-center justify-between mb-2">
            <span className={`text-[11px] font-bold uppercase px-2 py-0.5 rounded-full ${
              tenant.status === 'ACTIVE'
                ? 'text-green-600 bg-green-100'
                : tenant.status === 'SUSPENDED'
                ? 'text-red-600 bg-red-100'
                : 'text-gray-600 bg-gray-100'
            }`}>
              {tenant.status || 'Unknown'} Tier
            </span>
            <svg className="w-4 h-4 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
            </svg>
          </div>
          <div className="text-sm font-semibold text-gray-900">{tenant.subscriptionTier || 'Standard'} Plan</div>
          <p className="text-xs text-gray-600 mt-0.5 leading-snug">
            {tenant.studentQuota?.toLocaleString() || '0'} Seats Quota
          </p>
        </div>
      )}

      {/* Logout Button */}
      <div className="p-4 pt-0">
        <button
          onClick={() => logout()}
          className="w-full flex items-center gap-3 px-4 py-2.5 rounded-lg bg-red-50 text-red-600 hover:bg-red-100 transition-all font-medium text-sm"
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
          </svg>
          <span>Log Out</span>
        </button>
      </div>
    </aside>
  )
}
