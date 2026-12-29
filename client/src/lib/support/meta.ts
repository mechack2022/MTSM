import type { Category, Priority, TicketStatus } from './types'

export const CATEGORY: Record<Category, { label: string; icon: string; box: string; hint: string }> = {
  SIGN_IN: { label: 'Signing in', icon: 'key', box: 'bg-violet-50 text-violet-700', hint: 'Someone can’t get in, or an email didn’t arrive' },
  NOT_WORKING: { label: 'Something isn’t working', icon: 'build', box: 'bg-red-50 text-red-700', hint: 'An error, a wrong figure or a page that won’t load' },
  QUESTION: { label: 'A question', icon: 'help', box: 'bg-blue-50 text-blue-700', hint: 'How do I do something?' },
  REQUEST: { label: 'A request', icon: 'lightbulb', box: 'bg-teal-50 text-teal-700', hint: 'Something you would like changed or added' },
}
export const CATEGORIES = Object.keys(CATEGORY) as Category[]

/** `mine` is how the person who sent it reads it, `desk` how the platform admin does. */
export const STATUS: Record<TicketStatus, { mine: string; desk: string; icon: string; cls: string }> = {
  NEW: { mine: 'Sent', desk: 'New', icon: 'mark_email_unread', cls: 'bg-blue-100 text-blue-800' },
  IN_PROGRESS: { mine: 'Being worked on', desk: 'In progress', icon: 'pending', cls: 'bg-indigo-100 text-indigo-800' },
  WAITING: { mine: 'Waiting for you', desk: 'Waiting for reply', icon: 'reply', cls: 'bg-amber-100 text-amber-900' },
  SOLVED: { mine: 'Solved', desk: 'Solved', icon: 'check_circle', cls: 'bg-emerald-100 text-emerald-800' },
  CLOSED: { mine: 'Closed', desk: 'Closed', icon: 'lock', cls: 'bg-slate-200 text-slate-700' },
}

export const PRIORITY: Record<Priority, { label: string; icon: string; cls: string }> = {
  URGENT: { label: 'Urgent', icon: 'priority_high', cls: 'bg-red-100 text-red-800' },
  NORMAL: { label: 'Normal', icon: 'remove', cls: 'bg-slate-100 text-slate-700' },
  LOW: { label: 'Low', icon: 'arrow_downward', cls: 'bg-slate-100 text-slate-700' },
}

/** 45 → "45 min", 150 → "2 h 30 min", 3000 → "2 days" */
export function howLong(minutes: number | null) {
  if (minutes === null) return '—'
  if (minutes < 60) return `${minutes} min`
  if (minutes < 1440) return `${Math.floor(minutes / 60)} h${minutes % 60 ? ` ${minutes % 60} min` : ''}`
  const days = Math.round(minutes / 1440)
  return `${days} day${days === 1 ? '' : 's'}`
}
