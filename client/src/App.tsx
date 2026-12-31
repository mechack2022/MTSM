// ============================================================================
// MAIN APP COMPONENT
// ============================================================================
// Expert-level App setup with:
// - React Query (TanStack Query) provider
// - React Router for routing
// - Toast notifications
// - Offline sync manager
// - Network status monitoring
// - Protected routes
// ============================================================================

import * as React from 'react'
import { QueryClientProvider } from '@tanstack/react-query'
import { ReactQueryDevtools } from '@tanstack/react-query-devtools'
import { BrowserRouter, Routes, Route, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { Toaster } from 'react-hot-toast'
import { queryClient } from '@/lib/query-client'
import { useSyncManager, NetworkStatusIndicator } from '@/lib/sync-manager'
import { useAuth } from '@/store'
import { KeycloakProvider } from '@/lib/keycloak-provider'
import { accessScopeOf, canOpen } from '@/config/route-access'

// ============================================================================
// PAGES (Placeholder imports - to be created)
// ============================================================================

// These will be created in the next steps
import LandingPage from '@/pages/landing'
import LoginPage from '@/pages/login'
import SignupPage from '@/pages/signup'
import VerifyEmailPage from '@/pages/verify-email'
import ResendVerificationPage from '@/pages/resend-verification'
import DashboardPage from '@/pages/dashboard'
import TenantsPage from '@/pages/tenants'
import CreateTenantPage from '@/pages/create-tenant'
import UpdateTenantPage from '@/pages/update-tenant'
import TenantAdminDashboardPage from '@/pages/tenant-admin-dashboard'
import MySchoolsCampusesPage from '@/pages/my-schools-campuses'
import UpdateSchoolPage from '@/pages/update-school'
import StaffAppointeesPage from '@/pages/staff-appointees'
import AuditLogsPage from '@/pages/audit-logs'
import GeneralSettingsPage from '@/pages/general-settings'
import CampusArchitecturePage from '@/pages/campus-architecture'
import PrincipalsRegistrarsPage from '@/pages/principals-registrars'
import StaffOnboardingPage from '@/pages/staff-onboarding'
import StaffOnboardingSuccessPage from '@/pages/staff-onboarding-success'
import SchoolAdminStaffDirectoryPage from '@/pages/school-admin-staff-directory'
import AddStaffPage from '@/pages/add-staff'
import EditStaffPage from '@/pages/edit-staff'
import TeachingAssignmentsPage from '@/pages/teaching-assignments'
import TimetablePage from '@/pages/timetable'
import TeacherTimetablePage from '@/pages/teacher-timetable'
import TenantConfigAssessmentPage from '@/pages/tenant-config-assessment'
import SchoolAssessmentPage from '@/pages/school-assessment'
import ScoreSheetPage from '@/pages/score-sheet'
import ScoreEntryPage from '@/pages/score-entry'
import LessonNotesPage from '@/pages/lesson-notes'
import { MyLessonNotePage, ViewLessonNotePage } from '@/pages/lesson-note'
import LessonNoteReviewPage from '@/pages/lesson-note-review'
import LessonNoteTemplatePage from '@/pages/lesson-note-template'
import SchemeOfWorkPage, { SchemeSubjectPage } from '@/pages/scheme-of-work'
import FamilyDashboardPage from '@/pages/family-dashboard'
import { FamilyChildrenPage, FamilyChildProfilePage } from '@/pages/family-children'
import { FamilyPerformancePage, FamilyHomeworkPage, FamilyTimetablePage, FamilyResultsPage } from '@/pages/family-academics'
import { FamilyAttendancePage, FamilyHealthPage, FamilyMealsPage, FamilyTransportPage, FamilyActivitiesPage } from '@/pages/family-school-life'
import { FamilyFeesPage, FamilyPaymentsPage } from '@/pages/family-finance'
import { FamilyMessagesPage, FamilyAnnouncementsPage, FamilyMeetingsPage, FamilyRequestsPage } from '@/pages/family-communication'
import { FamilyAccountPage, FamilySettingsPage } from '@/pages/family-account'
import ResultsPage from '@/pages/results'
import ClassResultsPage from '@/pages/class-results'
import ImportPastResultsPage from '@/pages/import-past-results'
import ClassesManagementPage from '@/pages/classes-management'
import ClassStreamConfigurationPage from '@/pages/class-stream-configuration'
import StudentDirectoryPage from '@/pages/student-directory'
import AdmissionsEnrollmentPage from '@/pages/admissions-enrollment'
import AdmissionNewPage from '@/pages/admission-new'
import AdmissionApplicationPage from '@/pages/admission-application'
import AdmissionIntakesPage from '@/pages/admission-intakes'
import EntranceTestsPage from '@/pages/entrance-tests'
import EntranceTestDetailPage from '@/pages/entrance-test-detail'
import QuestionBankPage from '@/pages/question-bank'
import TenantConfigAdmissionPipelinePage from '@/pages/tenant-config-admission-pipeline'
import ExamPortalPage from '@/pages/exam-portal'
import AdmissionOfferPage from '@/pages/admission-offer'
import { AdmissionLetterPrintPage, ExamSlipPrintPage, PaperSlipsPrintPage } from '@/pages/admission-print'
import EnrollStudentPage from '@/pages/enroll-student'
import DirectEnrolmentsPage from '@/pages/direct-enrolments'
import StudentProfilePage from '@/pages/student-profile'
import EditStudentPage from '@/pages/edit-student'
import AcademicRecordsGradesPage from '@/pages/academic-records-grades'
import StudentAttendancePage from '@/pages/student-attendance'
import AttendanceRegisterPage from '@/pages/attendance-register'
import StaffAttendancePage from '@/pages/staff-attendance'
import TeacherHomePage from '@/pages/teacher-home'
import SchoolOverviewPage from '@/pages/school-overview'
import TeacherClassPage from '@/pages/teacher-class'
import TeacherProfilePage from '@/pages/teacher-profile'
import TeacherTeachingPage from '@/pages/teacher-teaching'
import ClassesSectionsPage from '@/pages/classes-sections'
import DocumentsIdsPage from '@/pages/documents-ids'
import DisciplineBehaviorPage from '@/pages/discipline-behavior'
import ImportExportPage from '@/pages/import-export'
import TenantConfigOverviewPage from '@/pages/tenant-config-overview'
import TenantConfigAcademicCalendarPage from '@/pages/tenant-config-academic-calendar'
import TenantConfigCodeSetsPage from '@/pages/tenant-config-code-sets'
import PlatformCodeSetsPage from '@/pages/platform-code-sets'
import PlatformDashboardPage from '@/pages/platform-dashboard'
import PlatformActivityPage from '@/pages/platform-activity'
import PlatformHelpDeskPage from '@/pages/platform-help-desk'
import HelpPage from '@/pages/help'
import AnnouncementsPage from '@/pages/announcements'
import ParentRequestsPage from '@/pages/parent-requests'
import MeetingsPage from '@/pages/meetings'
import TenantConfigSubjectsPage from '@/pages/tenant-config-subjects'
import TenantConfigSportsHousesPage from '@/pages/tenant-config-sports-houses'
import TenantConfigFeeTemplatesPage from '@/pages/tenant-config-fee-templates'
import TenantConfigGeneralDefaultsPage from '@/pages/tenant-config-general-defaults'
import SchoolSettingsPage from '@/pages/school-settings'
import SchoolAcademicCalendarPage from '@/pages/school-academic-calendar'
import SchoolSubjectsPage from '@/pages/school-subjects'
import ClassSubjectsPage from '@/pages/class-subjects'
import { usePrefetchCodeSetBundle } from '@/hooks/use-application-code-sets'

// ============================================================================
// PROTECTED ROUTE COMPONENT
// ============================================================================

/** Shown when a signed-in user opens a page their role may not use. */
function NoAccessPage() {
  const navigate = useNavigate()
  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center px-6">
      <div className="max-w-md w-full bg-white rounded-2xl shadow-sm ring-1 ring-slate-200/70 p-8 text-center">
        <span className="material-symbols-outlined text-[40px] text-rose-500">lock</span>
        <h1 className="text-xl font-bold text-slate-900 mt-2">You don’t have access to this page</h1>
        <p className="text-sm text-slate-600 mt-2">
          This page isn’t part of your account. If you think you should be able to see it, ask your school administrator.
        </p>
        <button
          onClick={() => navigate('/dashboard', { replace: true })}
          className="mt-6 px-4 py-2.5 rounded-lg bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700"
        >
          Go to my home page
        </button>
      </div>
    </div>
  )
}

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { user, token } = useAuth()
  const location = useLocation()
  const [isHydrated, setIsHydrated] = React.useState(false)

  // Wait for Zustand to hydrate from localStorage
  React.useEffect(() => {
    console.log('ProtectedRoute.useEffect: Setting hydrated to true')
    setIsHydrated(true)
  }, [])

  console.log('ProtectedRoute: Rendering...', {
    isHydrated,
    hasUser: !!user,
    hasToken: !!token,
    userName: user?.fullName
  })

  // Show nothing while hydrating to prevent flash of redirect
  if (!isHydrated) {
    console.log('ProtectedRoute: Not hydrated yet, showing null')
    return null
  }

  // Check authentication after hydration
  if (!user || !token) {
    console.error('❌ ProtectedRoute: NOT AUTHENTICATED! Redirecting to /', {
      user,
      token: token ? 'exists' : 'null'
    })
    return <Navigate to="/" replace />
  }

  // Signed in is not enough: the user's role must be allowed on this page
  if (!canOpen(location.pathname, accessScopeOf(user))) {
    return <NoAccessPage />
  }

  console.log('✅ ProtectedRoute: AUTHENTICATED as', user.fullName, 'role:', user.roleName)
  return (
    <>
      <CodeSetBundlePrefetch />
      {children}
    </>
  )
}

/** Loads all application code sets once after sign-in (one request, cached + offline). */
function CodeSetBundlePrefetch() {
  usePrefetchCodeSetBundle()
  return null
}

// ============================================================================
// APP PROVIDERS
// ============================================================================

function AppProviders({ children }: { children: React.ReactNode }) {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <KeycloakProvider>{children}</KeycloakProvider>
      </BrowserRouter>

      {/* React Query DevTools (only in development) */}
      {import.meta.env.DEV && (
        <ReactQueryDevtools initialIsOpen={false} position="bottom-right" />
      )}

      {/* Toast Notifications */}
      <Toaster
        position="top-right"
        toastOptions={{
          duration: 4000,
          style: {
            background: '#363636',
            color: '#fff',
          },
          success: {
            duration: 3000,
            iconTheme: {
              primary: '#10b981',
              secondary: '#fff',
            },
          },
          error: {
            duration: 5000,
            iconTheme: {
              primary: '#ef4444',
              secondary: '#fff',
            },
          },
        }}
      />
    </QueryClientProvider>
  )
}

// ============================================================================
// SYNC MANAGER WRAPPER
// ============================================================================

function SyncManagerWrapper() {
  // Initialize sync manager
  useSyncManager()

  return <NetworkStatusIndicator />
}

// ============================================================================
// APP ROUTES
// ============================================================================

function AppRoutes() {
  const { user, token } = useAuth()
  const isAuthenticated = !!user && !!token

  return (
    <Routes>
      {/* Public Routes */}
      <Route path="/" element={<LandingPage />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/signup" element={<SignupPage />} />
      <Route path="/verify-email" element={<VerifyEmailPage />} />
      <Route path="/resend-verification" element={<ResendVerificationPage />} />

      {/* Protected Routes */}
      <Route
        path="/dashboard"
        element={
          <ProtectedRoute>
            <DashboardPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/platform"
        element={
          <ProtectedRoute>
            <PlatformDashboardPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/platform/activity"
        element={
          <ProtectedRoute>
            <PlatformActivityPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/platform/help-desk"
        element={
          <ProtectedRoute>
            <PlatformHelpDeskPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/platform/help-desk/:id"
        element={
          <ProtectedRoute>
            <PlatformHelpDeskPage />
          </ProtectedRoute>
        }
      />
      <Route path="/announcements" element={<ProtectedRoute><AnnouncementsPage /></ProtectedRoute>} />
      <Route path="/meetings" element={<ProtectedRoute><MeetingsPage /></ProtectedRoute>} />
      <Route path="/parent-requests" element={<ProtectedRoute><ParentRequestsPage /></ProtectedRoute>} />
      <Route path="/parent-requests/:id" element={<ProtectedRoute><ParentRequestsPage /></ProtectedRoute>} />
      <Route
        path="/help"
        element={
          <ProtectedRoute>
            <HelpPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/help/:id"
        element={
          <ProtectedRoute>
            <HelpPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/platform/code-sets"
        element={
          <ProtectedRoute>
            <PlatformCodeSetsPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/tenants"
        element={
          <ProtectedRoute>
            <TenantsPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/create-tenant"
        element={
          <ProtectedRoute>
            <CreateTenantPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/update-tenant/:id"
        element={
          <ProtectedRoute>
            <UpdateTenantPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/tenant-admin/dashboard"
        element={
          <ProtectedRoute>
            <TenantAdminDashboardPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/tenant-admin/my-schools-campuses"
        element={
          <ProtectedRoute>
            <MySchoolsCampusesPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/tenant-admin/update-school/:schoolId"
        element={
          <ProtectedRoute>
            <UpdateSchoolPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/tenant-admin/staff-appointees"
        element={
          <ProtectedRoute>
            <StaffAppointeesPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/tenant-admin/audit-logs"
        element={
          <ProtectedRoute>
            <AuditLogsPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/tenant-admin/settings"
        element={
          <ProtectedRoute>
            <GeneralSettingsPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/tenant-admin/campus-architecture"
        element={
          <ProtectedRoute>
            <CampusArchitecturePage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/tenant-admin/principals-registrars"
        element={
          <ProtectedRoute>
            <PrincipalsRegistrarsPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/tenant-config/overview"
        element={
          <ProtectedRoute>
            <TenantConfigOverviewPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/tenant-config/academic-calendar"
        element={
          <ProtectedRoute>
            <TenantConfigAcademicCalendarPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/tenant-config/code-sets"
        element={
          <ProtectedRoute>
            <TenantConfigCodeSetsPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/tenant-config/subjects"
        element={
          <ProtectedRoute>
            <TenantConfigSubjectsPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/tenant-config/sports-houses"
        element={
          <ProtectedRoute>
            <TenantConfigSportsHousesPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/tenant-config/fee-templates"
        element={
          <ProtectedRoute>
            <TenantConfigFeeTemplatesPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/tenant-config/general-defaults"
        element={
          <ProtectedRoute>
            <TenantConfigGeneralDefaultsPage />
          </ProtectedRoute>
        }
      />
      <Route path="/school-settings" element={<Navigate to="/school-settings/academic-calendar" replace />} />
      <Route
        path="/class-subjects"
        element={
          <ProtectedRoute>
            <ClassSubjectsPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/school-settings/subjects"
        element={
          <ProtectedRoute>
            <SchoolSubjectsPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/scores/:termId/:armId/:subjectId"
        element={
          <ProtectedRoute>
            <ScoreSheetPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/results"
        element={
          <ProtectedRoute>
            <ResultsPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/results/import"
        element={
          <ProtectedRoute>
            <ImportPastResultsPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/results/:armId"
        element={
          <ProtectedRoute>
            <ClassResultsPage />
          </ProtectedRoute>
        }
      />
      {/* Parents & guardians (sample data for now) */}
      <Route path="/family" element={<ProtectedRoute><FamilyDashboardPage /></ProtectedRoute>} />
      <Route path="/family/children" element={<ProtectedRoute><FamilyChildrenPage /></ProtectedRoute>} />
      <Route path="/family/profile" element={<ProtectedRoute><FamilyChildProfilePage /></ProtectedRoute>} />
      <Route path="/family/performance" element={<ProtectedRoute><FamilyPerformancePage /></ProtectedRoute>} />
      <Route path="/family/homework" element={<ProtectedRoute><FamilyHomeworkPage /></ProtectedRoute>} />
      <Route path="/family/timetable" element={<ProtectedRoute><FamilyTimetablePage /></ProtectedRoute>} />
      <Route path="/family/results" element={<ProtectedRoute><FamilyResultsPage /></ProtectedRoute>} />
      <Route path="/family/attendance" element={<ProtectedRoute><FamilyAttendancePage /></ProtectedRoute>} />
      <Route path="/family/health" element={<ProtectedRoute><FamilyHealthPage /></ProtectedRoute>} />
      <Route path="/family/meals" element={<ProtectedRoute><FamilyMealsPage /></ProtectedRoute>} />
      <Route path="/family/transport" element={<ProtectedRoute><FamilyTransportPage /></ProtectedRoute>} />
      <Route path="/family/activities" element={<ProtectedRoute><FamilyActivitiesPage /></ProtectedRoute>} />
      <Route path="/family/fees" element={<ProtectedRoute><FamilyFeesPage /></ProtectedRoute>} />
      <Route path="/family/payments" element={<ProtectedRoute><FamilyPaymentsPage /></ProtectedRoute>} />
      <Route path="/family/messages" element={<ProtectedRoute><FamilyMessagesPage /></ProtectedRoute>} />
      <Route path="/family/announcements" element={<ProtectedRoute><FamilyAnnouncementsPage /></ProtectedRoute>} />
      <Route path="/family/meetings" element={<ProtectedRoute><FamilyMeetingsPage /></ProtectedRoute>} />
      <Route path="/family/requests" element={<ProtectedRoute><FamilyRequestsPage /></ProtectedRoute>} />
      <Route path="/family/account" element={<ProtectedRoute><FamilyAccountPage /></ProtectedRoute>} />
      <Route path="/family/settings" element={<ProtectedRoute><FamilySettingsPage /></ProtectedRoute>} />
      <Route
        path="/lesson-notes"
        element={
          <ProtectedRoute>
            <LessonNotesPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/lesson-notes/review"
        element={
          <ProtectedRoute>
            <LessonNoteReviewPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/lesson-notes/template"
        element={
          <ProtectedRoute>
            <LessonNoteTemplatePage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/lesson-notes/view/:id"
        element={
          <ProtectedRoute>
            <ViewLessonNotePage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/lesson-notes/:termId/:className/:subjectId/:week"
        element={
          <ProtectedRoute>
            <MyLessonNotePage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/scheme-of-work"
        element={
          <ProtectedRoute>
            <SchemeOfWorkPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/scheme-of-work/:termId/:className/:subjectId"
        element={
          <ProtectedRoute>
            <SchemeSubjectPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/score-entry"
        element={
          <ProtectedRoute>
            <ScoreEntryPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/assessment-setup"
        element={
          <ProtectedRoute>
            <SchoolAssessmentPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/tenant-config/assessment"
        element={
          <ProtectedRoute>
            <TenantConfigAssessmentPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/school-settings/academic-calendar"
        element={
          <ProtectedRoute>
            <SchoolAcademicCalendarPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/school-settings/:module"
        element={
          <ProtectedRoute>
            <SchoolSettingsPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/staff-onboarding"
        element={
          <ProtectedRoute>
            <StaffOnboardingPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/staff-onboarding/success"
        element={
          <ProtectedRoute>
            <StaffOnboardingSuccessPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/staff-directory"
        element={
          <ProtectedRoute>
            <SchoolAdminStaffDirectoryPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/add-staff"
        element={
          <ProtectedRoute>
            <AddStaffPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/edit-staff/:staffId"
        element={
          <ProtectedRoute>
            <EditStaffPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/teaching-assignments"
        element={
          <ProtectedRoute>
            <TeachingAssignmentsPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/timetable"
        element={
          <ProtectedRoute>
            <TimetablePage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/teacher/timetable"
        element={
          <ProtectedRoute>
            <TeacherTimetablePage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/classes-management"
        element={
          <ProtectedRoute>
            <ClassesManagementPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/class-streams/:classId"
        element={
          <ProtectedRoute>
            <ClassStreamConfigurationPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/student-directory"
        element={
          <ProtectedRoute>
            <StudentDirectoryPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admissions-enrollment"
        element={
          <ProtectedRoute>
            <AdmissionsEnrollmentPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admissions/new"
        element={
          <ProtectedRoute>
            <AdmissionNewPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admissions/applications/:id"
        element={
          <ProtectedRoute>
            <AdmissionApplicationPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admissions/applications/:id/print/letter"
        element={
          <ProtectedRoute>
            <AdmissionLetterPrintPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admissions/applications/:id/print/slip"
        element={
          <ProtectedRoute>
            <ExamSlipPrintPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admissions/tests/:id/print/slips"
        element={
          <ProtectedRoute>
            <PaperSlipsPrintPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admissions/intakes"
        element={
          <ProtectedRoute>
            <AdmissionIntakesPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admissions/tests"
        element={
          <ProtectedRoute>
            <EntranceTestsPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admissions/tests/:id"
        element={
          <ProtectedRoute>
            <EntranceTestDetailPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admissions/question-bank"
        element={
          <ProtectedRoute>
            <QuestionBankPage mode="school" />
          </ProtectedRoute>
        }
      />
      <Route
        path="/tenant-admin/question-bank"
        element={
          <ProtectedRoute>
            <QuestionBankPage mode="tenant" />
          </ProtectedRoute>
        }
      />
      <Route
        path="/tenant-config/admission-pipeline"
        element={
          <ProtectedRoute>
            <TenantConfigAdmissionPipelinePage />
          </ProtectedRoute>
        }
      />
      {/* Candidate exam portal: public, candidates have no account */}
      <Route path="/exam" element={<ExamPortalPage />} />
      {/* Guardian's private offer link from the offer email: public, no account */}
      <Route path="/admission-offer/:token" element={<AdmissionOfferPage />} />
      <Route path="/admissions/tests/exam" element={<Navigate to="/exam" replace />} />
      <Route path="/admissions/exam" element={<Navigate to="/exam" replace />} />
      <Route
        path="/students/:id"
        element={
          <ProtectedRoute>
            <StudentProfilePage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/students/:id/edit"
        element={
          <ProtectedRoute>
            <EditStudentPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/direct-enrolments"
        element={
          <ProtectedRoute>
            <DirectEnrolmentsPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/enroll-student"
        element={
          <ProtectedRoute>
            <EnrollStudentPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/academic-records-grades"
        element={
          <ProtectedRoute>
            <AcademicRecordsGradesPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/student-attendance"
        element={
          <ProtectedRoute>
            <StudentAttendancePage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/school-overview"
        element={
          <ProtectedRoute>
            <SchoolOverviewPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/teacher"
        element={
          <ProtectedRoute>
            <TeacherHomePage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/teacher/classes/:armId"
        element={
          <ProtectedRoute>
            <TeacherClassPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/teacher/teaching"
        element={
          <ProtectedRoute>
            <TeacherTeachingPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/teacher/profile"
        element={
          <ProtectedRoute>
            <TeacherProfilePage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/staff-attendance"
        element={
          <ProtectedRoute>
            <StaffAttendancePage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/student-attendance/register/:armId"
        element={
          <ProtectedRoute>
            <AttendanceRegisterPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/classes-sections"
        element={
          <ProtectedRoute>
            <ClassesSectionsPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/documents-ids"
        element={
          <ProtectedRoute>
            <DocumentsIdsPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/discipline-behavior"
        element={
          <ProtectedRoute>
            <DisciplineBehaviorPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/import-export"
        element={
          <ProtectedRoute>
            <ImportExportPage />
          </ProtectedRoute>
        }
      />

      {/* 404 Not Found - redirect to landing or dashboard based on auth */}
      <Route
        path="*"
        element={<Navigate to={isAuthenticated ? '/dashboard' : '/'} replace />}
      />
    </Routes>
  )
}

// ============================================================================
// MAIN APP COMPONENT
// ============================================================================

function App() {
  return (
    <AppProviders>
      <SyncManagerWrapper />
      <AppRoutes />
    </AppProviders>
  )
}

export default App
