// Announcements: the school writes (/announcements), parents read (/family/announcements).

export type AnnouncementKind = 'URGENT' | 'ACADEMIC' | 'FINANCE' | 'EVENT' | 'GENERAL'
export type Audience = 'SCHOOL' | 'SECTIONS' | 'CLASSES'

export const KIND: Record<AnnouncementKind, { label: string; icon: string; cls: string; bar: string }> = {
  URGENT: { label: 'Important', icon: 'priority_high', cls: 'bg-red-50 text-red-700', bar: 'bg-red-500' },
  ACADEMIC: { label: 'Academic', icon: 'school', cls: 'bg-blue-50 text-blue-700', bar: 'bg-blue-600' },
  FINANCE: { label: 'Fees', icon: 'payments', cls: 'bg-amber-50 text-amber-800', bar: 'bg-amber-500' },
  EVENT: { label: 'Events', icon: 'celebration', cls: 'bg-violet-50 text-violet-700', bar: 'bg-violet-600' },
  GENERAL: { label: 'General', icon: 'info', cls: 'bg-slate-100 text-slate-700', bar: 'bg-slate-400' },
}
export const KINDS = Object.keys(KIND) as AnnouncementKind[]

export interface SchoolAnnouncement {
  id: string
  kind: AnnouncementKind
  title: string
  body: string
  audience: Audience
  audienceLabels: string[]
  pinned: boolean
  emailToo: boolean
  /** Null until the emails have gone */
  emailsSent: number | null
  publishedAt: string
  editedAt: string | null
  authorName: string
  authorTitle: string
  /** Parents it is for, and how many opened it */
  reach: number
  read: number
}

export interface NewAnnouncement { kind: AnnouncementKind; title: string; body: string; audience: Audience; targets: string[]; pinned: boolean; emailToo: boolean }
export type EditAnnouncement = Pick<NewAnnouncement, 'kind' | 'title' | 'body' | 'pinned'>

export interface Reach { learners: number; parents: number; byEmail: number; emailsOff: number; noLoginYet: number }

export interface FamilyAnnouncement {
  id: string
  kind: AnnouncementKind
  title: string
  body: string
  pinned: boolean
  publishedAt: string
  editedAt: string | null
  authorName: string
  authorTitle: string
  schoolName: string | null
  /** Which of the parent's children it is about; empty = the whole school */
  children: string[]
  read: boolean
}
