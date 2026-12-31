// Parents' requests: sent from /family/requests, answered by the school on /parent-requests.

export type RequestType = 'ABSENCE' | 'EARLY_PICKUP' | 'INFO_CHANGE' | 'LETTER' | 'TRANSFER' | 'TRANSPORT' | 'MEAL' | 'OTHER'
export type RequestStatus = 'SUBMITTED' | 'IN_REVIEW' | 'APPROVED' | 'DECLINED' | 'COMPLETED' | 'CANCELLED'

export const REQUEST_TYPES: { id: RequestType; label: string; icon: string; hint: string }[] = [
  { id: 'ABSENCE', label: 'Planned absence', icon: 'event_busy', hint: 'Tell the school in advance your child will be away' },
  { id: 'EARLY_PICKUP', label: 'Early pick-up', icon: 'directions_walk', hint: 'Collect your child before the end of the day' },
  { id: 'INFO_CHANGE', label: 'Change of details', icon: 'edit_note', hint: 'Address, phone, guardians or medical details' },
  { id: 'LETTER', label: 'Letter or testimonial', icon: 'description', hint: 'Attendance letter, testimonial, embassy letter' },
  { id: 'TRANSFER', label: 'Transfer or withdrawal', icon: 'move_down', hint: 'Moving your child to another school' },
  { id: 'TRANSPORT', label: 'Transport change', icon: 'directions_bus', hint: 'Join, change or leave a bus route' },
  { id: 'MEAL', label: 'Meal plan change', icon: 'restaurant', hint: 'Join, change or leave a meal plan' },
  { id: 'OTHER', label: 'Something else', icon: 'help', hint: 'Anything that is not listed here' },
]
export const typeOf = (id: RequestType) => REQUEST_TYPES.find((t) => t.id === id)!
/** About a day, so "Approved" is the end of them */
export const isDated = (t: RequestType) => t === 'ABSENCE' || t === 'EARLY_PICKUP'

export const REQUEST_STATUS: Record<RequestStatus, { label: string; cls: string; icon: string }> = {
  SUBMITTED: { label: 'Sent', cls: 'bg-blue-50 text-blue-700', icon: 'outbox' },
  IN_REVIEW: { label: 'Being handled', cls: 'bg-amber-50 text-amber-800', icon: 'hourglass_top' },
  APPROVED: { label: 'Approved', cls: 'bg-teal-50 text-teal-700', icon: 'check_circle' },
  DECLINED: { label: 'Declined', cls: 'bg-red-50 text-red-700', icon: 'cancel' },
  COMPLETED: { label: 'Done', cls: 'bg-teal-50 text-teal-700', icon: 'task_alt' },
  CANCELLED: { label: 'Cancelled', cls: 'bg-slate-100 text-slate-600', icon: 'undo' },
}

export interface RequestEntry {
  id: string
  at: string
  fromSchool: boolean
  /** Only the school sees it */
  note: boolean
  /** The status it moved to; null for a message only */
  status: RequestStatus | null
  authorName: string
  authorTitle: string | null
  body: string | null
}

export interface MyRequest {
  id: number
  type: RequestType
  childId: string
  title: string
  details: string
  from: string | null
  to: string | null
  time: string | null
  imageUrl: string | null
  status: RequestStatus
  /** The parent can still write or cancel */
  open: boolean
  createdAt: string
  lastActivityAt: string
  unread: boolean
  entries: RequestEntry[]
}

export interface NewRequest { childId: string; type: RequestType; details: string; from: string | null; to: string | null; time: string | null; imageKey: string | null }

export interface SchoolRequest {
  id: number
  type: RequestType
  title: string
  status: RequestStatus
  open: boolean
  /** The parent acted last: the school has to answer */
  ourTurn: boolean
  from: string | null
  to: string | null
  createdAt: string
  lastActivityAt: string
  learnerId: string
  learner: string
  section: string | null
  classArm: string | null
  parent: string
}

export interface SchoolRequestDetail {
  request: SchoolRequest
  details: string
  time: string | null
  imageUrl: string | null
  admissionNumber: string | null
  stillLinked: boolean
  parentPhone: string | null
  parentEmail: string | null
  /** The statuses it can move to */
  next: RequestStatus[]
  entries: RequestEntry[]
}

export interface RequestAnswer { status: RequestStatus | null; body: string | null; note: boolean }
