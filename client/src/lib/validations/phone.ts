// ============================================================================
// NIGERIAN PHONE NUMBER VALIDATION
// ============================================================================

/**
 * Validates Nigerian phone numbers
 *
 * Accepted formats:
 * - 0XXXXXXXXXX (11 digits starting with 0)
 * - +234XXXXXXXXXX (13 characters with country code)
 * - 234XXXXXXXXXX (12 digits with country code)
 *
 * Valid prefixes: 070, 080, 081, 090, 091, 070X, 080X, 081X, 090X, 091X
 */

const NIGERIAN_PHONE_REGEX = /^(\+?234|0)[7-9][0-1]\d{8}$/

/** The 10 digits after +234 (no leading 0), e.g. 8031234567. */
const NATIONAL_REGEX = /^[7-9][0-1]\d{8}$/

export const PHONE_COUNTRY_CODE = '+234'
export const PHONE_NATIONAL_LENGTH = 10
export const PHONE_FORMAT_HINT = '10 digits after +234, e.g. 803 123 4567'

/**
 * The national part of any accepted spelling: "08031234567", "+234 803 123 4567",
 * "2348031234567" and "8031234567" all give "8031234567". Partial input gives the
 * digits typed so far (max 10).
 */
export function toNationalDigits(value: string | null | undefined): string {
  let digits = (value ?? '').replace(/\D/g, '')
  if (digits.startsWith('234') && digits.length > PHONE_NATIONAL_LENGTH) digits = digits.slice(3)
  digits = digits.replace(/^0+/, '')
  return digits.slice(0, PHONE_NATIONAL_LENGTH)
}

/** "+2348031234567", or "" when nothing is entered. Partial numbers stay partial (and fail validation). */
export function toPhoneValue(value: string | null | undefined): string {
  const national = toNationalDigits(value)
  return national ? PHONE_COUNTRY_CODE + national : ''
}

/** Same rule as tenant-admin creation and the backend: +234 followed by a 10-digit Nigerian mobile number. */
export function phoneFieldError(value: string | null | undefined, opts: { required?: boolean; label?: string } = {}): string | null {
  const label = opts.label ?? 'Phone number'
  const national = toNationalDigits(value)
  if (!national) return opts.required ? `${label} is required` : null
  if (national.length < PHONE_NATIONAL_LENGTH) return `${label} must be ${PHONE_FORMAT_HINT}`
  if (!NATIONAL_REGEX.test(national)) return `${label} is not a valid Nigerian mobile number (${PHONE_FORMAT_HINT})`
  return null
}

/** For display: "+234 803 123 4567". Falls back to the raw value for numbers in another format. */
export function displayPhone(value: string | null | undefined): string {
  if (!value) return ''
  const national = toNationalDigits(value)
  if (!NATIONAL_REGEX.test(national)) return value
  return `${PHONE_COUNTRY_CODE} ${national.slice(0, 3)} ${national.slice(3, 6)} ${national.slice(6)}`
}

export function isValidNigerianPhoneNumber(phone: string | null | undefined): boolean {
  if (!phone) return false

  // Remove all whitespace and dashes
  const cleaned = phone.replace(/[\s-]/g, '')

  return NIGERIAN_PHONE_REGEX.test(cleaned)
}

/**
 * Formats a Nigerian phone number to standard format (+234XXXXXXXXXX)
 */
export function formatNigerianPhoneNumber(phone: string | null | undefined): string | null {
  if (!phone) return null

  // Remove all whitespace and dashes
  const cleaned = phone.replace(/[\s-]/g, '')

  // If it starts with 0, replace with +234
  if (cleaned.startsWith('0') && cleaned.length === 11) {
    return '+234' + cleaned.substring(1)
  }

  // If it starts with 234, add +
  if (cleaned.startsWith('234') && cleaned.length === 13) {
    return '+' + cleaned
  }

  // If it already has +234, return as is
  if (cleaned.startsWith('+234') && cleaned.length === 14) {
    return cleaned
  }

  return null
}

/**
 * Get validation error message for phone number
 */
export function getPhoneValidationError(phone: string | null | undefined): string | null {
  if (!phone || phone.trim() === '') {
    return null // Empty is okay if field is optional
  }

  const cleaned = phone.replace(/[\s-]/g, '')

  if (cleaned.length < 11) {
    return 'Phone number is too short'
  }

  if (cleaned.length > 14) {
    return 'Phone number is too long'
  }

  if (!isValidNigerianPhoneNumber(phone)) {
    return 'Please enter a valid Nigerian phone number (e.g., 08012345678 or +2348012345678)'
  }

  return null
}

/**
 * Phone input handler that auto-formats as user types
 */
export function handlePhoneInput(value: string): string {
  // Remove non-digit characters except + at the start
  let cleaned = value.replace(/[^\d+]/g, '')

  // Ensure + only at start
  if (cleaned.includes('+')) {
    const plusCount = (cleaned.match(/\+/g) || []).length
    if (plusCount > 1 || cleaned.indexOf('+') !== 0) {
      cleaned = cleaned.replace(/\+/g, '')
    }
  }

  // Limit length
  if (cleaned.startsWith('+234')) {
    return cleaned.substring(0, 14) // +234XXXXXXXXXX
  } else if (cleaned.startsWith('234')) {
    return cleaned.substring(0, 13) // 234XXXXXXXXXX
  } else if (cleaned.startsWith('0')) {
    return cleaned.substring(0, 11) // 0XXXXXXXXXX
  }

  return cleaned.substring(0, 14) // Max length
}
