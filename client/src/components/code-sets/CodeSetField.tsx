// ============================================================================
// CODE SET FORM FIELDS
// ============================================================================
// Drop-in replacements for hard-coded option lists:
//
//   <CodeSetSelect codeSet="BLOOD_GROUP" name="bloodGroup" value={v} onChange={setV} />
//   <CodeSetRadioGroup codeSet="GENDER" name="gender" value={v} onChange={setV} />
//   <CodeSetCheckboxGroup codeSet="IMMUNIZATION" value={list} onChange={setList} />
//   <CodeSetLabel codeSet="GENOTYPE" value="SS" />
//
// Works controlled (value + onChange) or uncontrolled (defaultValue + name),
// so it can drop into plain <form>s that read values with FormData.
//
// Options are resolved by the server for the signed-in user's tenant (and
// school), so the same component shows each tenant its own values. The stored
// value is the option's `code` by default (or its `id` with valueKey="id").
//
// All fields read from ONE cached bundle of code sets, so a form with many
// code set fields makes no extra requests (see use-application-code-sets.ts).
// ============================================================================

import { useState, type ReactNode } from 'react'
import { useCodeSetOptions } from '@/hooks/use-application-code-sets'
import type { CodeSetOption } from '@/types'

type ValueKey = 'code' | 'id'

interface BaseProps {
  /** Code set code, e.g. "BLOOD_GROUP". */
  codeSet: string
  valueKey?: ValueKey
  /** Only show options whose parentCode matches (e.g. LGAs of a state). */
  parentCode?: string | null
  /** Keep a retired value visible when it is the current value (editing old records). */
  includeRetired?: boolean
  disabled?: boolean
  className?: string
}

const keyOf = (o: CodeSetOption, k: ValueKey) => (k === 'id' ? o.id : o.code)

function useFieldOptions(props: BaseProps, current: string[]) {
  const query = useCodeSetOptions(props.codeSet, { includeRetired: props.includeRetired })
  const k = props.valueKey ?? 'code'
  const options = (query.data?.options ?? []).filter(
    (o) =>
      (props.parentCode == null || o.parentCode === props.parentCode) &&
      // Retired options only appear if they're the record's current value
      (o.active || current.includes(keyOf(o, k)))
  )
  return { ...query, options, k }
}

function FieldStatus(props: { codeSet: string; isLoading: boolean; isError: boolean; isMissing: boolean; empty: boolean }) {
  if (props.isLoading) return <p className="text-xs text-slate-400 mt-1">Loading options…</p>
  if (props.isMissing)
    return (
      <p className="text-xs text-amber-700 mt-1">
        {props.codeSet} isn't set up yet. Ask your tenant admin to publish it in the Code Sets Hub.
      </p>
    )
  if (props.isError && props.empty)
    return <p className="text-xs text-red-600 mt-1">Couldn't load options. Check your connection.</p>
  return null
}

// ----------------------------------------------------------------------------
// Select
// ----------------------------------------------------------------------------

/** Controlled when `value` is passed, otherwise uncontrolled from `defaultValue`. */
function useMaybeControlled(value: string | null | undefined, defaultValue: string | undefined) {
  const [inner, setInner] = useState(defaultValue ?? '')
  const controlled = value !== undefined
  return [controlled ? value ?? '' : inner, controlled ? undefined : setInner] as const
}

export function CodeSetSelect(
  props: BaseProps & {
    value?: string | null
    defaultValue?: string
    onChange?: (value: string, option: CodeSetOption | undefined) => void
    name?: string
    id?: string
    placeholder?: string
    required?: boolean
    'aria-label'?: string
  }
) {
  const [current, setInner] = useMaybeControlled(props.value, props.defaultValue)
  const { options, k, isLoading, isError, isMissing } = useFieldOptions(props, current ? [current] : [])
  return (
    <>
      <select
        id={props.id}
        aria-label={props['aria-label']}
        name={props.name}
        required={props.required}
        disabled={props.disabled || isLoading}
        value={current}
        onChange={(e) => {
          setInner?.(e.target.value)
          props.onChange?.(e.target.value, options.find((o) => keyOf(o, k) === e.target.value))
        }}
        className={
          props.className ??
          'w-full px-4 py-3 rounded-xl bg-gray-50 text-gray-900 font-medium focus:outline-none focus:ring-2 focus:ring-blue-600 disabled:opacity-60'
        }
      >
        <option value="" disabled={props.required}>
          {props.placeholder ?? 'Select…'}
        </option>
        {options.map((o) => (
          <option key={o.id} value={keyOf(o, k)}>
            {o.label}
            {!o.active ? ' (retired)' : ''}
          </option>
        ))}
      </select>
      <FieldStatus codeSet={props.codeSet} isLoading={isLoading} isError={isError} isMissing={isMissing} empty={options.length === 0} />
    </>
  )
}

// ----------------------------------------------------------------------------
// Radio group / segmented buttons
// ----------------------------------------------------------------------------

export function CodeSetRadioGroup(
  props: BaseProps & {
    value?: string | null
    defaultValue?: string
    onChange?: (value: string, option: CodeSetOption) => void
    name: string
    /** Custom renderer, e.g. for card-style options. */
    renderOption?: (option: CodeSetOption, selected: boolean) => ReactNode
  }
) {
  const [current, setInner] = useMaybeControlled(props.value, props.defaultValue)
  const { options, k, isLoading, isError, isMissing } = useFieldOptions(props, current ? [current] : [])
  return (
    <div className={props.className ?? 'flex flex-wrap gap-2'} role="radiogroup">
      {options.map((o) => {
        const selected = current === keyOf(o, k)
        return (
          <label key={o.id} className={props.renderOption ? 'cursor-pointer' : `inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold cursor-pointer transition-colors ${selected ? 'bg-blue-600 text-white' : 'bg-gray-100 text-gray-700 hover:bg-gray-200'}`}>
            <input
              type="radio"
              className="sr-only"
              name={props.name}
              value={keyOf(o, k)}
              checked={selected}
              disabled={props.disabled}
              onChange={() => {
                setInner?.(keyOf(o, k))
                props.onChange?.(keyOf(o, k), o)
              }}
            />
            {props.renderOption ? props.renderOption(o, selected) : o.label}
          </label>
        )
      })}
      <FieldStatus codeSet={props.codeSet} isLoading={isLoading} isError={isError} isMissing={isMissing} empty={options.length === 0} />
    </div>
  )
}

// ----------------------------------------------------------------------------
// Checkbox group (multi-select)
// ----------------------------------------------------------------------------

export function CodeSetCheckboxGroup(
  props: BaseProps & {
    value: string[]
    onChange: (value: string[]) => void
    /** Names the checkboxes so plain forms can read the selection with FormData.getAll(name). */
    name?: string
  }
) {
  const { options, k, isLoading, isError, isMissing } = useFieldOptions(props, props.value)
  const toggle = (key: string) =>
    props.onChange(props.value.includes(key) ? props.value.filter((v) => v !== key) : [...props.value, key])

  return (
    <div className={props.className ?? 'flex flex-wrap gap-2'}>
      {options.map((o) => {
        const key = keyOf(o, k)
        const checked = props.value.includes(key)
        return (
          <label
            key={o.id}
            className={`inline-flex items-center gap-2 px-3 py-2 rounded-xl text-sm cursor-pointer transition-colors ${
              checked ? 'bg-blue-50 text-blue-800 ring-1 ring-blue-200' : 'bg-gray-50 text-gray-700 hover:bg-gray-100'
            }`}
          >
            <input
              type="checkbox"
              name={props.name}
              value={key}
              checked={checked}
              disabled={props.disabled}
              onChange={() => toggle(key)}
              className="w-4 h-4 rounded text-blue-600"
            />
            {o.label}
          </label>
        )
      })}
      <FieldStatus codeSet={props.codeSet} isLoading={isLoading} isError={isError} isMissing={isMissing} empty={options.length === 0} />
    </div>
  )
}

// ----------------------------------------------------------------------------
// Read-only label (tables, profiles) — resolves retired values too
// ----------------------------------------------------------------------------

export function CodeSetLabel({
  codeSet,
  value,
  valueKey = 'code',
  fallback,
}: {
  codeSet: string
  value: string | null | undefined
  valueKey?: ValueKey
  fallback?: ReactNode
}) {
  const { data } = useCodeSetOptions(codeSet, { includeRetired: true, enabled: !!value })
  if (!value) return <>{fallback ?? '—'}</>
  const option = data?.options.find((o) => keyOf(o, valueKey) === value)
  return <>{option?.label ?? fallback ?? value}</>
}
