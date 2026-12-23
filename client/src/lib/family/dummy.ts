// ============================================================================
// PARENT & GUARDIAN PAGES - SAMPLE DATA
// ============================================================================
// Dummy data for the parent and guardian pages while the screens are designed.
// One family, three children at different stages, set at the end of First
// Term 2026/2027 (results out, Second Term fees due, school resumes 11 Jan).
// Replace with API data when the backend for these pages is built.
// ============================================================================

export type ChildId = 'tolu' | 'ife' | 'dami'
export type Tone = 'blue' | 'teal' | 'violet' | 'amber' | 'rose' | 'sky'

export interface Child {
  id: ChildId
  firstName: string
  lastName: string
  otherName?: string
  gender: 'Female' | 'Male'
  dob: string
  admissionNumber: string
  school: string
  section: string
  className: string
  arm: string
  classTeacher: string
  classTeacherPhone: string
  house: string
  tone: Tone
  attendanceRate: number
  average: number | null // null for Early Years (ratings)
  previousAverage: number | null
  today: 'PRESENT' | 'LATE' | 'ABSENT' | 'EXCUSED' | 'NO_SCHOOL'
  bloodGroup: string
  genotype: string
  allergies: string[]
  conditions: string[]
  transport: string | null
  meals: string | null
  clubs: string[]
  joined: string
}

export const GUARDIAN = {
  title: 'Mrs.',
  firstName: 'Folake',
  lastName: 'Adeyemi',
  relationship: 'Mother',
  email: 'folake.adeyemi@example.com',
  phone: '0803 555 0142',
  altPhone: '0805 555 0188',
  address: '14 Palm Grove Close, Lekki Phase 1, Lagos',
  occupation: 'Pharmacist',
  employer: 'Healthway Pharmacy Ltd',
  since: '2021-09-06',
}

export const CO_GUARDIAN = { name: 'Mr. Kunle Adeyemi', relationship: 'Father', phone: '0802 555 0177', email: 'kunle.adeyemi@example.com' }

export const TERM = { name: 'First Term', session: '2026/2027', start: '2026-09-07', end: '2026-12-18', nextStarts: '2027-01-11', status: 'Ended' }
export const TODAY = '2026-12-20'

export const CHILDREN: Child[] = [
  {
    id: 'tolu', firstName: 'Tolulope', lastName: 'Adeyemi', otherName: 'Grace', gender: 'Female', dob: '2014-03-12',
    admissionNumber: 'BFC/2023/0457', school: 'Bright Future College', section: 'Junior Secondary', className: 'JSS 2', arm: 'JSS 2 Gold',
    classTeacher: 'Mrs. Ngozi Okeke', classTeacherPhone: '0809 555 0101', house: 'Blue House', tone: 'violet',
    attendanceRate: 96, average: 74.6, previousAverage: 71.2, today: 'NO_SCHOOL',
    bloodGroup: 'O+', genotype: 'AA', allergies: ['Groundnuts'], conditions: [], transport: 'Route B · Lekki – Ajah', meals: 'Lunch plan',
    clubs: ['Debate Club', 'JETS (Science Club)'], joined: '2023-09-11',
  },
  {
    id: 'ife', firstName: 'Ifeoluwa', lastName: 'Adeyemi', gender: 'Male', dob: '2017-08-02',
    admissionNumber: 'BFP/2021/0213', school: 'Bright Future Primary', section: 'Primary', className: 'Primary 4', arm: 'Primary 4 Diamond',
    classTeacher: 'Mr. Samuel Obi', classTeacherPhone: '0809 555 0123', house: 'Green House', tone: 'teal',
    attendanceRate: 92, average: 81.2, previousAverage: 83.5, today: 'NO_SCHOOL',
    bloodGroup: 'O+', genotype: 'AS', allergies: [], conditions: ['Mild asthma (inhaler in school bag)'], transport: 'Route B · Lekki – Ajah', meals: 'Breakfast and lunch plan',
    clubs: ['Chess Club', 'Football'], joined: '2021-09-06',
  },
  {
    id: 'dami', firstName: 'Damilola', lastName: 'Adeyemi', gender: 'Female', dob: '2021-05-19',
    admissionNumber: 'BFP/2024/0388', school: 'Bright Future Primary', section: 'Early Years', className: 'Nursery 2', arm: 'Nursery 2 Rose',
    classTeacher: 'Miss Grace Bello', classTeacherPhone: '0809 555 0145', house: '—', tone: 'rose',
    attendanceRate: 89, average: null, previousAverage: null, today: 'NO_SCHOOL',
    bloodGroup: 'A+', genotype: 'AA', allergies: ['Lactose'], conditions: [], transport: null, meals: 'Lunch plan (dairy-free)',
    clubs: ['Little Explorers'], joined: '2024-09-09',
  },
]

export const childById = (id: ChildId) => CHILDREN.find((c) => c.id === id)!
export const fullName = (c: Child) => `${c.firstName} ${c.lastName}`
export const naira = (n: number) => `₦${n.toLocaleString('en-NG')}`
export const ageOf = (dob: string, on = TODAY) => {
  const a = new Date(dob), b = new Date(on)
  let y = b.getFullYear() - a.getFullYear()
  if (b < new Date(b.getFullYear(), a.getMonth(), a.getDate())) y--
  return y
}

// ---------------------------------------------------------------- academics

export interface SubjectScore { subject: string; icon: string; ca: number; exam: number; total: number; grade: string; remark: string; classAverage: number; last: number | null; teacher: string }

const S = (subject: string, icon: string, ca: number, exam: number, classAverage: number, last: number | null, teacher: string): SubjectScore => {
  const total = ca + exam
  const grade = total >= 75 ? 'A1' : total >= 70 ? 'B2' : total >= 65 ? 'B3' : total >= 60 ? 'C4' : total >= 55 ? 'C5' : total >= 50 ? 'C6' : total >= 45 ? 'D7' : total >= 40 ? 'E8' : 'F9'
  const remark = total >= 75 ? 'Excellent' : total >= 65 ? 'Very good' : total >= 55 ? 'Good' : total >= 45 ? 'Fair' : 'Needs support'
  return { subject, icon, ca, exam, total, grade, remark, classAverage, last, teacher }
}

export const SCORES: Record<Exclude<ChildId, 'dami'>, SubjectScore[]> = {
  tolu: [
    S('Mathematics', 'calculate', 32, 50, 61, 76, 'Mr. Dele Ajayi'),
    S('English Studies', 'translate', 30, 44, 64, 70, 'Mrs. Ngozi Okeke'),
    S('Basic Science', 'science', 34, 52, 66, 80, 'Mrs. Halima Yusuf'),
    S('Basic Technology', 'construction', 26, 38, 58, 66, 'Mr. Femi Oyelaran'),
    S('Social Studies', 'public', 31, 46, 67, 72, 'Mr. Chidi Nwosu'),
    S('Civic Education', 'gavel', 33, 48, 69, 74, 'Mr. Chidi Nwosu'),
    S('Business Studies', 'storefront', 25, 36, 59, 64, 'Mrs. Bisi Lawal'),
    S('Computer Studies', 'computer', 36, 54, 70, 85, 'Mr. Tunde Bakare'),
    S('Yoruba', 'record_voice_over', 28, 40, 62, 69, 'Mrs. Kemi Adeola'),
    S('Agricultural Science', 'agriculture', 24, 34, 57, 61, 'Mr. Musa Garba'),
    S('Cultural & Creative Arts', 'palette', 35, 50, 71, 82, 'Miss Joy Eze'),
    S('Christian Religious Studies', 'auto_stories', 30, 45, 68, 73, 'Mrs. Ruth Ibe'),
  ],
  ife: [
    S('Mathematics', 'calculate', 35, 52, 68, 89, 'Mr. Samuel Obi'),
    S('English Language', 'translate', 33, 48, 70, 84, 'Mr. Samuel Obi'),
    S('Basic Science & Technology', 'science', 34, 50, 69, 86, 'Mrs. Amaka Udo'),
    S('Social Studies', 'public', 30, 44, 66, 76, 'Mr. Samuel Obi'),
    S('Verbal Reasoning', 'psychology', 36, 49, 72, 83, 'Mr. Samuel Obi'),
    S('Quantitative Reasoning', 'functions', 33, 47, 71, 85, 'Mr. Samuel Obi'),
    S('Yoruba', 'record_voice_over', 27, 42, 63, 72, 'Mrs. Kemi Adeola'),
    S('Cultural & Creative Arts', 'palette', 36, 53, 74, 88, 'Miss Joy Eze'),
    S('Physical & Health Education', 'sports_soccer', 37, 51, 75, 90, 'Mr. Bayo Ade'),
  ],
}

/** Term averages over time (oldest first). */
export const AVERAGE_TREND: Record<Exclude<ChildId, 'dami'>, { term: string; average: number; classAverage: number }[]> = {
  tolu: [
    { term: '1st 25/26', average: 68.4, classAverage: 63.1 },
    { term: '2nd 25/26', average: 70.9, classAverage: 64.0 },
    { term: '3rd 25/26', average: 71.2, classAverage: 63.5 },
    { term: '1st 26/27', average: 74.6, classAverage: 64.3 },
  ],
  ife: [
    { term: '1st 25/26', average: 79.0, classAverage: 69.2 },
    { term: '2nd 25/26', average: 82.4, classAverage: 70.1 },
    { term: '3rd 25/26', average: 83.5, classAverage: 70.6 },
    { term: '1st 26/27', average: 81.2, classAverage: 69.9 },
  ],
}

export const EARLY_YEARS: { area: string; icon: string; rating: 'Exceeding' | 'Expected' | 'Emerging'; comment: string }[] = [
  { area: 'Communication & Language', icon: 'record_voice_over', rating: 'Exceeding', comment: 'Speaks in full sentences and loves story time.' },
  { area: 'Physical Development', icon: 'directions_run', rating: 'Expected', comment: 'Holds a crayon well; enjoys outdoor play.' },
  { area: 'Personal, Social & Emotional', icon: 'diversity_1', rating: 'Expected', comment: 'Shares toys and takes turns with friends.' },
  { area: 'Literacy', icon: 'menu_book', rating: 'Emerging', comment: 'Recognises most letters; practising letter sounds.' },
  { area: 'Numeracy', icon: 'pin', rating: 'Expected', comment: 'Counts objects to 20 with confidence.' },
  { area: 'Understanding the World', icon: 'public', rating: 'Exceeding', comment: 'Very curious; asks lots of questions about nature.' },
  { area: 'Expressive Arts & Design', icon: 'palette', rating: 'Expected', comment: 'Enjoys painting and singing rhymes.' },
]

export const REMARKS: Record<ChildId, { classTeacher: string; head: string; headName: string }> = {
  tolu: { classTeacher: 'Tolulope is focused and helpful in class. She should give more time to Agricultural Science and Business Studies.', head: 'A good term. Keep it up, Tolulope!', headName: 'Mrs. A. Bankole, Principal' },
  ife: { classTeacher: 'Ifeoluwa is bright and eager. His handwriting has improved; he should read more at home.', head: 'Well done. Aim higher next term.', headName: 'Mr. O. Martins, Head Teacher' },
  dami: { classTeacher: 'Damilola has settled in beautifully. She is cheerful and loves to help.', head: 'A happy and lovely learner.', headName: 'Mr. O. Martins, Head Teacher' },
}

export const TRAITS = [
  { name: 'Punctuality', tolu: 5, ife: 4 }, { name: 'Neatness', tolu: 4, ife: 4 }, { name: 'Politeness', tolu: 5, ife: 5 },
  { name: 'Attentiveness', tolu: 4, ife: 3 }, { name: 'Relationship with others', tolu: 5, ife: 4 }, { name: 'Leadership', tolu: 4, ife: 3 },
  { name: 'Handwriting', tolu: 4, ife: 4 }, { name: 'Sports', tolu: 3, ife: 5 },
] as const

export const REPORT_CARDS: { child: ChildId; term: string; session: string; published: string | null; average: number | null; attendance: string }[] = [
  { child: 'tolu', term: 'First Term', session: '2026/2027', published: '2026-12-17', average: 74.6, attendance: '67 of 70 days' },
  { child: 'tolu', term: 'Third Term', session: '2025/2026', published: '2026-07-22', average: 71.2, attendance: '58 of 60 days' },
  { child: 'tolu', term: 'Second Term', session: '2025/2026', published: '2026-04-08', average: 70.9, attendance: '61 of 63 days' },
  { child: 'tolu', term: 'First Term', session: '2025/2026', published: '2025-12-18', average: 68.4, attendance: '66 of 70 days' },
  { child: 'ife', term: 'First Term', session: '2026/2027', published: '2026-12-17', average: 81.2, attendance: '64 of 70 days' },
  { child: 'ife', term: 'Third Term', session: '2025/2026', published: '2026-07-22', average: 83.5, attendance: '57 of 60 days' },
  { child: 'ife', term: 'Second Term', session: '2025/2026', published: '2026-04-08', average: 82.4, attendance: '60 of 63 days' },
  { child: 'dami', term: 'First Term', session: '2026/2027', published: '2026-12-17', average: null, attendance: '62 of 70 days' },
  { child: 'dami', term: 'Third Term', session: '2025/2026', published: '2026-07-22', average: null, attendance: '52 of 60 days' },
]

// ---------------------------------------------------------------- homework

export type HomeworkStatus = 'DUE' | 'OVERDUE' | 'SUBMITTED' | 'GRADED'
export interface Homework { id: string; child: ChildId; subject: string; icon: string; title: string; details: string; set: string; due: string; status: HomeworkStatus; teacher: string; score?: string; feedback?: string; attachments?: string[] }

export const HOMEWORK: Homework[] = [
  { id: 'h1', child: 'tolu', subject: 'Mathematics', icon: 'calculate', title: 'Holiday revision: Fractions and decimals', details: 'Exercise 4.3 and 5.1 in New General Mathematics (Book 2). Show all working.', set: '2026-12-17', due: '2027-01-11', status: 'DUE', teacher: 'Mr. Dele Ajayi', attachments: ['Exercise sheet.pdf'] },
  { id: 'h2', child: 'tolu', subject: 'English Studies', icon: 'translate', title: 'Essay: "My best holiday"', details: 'Write a narrative essay of 350–400 words. Pay attention to paragraphing and tenses.', set: '2026-12-17', due: '2027-01-12', status: 'DUE', teacher: 'Mrs. Ngozi Okeke' },
  { id: 'h3', child: 'tolu', subject: 'Basic Science', icon: 'science', title: 'Project: Model of the solar system', details: 'Build a simple model with recycled materials. Bring to class in the first week.', set: '2026-12-10', due: '2027-01-15', status: 'DUE', teacher: 'Mrs. Halima Yusuf' },
  { id: 'h4', child: 'tolu', subject: 'Computer Studies', icon: 'computer', title: 'Typing practice log', details: 'Practise 20 minutes daily and record your words per minute.', set: '2026-12-03', due: '2026-12-15', status: 'GRADED', teacher: 'Mr. Tunde Bakare', score: '9/10', feedback: 'Great progress: 32 wpm!' },
  { id: 'h5', child: 'tolu', subject: 'Social Studies', icon: 'public', title: 'Family tree worksheet', details: 'Complete the family tree going back to grandparents.', set: '2026-12-01', due: '2026-12-08', status: 'SUBMITTED', teacher: 'Mr. Chidi Nwosu' },
  { id: 'h6', child: 'tolu', subject: 'Agricultural Science', icon: 'agriculture', title: 'Crop classification chart', details: 'List 10 crops and classify them as cereals, legumes, tubers or vegetables.', set: '2026-11-26', due: '2026-12-04', status: 'OVERDUE', teacher: 'Mr. Musa Garba' },
  { id: 'h7', child: 'ife', subject: 'Mathematics', icon: 'calculate', title: 'Times tables 1–12', details: 'Practise daily; there will be a quick test on resumption.', set: '2026-12-17', due: '2027-01-11', status: 'DUE', teacher: 'Mr. Samuel Obi' },
  { id: 'h8', child: 'ife', subject: 'English Language', icon: 'translate', title: 'Read two story books', details: 'Read two books from the class reading list and write three sentences about each.', set: '2026-12-17', due: '2027-01-13', status: 'DUE', teacher: 'Mr. Samuel Obi', attachments: ['Reading list.pdf'] },
  { id: 'h9', child: 'ife', subject: 'Basic Science & Technology', icon: 'science', title: 'Plant a bean seed', details: 'Plant a seed in a cup and draw it every 3 days.', set: '2026-12-02', due: '2026-12-16', status: 'GRADED', teacher: 'Mrs. Amaka Udo', score: 'A', feedback: 'Beautiful drawings, well observed.' },
  { id: 'h10', child: 'dami', subject: 'Literacy', icon: 'menu_book', title: 'Letter sounds: a to m', details: 'Practise the letter sounds with the song sheet. 10 minutes a day is enough.', set: '2026-12-17', due: '2027-01-11', status: 'DUE', teacher: 'Miss Grace Bello' },
]

// ---------------------------------------------------------------- timetable & calendar

export const PERIODS = ['8:00', '8:40', '9:20', '10:00', 'Break', '10:40', '11:20', '12:00', 'Lunch', '1:20', '2:00']
export const TIMETABLE: Record<Exclude<ChildId, 'dami'>, string[][]> = {
  // rows = Mon..Fri; columns follow PERIODS ('' on break/lunch)
  tolu: [
    ['Mathematics', 'Mathematics', 'English Studies', 'Basic Science', '', 'Social Studies', 'Yoruba', 'Computer Studies', '', 'Cultural & Creative Arts', 'Cultural & Creative Arts'],
    ['English Studies', 'Basic Technology', 'Basic Technology', 'Mathematics', '', 'Civic Education', 'Business Studies', 'Agricultural Science', '', 'Physical & Health Education', 'Physical & Health Education'],
    ['Basic Science', 'Basic Science', 'Mathematics', 'English Studies', '', 'Christian Religious Studies', 'Social Studies', 'Yoruba', '', 'Computer Studies', 'Library'],
    ['Mathematics', 'English Studies', 'Business Studies', 'Civic Education', '', 'Agricultural Science', 'Agricultural Science', 'Basic Technology', '', 'Debate Club', 'Debate Club'],
    ['English Studies', 'Mathematics', 'Basic Science', 'Social Studies', '', 'Christian Religious Studies', 'Yoruba', 'Assembly', '', 'JETS (Science Club)', 'JETS (Science Club)'],
  ],
  ife: [
    ['Mathematics', 'English Language', 'English Language', 'Verbal Reasoning', '', 'Basic Science & Technology', 'Social Studies', 'Yoruba', '', 'Cultural & Creative Arts', 'Story time'],
    ['English Language', 'Mathematics', 'Quantitative Reasoning', 'Social Studies', '', 'Physical & Health Education', 'Physical & Health Education', 'Yoruba', '', 'Basic Science & Technology', 'Chess Club'],
    ['Mathematics', 'Mathematics', 'English Language', 'Basic Science & Technology', '', 'Verbal Reasoning', 'Cultural & Creative Arts', 'Library', '', 'Social Studies', 'Quiet reading'],
    ['English Language', 'Quantitative Reasoning', 'Mathematics', 'Yoruba', '', 'Basic Science & Technology', 'Social Studies', 'Verbal Reasoning', '', 'Football', 'Football'],
    ['Mathematics', 'English Language', 'Cultural & Creative Arts', 'Quantitative Reasoning', '', 'Physical & Health Education', 'Assembly', 'Social Studies', '', 'Show and tell', 'Show and tell'],
  ],
}

export type EventKind = 'HOLIDAY' | 'EXAM' | 'EVENT' | 'MEETING' | 'TERM'
export interface CalendarEvent { date: string; end?: string; title: string; kind: EventKind; detail?: string; children?: ChildId[] }
export const EVENTS: CalendarEvent[] = [
  { date: '2026-12-18', title: 'First Term ends', kind: 'TERM', detail: 'Closing at 12 noon. Report cards sent home.' },
  { date: '2026-12-25', title: 'Christmas Day', kind: 'HOLIDAY' },
  { date: '2026-12-26', title: 'Boxing Day', kind: 'HOLIDAY' },
  { date: '2027-01-01', title: "New Year's Day", kind: 'HOLIDAY' },
  { date: '2027-01-08', title: 'Second Term fees due', kind: 'EVENT', detail: 'Pay before resumption to avoid a late fee.' },
  { date: '2027-01-11', title: 'Second Term begins', kind: 'TERM', detail: 'Resumption 7:45 am. Uniform inspection on day one.' },
  { date: '2027-01-16', title: 'PTA general meeting', kind: 'MEETING', detail: 'School hall, 10 am. All parents are welcome.' },
  { date: '2027-01-29', title: 'Inter-house sports heats', kind: 'EVENT', children: ['tolu', 'ife'] },
  { date: '2027-02-12', title: 'Valentine cultural day', kind: 'EVENT', detail: 'Learners may wear traditional attire.' },
  { date: '2027-02-19', end: '2027-02-26', title: 'Mid-term break', kind: 'HOLIDAY' },
  { date: '2027-03-08', end: '2027-03-12', title: 'Second Term CA tests', kind: 'EXAM', children: ['tolu', 'ife'] },
  { date: '2027-03-25', end: '2027-04-02', title: 'Second Term examinations', kind: 'EXAM', children: ['tolu', 'ife'] },
]

// ---------------------------------------------------------------- attendance (First Term)

/** One status per school day of First Term, per child. Seeded so it looks real. */
export type DayStatus = 'PRESENT' | 'LATE' | 'ABSENT' | 'EXCUSED'
const termDays = (() => {
  const out: string[] = []
  const mid = ['2026-10-26', '2026-10-27', '2026-10-28', '2026-10-29', '2026-10-30', '2026-10-01']
  for (let d = new Date('2026-09-07T12:00:00Z'); d <= new Date('2026-12-18T12:00:00Z'); d.setUTCDate(d.getUTCDate() + 1)) {
    const iso = d.toISOString().slice(0, 10)
    const wd = d.getUTCDay()
    if (wd === 0 || wd === 6 || mid.includes(iso)) continue
    out.push(iso)
  }
  return out
})()
export const SCHOOL_DAYS = termDays
const pattern: Record<ChildId, Record<string, DayStatus>> = {
  tolu: { '2026-09-21': 'LATE', '2026-10-14': 'ABSENT', '2026-11-04': 'EXCUSED', '2026-11-05': 'EXCUSED', '2026-12-02': 'LATE' },
  ife: { '2026-09-15': 'ABSENT', '2026-09-16': 'ABSENT', '2026-10-08': 'LATE', '2026-10-21': 'LATE', '2026-11-11': 'ABSENT', '2026-11-12': 'EXCUSED', '2026-11-25': 'LATE', '2026-12-09': 'ABSENT', '2026-12-10': 'LATE' },
  dami: { '2026-09-08': 'LATE', '2026-09-09': 'LATE', '2026-09-29': 'ABSENT', '2026-10-06': 'ABSENT', '2026-10-07': 'ABSENT', '2026-11-17': 'EXCUSED', '2026-11-18': 'EXCUSED', '2026-12-01': 'ABSENT', '2026-12-14': 'LATE', '2026-12-15': 'ABSENT' },
}
export const attendanceOf = (id: ChildId) => termDays.map((date) => ({ date, status: (pattern[id][date] ?? 'PRESENT') as DayStatus }))
export const ABSENCE_NOTES: Record<string, string> = {
  '2026-10-14': 'Malaria, doctor’s note sent', '2026-11-04': 'Family event (approved)', '2026-11-05': 'Family event (approved)',
  '2026-09-15': 'Fever', '2026-09-16': 'Fever', '2026-11-11': 'No reason given', '2026-11-12': 'Hospital appointment', '2026-12-09': 'No reason given',
  '2026-09-29': 'Cold', '2026-10-06': 'Chickenpox', '2026-10-07': 'Chickenpox', '2026-11-17': 'Travel (approved)', '2026-11-18': 'Travel (approved)', '2026-12-01': 'No reason given', '2026-12-15': 'No reason given',
}

// ---------------------------------------------------------------- health

export const CLINIC_VISITS: { child: ChildId; date: string; reason: string; action: string; by: string; sentHome: boolean }[] = [
  { child: 'tolu', date: '2026-10-13', reason: 'Fever and headache', action: 'Temperature 38.4°C. Paracetamol given; parent called.', by: 'Nurse Joy Akpan', sentHome: true },
  { child: 'tolu', date: '2026-11-26', reason: 'Bruised knee (sports)', action: 'Cleaned and dressed.', by: 'Nurse Joy Akpan', sentHome: false },
  { child: 'ife', date: '2026-09-14', reason: 'Wheezing after PE', action: 'Used his inhaler; rested 30 minutes.', by: 'Nurse Joy Akpan', sentHome: false },
  { child: 'ife', date: '2026-11-11', reason: 'Stomach ache', action: 'Rested in sick bay; parent informed.', by: 'Nurse Joy Akpan', sentHome: true },
  { child: 'dami', date: '2026-10-05', reason: 'Rash on arms', action: 'Suspected chickenpox; parent called to pick up.', by: 'Nurse Joy Akpan', sentHome: true },
]
export const IMMUNISATIONS: { name: string; tolu: string | null; ife: string | null; dami: string | null }[] = [
  { name: 'BCG', tolu: '2014-03-20', ife: '2017-08-10', dami: '2021-05-25' },
  { name: 'Polio (OPV)', tolu: '2014-07-10', ife: '2017-12-01', dami: '2021-09-14' },
  { name: 'Measles', tolu: '2014-12-12', ife: '2018-05-02', dami: '2022-02-19' },
  { name: 'Yellow fever', tolu: '2014-12-12', ife: '2018-05-02', dami: '2022-02-19' },
  { name: 'HPV', tolu: '2025-10-15', ife: null, dami: null },
  { name: 'Tetanus booster', tolu: '2024-03-04', ife: null, dami: null },
]
export const GROWTH: Record<ChildId, { term: string; height: number; weight: number }[]> = {
  tolu: [{ term: '1st 24/25', height: 141, weight: 33 }, { term: '1st 25/26', height: 147, weight: 37 }, { term: '1st 26/27', height: 152, weight: 41 }],
  ife: [{ term: '1st 24/25', height: 120, weight: 23 }, { term: '1st 25/26', height: 126, weight: 25 }, { term: '1st 26/27', height: 131, weight: 28 }],
  dami: [{ term: '1st 24/25', height: 92, weight: 13 }, { term: '1st 25/26', height: 99, weight: 15 }, { term: '1st 26/27', height: 105, weight: 17 }],
}
export const WELLBEING: Record<ChildId, { mood: number; note: string; date: string }[]> = {
  tolu: [{ mood: 4, note: 'Settling well; enjoys debate club.', date: '2026-10-02' }, { mood: 5, note: 'Very positive after the science fair.', date: '2026-11-20' }],
  ife: [{ mood: 3, note: 'A little anxious about tests; we talked about study habits.', date: '2026-10-09' }, { mood: 4, note: 'More confident; making new friends.', date: '2026-12-04' }],
  dami: [{ mood: 5, note: 'Happy, playful and kind to others.', date: '2026-11-13' }],
}

// ---------------------------------------------------------------- meals

export const MENU = [
  { day: 'Monday', breakfast: 'Pap and akara', lunch: 'Jollof rice, chicken and plantain', snack: 'Banana' },
  { day: 'Tuesday', breakfast: 'Bread and egg sauce', lunch: 'Beans porridge and fried plantain', snack: 'Groundnut-free cookies' },
  { day: 'Wednesday', breakfast: 'Custard and moi moi', lunch: 'White rice, fish stew and vegetables', snack: 'Orange' },
  { day: 'Thursday', breakfast: 'Oats and fruit', lunch: 'Yam porridge with spinach', snack: 'Popcorn' },
  { day: 'Friday', breakfast: 'Pancakes and tea', lunch: 'Fried rice, turkey and coleslaw', snack: 'Watermelon' },
]
export const MEAL_LOG: Record<ChildId, { date: string; breakfast: boolean | null; lunch: boolean | null; note?: string }[]> = {
  tolu: [{ date: '2026-12-14', breakfast: null, lunch: true }, { date: '2026-12-15', breakfast: null, lunch: true }, { date: '2026-12-16', breakfast: null, lunch: false, note: 'Ate half' }, { date: '2026-12-17', breakfast: null, lunch: true }, { date: '2026-12-18', breakfast: null, lunch: true, note: 'End-of-term party' }],
  ife: [{ date: '2026-12-14', breakfast: true, lunch: true }, { date: '2026-12-15', breakfast: true, lunch: true }, { date: '2026-12-16', breakfast: false, lunch: true }, { date: '2026-12-17', breakfast: true, lunch: true }, { date: '2026-12-18', breakfast: true, lunch: true }],
  dami: [{ date: '2026-12-14', breakfast: null, lunch: true }, { date: '2026-12-15', breakfast: null, lunch: null, note: 'Absent' }, { date: '2026-12-16', breakfast: null, lunch: true }, { date: '2026-12-17', breakfast: null, lunch: true, note: 'Dairy-free option' }, { date: '2026-12-18', breakfast: null, lunch: true }],
}

// ---------------------------------------------------------------- transport

export const ROUTE = {
  name: 'Route B · Lekki – Ajah', bus: 'Bus 4 · Toyota Coaster', plate: 'LND 482 KJ', driver: 'Mr. Emeka Nnaji', driverPhone: '0807 555 0190', minder: 'Mrs. Rose Etim', minderPhone: '0807 555 0191',
  stop: 'Palm Grove junction', pickup: '6:55 am', dropoff: '3:40 pm', term: 'Second Term 2026/2027', fee: 85000,
  stops: [
    { name: 'Chevron roundabout', am: '6:35', pm: '4:05' },
    { name: 'Palm Grove junction', am: '6:55', pm: '3:40', mine: true },
    { name: 'Admiralty Way', am: '7:10', pm: '3:25' },
    { name: 'Bright Future campus', am: '7:30', pm: '3:00' },
  ],
}
export const PICKUP_PEOPLE = [
  { name: 'Mrs. Folake Adeyemi', relationship: 'Mother', phone: '0803 555 0142', photo: true },
  { name: 'Mr. Kunle Adeyemi', relationship: 'Father', phone: '0802 555 0177', photo: true },
  { name: 'Mrs. Bola Ojo', relationship: 'Aunt', phone: '0806 555 0133', photo: false },
]

// ---------------------------------------------------------------- activities

export const CLUBS = [
  { name: 'Debate Club', child: 'tolu' as ChildId, icon: 'campaign', day: 'Thursdays, 1:20 pm', lead: 'Mrs. Ngozi Okeke', note: 'Through to the inter-school quarter-finals!' },
  { name: 'JETS (Science Club)', child: 'tolu' as ChildId, icon: 'biotech', day: 'Fridays, 1:20 pm', lead: 'Mrs. Halima Yusuf', note: 'Science fair project: water filter.' },
  { name: 'Chess Club', child: 'ife' as ChildId, icon: 'chess', day: 'Tuesdays, 2:00 pm', lead: 'Mr. Tunde Bakare', note: 'Won 3 of 4 games this term.' },
  { name: 'Football', child: 'ife' as ChildId, icon: 'sports_soccer', day: 'Thursdays, 1:20 pm', lead: 'Mr. Bayo Ade', note: 'Plays in midfield for Green House.' },
  { name: 'Little Explorers', child: 'dami' as ChildId, icon: 'forest', day: 'Wednesdays, 11:00 am', lead: 'Miss Grace Bello', note: 'Nature walks and sensory play.' },
]
export const SCHOOL_EVENTS: { id: string; date: string; title: string; place: string; detail: string; for: ChildId[]; needs: 'CONSENT' | 'RSVP' | 'PAYMENT' | null; fee?: number; done?: boolean; image: string }[] = [
  { id: 'e1', date: '2027-01-16', title: 'PTA general meeting', place: 'School hall', detail: 'Termly update from the Principal and Head Teacher; election of class reps.', for: ['tolu', 'ife', 'dami'], needs: 'RSVP', image: 'groups' },
  { id: 'e2', date: '2027-01-29', title: 'Inter-house sports heats', place: 'Sports field', detail: 'Heats for the 100m, relay and long jump. Wear house colours.', for: ['tolu', 'ife'], needs: null, image: 'sprint' },
  { id: 'e3', date: '2027-02-05', title: 'Excursion: National Museum, Onikan', place: 'Lagos Island', detail: 'JSS 2 history and culture trip. Leaves 8 am, returns 3 pm. Packed lunch needed.', for: ['tolu'], needs: 'CONSENT', fee: 7500, image: 'museum' },
  { id: 'e4', date: '2027-02-12', title: 'Cultural day', place: 'School grounds', detail: 'Learners may wear traditional attire; food stalls from every region.', for: ['tolu', 'ife', 'dami'], needs: null, image: 'celebration' },
  { id: 'e5', date: '2027-02-17', title: 'Nursery farm visit', place: 'Lekki Conservation Centre', detail: 'Nursery 2 visit to see animals and plants. A parent volunteer is welcome.', for: ['dami'], needs: 'CONSENT', fee: 5000, done: true, image: 'pets' },
]

// ---------------------------------------------------------------- finance

export interface FeeLine { item: string; amount: number; paid: number; optional?: boolean }
export const FEES: Record<ChildId, { term: string; due: string; lines: FeeLine[] }> = {
  tolu: { term: 'Second Term 2026/2027', due: '2027-01-08', lines: [
    { item: 'Tuition', amount: 210000, paid: 0 }, { item: 'Development levy', amount: 15000, paid: 0 }, { item: 'ICT and lab', amount: 12000, paid: 0 },
    { item: 'Books and materials', amount: 18000, paid: 0 }, { item: 'Lunch plan', amount: 45000, paid: 0, optional: true }, { item: 'Transport (Route B)', amount: 85000, paid: 85000, optional: true },
  ] },
  ife: { term: 'Second Term 2026/2027', due: '2027-01-08', lines: [
    { item: 'Tuition', amount: 165000, paid: 165000 }, { item: 'Development levy', amount: 15000, paid: 15000 }, { item: 'Books and materials', amount: 14000, paid: 14000 },
    { item: 'Breakfast and lunch plan', amount: 70000, paid: 70000, optional: true }, { item: 'Transport (Route B)', amount: 85000, paid: 85000, optional: true },
  ] },
  dami: { term: 'Second Term 2026/2027', due: '2027-01-08', lines: [
    { item: 'Tuition', amount: 120000, paid: 60000 }, { item: 'Development levy', amount: 10000, paid: 10000 }, { item: 'Learning materials', amount: 9000, paid: 9000 },
    { item: 'Lunch plan (dairy-free)', amount: 35000, paid: 0, optional: true },
  ] },
}
export const feeTotals = (id: ChildId) => {
  const f = FEES[id].lines
  const total = f.reduce((a, l) => a + l.amount, 0)
  const paid = f.reduce((a, l) => a + Math.min(l.paid, l.amount), 0)
  return { total, paid, balance: total - paid }
}

export interface Payment { id: string; date: string; child: ChildId; description: string; amount: number; method: 'Card' | 'Bank transfer' | 'USSD' | 'Cash at bursary'; reference: string; status: 'SUCCESS' | 'PENDING' | 'FAILED' }
export const PAYMENTS: Payment[] = [
  { id: 'p1', date: '2026-12-19', child: 'ife', description: 'Second Term fees (full)', amount: 349000, method: 'Bank transfer', reference: 'BFP-RC-24811', status: 'SUCCESS' },
  { id: 'p2', date: '2026-12-19', child: 'dami', description: 'Second Term tuition (part)', amount: 79000, method: 'Card', reference: 'BFP-RC-24812', status: 'SUCCESS' },
  { id: 'p3', date: '2026-12-12', child: 'tolu', description: 'Second Term transport', amount: 85000, method: 'USSD', reference: 'BFC-RC-11934', status: 'SUCCESS' },
  { id: 'p4', date: '2026-11-20', child: 'tolu', description: 'Science fair materials', amount: 5000, method: 'Card', reference: 'BFC-RC-11702', status: 'SUCCESS' },
  { id: 'p5', date: '2026-10-30', child: 'dami', description: 'Halloween costume day', amount: 3000, method: 'Card', reference: 'BFP-RC-23990', status: 'FAILED' },
  { id: 'p6', date: '2026-09-04', child: 'tolu', description: 'First Term fees (full)', amount: 385000, method: 'Bank transfer', reference: 'BFC-RC-10255', status: 'SUCCESS' },
  { id: 'p7', date: '2026-09-04', child: 'ife', description: 'First Term fees (full)', amount: 349000, method: 'Bank transfer', reference: 'BFP-RC-22410', status: 'SUCCESS' },
  { id: 'p8', date: '2026-09-02', child: 'dami', description: 'First Term fees (full)', amount: 174000, method: 'Card', reference: 'BFP-RC-22311', status: 'SUCCESS' },
  { id: 'p9', date: '2026-07-14', child: 'tolu', description: 'Third Term excursion', amount: 6500, method: 'USSD', reference: 'BFC-RC-09877', status: 'SUCCESS' },
  { id: 'p10', date: '2026-04-20', child: 'tolu', description: 'Third Term fees (full)', amount: 370000, method: 'Bank transfer', reference: 'BFC-RC-08821', status: 'SUCCESS' },
  { id: 'p11', date: '2026-04-20', child: 'ife', description: 'Third Term fees (full)', amount: 335000, method: 'Bank transfer', reference: 'BFP-RC-20190', status: 'SUCCESS' },
  { id: 'p12', date: '2026-04-18', child: 'dami', description: 'Third Term fees (full)', amount: 165000, method: 'Cash at bursary', reference: 'BFP-RC-20155', status: 'SUCCESS' },
  { id: 'p13', date: '2026-01-08', child: 'tolu', description: 'Second Term fees (full)', amount: 370000, method: 'Bank transfer', reference: 'BFC-RC-07004', status: 'SUCCESS' },
  { id: 'p14', date: '2026-01-08', child: 'ife', description: 'Second Term fees (full)', amount: 335000, method: 'Bank transfer', reference: 'BFP-RC-18820', status: 'SUCCESS' },
]

// ---------------------------------------------------------------- communication

export interface Thread { id: string; with: string; role: string; child?: ChildId; subject: string; unread: number; messages: { from: 'me' | 'them'; text: string; at: string }[] }
export const THREADS: Thread[] = [
  { id: 't1', with: 'Mrs. Ngozi Okeke', role: 'Class teacher · JSS 2 Gold', child: 'tolu', subject: 'Holiday reading', unread: 1, messages: [
    { from: 'them', text: 'Good afternoon Mrs. Adeyemi. Tolu did very well this term. Over the holiday, please encourage her to read one novel from the list I sent.', at: '2026-12-18T14:10:00' },
    { from: 'me', text: 'Thank you so much! We will pick one this weekend. Is "Things Fall Apart" too advanced for her?', at: '2026-12-18T17:42:00' },
    { from: 'them', text: 'Not at all, it is a great choice for her level. She can bring a short review when school resumes.', at: '2026-12-19T09:05:00' },
  ] },
  { id: 't2', with: 'Bursary', role: 'Bright Future College', child: 'tolu', subject: 'Second Term fees', unread: 1, messages: [
    { from: 'them', text: 'Dear parent, the Second Term invoice for Tolulope has been issued. Total ₦385,000, due by 8 January 2027. You can pay online from the Fees page.', at: '2026-12-17T11:00:00' },
  ] },
  { id: 't3', with: 'Mr. Samuel Obi', role: 'Class teacher · Primary 4 Diamond', child: 'ife', subject: 'Reading at home', unread: 0, messages: [
    { from: 'me', text: 'Good evening Mr. Obi, how can we help Ife improve his reading?', at: '2026-12-10T19:20:00' },
    { from: 'them', text: 'Twenty minutes every evening with a book he enjoys. Ask him to tell you the story afterwards. It makes a big difference!', at: '2026-12-11T08:15:00' },
    { from: 'me', text: 'Thank you, we will start tonight.', at: '2026-12-11T08:40:00' },
  ] },
  { id: 't4', with: 'Nurse Joy Akpan', role: 'School clinic', child: 'ife', subject: 'Inhaler expiry', unread: 0, messages: [
    { from: 'them', text: 'Hello, the inhaler we keep for Ifeoluwa expires in January. Please send a new one on resumption.', at: '2026-12-05T10:30:00' },
    { from: 'me', text: 'Noted, I will send it with him on the first day.', at: '2026-12-05T12:02:00' },
  ] },
  { id: 't5', with: 'Miss Grace Bello', role: 'Class teacher · Nursery 2 Rose', child: 'dami', subject: 'Christmas concert photos', unread: 0, messages: [
    { from: 'them', text: 'Damilola was a wonderful angel in our concert! Photos are in the Activities page.', at: '2026-12-16T15:45:00' },
  ] },
]

export type AnnouncementKind = 'URGENT' | 'GENERAL' | 'ACADEMIC' | 'EVENT' | 'FINANCE'
export const ANNOUNCEMENTS: { id: string; date: string; title: string; body: string; kind: AnnouncementKind; from: string; pinned?: boolean; read?: boolean; for: 'ALL' | ChildId[]; attachment?: string }[] = [
  { id: 'a1', date: '2026-12-18', title: 'Resumption date: Monday 11 January 2027', body: 'Second Term begins on Monday 11 January 2027. Gates open at 7:15 am. Learners should come in full school uniform with their books for the term.', kind: 'URGENT', from: 'Office of the Principal', pinned: true, for: 'ALL' },
  { id: 'a2', date: '2026-12-17', title: 'First Term report cards are out', body: 'Report cards for First Term are now available on the Results & Report Cards page. Printed copies were given to learners on the last day.', kind: 'ACADEMIC', from: 'Academic Office', read: true, for: 'ALL' },
  { id: 'a3', date: '2026-12-17', title: 'Second Term fee schedule', body: 'The fee schedule for Second Term is attached. A 5% late fee applies to payments made after 8 January 2027.', kind: 'FINANCE', from: 'Bursary', for: 'ALL', attachment: 'Fee schedule 2026-27 T2.pdf' },
  { id: 'a4', date: '2026-12-12', title: 'Christmas concert: thank you!', body: 'Thank you to every parent who came to our Christmas concert. Photos have been shared with each class.', kind: 'EVENT', from: 'Head Teacher', read: true, for: ['ife', 'dami'] },
  { id: 'a5', date: '2026-12-05', title: 'JSS 2 excursion to the National Museum', body: 'JSS 2 will visit the National Museum, Onikan, on 5 February. Please give consent and pay ₦7,500 by 29 January.', kind: 'EVENT', from: 'JSS 2 Year Head', for: ['tolu'] },
  { id: 'a6', date: '2026-11-28', title: 'New lunch menu from Second Term', body: 'We are introducing a new, more varied lunch menu. Learners with allergies will continue to get a safe alternative.', kind: 'GENERAL', from: 'Catering', read: true, for: 'ALL' },
]

export const MEETINGS: { id: string; date: string; time: string; with: string; role: string; child: ChildId | null; topic: string; mode: 'In person' | 'Video call' | 'Phone call'; status: 'CONFIRMED' | 'REQUESTED' | 'DONE' | 'CANCELLED'; notes?: string }[] = [
  { id: 'm1', date: '2027-01-16', time: '10:00', with: 'PTA general meeting', role: 'School hall', child: null, topic: 'Termly update and class rep elections', mode: 'In person', status: 'CONFIRMED' },
  { id: 'm2', date: '2027-01-14', time: '2:30 pm', with: 'Mr. Musa Garba', role: 'Agricultural Science', child: 'tolu', topic: 'Supporting Tolu in Agricultural Science', mode: 'Video call', status: 'REQUESTED' },
  { id: 'm3', date: '2027-01-20', time: '1:45 pm', with: 'Mr. Samuel Obi', role: 'Class teacher', child: 'ife', topic: 'Reading progress check-in', mode: 'In person', status: 'CONFIRMED' },
  { id: 'm4', date: '2026-12-03', time: '3:00 pm', with: 'Miss Grace Bello', role: 'Class teacher', child: 'dami', topic: 'Settling in and attendance', mode: 'In person', status: 'DONE', notes: 'Dami is settling well. We agreed to aim for a 9:00 drop-off at the latest.' },
  { id: 'm5', date: '2026-10-22', time: '4:00 pm', with: 'Mrs. Ngozi Okeke', role: 'Class teacher', child: 'tolu', topic: 'Mid-term progress', mode: 'Phone call', status: 'DONE', notes: 'Strong start. Focus on written English.' },
]
export const SLOTS = [
  { date: '2027-01-13', times: ['1:30 pm', '2:00 pm', '2:30 pm'] },
  { date: '2027-01-14', times: ['2:30 pm', '3:00 pm'] },
  { date: '2027-01-15', times: ['1:30 pm', '3:30 pm'] },
  { date: '2027-01-18', times: ['2:00 pm', '2:30 pm', '3:00 pm', '3:30 pm'] },
]

export type RequestStatus = 'SUBMITTED' | 'IN_REVIEW' | 'APPROVED' | 'DECLINED' | 'COMPLETED'
export const REQUEST_TYPES = [
  { id: 'ABSENCE', label: 'Planned absence', icon: 'event_busy', hint: 'Tell the school in advance your child will be away' },
  { id: 'EARLY_PICKUP', label: 'Early pick-up', icon: 'directions_walk', hint: 'Collect your child before the end of the day' },
  { id: 'INFO_CHANGE', label: 'Change of details', icon: 'edit_note', hint: 'Address, phone, guardians or medical details' },
  { id: 'LETTER', label: 'Letter or testimonial', icon: 'description', hint: 'Attendance letter, testimonial, embassy letter' },
  { id: 'TRANSFER', label: 'Transfer or withdrawal', icon: 'move_down', hint: 'Moving your child to another school' },
  { id: 'TRANSPORT', label: 'Transport change', icon: 'directions_bus', hint: 'Join, change or leave a bus route' },
  { id: 'MEAL', label: 'Meal plan change', icon: 'restaurant', hint: 'Join, change or leave a meal plan' },
  { id: 'OTHER', label: 'Something else', icon: 'help', hint: 'Anything that is not listed here' },
] as const
export const REQUESTS: { id: string; type: (typeof REQUEST_TYPES)[number]['id']; child: ChildId; title: string; submitted: string; status: RequestStatus; steps: { label: string; date: string | null; by?: string }[]; reply?: string }[] = [
  { id: 'r1', type: 'LETTER', child: 'tolu', title: 'Embassy letter for UK visa', submitted: '2026-12-16', status: 'IN_REVIEW', steps: [{ label: 'Submitted', date: '2026-12-16' }, { label: 'With the Principal', date: '2026-12-17', by: 'School office' }, { label: 'Ready to collect', date: null }] },
  { id: 'r2', type: 'INFO_CHANGE', child: 'ife', title: 'Update asthma action plan', submitted: '2026-12-02', status: 'COMPLETED', steps: [{ label: 'Submitted', date: '2026-12-02' }, { label: 'Reviewed by the nurse', date: '2026-12-03', by: 'Nurse Joy Akpan' }, { label: 'Record updated', date: '2026-12-03' }], reply: 'Thank you, the new plan is on file and the class teacher has a copy.' },
  { id: 'r3', type: 'ABSENCE', child: 'dami', title: 'Family travel, 17–18 November', submitted: '2026-11-10', status: 'APPROVED', steps: [{ label: 'Submitted', date: '2026-11-10' }, { label: 'Approved', date: '2026-11-11', by: 'Mr. O. Martins' }], reply: 'Approved. Safe travels!' },
  { id: 'r4', type: 'MEAL', child: 'dami', title: 'Switch to the dairy-free lunch', submitted: '2026-09-20', status: 'COMPLETED', steps: [{ label: 'Submitted', date: '2026-09-20' }, { label: 'Catering informed', date: '2026-09-21' }, { label: 'Done', date: '2026-09-22' }] },
  { id: 'r5', type: 'TRANSPORT', child: 'tolu', title: 'Change pick-up stop to Admiralty Way', submitted: '2026-10-01', status: 'DECLINED', steps: [{ label: 'Submitted', date: '2026-10-01' }, { label: 'Declined', date: '2026-10-03', by: 'Transport office' }], reply: 'Route B is full at Admiralty Way this term. We have added you to the waiting list.' },
]

export const NOTIFICATION_PREFS = [
  { id: 'attendance', label: 'Attendance', hint: 'Late arrival, absence, early pick-up', email: true, sms: true, whatsapp: true, push: true },
  { id: 'academics', label: 'Results and homework', hint: 'Report cards, new homework, graded work', email: true, sms: false, whatsapp: true, push: true },
  { id: 'finance', label: 'Fees and payments', hint: 'Invoices, reminders, receipts', email: true, sms: true, whatsapp: false, push: true },
  { id: 'health', label: 'Health', hint: 'Clinic visits, medication', email: true, sms: true, whatsapp: true, push: true },
  { id: 'transport', label: 'Transport', hint: 'Bus delays and route changes', email: false, sms: true, whatsapp: true, push: true },
  { id: 'messages', label: 'Messages from teachers', hint: 'New replies in Messages', email: true, sms: false, whatsapp: false, push: true },
  { id: 'announcements', label: 'Announcements', hint: 'School news and urgent notices', email: true, sms: false, whatsapp: true, push: true },
]

export const LOGIN_ACTIVITY = [
  { device: 'iPhone 14 · Safari', place: 'Lagos, Nigeria', when: '2026-12-20T08:12:00', current: true },
  { device: 'Windows laptop · Chrome', place: 'Lagos, Nigeria', when: '2026-12-18T21:40:00' },
  { device: 'iPhone 14 · Safari', place: 'Ibadan, Nigeria', when: '2026-12-02T10:05:00' },
]

// Keep each child's headline attendance rate in step with the day-by-day record.
CHILDREN.forEach((c) => {
  const days = attendanceOf(c.id)
  c.attendanceRate = Math.round((days.filter((d) => d.status === 'PRESENT' || d.status === 'LATE').length / days.length) * 100)
})
