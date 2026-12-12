// ============================================================================
// PHONE INPUT: the one phone field used across the system
// ============================================================================
// Same pattern as tenant-admin creation: a fixed "+234" prefix and the 10-digit
// Nigerian mobile number. Pasting "0803…", "+234 803…" or "234803…" works.
// The value it reports is always "+234XXXXXXXXXX" (or "" when empty), which is
// also what the backend stores.
//
//   <PhoneInput value={phone} onChange={setPhone} required />
//   <PhoneInput name="phone" defaultValue={staff.phone} />   // plain <form> + FormData
// ============================================================================

import { forwardRef, useState, type CSSProperties } from 'react'
import { PHONE_COUNTRY_CODE, phoneFieldError, toNationalDigits, toPhoneValue } from '@/lib/validations/phone'

const DEFAULT_CLS =
  'w-full pr-4 py-2.5 rounded-lg bg-gray-50 text-gray-900 text-sm placeholder:text-gray-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/30 transition-all disabled:opacity-60'

export interface PhoneInputProps {
  /** Controlled value in any accepted format. */
  value?: string | null
  /** Uncontrolled initial value. */
  defaultValue?: string | null
  /** Receives "+234XXXXXXXXXX" (partial while typing) or "". */
  onChange?: (value: string) => void
  onBlur?: () => void
  /** Adds a hidden input carrying the "+234…" value, for forms read with FormData. */
  name?: string
  id?: string
  required?: boolean
  disabled?: boolean
  /** Classes for the text box; left padding is set by the component to fit the prefix. */
  className?: string
  placeholder?: string
  /** Error from the parent (e.g. after submit). Otherwise the field validates itself on blur. */
  error?: string | null
  /** Label used in the field's own messages, e.g. "Guardian phone". */
  label?: string
  'aria-label'?: string
}

export const PhoneInput = forwardRef<HTMLInputElement, PhoneInputProps>(function PhoneInput(props, ref) {
  const controlled = props.value !== undefined
  const [inner, setInner] = useState(() => toNationalDigits(props.defaultValue))
  const [touched, setTouched] = useState(false)
  const national = controlled ? toNationalDigits(props.value) : inner

  const ownError = touched ? phoneFieldError(national, { required: props.required, label: props.label }) : null
  const error = props.error ?? ownError
  const padding: CSSProperties = { paddingLeft: '3.75rem' }

  return (
    <div>
      <div className="relative">
        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm font-semibold text-gray-500 select-none pointer-events-none">
          {PHONE_COUNTRY_CODE}
        </span>
        <input
          ref={ref}
          id={props.id}
          type="tel"
          inputMode="numeric"
          autoComplete="tel-national"
          aria-label={props['aria-label']}
          aria-invalid={!!error}
          required={props.required}
          disabled={props.disabled}
          placeholder={props.placeholder ?? '803 123 4567'}
          value={national}
          onChange={(e) => {
            const next = toNationalDigits(e.target.value)
            if (!controlled) setInner(next)
            props.onChange?.(toPhoneValue(next))
          }}
          onBlur={() => {
            setTouched(true)
            props.onBlur?.()
          }}
          className={`${props.className ?? DEFAULT_CLS} ${error ? 'ring-2 ring-red-400/60' : ''}`}
          style={padding}
        />
        {props.name && <input type="hidden" name={props.name} value={toPhoneValue(national)} />}
      </div>
      {error && <p className="text-xs text-red-600 mt-1">{error}</p>}
    </div>
  )
})
