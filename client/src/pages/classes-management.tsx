import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useCurrentSchool } from '@/hooks/use-schools'

import { PageHeader } from '@/components/layout/PageHeader'
import { PageFooter } from '@/components/layout/PageFooter'
import { UnifiedSidebar } from '@/components/layout/UnifiedSidebar'
export default function ClassesManagementPage() {
  const navigate = useNavigate()
  const { data: school, isLoading } = useCurrentSchool()
  const [selectedTier, setSelectedTier] = useState<string | null>(null)

  const getEnabledTiers = () => {
    if (!school?.educationalTiers) return []
    return school.educationalTiers
  }

  const tierLabels: Record<string, string> = {
    EARLY_YEARS: 'Early Years / Nursery',
    PRIMARY: 'Primary',
    JUNIOR_SECONDARY: 'Junior Secondary',
    SENIOR_SECONDARY: 'Senior Secondary',
  }

  const tierClasses: Record<string, string[]> = {
    EARLY_YEARS: ['Creche', 'Pre-Nursery', 'Nursery 1', 'Nursery 2'],
    PRIMARY: ['Primary 1', 'Primary 2', 'Primary 3', 'Primary 4', 'Primary 5', 'Primary 6'],
    JUNIOR_SECONDARY: ['JSS 1', 'JSS 2', 'JSS 3'],
    SENIOR_SECONDARY: ['SSS 1', 'SSS 2', 'SSS 3'],
  }

  const classToRouteMap: Record<string, string> = {
    'SSS 1': 'sss-1',
    'SSS 2': 'sss-2',
    'SSS 3': 'sss-3',
    'JSS 1': 'jss-1',
    'JSS 2': 'jss-2',
    'JSS 3': 'jss-3',
    'Primary 1': 'primary-1',
    'Primary 2': 'primary-2',
    'Primary 3': 'primary-3',
    'Primary 4': 'primary-4',
    'Primary 5': 'primary-5',
    'Primary 6': 'primary-6',
    'Creche': 'creche',
    'Pre-Nursery': 'pre-nursery',
    'Nursery 1': 'nursery-1',
    'Nursery 2': 'nursery-2',
  }

  const handleConfigureStreams = (className: string) => {
    const routeId = classToRouteMap[className]
    if (routeId) {
      navigate(`/class-streams/${routeId}`)
    }
  }

  if (isLoading || !school) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <div className="w-12 h-12 border-4 border-blue-600 border-t-transparent rounded-full animate-spin"></div>
          <span className="text-gray-600 font-medium">Loading school information...</span>
        </div>
      </div>
    )
  }

  const enabledTiers = getEnabledTiers()

  return (
    <div className="min-h-screen bg-gray-50">
      <UnifiedSidebar />

      {/* Main Content */}
      <div className="pl-72">
        {/* Header */}
        <PageHeader />

        {/* Page Content */}
        <main className="relative pt-20 bg-white min-h-screen px-8 py-6 w-full">
          <div className="flex flex-col w-full space-y-8 pb-12">
            <div>
              <h1 className="text-3xl font-bold text-gray-900 tracking-tight">Classes, Streams & Arms Management</h1>
              <p className="text-sm text-gray-600 mt-1">
                Configure your school's class structure based on your {school.topology} topology
              </p>
            </div>

            <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
              <div className="flex items-center gap-3 mb-4">
                <div className="w-10 h-10 rounded-lg bg-blue-100 flex items-center justify-center">
                  <svg className="w-6 h-6 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
                  </svg>
                </div>
                <div>
                  <h2 className="text-lg font-semibold text-gray-900">School Topology: {school.topology}</h2>
                  <p className="text-sm text-gray-600">
                    {enabledTiers.length} Educational Tier{enabledTiers.length !== 1 ? 's' : ''} Enabled
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                {enabledTiers.map((tier) => (
                  <span
                    key={tier}
                    className="px-3 py-1.5 rounded-full bg-green-100 text-green-700 text-sm font-medium"
                  >
                    {tierLabels[tier] || tier}
                  </span>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
              {enabledTiers.map((tier) => (
                <button
                  key={tier}
                  onClick={() => setSelectedTier(tier)}
                  className={`p-6 rounded-xl border-2 transition-all text-left ${
                    selectedTier === tier
                      ? 'border-blue-600 bg-blue-50'
                      : 'border-gray-200 bg-white hover:border-gray-300 hover:shadow-sm'
                  }`}
                >
                  <div className="flex items-center justify-between mb-3">
                    <div className={`w-12 h-12 rounded-lg flex items-center justify-center ${
                      selectedTier === tier ? 'bg-blue-600' : 'bg-gray-100'
                    }`}>
                      <svg
                        className={`w-6 h-6 ${selectedTier === tier ? 'text-white' : 'text-gray-600'}`}
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                      >
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
                      </svg>
                    </div>
                    {selectedTier === tier && (
                      <div className="w-6 h-6 rounded-full bg-blue-600 flex items-center justify-center">
                        <svg className="w-4 h-4 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                        </svg>
                      </div>
                    )}
                  </div>
                  <h3 className="text-lg font-semibold text-gray-900 mb-1">{tierLabels[tier]}</h3>
                  <p className="text-sm text-gray-600">{tierClasses[tier]?.length || 0} Classes Available</p>
                </button>
              ))}
            </div>

            {selectedTier && (
              <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
                <div className="flex items-center justify-between mb-6">
                  <div>
                    <h3 className="text-xl font-semibold text-gray-900">{tierLabels[selectedTier]} Classes</h3>
                    <p className="text-sm text-gray-600 mt-1">
                      Manage classes, streams, and arms for this educational tier
                    </p>
                  </div>
                  <button className="px-4 py-2 rounded-lg bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700 transition-all flex items-center gap-2">
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                    </svg>
                    <span>Add New Class</span>
                  </button>
                </div>

                <div className="space-y-3">
                  {tierClasses[selectedTier]?.map((className, idx) => (
                    <div
                      key={idx}
                      className="p-4 rounded-lg border border-gray-200 hover:border-gray-300 hover:shadow-sm transition-all"
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-4">
                          <div className="w-10 h-10 rounded-lg bg-gray-100 flex items-center justify-center">
                            <span className="text-sm font-bold text-gray-900">{idx + 1}</span>
                          </div>
                          <div>
                            <h4 className="text-base font-semibold text-gray-900">{className}</h4>
                            <p className="text-xs text-gray-600">No streams configured</p>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => handleConfigureStreams(className)}
                            className="px-3 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-medium hover:bg-blue-700 transition-all"
                          >
                            Configure Streams
                          </button>
                          <button className="p-2 rounded-lg hover:bg-gray-100 transition-all">
                            <svg className="w-4 h-4 text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 5v.01M12 12v.01M12 19v.01M12 6a1 1 0 110-2 1 1 0 010 2zm0 7a1 1 0 110-2 1 1 0 010 2zm0 7a1 1 0 110-2 1 1 0 010 2z" />
                            </svg>
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {!selectedTier && (
              <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-12 text-center">
                <div className="w-16 h-16 rounded-full bg-gray-100 flex items-center justify-center mx-auto mb-4">
                  <svg className="w-8 h-8 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
                  </svg>
                </div>
                <h3 className="text-lg font-semibold text-gray-900 mb-2">Select an Educational Tier</h3>
                <p className="text-sm text-gray-600">
                  Choose an educational tier above to view and manage its classes, streams, and arms
                </p>
              </div>
            )}
          </div>
        </main>
        <PageFooter />
      </div>
    </div>
  )
}
