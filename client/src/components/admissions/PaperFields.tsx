// The name and test-date fields of a test paper, shared by the new-paper form and the paper page.
// The name is built from the class and intake (same rule as the server); the school only adds an
// optional label. The date is bounded by today, the intake's opening and the joining term's end.

import { useSessionHolidays } from '@/hooks/use-academic-calendar'
import { FieldError, Icon, Req, inputCls, labelCls } from '@/components/admissions/ui'
import { paperDateRules, paperLabelError, paperName, type Intake } from '@/lib/admissions/meta'

export function PaperLabelField(props: {
  label: string
  level: string
  intake: Intake | undefined
  onChange: (label: string) => void
  disabled?: boolean
  error?: string
}) {
  const name = paperName(props.level, props.intake, props.label)
  return (
    <div>
      <label className={labelCls}>Label (optional)</label>
      <input
        value={props.label}
        maxLength={60}
        disabled={props.disabled}
        onChange={(e) => props.onChange(e.target.value)}
        placeholder="e.g. Resit, Saturday sitting"
        className={inputCls}
      />
      <FieldError msg={props.error ?? paperLabelError(props.label, props.level, props.intake)} />
      <div className="mt-2 rounded-lg bg-slate-50 px-3 py-2 flex items-center gap-2">
        <Icon name="badge" className="text-[18px] text-blue-700" />
        <div className="min-w-0">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Paper name</p>
          <p className="text-sm font-semibold text-slate-900 truncate">{name || 'Pick the intake and class'}</p>
        </div>
      </div>
      <p className="mt-1 text-xs text-slate-500">Made from the class and intake. Add a label only for a second paper of the same class, e.g. a resit.</p>
    </div>
  )
}

export function PaperDateField(props: {
  value: string
  intake: Intake | undefined
  onChange: (date: string) => void
  disabled?: boolean
  /** Show the error (after a save attempt, or once a date is picked) */
  showError: boolean
  /** A server error for the field */
  serverError?: string
}) {
  const { data: holidays = [] } = useSessionHolidays(props.intake?.sessionId ?? null)
  const rules = paperDateRules(props.intake, holidays)
  const error = props.serverError ?? (props.showError || props.value ? rules.error(props.value) : undefined)
  const warnings = error ? [] : rules.warnings(props.value)
  return (
    <div>
      <label className={labelCls}>
        Date <Req />
      </label>
      <input
        type="date"
        value={props.value}
        min={rules.min}
        max={rules.max}
        disabled={props.disabled}
        onChange={(e) => props.onChange(e.target.value)}
        className={inputCls}
      />
      <FieldError msg={error} />
      {warnings.map((w) => (
        <p key={w} className="mt-1 text-xs text-amber-700 flex items-start gap-1">
          <Icon name="warning" className="text-[14px] mt-px" /> {w}
        </p>
      ))}
      {!error && !warnings.length && props.intake?.termEnd && (
        <p className="mt-1 text-xs text-slate-500">
          Any day up to the end of {props.intake.termName} ({new Date(`${props.intake.termEnd}T00:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}).
        </p>
      )}
    </div>
  )
}
