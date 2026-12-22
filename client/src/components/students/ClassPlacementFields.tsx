// ============================================================================
// CLASS PLACEMENT FIELDS (enroll-student, Section I)
// ============================================================================
// Session & term   -> the school's current academic session (academic calendar API), or,
//                     for an admitted applicant, the session and term their intake is for
// Class level      -> class levels for the selected tier (class-arms API)
// Arm allocation   -> class arms created for that level in this school
// Everything is scoped server-side to the signed-in user's tenant and school.
// ============================================================================

import { useEffect, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAcademicSessions, useCalendarSummary } from '@/hooks/use-academic-calendar'
import { useAvailableClassNames, useClassArms } from '@/hooks/use-class-arms'
import type { ClassArm, SchoolSection } from '@/types/class-arm'

export interface PlacementValue {
  academicSessionId: string
  academicTermId: string
  /** Class level display name, e.g. "Primary 4" / "JSS 1" (matches ClassArm.classNameDisplay) */
  classLevel: string
  classArmId: string
}

export const EMPTY_PLACEMENT: PlacementValue = { academicSessionId: '', academicTermId: '', classLevel: '', classArmId: '' }

const selectCls =
  'w-full px-4 py-3 rounded-xl bg-gray-50 text-gray-900 font-medium focus:outline-none focus:ring-2 focus:ring-blue-600 disabled:opacity-60'

const armLabel = (a: ClassArm) =>
  `${a.fullName} • ${a.currentEnrollment}/${a.capacity}${a.isFull ? ' – FULL' : ` (${a.availableCapacity} free)`}`

export function ClassPlacementFields({
  section,
  levelLabel,
  armLabelText = 'Arm / Section Allocation',
  armsAsCards = false,
  value,
  onChange,
  levelLocked = false,
  admittedFor,
}: {
  /** An admitted applicant joins the session (and, by default, the term) of their intake */
  admittedFor?: { sessionId: string; termId: string | null; intakeName: string }
  section: SchoolSection
  /** The class was decided elsewhere (the admission offer): it cannot be changed here. */
  levelLocked?: boolean
  levelLabel: string
  armLabelText?: string
  /** Early Years shows arms ("learning pods") as cards */
  armsAsCards?: boolean
  value: PlacementValue
  onChange: (next: PlacementValue) => void
}) {
  const navigate = useNavigate()
  const { data: calendar, isLoading: summaryLoading } = useCalendarSummary()
  const { data: allSessions = [], isLoading: sessionsLoading } = useAcademicSessions()
  const calendarLoading = summaryLoading || (!!admittedFor && sessionsLoading)
  const { data: levels = [], isLoading: levelsLoading } = useAvailableClassNames(section)
  const { data: sectionArms = [], isLoading: armsLoading } = useClassArms({ section })

  const session = admittedFor
    ? allSessions.find((s) => s.id === admittedFor.sessionId) ?? null
    : calendar?.currentSession ?? null
  const terms = useMemo(() => (session?.terms ?? []).filter((t) => t.status !== 'COMPLETED'), [session])

  // Default to the intake's joining term, else the active term of the current session
  useEffect(() => {
    if (!session) return
    if (value.academicTermId && value.academicSessionId === session.id) return
    const term =
      (admittedFor?.termId ? terms.find((t) => t.id === admittedFor.termId) : undefined) ??
      (session.id === calendar?.currentSession?.id ? calendar?.currentTerm : undefined) ??
      terms[0]
    if (term) onChange({ ...value, academicSessionId: session.id, academicTermId: term.id })
  }, [session, admittedFor?.termId, calendar?.currentSession?.id, calendar?.currentTerm, terms, value, onChange])

  // Arms usable for this session: active, and either session-less or tied to this session
  const usableArms = useMemo(
    () =>
      sectionArms.filter(
        (a) => a.isActive && !a.deletedAt && (!a.academicYearId || !session || a.academicYearId === session.id)
      ),
    [sectionArms, session]
  )
  const armsForLevel = usableArms.filter((a) => a.classNameDisplay === value.classLevel)
  const armCount = (level: string) => usableArms.filter((a) => a.classNameDisplay === level).length
  const selectedArm = armsForLevel.find((a) => a.id === value.classArmId) ?? null

  // Levels come back as display names (backend ClassName serializes via @JsonValue)
  const levelNames = levels as unknown as string[]

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {/* Session & term */}
        <div className="space-y-2">
          <label className="block text-sm font-semibold text-gray-900 mb-2">
            Academic Session &amp; Term <span className="text-red-600">*</span>
          </label>
          <select
            required
            value={value.academicTermId}
            disabled={calendarLoading || !session}
            onChange={(e) => onChange({ ...value, academicSessionId: session?.id ?? '', academicTermId: e.target.value })}
            className={selectCls}
          >
            <option value="" disabled>
              {calendarLoading ? 'Loading calendar…' : session ? 'Select term' : admittedFor ? 'Session not found' : 'No current session'}
            </option>
            {session &&
              terms.map((t) => (
                <option key={t.id} value={t.id}>
                  {session.name} Session • {t.name}
                  {t.status === 'ACTIVE' ? ' (Current)' : ' (Advance Entry)'}
                </option>
              ))}
          </select>
          {!calendarLoading && !session ? (
            <p className="text-xs text-amber-700">
              {admittedFor
                ? `The session of ${admittedFor.intakeName} is no longer in the calendar. Ask your admin to check the intake.`
                : 'No current academic session. Ask your tenant admin to activate one in the Academic Calendar.'}
            </p>
          ) : admittedFor ? (
            <p className="text-xs text-gray-500">Admitted through {admittedFor.intakeName}, for the {session?.name} session.</p>
          ) : (
            <p className="text-xs text-gray-500">From the active institutional calendar.</p>
          )}
        </div>

        {/* Class level */}
        <div className="space-y-2">
          <label className="block text-sm font-semibold text-gray-900 mb-2">
            {levelLabel} <span className="text-red-600">*</span>
          </label>
          <select
            required
            value={value.classLevel}
            disabled={levelsLoading || levelLocked}
            title={levelLocked ? 'The class the child was admitted to' : undefined}
            onChange={(e) => onChange({ ...value, classLevel: e.target.value, classArmId: '' })}
            className={selectCls}
          >
            <option value="" disabled>
              {levelsLoading ? 'Loading class levels…' : 'Select class level'}
            </option>
            {levelNames.map((level) => {
              const n = armCount(level)
              return (
                <option key={level} value={level}>
                  {level} {armsLoading ? '' : n === 0 ? '• no arms yet' : `• ${n} arm${n === 1 ? '' : 's'}`}
                </option>
              )
            })}
          </select>
        </div>

        {/* Arm allocation (select variant) */}
        {!armsAsCards && (
          <div className="space-y-2">
            <label className="block text-sm font-semibold text-gray-900 mb-2">
              {armLabelText} <span className="text-red-600">*</span>
            </label>
            <select
              required
              value={value.classArmId}
              disabled={!value.classLevel || armsLoading || armsForLevel.length === 0}
              onChange={(e) => onChange({ ...value, classArmId: e.target.value })}
              className={selectCls}
            >
              <option value="" disabled>
                {!value.classLevel ? 'Select a class level first' : armsForLevel.length === 0 ? 'No arms for this level' : 'Select arm'}
              </option>
              {armsForLevel.map((a) => (
                <option key={a.id} value={a.id} disabled={a.isFull}>
                  {armLabel(a)}
                </option>
              ))}
            </select>
            <ArmHint level={value.classLevel} arms={armsForLevel} selected={selectedArm} onCreate={() => navigate('/classes-management')} />
          </div>
        )}
      </div>

      {/* Arm allocation (cards variant) */}
      {armsAsCards && (
        <div className="p-4 rounded-xl bg-gray-50">
          <div className="flex items-center justify-between mb-3">
            <label className="text-sm font-bold text-gray-900">
              {armLabelText} <span className="text-red-600">*</span>
            </label>
            {selectedArm && (
              <span className="text-xs font-bold text-green-600">
                Capacity: {selectedArm.currentEnrollment}/{selectedArm.capacity} spaces
              </span>
            )}
          </div>
          {armsForLevel.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {armsForLevel.map((a) => {
                const selected = a.id === value.classArmId
                return (
                  <button
                    key={a.id}
                    type="button"
                    disabled={a.isFull}
                    onClick={() => onChange({ ...value, classArmId: a.id })}
                    className={`p-3 rounded-xl bg-white text-left flex items-center justify-between disabled:opacity-50 disabled:cursor-not-allowed ${
                      selected ? 'ring-2 ring-blue-600' : 'hover:ring-1 hover:ring-gray-300'
                    }`}
                  >
                    <div>
                      <div className="font-semibold text-gray-900">{a.fullName}</div>
                      <div className="text-sm text-gray-600">{a.leadCaregiverName ?? 'No lead educator assigned'}</div>
                    </div>
                    <span className={`text-xs ${a.isFull ? 'text-red-600 font-bold' : 'text-gray-500'}`}>
                      {a.isFull ? 'FULL' : `${a.currentEnrollment}/${a.capacity}`}
                    </span>
                  </button>
                )
              })}
            </div>
          ) : (
            <ArmHint level={value.classLevel} arms={armsForLevel} selected={null} onCreate={() => navigate('/classes-management')} />
          )}
        </div>
      )}

      {/* Lead educator / form teacher of the chosen arm */}
      {selectedArm && (
        <div className="max-w-md">
          <label className="block text-sm font-semibold text-gray-900 mb-2">
            {section === 'EARLY_YEARS' ? 'Assigned Lead Educator' : 'Assigned Homeroom Form Teacher'}
          </label>
          <div className="px-4 py-3 rounded-xl bg-gray-50">
            {selectedArm.leadCaregiverName ? (
              <>
                <p className="font-semibold text-gray-900 text-sm">{selectedArm.leadCaregiverName}</p>
                {selectedArm.leadCaregiverEmail && <p className="text-xs text-gray-600">{selectedArm.leadCaregiverEmail}</p>}
              </>
            ) : (
              <p className="text-sm text-gray-500">No lead educator assigned to {selectedArm.fullName} yet.</p>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

function ArmHint({
  level,
  arms,
  selected,
  onCreate,
}: {
  level: string
  arms: ClassArm[]
  selected: ClassArm | null
  onCreate: () => void
}) {
  if (!level) return <p className="text-xs text-gray-500">Pick a class level to see its arms.</p>
  if (arms.length === 0)
    return (
      <p className="text-xs text-amber-700">
        No arms have been created for {level}.{' '}
        <button type="button" onClick={onCreate} className="font-semibold underline">
          Create one in Class Streams
        </button>
      </p>
    )
  if (selected)
    return (
      <p className="text-xs text-green-600 font-semibold">
        {selected.availableCapacity} space{selected.availableCapacity === 1 ? '' : 's'} available in {selected.fullName}
      </p>
    )
  return null
}
