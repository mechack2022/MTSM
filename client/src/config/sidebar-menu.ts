// ============================================================================
// SIDEBAR MENU CONFIGURATION
// ============================================================================
// Single source of truth for all sidebar menu items with role-based access
// ============================================================================

// TEACHING: teachers (Teacher, Class Teacher, Subject Teacher) - their own work only
// LEADERSHIP: Head Teacher, Principal - the school's day, staff, learners, admissions (no settings, no audit)
// REGISTRY: Registrar - admissions, own sign-in and profile. OWN: non-teaching staff - own sign-in and profile
export type AccessScope = 'SYSTEM' | 'TENANT' | 'ASSIGNED_SCHOOLS' | 'OWN' | 'TEACHING' | 'LEADERSHIP' | 'REGISTRY' | 'FAMILY'

// Icon type - stores the icon name which will be rendered by the component
export type IconName =
  | 'dashboard'
  | 'schools'
  | 'staff'
  | 'students'
  | 'classes'
  | 'attendance'
  | 'billing'
  | 'auditLogs'
  | 'settings'
  | 'calendar'
  | 'database'
  | 'book'
  | 'house'
  | 'money'
  | 'clipboard'
  | 'userAdd'
  | 'checkCircle'
  | 'userGroup'
  | 'document'
  | 'upload'
  | 'warning'
  | 'academicRecords'

export interface MenuItem {
  id: string
  label: string
  icon: IconName  // Icon name that will be rendered by the component
  /** A Material Symbols icon name; used instead of `icon` when set */
  symbol?: string
  path?: string

  // Role-based access control
  roles?: string[] // If specified, only these roles can see this item
  accessScopes?: AccessScope[] // If specified, only these scopes can see this item
  requirePlatformAdmin?: boolean // If true, only platform admins can see this

  // Submenu
  children?: MenuItem[]

  // UI behavior
  collapsible?: boolean // Can this menu be collapsed?
  heading?: boolean // A labelled group whose children are always shown (no collapsing)
  defaultOpen?: boolean // Should it be open by default?
  badge?: string | number // Optional badge (e.g., notification count)
}

/** The teacher menu section whose children are the teacher's own class arms. */
export const TEACHER_CLASS_MENU = 'teacher-my-class'

// ============================================================================
// MENU CONFIGURATION
// ============================================================================

export const SIDEBAR_MENU: MenuItem[] = [
  // ========== PARENTS & GUARDIANS ==========
  // One menu for a parent or guardian, covering all of their children.
  { id: 'family-dashboard', label: 'Dashboard', icon: 'dashboard', symbol: 'space_dashboard', path: '/family', accessScopes: ['FAMILY'] },
  {
    id: 'family-children', label: 'My Children', icon: 'students', heading: true, accessScopes: ['FAMILY'],
    children: [
      { id: 'family-children-list', label: 'My Children', icon: 'students', symbol: 'family_restroom', path: '/family/children' },
      { id: 'family-child-profile', label: 'Child Profile', icon: 'students', symbol: 'badge', path: '/family/profile' },
    ],
  },
  {
    id: 'family-academics', label: 'Academics', icon: 'book', heading: true, accessScopes: ['FAMILY'],
    children: [
      { id: 'family-performance', label: 'Academic Performance', icon: 'book', symbol: 'trending_up', path: '/family/performance' },
      { id: 'family-homework', label: 'Assignments & Homework', icon: 'book', symbol: 'assignment', path: '/family/homework' },
      { id: 'family-timetable', label: 'Timetable & Calendar', icon: 'calendar', symbol: 'calendar_month', path: '/family/timetable' },
      { id: 'family-results', label: 'Results & Report Cards', icon: 'academicRecords', symbol: 'workspace_premium', path: '/family/results' },
    ],
  },
  {
    id: 'family-school-life', label: 'School Life', icon: 'house', heading: true, accessScopes: ['FAMILY'],
    children: [
      { id: 'family-attendance', label: 'Attendance', icon: 'attendance', symbol: 'event_available', path: '/family/attendance' },
      { id: 'family-health', label: 'Health & Wellbeing', icon: 'checkCircle', symbol: 'favorite', path: '/family/health' },
      { id: 'family-meals', label: 'Meals & Nutrition', icon: 'house', symbol: 'restaurant', path: '/family/meals' },
      { id: 'family-transport', label: 'Transport', icon: 'house', symbol: 'directions_bus', path: '/family/transport' },
      { id: 'family-activities', label: 'Activities & Events', icon: 'calendar', symbol: 'celebration', path: '/family/activities' },
    ],
  },
  {
    id: 'family-finance', label: 'Finance', icon: 'money', heading: true, accessScopes: ['FAMILY'],
    children: [
      { id: 'family-fees', label: 'Fees & Payments', icon: 'money', symbol: 'account_balance_wallet', path: '/family/fees' },
      { id: 'family-payments', label: 'Payment History', icon: 'billing', symbol: 'receipt_long', path: '/family/payments' },
    ],
  },
  {
    id: 'family-communication', label: 'Communication', icon: 'document', heading: true, accessScopes: ['FAMILY'],
    children: [
      { id: 'family-messages', label: 'Messages', icon: 'document', symbol: 'forum', path: '/family/messages' },
      { id: 'family-announcements', label: 'Announcements', icon: 'document', symbol: 'campaign', path: '/family/announcements' },
      { id: 'family-meetings', label: 'Meetings & Appointments', icon: 'calendar', symbol: 'event', path: '/family/meetings' },
      { id: 'family-requests', label: 'Requests & Applications', icon: 'document', symbol: 'inbox', path: '/family/requests' },
    ],
  },
  {
    id: 'family-account', label: 'Account', icon: 'settings', heading: true, accessScopes: ['FAMILY'],
    children: [
      { id: 'family-my-account', label: 'My Account', icon: 'staff', symbol: 'account_circle', path: '/family/account' },
      { id: 'family-settings', label: 'Settings', icon: 'settings', symbol: 'settings', path: '/family/settings' },
    ],
  },

  // ========== PLATFORM ADMIN ==========
  { id: 'platform-dashboard', label: 'Platform Dashboard', icon: 'dashboard', symbol: 'space_dashboard', path: '/platform', accessScopes: ['SYSTEM'] },
  { id: 'platform-activity', label: 'Platform Activity', icon: 'document', symbol: 'history', path: '/platform/activity', accessScopes: ['SYSTEM'] },
  { id: 'platform-help-desk', label: 'Help Desk', icon: 'document', symbol: 'support_agent', path: '/platform/help-desk', accessScopes: ['SYSTEM'] },
  { id: 'platform-tenants', label: 'Tenants', icon: 'schools', symbol: 'domain', path: '/tenants', accessScopes: ['SYSTEM'] },
  { id: 'platform-create-tenant', label: 'Create Tenant', icon: 'userAdd', symbol: 'add_business', path: '/create-tenant', accessScopes: ['SYSTEM'] },
  { id: 'platform-code-sets', label: 'General Code Sets', icon: 'database', symbol: 'public', path: '/platform/code-sets', accessScopes: ['SYSTEM'] },

  // ========== TEACHERS ==========
  // One menu for every teacher. "My Class" is filled in by the sidebar from the
  // class arms the teacher leads, and is hidden when they lead none.
  { id: 'teacher-today', label: 'Today', icon: 'dashboard', path: '/teacher', accessScopes: ['TEACHING'] },
  { id: 'leader-overview', label: 'School Overview', icon: 'dashboard', path: '/school-overview', accessScopes: ['LEADERSHIP'] },
  { id: TEACHER_CLASS_MENU, label: 'My Class', icon: 'classes', collapsible: true, accessScopes: ['TEACHING', 'LEADERSHIP'], children: [] },
  { id: 'teacher-teaching', label: 'My Teaching', icon: 'book', path: '/teacher/teaching', accessScopes: ['TEACHING', 'LEADERSHIP'] },
  { id: 'teacher-timetable', label: 'My Timetable', icon: 'calendar', path: '/teacher/timetable', accessScopes: ['TEACHING', 'LEADERSHIP'] },
  { id: 'teacher-lesson-notes', label: 'My Lesson Notes', icon: 'document', path: '/lesson-notes', accessScopes: ['TEACHING'] },
  { id: 'teacher-scheme', label: 'Scheme of Work', icon: 'clipboard', path: '/scheme-of-work', accessScopes: ['TEACHING'] },
  { id: 'teacher-attendance', label: 'My Attendance', icon: 'attendance', path: '/staff-attendance', accessScopes: ['TEACHING', 'REGISTRY', 'OWN'] },

  // ========== DASHBOARD ==========
  {
    id: 'dashboard',
    label: 'Dashboard',
    icon: 'dashboard',
    path: '/dashboard',
    accessScopes: ['ASSIGNED_SCHOOLS'],
  },

  // ========== TENANT ADMIN DASHBOARD ==========
  {
    id: 'tenant-dashboard',
    label: 'Dashboard',
    icon: 'dashboard',
    path: '/tenant-admin/dashboard',
    accessScopes: ['TENANT'],
  },

  // ========== MY SCHOOLS / CAMPUSES (Tenant Admin only) ==========
  {
    id: 'my-schools',
    label: 'My Schools / Campuses',
    icon: 'schools',
    path: '/tenant-admin/my-schools-campuses',
    accessScopes: ['TENANT'],
  },

  // ========== DIRECT ENROLMENTS (Tenant Admin: every school) ==========
  {
    id: 'tenant-direct-enrolments',
    label: 'Direct Enrolments',
    icon: 'userAdd',
    path: '/direct-enrolments',
    accessScopes: ['TENANT'],
  },

  // ========== STAFF MANAGEMENT ==========
  {
    id: 'staff-management',
    label: 'Staff Management',
    icon: 'staff',
    collapsible: true,
    accessScopes: ['ASSIGNED_SCHOOLS', 'LEADERSHIP'],
    children: [
      {
        id: 'staff-directory',
        label: 'Staff Directory',
        icon: 'staff',
        path: '/staff-directory',
      },
      {
        id: 'add-staff',
        accessScopes: ['ASSIGNED_SCHOOLS'],
        label: 'Add Staff',
        icon: 'userAdd',
        path: '/add-staff',
      },
      {
        id: 'staff-onboarding',
        accessScopes: ['ASSIGNED_SCHOOLS'],
        label: 'Staff Onboarding',
        icon: 'checkCircle',
        path: '/staff-onboarding',
      },
      {
        id: 'teaching-assignments',
        label: 'Teaching Assignments',
        icon: 'userGroup',
        path: '/teaching-assignments',
      },
      {
        id: 'timetable',
        label: 'Timetable',
        icon: 'calendar',
        path: '/timetable',
      },
      {
        id: 'staff-attendance',
        label: 'Staff Attendance',
        icon: 'calendar',
        path: '/staff-attendance',
      },
    ],
  },

  // ========== STAFF & APPOINTEES (Tenant Admin) ==========
  {
    id: 'staff-appointees',
    label: 'Staff & Appointees',
    icon: 'staff',
    path: '/tenant-admin/staff-appointees',
    accessScopes: ['TENANT'],
  },

  // ========== CLASSES, STREAMS & ARMS ==========
  {
    id: 'classes-management',
    label: 'Classes, Streams & Arms',
    icon: 'classes',
    path: '/classes-management',
    accessScopes: ['ASSIGNED_SCHOOLS', 'LEADERSHIP'],
  },

  // ========== SUBJECTS (School Admin changes; leaders view) ==========
  {
    id: 'school-subjects',
    label: 'Subjects',
    icon: 'book',
    collapsible: true,
    accessScopes: ['ASSIGNED_SCHOOLS', 'LEADERSHIP'],
    children: [
      { id: 'school-subjects-offered', label: 'Subjects Offered', icon: 'book', path: '/school-settings/subjects' },
      { id: 'school-subjects-classes', label: 'Subjects per Class', icon: 'classes', path: '/class-subjects' },
    ],
  },

  // ========== ASSESSMENTS & RESULTS (set-up: School Admin changes; leaders view) ==========
  {
    id: 'assessments-results',
    label: 'Assessments & Results',
    icon: 'academicRecords',
    collapsible: true,
    accessScopes: ['ASSIGNED_SCHOOLS', 'LEADERSHIP'],
    children: [
      { id: 'assessment-setup', label: 'Assessment Set-up', icon: 'settings', path: '/assessment-setup' },
      { id: 'score-entry', label: 'Score Entry', icon: 'clipboard', path: '/score-entry' },
      { id: 'results', label: 'Results', icon: 'academicRecords', path: '/results' },
      { id: 'import-past-results', label: 'Import Past Results', icon: 'upload', path: '/results/import', accessScopes: ['ASSIGNED_SCHOOLS'] },
    ],
  },

  // ========== LESSON NOTES (Head Teacher / Principal approve; School Admin too) ==========
  {
    id: 'lesson-notes',
    label: 'Lesson Notes',
    icon: 'document',
    collapsible: true,
    accessScopes: ['ASSIGNED_SCHOOLS', 'LEADERSHIP'],
    children: [
      { id: 'lesson-notes-review', label: 'Review Notes', icon: 'checkCircle', path: '/lesson-notes/review' },
      { id: 'lesson-notes-scheme', label: 'Scheme of Work', icon: 'clipboard', path: '/scheme-of-work' },
      { id: 'lesson-notes-template', label: 'Note Template', icon: 'settings', path: '/lesson-notes/template' },
    ],
  },

  // ========== STUDENT MANAGEMENT ==========
  {
    id: 'student-management',
    label: 'Learner Management',
    icon: 'students',
    collapsible: true,
    accessScopes: ['ASSIGNED_SCHOOLS', 'LEADERSHIP'],
    children: [
      {
        id: 'student-directory',
        label: 'Learner Directory / Profiles',
        icon: 'students',
        path: '/student-directory',
      },
      {
        id: 'direct-enrolments',
        label: 'Direct Enrolments',
        icon: 'userAdd',
        path: '/direct-enrolments',
      },
      {
        id: 'student-attendance',
        label: 'Attendance',
        icon: 'attendance',
        path: '/student-attendance',
      },
      {
        id: 'classes-sections',
        accessScopes: ['ASSIGNED_SCHOOLS'],
        label: 'Classes & Sections',
        icon: 'classes',
        path: '/classes-sections',
      },
      {
        id: 'academic-records-grades',
        accessScopes: ['ASSIGNED_SCHOOLS'],
        label: 'Academic Records / Grades',
        icon: 'academicRecords',
        path: '/academic-records-grades',
      },
      {
        id: 'discipline-behavior',
        accessScopes: ['ASSIGNED_SCHOOLS'],
        label: 'Discipline & Behavior',
        icon: 'warning',
        path: '/discipline-behavior',
      },
      {
        id: 'documents-ids',
        accessScopes: ['ASSIGNED_SCHOOLS'],
        label: 'Documents & IDs',
        icon: 'document',
        path: '/documents-ids',
      },
      {
        id: 'import-export',
        accessScopes: ['ASSIGNED_SCHOOLS'],
        label: 'Import / Export',
        icon: 'upload',
        path: '/import-export',
      },
    ],
  },


  // ========== ADMISSIONS (school: applicants before they become students) ==========
  {
    id: 'admissions',
    label: 'Admissions',
    icon: 'userAdd',
    collapsible: true,
    accessScopes: ['ASSIGNED_SCHOOLS', 'LEADERSHIP', 'REGISTRY'],
    children: [
      { id: 'admissions-enrollment', label: 'Applicant Pipeline', icon: 'userGroup', path: '/admissions-enrollment' },
      { id: 'admissions-new', accessScopes: ['ASSIGNED_SCHOOLS', 'REGISTRY'], label: 'Register Applicant', icon: 'userAdd', path: '/admissions/new' },
      { id: 'admissions-intakes', label: 'Intakes', icon: 'calendar', path: '/admissions/intakes' },
      { id: 'admissions-tests', label: 'Entrance Tests', icon: 'clipboard', path: '/admissions/tests' },
      { id: 'admissions-question-bank', label: 'Question Bank', icon: 'book', path: '/admissions/question-bank' },
    ],
  },

  // ========== ENTRANCE QUESTION BANK (Tenant Admin: shared by all schools) ==========
  {
    id: 'tenant-question-bank',
    label: 'Entrance Question Bank',
    icon: 'book',
    path: '/tenant-admin/question-bank',
    accessScopes: ['TENANT'],
  },

  // ========== TENANT SETTINGS (Tenant Admin only) ==========
  {
    id: 'tenant-settings',
    label: 'Settings',
    icon: 'settings',
    heading: true, // always open: code sets, calendar, subjects... must be in plain sight
    accessScopes: ['TENANT'],
    children: [
      {
        id: 'tenant-overview',
        label: 'Overview & Setup Wizard',
        icon: 'clipboard',
        path: '/tenant-config/overview',
      },
      {
        id: 'academic-calendar',
        label: 'Academic Calendar',
        icon: 'calendar',
        path: '/tenant-config/academic-calendar',
      },
      {
        id: 'code-sets',
        label: 'Code Sets Hub',
        icon: 'database',
        path: '/tenant-config/code-sets',
      },
      {
        id: 'subjects-catalogue',
        label: 'Subjects Catalogue',
        icon: 'book',
        path: '/tenant-config/subjects',
      },
      {
        id: 'assessment-grading',
        label: 'Assessment & Grading',
        icon: 'academicRecords',
        path: '/tenant-config/assessment',
      },
      {
        id: 'sports-houses',
        label: 'Sports Houses',
        icon: 'house',
        path: '/tenant-config/sports-houses',
      },
      {
        id: 'fee-templates',
        label: 'Fee Templates',
        icon: 'money',
        path: '/tenant-config/fee-templates',
      },
      {
        id: 'general-defaults',
        label: 'General Defaults',
        icon: 'settings',
        path: '/tenant-config/general-defaults',
      },
      {
        id: 'admission-pipeline',
        label: 'Admission Pipeline',
        icon: 'checkCircle',
        path: '/tenant-config/admission-pipeline',
      },
    ],
  },

  // ========== SCHOOL SETTINGS (School Admin: inherited tenant config) ==========
  {
    id: 'school-settings',
    label: 'School Settings',
    icon: 'settings',
    collapsible: true,
    accessScopes: ['ASSIGNED_SCHOOLS'],
    children: [
      { id: 'school-academic-calendar', label: 'Academic Calendar', icon: 'calendar', path: '/school-settings/academic-calendar' },
      { id: 'school-code-sets', label: 'Code Sets', icon: 'database', path: '/school-settings/code-sets' },
      { id: 'school-sports-houses', label: 'Sports Houses', icon: 'house', path: '/school-settings/sports-houses' },
      { id: 'school-fee-templates', label: 'Fee Templates', icon: 'money', path: '/school-settings/fee-templates' },
      { id: 'school-general-defaults', label: 'General Defaults', icon: 'settings', path: '/school-settings/general-defaults' },
      { id: 'school-admission-pipeline', label: 'Admission Pipeline', icon: 'checkCircle', path: '/school-settings/admission-pipeline' },
    ],
  },



  {
    id: 'audit-logs-tenant',
    label: 'Audit Logs',
    icon: 'auditLogs',
    path: '/tenant-admin/audit-logs',
    accessScopes: ['TENANT'],
  },
  { id: 'announcements', label: 'Announcements', icon: 'document', symbol: 'campaign', path: '/announcements', accessScopes: ['ASSIGNED_SCHOOLS', 'LEADERSHIP'] },
  { id: 'parent-requests', label: 'Parent Requests', icon: 'document', symbol: 'inbox', path: '/parent-requests', accessScopes: ['ASSIGNED_SCHOOLS', 'LEADERSHIP'] },
  // Not the Registrar or non-teaching staff: only a counsellor among them can be booked, and the email links here
  { id: 'parent-meetings', label: 'Parent Meetings', icon: 'calendar', symbol: 'event', path: '/meetings', accessScopes: ['ASSIGNED_SCHOOLS', 'LEADERSHIP', 'TEACHING'] },
  { id: 'help', label: 'Help & Support', icon: 'document', symbol: 'support_agent', path: '/help', accessScopes: ['TENANT', 'ASSIGNED_SCHOOLS'] },
  { id: 'teacher-profile', label: 'My Profile', icon: 'staff', path: '/teacher/profile', accessScopes: ['TEACHING', 'LEADERSHIP', 'REGISTRY', 'OWN'] },
]
