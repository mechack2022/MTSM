// ============================================================================
// PAGE FOOTER: the one bottom bar for every page inside the app shell
// ============================================================================
// Sits at the end of the content column (after <main>), beside the sidebar.
// Real data only: the organisation you are working in, product + version.
// On short pages it pushes itself down to the bottom of the window (it adds
// top margin equal to the empty space below it); on long pages it simply
// follows the content. This works whatever layout the page uses.
//
//   </main>
//   <PageFooter />
// ============================================================================

import { useLayoutEffect, useRef } from 'react'
import { useAuth } from '@/store'
import { useCurrentSchool } from '@/hooks/use-schools'
import pkg from '../../../package.json'

export const APP_NAME = 'EduManage'
export const APP_VERSION = pkg.version

export function PageFooter() {
  const { user, tenant } = useAuth()
  const role = (user?.roleName ?? '').toUpperCase()
  const isPlatform = role === 'PLATFORM_ADMIN' || !!user?.isPlatformAdmin
  const isTenant = role === 'TENANT_ADMIN'
  const { data: school } = useCurrentSchool()

  const ref = useRef<HTMLElement>(null)

  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    let frame = 0
    const place = () => {
      const current = parseFloat(el.style.marginTop || '0')
      // Where the footer would end with no extra margin, measured from the top of the document.
      const naturalBottom = el.getBoundingClientRect().bottom + window.scrollY - current
      const gap = Math.max(0, Math.floor(window.innerHeight - naturalBottom))
      if (gap !== current) el.style.marginTop = `${gap}px`
    }
    const schedule = () => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(place)
    }
    place()
    const observer = new ResizeObserver(schedule)
    observer.observe(document.body)
    if (el.parentElement) observer.observe(el.parentElement)
    window.addEventListener('resize', schedule)
    return () => {
      cancelAnimationFrame(frame)
      observer.disconnect()
      window.removeEventListener('resize', schedule)
    }
  }, [])

  const org = isPlatform ? 'Platform Administration' : isTenant ? tenant?.name : school?.name ?? tenant?.name

  return (
    <footer ref={ref} className="w-full bg-white border-t border-gray-200 px-6 py-3 print:hidden">
      <div className="flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-gray-500">
        <span>
          © {new Date().getFullYear()} {org ?? APP_NAME}
        </span>
        <span>
          {APP_NAME} · v{APP_VERSION}
        </span>
      </div>
    </footer>
  )
}
