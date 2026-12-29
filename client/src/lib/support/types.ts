import type { Activity } from '@/lib/platform/types'

export type Category = 'SIGN_IN' | 'NOT_WORKING' | 'QUESTION' | 'REQUEST'
export type Priority = 'URGENT' | 'NORMAL' | 'LOW'
/** WAITING is for the person who opened it; CLOSED is a week after SOLVED */
export type TicketStatus = 'NEW' | 'IN_PROGRESS' | 'WAITING' | 'SOLVED' | 'CLOSED'

export interface TicketMessage { id: string; sentAt: string; fromSupport: boolean; note: boolean; authorName: string; body: string; imageUrl: string | null }

export interface MyTicket { id: number; category: Category; subject: string; status: TicketStatus; createdAt: string; lastMessageAt: string; unread: boolean }
export interface MyTicketDetail { ticket: MyTicket; messages: TicketMessage[] }
export interface NewTicket { category: Category; subject: string; body: string; cannotWork: boolean; page: string; imageKey: string | null }

export interface DeskTicket {
  id: number; category: Category; subject: string; status: TicketStatus; priority: Priority
  openedByName: string; openedByRole: string
  tenantId: string; tenant: string | null; schoolId: string | null; school: string | null
  createdAt: string; lastMessageAt: string
  /** The platform admin is the one to answer */
  ourTurn: boolean
}
export interface DeskPage { rows: DeskTicket[]; total: number; page: number; size: number }
export interface DeskDetail {
  ticket: DeskTicket; email: string | null; openedFromPage: string | null; device: string | null
  firstReplyAt: string | null; solvedAt: string | null; messages: TicketMessage[]; recentActivity: Activity[]
}
export interface DeskSummary { open: number; ourTurn: number; urgent: number; solvedThisWeek: number; firstReplyMinutes: number | null }
export type DeskShow = 'ours' | 'theirs' | 'solved' | 'all'
export interface DeskQuery { show: DeskShow; q?: string; category?: string; tenantId?: string; schoolId?: string; page: number; size: number }
