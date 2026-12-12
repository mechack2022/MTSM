// ============================================================================
// TENANT CONFIGURATION OVERVIEW & SETUP WIZARD
// ============================================================================
// Master control panel showing how far the tenant is through configuring the
// foundational structures inherited by every school/campus in the trust.
//
// Frontend-only for now: all data below is dummy data until the tenant
// configuration API is implemented.
// ============================================================================

import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { TenantAdminSidebar } from '@/components/layout/TenantAdminSidebar'
import { useSessionOptions } from '@/hooks/use-academic-calendar'

import { PageHeader } from '@/components/layout/PageHeader'
import { PageFooter } from '@/components/layout/PageFooter'
// ----------------------------------------------------------------------------
// Types
// ----------------------------------------------------------------------------

type ModuleStatus = 'complete' | 'substantial' | 'in-progress' | 'not-started'

interface Chip {
  label: string
  icon?: string
  tone: 'success' | 'primary' | 'warning' | 'danger' | 'neutral'
}

interface ConfigModule {
  id: string
  step: number
  shortName: string
  name: string
  icon: string
  iconCls: string
  progress: number // 0-100
  summary: string
  chips: Chip[]
  route: string
  actionLabel: string
  blocking?: string // what this module blocks downstream when incomplete
  nextStep: { title: string; hint: string; hintIcon: string; cta: string; ctaIcon: string }
}

// ----------------------------------------------------------------------------
// Dummy data
// ----------------------------------------------------------------------------

const TENANT = {
  name: 'Covenant Educational Trust',
  code: 'CET-SYS-2024',
  id: 'TEN-NG-CET-0015',
  totalSchools: 15,
  activeSchools: 15,
}

const campusLabel = `${TENANT.totalSchools} campuses`

/** Modules at or above this are treated as substantially complete (mockup: Code Sets at 80%) */
const COMPLETE_THRESHOLD = 80

const MODULES: ConfigModule[] = [
  {
    id: 'org-profile',
    step: 1,
    shortName: 'Organization',
    name: 'Organization Profile',
    icon: 'apartment',
    iconCls: 'bg-teal-50 text-teal-600',
    progress: 100,
    summary:
      'Tenant legal name, CAC registration, trust crest logo, brand colors (#2563eb) and regional headquarters configured.',
    chips: [
      { label: 'Active', icon: 'done_all', tone: 'success' },
      { label: `${campusLabel} synced`, icon: 'hub', tone: 'neutral' },
    ],
    route: '/tenant-admin/settings',
    actionLabel: 'View Details',
    nextStep: {
      title: 'Complete the trust organization profile',
      hint: 'CAC number, headquarters address and LGA appear on every statutory document',
      hintIcon: 'apartment',
      cta: 'Edit Profile',
      ctaIcon: 'edit',
    },
  },
  {
    id: 'academic-calendar',
    step: 2,
    shortName: 'Calendar',
    name: 'Academic Calendar',
    icon: 'calendar_today',
    iconCls: 'bg-blue-50 text-blue-700',
    progress: 100,
    summary:
      '2 academic sessions configured, 6 operational terms synchronized across nursery, primary, and secondary tiers.',
    chips: [{ label: '2024/2025 Term 2 Active', icon: 'schedule', tone: 'success' }],
    route: '/tenant-config/academic-calendar',
    actionLabel: 'View Calendar',
    nextStep: {
      title: 'Define academic sessions and terms',
      hint: 'Required before schools can record attendance or grades for a term',
      hintIcon: 'calendar_month',
      cta: 'Set Up Calendar',
      ctaIcon: 'calendar_month',
    },
  },
  {
    id: 'code-sets',
    step: 3,
    shortName: 'Code Sets',
    name: 'Code Sets Management',
    icon: 'category',
    iconCls: 'bg-teal-50 text-teal-600',
    progress: 80,
    summary:
      'Sports Houses (4 configured) ✓ | Subjects Catalogue (42 subjects) ✓ | 3 operational code sets pending final sign-off.',
    chips: [
      { label: 'Core Enforced', icon: 'verified', tone: 'primary' },
      { label: '42 Standard Subjects', tone: 'neutral' },
    ],
    route: '/tenant-config/code-sets',
    actionLabel: 'Complete Setup',
    nextStep: {
      title: 'Sign off the 3 remaining operational code sets',
      hint: 'Standardizes dropdown values used by enrollment and attendance across every campus',
      hintIcon: 'data_object',
      cta: 'Configure',
      ctaIcon: 'tune',
    },
  },
  {
    id: 'branding-docs',
    step: 4,
    shortName: 'Branding Docs',
    name: 'Branding & Statutory Document Templates',
    icon: 'badge',
    iconCls: 'bg-amber-50 text-amber-700',
    progress: 30,
    summary:
      'Trust official seal uploaded ✓ | Terminal report card broadsheet, smart RFID student ID cards, and graduation certificates pending template configuration and principal sign-off.',
    chips: [
      { label: 'Official Seal Verified', icon: 'check', tone: 'success' },
      { label: 'Broadsheet Draft', icon: 'hourglass_empty', tone: 'warning' },
    ],
    route: '/tenant-config/general-defaults',
    actionLabel: 'Continue Setup',
    blocking: 'Draft Assets Stored',
    nextStep: {
      title: 'Upload and approve the terminal Report Card broadsheet template (NERDC + Cambridge format)',
      hint: 'Required for Term 2 automated grading broadsheets across secondary campuses',
      hintIcon: 'description',
      cta: 'Configure',
      ctaIcon: 'tune',
    },
  },
  {
    id: 'fee-templates',
    step: 5,
    shortName: 'Fee Schedules',
    name: 'Fee Structure & Tuition Templates',
    icon: 'account_balance_wallet',
    iconCls: 'bg-red-50 text-red-600',
    progress: 0,
    summary:
      'Define standardized tuition schedules, mandatory PTA levies, laboratory fees, and termly boarding capitation. School administrators cannot issue term invoices until the trust approves master rates.',
    chips: [
      { label: 'Blocks Invoicing', icon: 'lock', tone: 'danger' },
      { label: 'Not Configured', icon: 'timer', tone: 'neutral' },
      { label: `${campusLabel} waiting`, tone: 'neutral' },
    ],
    route: '/tenant-config/fee-templates',
    actionLabel: 'Start Fee Setup',
    blocking: 'Blocking Finance Module',
    nextStep: {
      title: 'Configure the standardized Fee Structure and payment gateways for the next term',
      hint: 'Enables Paystack / Flutterwave direct parent settlement accounts',
      hintIcon: 'credit_card',
      cta: 'Set Up Fees',
      ctaIcon: 'payments',
    },
  },
]

// ----------------------------------------------------------------------------
// Helpers
// ----------------------------------------------------------------------------

const statusOf = (progress: number): ModuleStatus =>
  progress >= 100
    ? 'complete'
    : progress >= COMPLETE_THRESHOLD
      ? 'substantial'
      : progress > 0
        ? 'in-progress'
        : 'not-started'

const isDone = (m: ConfigModule) => m.progress >= COMPLETE_THRESHOLD

const chipTone: Record<Chip['tone'], string> = {
  success: 'bg-teal-50 text-teal-700',
  primary: 'bg-blue-50 text-blue-700',
  warning: 'bg-amber-50 text-amber-700',
  danger: 'bg-red-50 text-red-700',
  neutral: 'bg-slate-100 text-slate-600',
}

const cardShadow =
  'shadow-[0_1px_3px_0_rgba(15,23,42,0.04),0_6px_16px_-4px_rgba(15,23,42,0.03)]'

function Icon({ name, className = '' }: { name: string; className?: string }) {
  return (
    <span className={`material-symbols-outlined leading-none ${className}`} aria-hidden="true">
      {name}
    </span>
  )
}

function StatusChip({ chip }: { chip: Chip }) {
  return (
    <span
      className={`px-2.5 py-1 rounded-full text-[11px] font-bold tracking-wide flex items-center gap-1 ${chipTone[chip.tone]}`}
    >
      {chip.icon && <Icon name={chip.icon} className="text-[13px]" />}
      {chip.label}
    </span>
  )
}

function useOnlineStatus() {
  const [online, setOnline] = useState(() => navigator.onLine)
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

// ----------------------------------------------------------------------------
// Page
// ----------------------------------------------------------------------------

export default function TenantConfigOverviewPage() {
  const navigate = useNavigate()
  const online = useOnlineStatus()

  // Academic Calendar card reflects the real academic_sessions / academic_terms
  const { sessions, currentSession, currentTerm } = useSessionOptions()
  const termCount = sessions.reduce((n, s) => n + s.terms.length, 0)
  const modules = MODULES.map((m) =>
    m.id !== 'academic-calendar'
      ? m
      : {
          ...m,
          summary: `${sessions.length} academic session${sessions.length === 1 ? '' : 's'} configured with ${termCount} term${termCount === 1 ? '' : 's'}.`,
          chips: [
            currentSession
              ? { label: `${currentSession.name} ${currentTerm?.name ?? ''} Active`.replace(/\s+/g, ' '), icon: 'schedule', tone: 'success' as const }
              : { label: 'No active session', icon: 'schedule', tone: 'warning' as const },
          ],
        }
  )
  const completed = modules.filter(isDone)
  const pending = modules.filter((m) => !isDone(m))
  const overallProgress = Math.round(modules.reduce((sum, m) => sum + m.progress, 0) / modules.length)
  const allComplete = modules.every((m) => m.progress >= 100)
  // Next steps: pending modules first (in blueprint order), then any not-quite-100% completed ones
  const nextSteps = [...pending, ...completed.filter((m) => m.progress < 100)].slice(0, 3)
  const firstPending = pending[0]

  return (
    <div className="min-h-screen bg-slate-50">
      <TenantAdminSidebar />
      <div className="pl-72 pt-16">
        <PageHeader />
        <main className="relative min-h-screen px-8 py-8 w-full overflow-hidden">
          {/* Ambient glow */}
          <div className="absolute -top-32 -left-20 w-96 h-96 rounded-full bg-blue-600/5 blur-3xl pointer-events-none" />
          <div className="absolute top-20 right-0 w-80 h-80 rounded-full bg-teal-300/20 blur-3xl pointer-events-none" />

          <div className="relative flex flex-col w-full max-w-7xl mx-auto">
            {/* ── Header ─────────────────────────────────────────────── */}
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 pb-6">
              <div className="flex flex-col gap-2 max-w-3xl">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-[11px] font-bold uppercase tracking-widest bg-blue-100 text-blue-800 px-3 py-1 rounded-full flex items-center gap-1.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-blue-700 animate-pulse" />
                    Multi-Campus Central Governance
                  </span>
                  <span className="text-xs text-slate-500 flex items-center gap-1">
                    <Icon name="corporate_fare" className="text-[14px]" /> {TENANT.code}
                  </span>
                </div>
                <h1 className="text-4xl font-bold tracking-tight text-slate-900">
                  Tenant Configuration Dashboard
                </h1>
                <p className="text-base text-slate-600 leading-relaxed">
                  Master control panel to configure foundational academic structures inherited by
                  all {campusLabel} across your educational trust.
                </p>
              </div>
              <div className="flex items-center gap-3 shrink-0">
                <button
                  onClick={() => navigate('/tenant-admin/audit-logs')}
                  className="flex items-center gap-2 px-4 py-2.5 rounded-lg bg-white hover:bg-slate-100 text-slate-800 text-sm font-semibold transition-all shadow-sm"
                >
                  <Icon name="history_edu" className="text-[18px] text-teal-600" />
                  Version History (v4.2)
                </button>
                <button
                  disabled={!allComplete}
                  title={allComplete ? undefined : 'Complete all modules to commit enforcements'}
                  className="flex items-center gap-2 px-5 py-2.5 rounded-lg bg-blue-700 hover:bg-blue-600 text-white text-sm font-semibold shadow-[0_4px_14px_rgba(0,74,198,0.25)] transition-all disabled:bg-slate-300 disabled:shadow-none disabled:cursor-not-allowed"
                >
                  <Icon name="verified_user" className="text-[18px]" />
                  Commit All Enforcements
                </button>
              </div>
            </div>

            {/* ── Welcome banner ─────────────────────────────────────── */}
            <div className="relative overflow-hidden rounded-xl bg-gradient-to-r from-blue-700 to-blue-600 p-6 lg:p-8 text-white shadow-[0_8px_24px_-4px_rgba(0,74,198,0.28)] mb-8">
              <div className="absolute -right-8 -bottom-10 opacity-10 pointer-events-none">
                <Icon name="shield_with_house" className="text-[240px]" />
              </div>
              <div className="relative z-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
                <div className="flex items-start gap-4">
                  <div className="w-12 h-12 rounded-xl bg-white/15 backdrop-blur-md flex items-center justify-center shrink-0">
                    <Icon name="school" className="text-[28px] text-teal-200" />
                  </div>
                  <div className="flex flex-col">
                    <div className="flex items-center gap-2">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-teal-200">
                        {allComplete ? 'Tenant Fully Provisioned' : 'Tenant Provisioning Active'}
                      </span>
                      <span className="w-1 h-1 rounded-full bg-teal-200" />
                      <span className="text-xs text-blue-200">ID: {TENANT.id}</span>
                    </div>
                    <h2 className="text-2xl font-semibold mt-0.5">Welcome back, {TENANT.name}!</h2>
                    <p className="text-sm text-blue-100 max-w-2xl mt-1">
                      {allComplete
                        ? 'All configuration modules are complete. Every member campus now inherits your standards.'
                        : 'Complete your tenant setup to standardize academic operations across all member campuses.'}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-3 shrink-0 self-stretch md:self-auto justify-end">
                  <div className="hidden sm:flex flex-col text-right mr-1">
                    <span className="text-[11px] font-bold uppercase text-teal-200">Network Topology</span>
                    <span className="text-xs text-blue-200">{TENANT.activeSchools} Campuses Synced</span>
                  </div>
                  {firstPending && (
                    <button
                      onClick={() => navigate(firstPending.route)}
                      className="px-4 py-2.5 rounded-lg bg-white text-blue-700 text-sm font-semibold shadow-sm hover:bg-blue-50 transition-all flex items-center gap-2"
                    >
                      <Icon name="play_circle" className="text-[18px]" />
                      Resume Setup Tour
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* ── Overall progress ───────────────────────────────────── */}
            <div className={`rounded-xl bg-white p-6 lg:p-7 ${cardShadow} mb-10`}>
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6 pb-6">
                <div className="flex items-center gap-4">
                  <div className="w-14 h-14 rounded-xl bg-blue-50 flex items-center justify-center text-blue-700 shrink-0">
                    <Icon name="task_alt" className="text-[32px]" />
                  </div>
                  <div>
                    <div className="flex items-center gap-3 flex-wrap">
                      <h3 className="text-3xl font-bold text-slate-900">
                        Overall Setup Progress: {overallProgress}%
                      </h3>
                      <span className="px-2.5 py-0.5 rounded-full bg-teal-50 text-teal-700 text-[11px] font-bold uppercase">
                        {completed.length} of {modules.length} Modules Complete
                      </span>
                    </div>
                    <p className="text-sm text-slate-600 mt-1">
                      {allComplete
                        ? 'All statutory baselines are established across the trust.'
                        : `Statutory academic baselines are established. Complete the remaining ${pending.length} module${pending.length === 1 ? '' : 's'} to unlock automated school-level ledger reconciliation and report cards.`}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-3 flex-wrap">
                  <div className="flex items-center gap-3 px-4 py-2.5 rounded-xl bg-slate-100">
                    <Icon name="dns" className="text-teal-600 text-[22px]" />
                    <div className="flex flex-col">
                      <span className="text-[11px] font-bold text-slate-500 uppercase">Tenant Replicas</span>
                      <span className="text-sm font-semibold text-slate-900">
                        {TENANT.activeSchools} Nodes Up-to-Date
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 px-4 py-2.5 rounded-xl bg-slate-100">
                    <Icon name="pending_actions" className="text-amber-600 text-[22px]" />
                    <div className="flex flex-col">
                      <span className="text-[11px] font-bold text-slate-500 uppercase">Mandatory Blocks</span>
                      <span className={`text-sm font-semibold ${pending.length ? 'text-red-600' : 'text-teal-700'}`}>
                        {pending.length ? `${pending.length} Steps Left` : 'None'}
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Multi-segment progress bar: each module owns 1/N of the track */}
              <div className="flex flex-col gap-2 pt-2">
                <div className="h-3.5 w-full rounded-full bg-slate-100 flex gap-1 p-0.5">
                  {modules.map((m) => {
                    const status = statusOf(m.progress)
                    return (
                      <div
                        key={m.id}
                        className="h-full flex-1 rounded-full bg-slate-200/70 overflow-hidden"
                        title={`${m.name} - ${m.progress}%`}
                      >
                        <div
                          className={`h-full rounded-full transition-all duration-700 ${
                            status === 'complete'
                              ? 'bg-blue-700'
                              : status === 'substantial'
                                ? 'bg-blue-700/80'
                                : 'bg-amber-400'
                          }`}
                          style={{ width: `${m.progress}%` }}
                        />
                      </div>
                    )
                  })}
                </div>
                <div className="grid grid-cols-2 md:grid-cols-5 gap-2 pt-2 text-xs font-semibold">
                  {modules.map((m) => {
                    const status = statusOf(m.progress)
                    const done = status === 'complete' || status === 'substantial'
                    return (
                      <button
                        key={m.id}
                        onClick={() => navigate(m.route)}
                        className={`flex items-center gap-1.5 text-left hover:underline ${
                          done ? 'text-blue-700' : status === 'in-progress' ? 'text-amber-700' : 'text-slate-500'
                        }`}
                      >
                        <Icon
                          name={done ? 'check_circle' : status === 'in-progress' ? 'hourglass_top' : 'radio_button_unchecked'}
                          className={`text-[16px] ${done ? 'text-teal-600' : ''}`}
                        />
                        {m.step}. {m.shortName}
                      </button>
                    )
                  })}
                </div>
              </div>
            </div>

            {/* ── Completed modules ──────────────────────────────────── */}
            {completed.length > 0 && (
              <section className="flex flex-col gap-4 mb-10">
                <SectionHeader
                  icon="verified"
                  iconClass="bg-teal-50 text-teal-600"
                  title="Completed Modules"
                  badge={`${completed.length}/${modules.length} Complete`}
                  badgeClass="bg-teal-100 text-teal-800"
                  subtitle="Foundations enforced across Nursery, Primary, Junior and Senior Secondary campuses."
                  aside={
                    <span className="text-[11px] font-bold uppercase text-teal-700 tracking-wider hidden sm:block">
                      Realtime Synced
                    </span>
                  }
                />
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
                  {completed.map((m) => (
                    <CompletedCard key={m.id} module={m} onOpen={() => navigate(m.route)} />
                  ))}
                </div>
              </section>
            )}

            {/* ── Incomplete & action required ───────────────────────── */}
            {pending.length > 0 && (
              <section className="flex flex-col gap-4 mb-10">
                <SectionHeader
                  icon="warning"
                  iconClass="bg-red-50 text-red-600"
                  title="Incomplete & Action Required"
                  badge={`${pending.length}/${modules.length} Pending`}
                  badgeClass="bg-red-100 text-red-800"
                  subtitle="These configurations are required prior to generating term bills or releasing broadsheets."
                  aside={
                    <span className="text-[11px] font-bold uppercase text-red-600 tracking-wider hidden sm:block">
                      Requires Immediate Review
                    </span>
                  }
                />
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {/* Most critical (lowest progress) first */}
                  {[...pending]
                    .sort((a, b) => a.progress - b.progress)
                    .map((m) => (
                      <PendingCard key={m.id} module={m} onOpen={() => navigate(m.route)} />
                    ))}
                </div>
              </section>
            )}

            {/* ── Next recommended steps ─────────────────────────────── */}
            {nextSteps.length > 0 && (
              <section className="flex flex-col gap-4 mb-10">
                <SectionHeader
                  icon="route"
                  iconClass="bg-blue-50 text-blue-700"
                  title="Next Recommended Steps"
                  badge="Guided Blueprint"
                  badgeClass="text-blue-700"
                  subtitle={`Ordered tasks to achieve 100% operational certification for ${TENANT.name}.`}
                  aside={
                    <span className="text-[11px] font-bold uppercase text-slate-500">
                      {nextSteps.length} Action{nextSteps.length === 1 ? '' : 's'} Queued
                    </span>
                  }
                />
                <div className="flex flex-col gap-3">
                  {nextSteps.map((m, i) => {
                    const isLast = i === nextSteps.length - 1
                    return (
                      <div
                        key={m.id}
                        className={`rounded-xl bg-white p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${cardShadow} hover:shadow-md transition-shadow`}
                      >
                        <div className="flex items-center gap-4">
                          <div className="w-10 h-10 rounded-full bg-blue-700 text-white flex items-center justify-center text-lg font-semibold shrink-0">
                            {i + 1}
                          </div>
                          <div className="flex flex-col">
                            <span className="text-sm font-semibold text-slate-900">{m.nextStep.title}</span>
                            <span className="text-xs text-slate-600 flex items-center gap-2 mt-0.5">
                              <Icon name={m.nextStep.hintIcon} className="text-[14px] text-amber-600" />
                              {m.nextStep.hint}
                            </span>
                          </div>
                        </div>
                        <button
                          onClick={() => navigate(m.route)}
                          className={`shrink-0 px-5 py-2 rounded-lg text-sm font-semibold transition-all flex items-center justify-center gap-2 ${
                            isLast
                              ? 'bg-blue-700 hover:bg-blue-600 text-white shadow-sm'
                              : 'bg-slate-100 hover:bg-blue-700 hover:text-white text-blue-700'
                          }`}
                        >
                          {m.nextStep.cta}
                          <Icon name={m.nextStep.ctaIcon} className="text-[16px]" />
                        </button>
                      </div>
                    )
                  })}
                </div>
              </section>
            )}

            {/* ── Downstream propagation strip ───────────────────────── */}
            <div className="rounded-xl bg-slate-100 p-6 lg:p-7 shadow-sm mb-12 flex flex-col lg:flex-row items-center justify-between gap-6">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 rounded-xl bg-teal-100 flex items-center justify-center text-teal-700 shrink-0">
                  <Icon name="network_cell" className="text-[26px]" />
                </div>
                <div className="flex flex-col">
                  <h4 className="text-lg font-semibold text-slate-900">Downstream Node Synchronization Mesh</h4>
                  <p className="text-xs text-slate-600">
                    Changes committed to this master configuration are propagated to the local offline nodes
                    in Lagos, Abuja, Ibadan, Port Harcourt, and Kano branches.
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <span className="px-3 py-1.5 rounded-full bg-white text-teal-700 text-xs font-semibold flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-teal-600" />
                  {TENANT.activeSchools}/{TENANT.totalSchools} Healthy Replicas
                </span>
                <button
                  onClick={() => navigate('/tenant-admin/audit-logs')}
                  className="px-4 py-2 rounded-lg bg-slate-200 hover:bg-slate-300 text-slate-800 text-xs font-semibold transition-colors"
                >
                  Diagnostic Logs
                </button>
              </div>
            </div>

            {/* ── Compliance footer ──────────────────────────────────── */}
            <div className="pt-6 pb-12 flex flex-col md:flex-row items-start md:items-center justify-between gap-4 text-slate-600">
              <div className="flex items-center gap-3">
                <div className="w-7 h-7 rounded-full bg-slate-200 flex items-center justify-center text-teal-700 shrink-0">
                  <Icon name="gavel" className="text-[16px]" />
                </div>
                <p className="text-xs max-w-3xl leading-relaxed">
                  All configurations created here propagate to all {TENANT.activeSchools} active school
                  databases. Personal data handling follows the Nigeria Data Protection Act (NDPA) 2023.
                </p>
              </div>
              <span className="text-[11px] font-bold uppercase text-slate-400 shrink-0">CET Multi-Tenant Core</span>
            </div>
          </div>
        </main>
        <PageFooter />
      </div>

      {/* Connectivity pill */}
      <div
        className={`fixed bottom-6 right-6 z-50 flex items-center gap-2.5 px-4 py-2.5 rounded-full text-white shadow-[0_8px_20px_-2px_rgba(37,99,235,0.4)] ${
          online ? 'bg-blue-700' : 'bg-slate-700'
        }`}
      >
        <span className={`w-2.5 h-2.5 rounded-full ${online ? 'bg-teal-300 animate-ping' : 'bg-amber-400'}`} />
        <Icon name={online ? 'offline_bolt' : 'cloud_off'} className="text-[18px]" />
        <div className="flex flex-col text-left">
          <span className="text-xs font-semibold leading-none">{online ? 'Online & Synced' : 'Offline'}</span>
          <span className="text-[10px] font-bold opacity-80 leading-none mt-0.5">
            {online ? 'Offline-first node' : 'Changes will sync when back online'}
          </span>
        </div>
      </div>
    </div>
  )
}

// ----------------------------------------------------------------------------
// Sub-components
// ----------------------------------------------------------------------------

function SectionHeader(props: {
  icon: string
  iconClass: string
  title: string
  badge: string
  badgeClass: string
  subtitle: string
  aside?: React.ReactNode
}) {
  return (
    <div className="flex items-center justify-between gap-4">
      <div className="flex items-center gap-3">
        <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${props.iconClass}`}>
          <Icon name={props.icon} className="text-[20px]" />
        </div>
        <div>
          <h3 className="text-lg font-semibold uppercase text-slate-900 flex items-center gap-2 flex-wrap">
            {props.title}
            <span className={`px-2 py-0.5 rounded-full text-[11px] font-bold normal-case tracking-wide ${props.badgeClass}`}>
              {props.badge}
            </span>
          </h3>
          <p className="text-xs text-slate-600">{props.subtitle}</p>
        </div>
      </div>
      {props.aside}
    </div>
  )
}

function CompletedCard({ module: m, onOpen }: { module: ConfigModule; onOpen: () => void }) {
  const full = m.progress >= 100
  return (
    <div
      className={`group rounded-xl bg-white p-6 ${cardShadow} hover:shadow-[0_12px_28px_-6px_rgba(37,99,235,0.12),0_4px_12px_-2px_rgba(15,23,42,0.04)] transition-all flex flex-col justify-between`}
    >
      <div>
        <div className="flex items-start justify-between gap-4 mb-4">
          <div className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${m.iconCls}`}>
            <Icon name={m.icon} className="text-[24px]" />
          </div>
          <StatusChip
            chip={
              full
                ? { label: '100% Complete', icon: 'check', tone: 'success' }
                : { label: `${m.progress}% Complete`, icon: 'timelapse', tone: 'primary' }
            }
          />
        </div>
        <h4 className="text-lg font-semibold text-slate-900 mb-2">{m.name}</h4>
        <p className="text-sm text-slate-600 mb-4">{m.summary}</p>
        <div className="flex flex-wrap items-center gap-1.5 mb-6">
          {m.chips.map((c) => (
            <StatusChip key={c.label} chip={c} />
          ))}
        </div>
      </div>
      <button
        onClick={onOpen}
        className="w-full py-2.5 px-4 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-sm font-semibold transition-colors flex items-center justify-center gap-2 group-hover:text-blue-700"
      >
        {m.actionLabel}
        <Icon name="arrow_forward" className="text-[16px] transition-transform group-hover:translate-x-0.5" />
      </button>
    </div>
  )
}

function PendingCard({ module: m, onOpen }: { module: ConfigModule; onOpen: () => void }) {
  const notStarted = statusOf(m.progress) === 'not-started'
  const accent = notStarted
    ? {
        bar: 'bg-red-600',
        shadow: 'shadow-[0_4px_20px_-4px_rgba(186,26,26,0.12)]',
        iconBox: 'bg-red-50 text-red-600',
        text: 'text-red-600',
        statusIcon: 'error',
        badge: { label: 'Critical Block', tone: 'danger' as const },
      }
    : {
        bar: 'bg-amber-400',
        shadow: 'shadow-[0_4px_20px_-4px_rgba(153,97,0,0.12)]',
        iconBox: 'bg-amber-50 text-amber-700',
        text: 'text-amber-700',
        statusIcon: 'pending',
        badge: { label: 'In Progress', tone: 'warning' as const },
      }

  return (
    <div className={`relative rounded-xl bg-white p-7 ${accent.shadow} flex flex-col justify-between overflow-hidden`}>
      <div className={`absolute top-0 left-0 right-0 h-1.5 ${accent.bar}`} />
      <div>
        <div className="flex items-start justify-between gap-4 mb-4">
          <div className="flex items-center gap-3">
            <div className={`w-12 h-12 rounded-xl flex items-center justify-center shrink-0 ${accent.iconBox}`}>
              <Icon name={m.icon} className="text-[26px]" />
            </div>
            <div>
              <h4 className="text-xl font-semibold text-slate-900">{m.name}</h4>
              <span className={`text-xs font-medium flex items-center gap-1 ${accent.text}`}>
                <Icon name={accent.statusIcon} className="text-[14px]" />
                {m.progress}% Complete{m.blocking ? ` • ${m.blocking}` : ''}
              </span>
            </div>
          </div>
          <div className="shrink-0">
            <StatusChip chip={accent.badge} />
          </div>
        </div>
        <p className="text-sm text-slate-600 mb-5">{m.summary}</p>
        <div className="flex flex-wrap items-center gap-2 mb-6">
          {m.chips.map((c) => (
            <StatusChip key={c.label} chip={c} />
          ))}
        </div>
      </div>
      <div className="pt-4 flex items-center justify-between gap-4">
        <span className="text-xs text-slate-500 hidden sm:block">Step {m.step} of Blueprint</span>
        <button
          onClick={onOpen}
          className={`w-full sm:w-auto px-6 py-3 rounded-lg text-sm font-semibold transition-all flex items-center justify-center gap-2 ${
            notStarted
              ? 'bg-blue-700 hover:bg-blue-600 text-white shadow-md hover:shadow-lg'
              : 'bg-slate-100 hover:bg-slate-200 text-slate-800'
          }`}
        >
          {notStarted && <Icon name="add_circle" className="text-[18px]" />}
          {m.actionLabel}
          <Icon name="arrow_forward" className="text-[16px]" />
        </button>
      </div>
    </div>
  )
}
