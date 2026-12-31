// Meetings parents ask for: sent from /family/meetings, answered by the school on /meetings.

import type { AccessScope } from '@/config/sidebar-menu'
import { formatPersonName } from '@/lib/format-name'

export type MeetingMode = 'IN_PERSON' | 'VIDEO' | 'PHONE'
/** DONE and MISSED are worked out by the server once the time has come */
export type MeetingStatus = 'REQUESTED' | 'PROPOSED' | 'CONFIRMED' | 'DECLINED' | 'CANCELLED' | 'DONE' | 'MISSED'
export type MeetingAction = 'CONFIRM' | 'SUGGEST' | 'DECLINE' | 'CANCEL' | 'NOTES'

export const MODES: { id: MeetingMode; label: string; icon: string }[] = [
  { id: 'IN_PERSON', label: 'In person', icon: 'location_on' },
  { id: 'VIDEO', label: 'Video call', icon: 'videocam' },
  { id: 'PHONE', label: 'Phone call', icon: 'call' },
]
export const modeOf = (id: MeetingMode) => MODES.find((m) => m.id === id)!

export interface MeetingPerson { staffId: string | null; name: string; role: string }
export interface FreeDay { date: string; times: string[] }
export interface Slot { date: string; time: string }

export interface MyMeeting {
  id: number
  childId: string
  /** null: the school's leaders */
  staffId: string | null
  with: string
  role: string
  date: string
  time: string
  minutes: number
  mode: MeetingMode
  topic: string
  status: MeetingStatus
  /** Still on: it can be changed or cancelled */
  open: boolean
  endedBySchool: boolean
  /** The room, or the video link */
  place: string | null
  schoolMessage: string | null
  notes: string | null
  schoolName: string | null
}
export interface NewMeeting extends Slot { childId: string; staffId: string | null; mode: MeetingMode; topic: string }

export interface SchoolMeeting {
  id: number
  with: string
  /** The reader is the one they meet */
  mine: boolean
  date: string
  time: string
  minutes: number
  mode: MeetingMode
  topic: string
  status: MeetingStatus
  open: boolean
  place: string | null
  schoolMessage: string | null
  notes: string | null
  answeredBy: string | null
  createdAt: string
  learnerId: string
  learner: string
  section: string | null
  classArm: string | null
  parent: string
  parentPhone: string | null
  stillLinked: boolean
  actions: MeetingAction[]
}
export interface MeetingAnswer { action: MeetingAction; date?: string; time?: string; place?: string | null; message?: string | null }

/** The ones who see every meeting at the school, not only their own */
export const seesEveryMeeting = (scope: AccessScope | undefined) => scope === 'ASSIGNED_SCHOOLS' || scope === 'LEADERSHIP'

/** A person's name tidied up; the leaders as a group left as they are */
export const hostName = (name: string) => (name.startsWith('The school') ? name : formatPersonName(name))

/** 14:30:00 → 2:30 pm */
export function clock(time: string) {
  const [h, m] = time.split(':')
  return `${Number(h) % 12 || 12}:${m} ${Number(h) < 12 ? 'am' : 'pm'}`
}

/** Saves the meeting as a calendar file. The times are the school's (Lagos has no summer time, so UTC+1 all year). */
export function addToCalendar(m: MyMeeting) {
  const utc = (add: number) => new Date(new Date(`${m.date}T${m.time.slice(0, 5)}:00+01:00`).getTime() + add * 60_000).toISOString().replace(/[-:]|\.\d{3}/g, '')
  const text = (s: string) => s.replace(/([\\;,])/g, '\\$1').replace(/\r?\n/g, '\\n')
  const file = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//School//Meetings//EN', 'BEGIN:VEVENT', `UID:parent-meeting-${m.id}@school`, `DTSTAMP:${new Date().toISOString().replace(/[-:]|\.\d{3}/g, '')}`,
    `DTSTART:${utc(0)}`, `DTEND:${utc(m.minutes)}`, `SUMMARY:${text(`Meeting with ${hostName(m.with)}`)}`, `LOCATION:${text(m.place ?? (m.mode === 'PHONE' ? 'Phone call' : m.schoolName ?? ''))}`, 'END:VEVENT', 'END:VCALENDAR', ''].join('\r\n')
  const url = URL.createObjectURL(new Blob([file], { type: 'text/calendar' }))
  const a = document.createElement('a')
  a.href = url
  a.download = `meeting-${m.date}.ics`
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
