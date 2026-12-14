import { z } from 'zod'
import { phoneFieldError } from './phone'

/** Optional Nigerian mobile number for zod forms (same rule as PhoneInput and the backend). */
export const optionalPhoneSchema = z
  .string()
  .optional()
  .or(z.literal(''))
  .refine((v) => !phoneFieldError(v), { message: 'Enter a valid Nigerian mobile number: 10 digits after +234, e.g. 803 123 4567' })
