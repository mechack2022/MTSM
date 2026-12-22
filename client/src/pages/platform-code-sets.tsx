// Platform admin: the general code sets (gender, blood group, qualification, …). One copy for the
// whole system, read by every tenant; tenants can't change them. Seeded when the backend starts.

import { useState } from 'react'
import { UnifiedSidebar } from '@/components/layout/UnifiedSidebar'
import { PageHeader } from '@/components/layout/PageHeader'
import { PageFooter } from '@/components/layout/PageFooter'
import { CodeSetsManager } from '@/components/code-sets/CodeSetsManager'
import { Icon } from '@/components/code-sets/ui'
import { useApplicationCodeSets } from '@/hooks/use-application-code-sets'

export default function PlatformCodeSetsPage() {
  const [search, setSearch] = useState('')
  const [createOpen, setCreateOpen] = useState(false)
  const { data } = useApplicationCodeSets()
  const live = (data ?? []).filter((s) => s.status === 'PUBLISHED')
  const options = live.reduce((sum, s) => sum + s.activeValueCount, 0)

  return (
    <div className="min-h-screen bg-slate-50">
      <UnifiedSidebar />
      <div className="pl-72 pt-16">
        <PageHeader />
        <main className="px-8 py-8">
          <div className="max-w-7xl mx-auto flex flex-col gap-6 pb-16">
            <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-emerald-700 via-teal-700 to-slate-800 text-white p-8 shadow-lg">
              <div className="absolute -right-16 -top-16 w-64 h-64 rounded-full bg-white/10" />
              <div className="absolute right-24 -bottom-20 w-48 h-48 rounded-full bg-white/5" />
              <div className="relative flex flex-col lg:flex-row lg:items-end justify-between gap-6">
                <div className="max-w-2xl">
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-bold tracking-wider uppercase bg-white/15 px-2.5 py-1 rounded-full">
                    <Icon name="public" className="text-[14px]" /> Platform
                  </span>
                  <h1 className="mt-3 text-3xl font-bold tracking-tight">General Code Sets</h1>
                  <p className="mt-2 text-sm text-white/80">
                    National standards every school uses the same way: gender, religion, blood group, genotype,
                    qualifications and more. There is one copy for the whole system; every tenant reads it and none
                    can change it. A change here shows in every school straight away.
                  </p>
                </div>
                <div className="flex gap-3">
                  <Stat label="General lists" value={live.length} />
                  <Stat label="Options" value={options} />
                </div>
              </div>
            </section>

            <div className="relative w-full md:w-96">
              <Icon name="search" className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[20px] text-slate-400" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search general lists"
                className="w-full pl-11 pr-4 py-2.5 rounded-xl bg-white ring-1 ring-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
              />
            </div>

            <CodeSetsManager search={search} createOpen={createOpen} onCreateOpenChange={setCreateOpen} />
          </div>
        </main>
        <PageFooter />
      </div>
    </div>
  )
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="px-5 py-3 rounded-2xl bg-white/10 backdrop-blur ring-1 ring-white/15 min-w-[120px]">
      <p className="text-2xl font-bold">{value}</p>
      <p className="text-xs text-white/70">{label}</p>
    </div>
  )
}
