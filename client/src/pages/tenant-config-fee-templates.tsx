// ============================================================================
// TENANT CONFIGURATION - FEE TEMPLATES
// ============================================================================
// Manage fee structures and payment schedules
// ============================================================================

import { TenantAdminSidebar } from '@/components/layout/TenantAdminSidebar'
import { InheritancePanel } from '@/components/config-inheritance/ConfigInheritance'

import { PageHeader } from '@/components/layout/PageHeader'
import { PageFooter } from '@/components/layout/PageFooter'
export default function TenantConfigFeeTemplatesPage() {
  return (
    <div className="min-h-screen bg-gray-50">
      <TenantAdminSidebar />
      <div className="pl-72 pt-16">
        <PageHeader />
        <main className="relative bg-white min-h-screen px-8 py-6 w-full">
          <div className="max-w-7xl mx-auto">
            {/* Header */}
            <div className="mb-8">
              <h1 className="text-3xl font-bold text-gray-900 mb-2">Fee Templates</h1>
              <p className="text-gray-600">
                Configure fee structures and payment schedules for all schools
              </p>
            </div>

            {/* ── School adoption & override policy ─────────────────── */}
            <div className="mb-8">
              <InheritancePanel moduleKey="fee-templates" />
            </div>

            {/* Coming Soon Message */}
            <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-12 text-center">
              <div className="max-w-md mx-auto">
                <div className="w-16 h-16 rounded-full bg-blue-100 flex items-center justify-center mx-auto mb-4">
                  <svg
                    className="w-8 h-8 text-blue-600"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                    />
                  </svg>
                </div>
                <h2 className="text-2xl font-bold text-gray-900 mb-2">Coming Soon</h2>
                <p className="text-gray-600">
                  This page is under development. You'll be able to manage fee templates and payment
                  schedules here.
                </p>
              </div>
            </div>
          </div>
        </main>
        <PageFooter />
      </div>
    </div>
  )
}
