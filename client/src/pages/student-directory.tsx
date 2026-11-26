import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useCurrentSchool } from '@/hooks/use-schools'
import { useAuth } from '@/store'
import { useLogout } from '@/hooks/use-auth'

// Dummy data for students
const dummyStudents = [
  {
    id: '1',
    name: 'Samuel E. Bassey',
    admissionNo: 'PRI-2022-042',
    gender: 'Male',
    classArm: 'Basic 4 Emerald',
    tier: 'PRIMARY',
    house: 'Blue (Lugard)',
    houseColor: 'bg-blue-600',
    guardian: 'Barr. Emeka Bassey',
    guardianPhone: '0803 412 8891',
    guardianRelation: 'Father',
    nin: '84210924112',
    ninVerified: true,
    status: 'Active',
    statusColor: 'bg-green-500',
    dateOfBirth: '14 May 2015 (9 yrs)',
    bloodGroup: 'AA • Blood Group O+',
    stateOfOrigin: 'Akwa Ibom (Uyo LGA)',
    attendance: 98.5,
    academicAverage: 82.0,
    rank: '2nd / 32',
    photoUrl: 'https://ui-avatars.com/api/?name=Samuel+Bassey&background=2563eb&color=fff&size=200',
  },
  {
    id: '2',
    name: 'Bassey Emmanuel Okon',
    admissionNo: 'SSS-2024-072',
    gender: 'Male',
    classArm: 'SSS 2 Science A',
    tier: 'SENIOR_SECONDARY',
    house: 'Red (Queen Amina)',
    houseColor: 'bg-red-600',
    guardian: 'Dr. Edet Okon',
    guardianPhone: '0802 119 4432',
    guardianRelation: 'Father',
    nin: '73829104281',
    ninVerified: true,
    status: 'Active',
    statusColor: 'bg-green-500',
    dateOfBirth: '12 Jan 2008 (16 yrs)',
    bloodGroup: 'AS • Blood Group A+',
    stateOfOrigin: 'Cross River (Calabar LGA)',
    attendance: 95.2,
    academicAverage: 75.5,
    rank: '8th / 30',
    photoUrl: 'https://ui-avatars.com/api/?name=Bassey+Okon&background=dc2626&color=fff&size=200',
  },
  {
    id: '3',
    name: 'Amina Bello',
    admissionNo: 'JSS-2023-114',
    gender: 'Female',
    classArm: 'JSS 2 Sapphire',
    tier: 'JUNIOR_SECONDARY',
    house: 'Green (Dan Fodio)',
    houseColor: 'bg-green-600',
    guardian: 'Ibrahim Bello',
    guardianPhone: '0814 330 2001',
    guardianRelation: 'Father',
    nin: '55419082341',
    ninVerified: true,
    status: 'Active',
    statusColor: 'bg-green-500',
    dateOfBirth: '8 Mar 2011 (13 yrs)',
    bloodGroup: 'AA • Blood Group B+',
    stateOfOrigin: 'Kano (Kano Municipal LGA)',
    attendance: 97.1,
    academicAverage: 88.3,
    rank: '1st / 35',
    photoUrl: 'https://ui-avatars.com/api/?name=Amina+Bello&background=16a34a&color=fff&size=200',
  },
  {
    id: '4',
    name: 'David Adeleke',
    admissionNo: 'PRI-2021-019',
    gender: 'Male',
    classArm: 'Basic 6 Gold',
    tier: 'PRIMARY',
    house: 'Yellow (Moremi)',
    houseColor: 'bg-yellow-600',
    guardian: 'Mrs. Funke Adeleke',
    guardianPhone: '0809 778 9901',
    guardianRelation: 'Mother',
    nin: '90218765432',
    ninVerified: true,
    status: 'Active',
    statusColor: 'bg-green-500',
    dateOfBirth: '22 Jul 2013 (11 yrs)',
    bloodGroup: 'AA • Blood Group O-',
    stateOfOrigin: 'Lagos (Ikeja LGA)',
    attendance: 99.0,
    academicAverage: 91.2,
    rank: '1st / 30',
    photoUrl: 'https://ui-avatars.com/api/?name=David+Adeleke&background=ca8a04&color=fff&size=200',
  },
  {
    id: '5',
    name: 'Zainab Aliyu',
    admissionNo: 'EY-2024-008',
    gender: 'Female',
    classArm: 'Nursery 2 Sunshine',
    tier: 'EARLY_YEARS',
    house: 'Yellow (Moremi)',
    houseColor: 'bg-yellow-600',
    guardian: 'Mal. Aliyu Babangida',
    guardianPhone: '0803 229 0041',
    guardianRelation: 'Father',
    nin: 'Child NIMC Link',
    ninVerified: true,
    status: 'Active',
    statusColor: 'bg-green-500',
    dateOfBirth: '5 Sep 2020 (4 yrs)',
    bloodGroup: 'AA • Blood Group A+',
    stateOfOrigin: 'Kaduna (Zaria LGA)',
    attendance: 94.5,
    academicAverage: 0,
    rank: 'N/A (Early Years)',
    photoUrl: 'https://ui-avatars.com/api/?name=Zainab+Aliyu&background=ca8a04&color=fff&size=200',
  },
  {
    id: '6',
    name: 'Chidera Eze',
    admissionNo: 'SSS-2024-091',
    gender: 'Male',
    classArm: 'SSS 1 Commercial',
    tier: 'SENIOR_SECONDARY',
    house: 'Blue (Lugard)',
    houseColor: 'bg-blue-600',
    guardian: 'Chief K. Eze',
    guardianPhone: '0803 762 1902',
    guardianRelation: 'Guardian',
    nin: '66120934182',
    ninVerified: true,
    status: 'Flagged Late',
    statusColor: 'bg-orange-500',
    dateOfBirth: '18 Nov 2009 (15 yrs)',
    bloodGroup: 'AS • Blood Group AB+',
    stateOfOrigin: 'Enugu (Enugu North LGA)',
    attendance: 85.3,
    academicAverage: 68.7,
    rank: '21st / 28',
    photoUrl: 'https://ui-avatars.com/api/?name=Chidera+Eze&background=2563eb&color=fff&size=200',
  },
  {
    id: '7',
    name: 'Fatima Mohammed',
    admissionNo: 'JSS-2023-088',
    gender: 'Female',
    classArm: 'JSS 3 Sapphire',
    tier: 'JUNIOR_SECONDARY',
    house: 'Red (Queen Amina)',
    houseColor: 'bg-red-600',
    guardian: 'Hajia Aisha Mohammed',
    guardianPhone: '0802 884 1009',
    guardianRelation: 'Mother',
    nin: '43109876543',
    ninVerified: true,
    status: 'Active',
    statusColor: 'bg-green-500',
    dateOfBirth: '30 Apr 2010 (14 yrs)',
    bloodGroup: 'AA • Blood Group O+',
    stateOfOrigin: 'Sokoto (Sokoto South LGA)',
    attendance: 96.8,
    academicAverage: 84.1,
    rank: '3rd / 34',
    photoUrl: 'https://ui-avatars.com/api/?name=Fatima+Mohammed&background=dc2626&color=fff&size=200',
  },
]

export default function StudentDirectoryPage() {
  const navigate = useNavigate()
  const { data: school, isLoading } = useCurrentSchool()
  const { user } = useAuth()
  const { mutate: logout } = useLogout()
  const [staffManagementOpen, setStaffManagementOpen] = useState(false)
  const [studentManagementOpen, setStudentManagementOpen] = useState(true)
  const [selectedStudent, setSelectedStudent] = useState(dummyStudents[0])
  const [searchQuery, setSearchQuery] = useState('Samuel E. Bassey')
  const [selectedTier, setSelectedTier] = useState('all')
  const [selectedClass, setSelectedClass] = useState('Basic 4 Emerald')

  if (isLoading || !school) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <div className="w-12 h-12 border-4 border-blue-600 border-t-transparent rounded-full animate-spin"></div>
          <span className="text-gray-600 font-medium">Loading school information...</span>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Sidebar */}
      <aside className="fixed left-0 top-0 h-full w-72 bg-white shadow-sm z-50 flex flex-col justify-between">
        <div className="flex flex-col flex-1 min-h-0">
          {/* Logo */}
          <div className="p-6 flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-600 flex items-center justify-center text-white shadow-sm flex-shrink-0">
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path d="M12 14l9-5-9-5-9 5 9 5z" />
                <path d="M12 14l6.16-3.422a12.083 12.083 0 01.665 6.479A11.952 11.952 0 0012 20.055a11.952 11.952 0 00-6.824-2.998 12.078 12.078 0 01.665-6.479L12 14z" />
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 14l9-5-9-5-9 5 9 5zm0 0l6.16-3.422a12.083 12.083 0 01.665 6.479A11.952 11.952 0 0012 20.055a11.952 11.952 0 00-6.824-2.998 12.078 12.078 0 01.665-6.479L12 14zm-4 6v-7.5l4-2.222" />
              </svg>
            </div>
            <div className="flex flex-col overflow-hidden">
              <span className="text-base font-bold text-gray-900 leading-tight truncate">{school.name.split(' ')[0]}</span>
              <span className="text-[11px] font-bold text-gray-500 uppercase tracking-wider truncate">School Admin · {school.campusCode}</span>
            </div>
          </div>

          {/* School Info */}
          <div className="px-4 py-2">
            <div className="text-[10px] font-bold text-gray-400 uppercase tracking-wider px-3 mb-2">Platform Info</div>
            <div className="px-3 py-2 rounded-lg bg-gray-50 flex items-center justify-between">
              <span className="text-xs text-gray-700 font-medium">Multi-Tier School Management System</span>
            </div>
          </div>

          <div className="px-4 py-1 my-2">
            <div className="h-px bg-gray-200"></div>
          </div>

          {/* Navigation */}
          <nav className="flex-1 px-4 py-2 space-y-1 overflow-y-auto">
            <button
              onClick={() => navigate('/school-admin-dashboard')}
              className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-gray-600 hover:bg-gray-100 hover:text-gray-900 transition-all font-medium text-sm text-left"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 5a1 1 0 011-1h4a1 1 0 011 1v7a1 1 0 01-1 1H5a1 1 0 01-1-1V5zM14 5a1 1 0 011-1h4a1 1 0 011 1v7a1 1 0 01-1 1h-4a1 1 0 01-1-1V5zM4 16a1 1 0 011-1h4a1 1 0 011 1v3a1 1 0 01-1 1H5a1 1 0 01-1-1v-3zM14 16a1 1 0 011-1h4a1 1 0 011 1v3a1 1 0 01-1 1h-4a1 1 0 01-1-1v-3z" />
              </svg>
              <span>Dashboard</span>
            </button>

            {/* Staff Management */}
            <div className="pt-2">
              <button
                onClick={() => setStaffManagementOpen(!staffManagementOpen)}
                className="w-full flex items-center justify-between px-3 py-2 text-gray-600 hover:text-gray-900 transition-all text-xs font-semibold uppercase tracking-wider"
              >
                <span>Staff Management</span>
                <svg
                  className={`w-4 h-4 transition-transform ${staffManagementOpen ? 'rotate-180' : ''}`}
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                </svg>
              </button>

              {staffManagementOpen && (
                <div className="pl-3 pr-2 mt-1 space-y-1">
                  <button
                    onClick={() => navigate('/staff-directory')}
                    className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-gray-600 hover:bg-gray-100 hover:text-gray-900 transition-all font-medium text-sm text-left"
                  >
                    <svg className="w-[18px] h-[18px]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H5a2 2 0 00-2 2v9a2 2 0 002 2h14a2 2 0 002-2V8a2 2 0 00-2-2h-5m-4 0V5a2 2 0 114 0v1m-4 0a2 2 0 104 0m-5 8a2 2 0 100-4 2 2 0 000 4zm0 0c1.306 0 2.417.835 2.83 2M9 14a3.001 3.001 0 00-2.83 2M15 11h3m-3 4h2" />
                    </svg>
                    <span>Staff Directory</span>
                  </button>
                </div>
              )}
            </div>

            <button
              onClick={() => navigate('/classes-management')}
              className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-gray-600 hover:bg-gray-100 hover:text-gray-900 transition-all font-medium text-sm text-left"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
              </svg>
              <span>Classes, Streams & Arms</span>
            </button>

            {/* Student Management */}
            <div className="pt-2">
              <div className="px-3 py-1 flex items-center justify-between">
                <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">Student Management</span>
                <button onClick={() => setStudentManagementOpen(!studentManagementOpen)}>
                  <svg className={`w-4 h-4 text-gray-400 transition-transform ${studentManagementOpen ? '' : 'rotate-180'}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 15l7-7 7 7" />
                  </svg>
                </button>
              </div>

              {studentManagementOpen && (
                <div className="space-y-0.5 mt-1">
                  <button
                    onClick={() => navigate('/student-directory')}
                    className="w-full flex items-center px-3 py-2 rounded-lg bg-blue-100 text-blue-700 font-semibold text-sm text-left transition-all"
                  >
                    1. Student Directory / Profiles
                  </button>
                  <button
                    className="w-full flex items-center px-3 py-2 rounded-lg text-gray-600 hover:bg-gray-100 hover:text-gray-900 transition-all text-sm text-left"
                  >
                    2. Admissions & Enrollment
                  </button>
                  <button
                    className="w-full flex items-center px-3 py-2 rounded-lg text-gray-600 hover:bg-gray-100 hover:text-gray-900 transition-all text-sm text-left"
                  >
                    3. Attendance
                  </button>
                  <button
                    className="w-full flex items-center px-3 py-2 rounded-lg text-gray-600 hover:bg-gray-100 hover:text-gray-900 transition-all text-sm text-left"
                  >
                    4. Classes & Sections
                  </button>
                  <button
                    className="w-full flex items-center px-3 py-2 rounded-lg text-gray-600 hover:bg-gray-100 hover:text-gray-900 transition-all text-sm text-left"
                  >
                    5. Academic Records / Grades
                  </button>
                  <button
                    className="w-full flex items-center px-3 py-2 rounded-lg text-gray-600 hover:bg-gray-100 hover:text-gray-900 transition-all text-sm text-left"
                  >
                    6. Discipline & Behavior
                  </button>
                  <button
                    className="w-full flex items-center px-3 py-2 rounded-lg text-gray-600 hover:bg-gray-100 hover:text-gray-900 transition-all text-sm text-left"
                  >
                    7. Documents & IDs
                  </button>
                  <button
                    className="w-full flex items-center px-3 py-2 rounded-lg text-gray-600 hover:bg-gray-100 hover:text-gray-900 transition-all text-sm text-left"
                  >
                    8. Import / Export
                  </button>
                </div>
              )}
            </div>
          </nav>
        </div>

        {/* School Info Footer */}
        <div className="p-4">
          <div className="p-3 rounded-xl bg-gray-50 flex flex-col gap-1">
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-teal-500 flex-shrink-0 animate-pulse"></span>
              <span className="text-xs font-bold text-gray-900 truncate">Campus: {school.localGovernmentName || school.stateName}</span>
            </div>
            <div className="pl-4">
              <span className="text-xs text-gray-600">Term 1 Active · 2024/2025</span>
            </div>
            <div className="mt-1 pt-1 border-t border-gray-200 flex items-center justify-between">
              <span className="text-[11px] font-bold text-gray-500 uppercase">Trust Registry</span>
              <span className="text-[11px] font-bold text-blue-600">{school.campusCode}</span>
            </div>
          </div>
        </div>

        <div className="p-4 pt-0">
          <button
            onClick={() => logout()}
            className="w-full flex items-center gap-3 px-4 py-2.5 rounded-lg bg-red-50 text-red-600 hover:bg-red-100 transition-all font-medium text-sm"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
            </svg>
            <span>Log Out</span>
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="pl-72">
        {/* Header */}
        <header className="fixed top-0 left-72 right-0 h-20 bg-white/85 backdrop-blur-xl shadow-sm z-40 px-8 flex items-center justify-between gap-6">
          <div className="flex items-center gap-4">
            <div className="w-10 h-10 rounded-full bg-blue-600 flex items-center justify-center shadow-sm">
              <svg className="w-4 h-4 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
              </svg>
            </div>
            <div className="hidden md:flex flex-col text-left">
              <span className="text-sm font-bold text-gray-900 leading-tight">{school?.schoolHeadName || 'School Admin'}</span>
              <span className="text-xs text-gray-600 leading-tight">School Administrator</span>
            </div>
          </div>
        </header>

        {/* Page Content */}
        <main className="relative pt-20 bg-white min-h-screen px-8 py-6 w-full">
          <div className="flex flex-col w-full space-y-6 pb-12 max-w-[1440px] mx-auto">
            {/* Breadcrumb & Title */}
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-white p-6 rounded-xl shadow-sm">
              <div className="space-y-2">
                <div className="flex items-center gap-2 text-gray-600 text-sm">
                  <span className="hover:text-blue-600 cursor-pointer transition-colors">Student Management</span>
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                  </svg>
                  <span className="text-blue-600 font-semibold">1. Student Directory / Profiles</span>
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                  </svg>
                  <span className="text-gray-400">Master Learner Bio-data & Dossiers</span>
                </div>
                <div className="flex items-center gap-3">
                  <h1 className="text-3xl font-bold text-gray-900">Student Directory & Learner Profiles</h1>
                  <span className="px-3 py-1 rounded-full bg-green-100 text-green-700 text-xs font-bold uppercase">NIMC Edge Verified</span>
                </div>
                <p className="text-sm text-gray-600 max-w-3xl">
                  Central authority for Nigerian curriculum learners. View, search, and manage learner bio-data, statutory NIMC / NIN verification, class arm allocations, emergency guardians, and comprehensive academic dossiers across Early Years to SSS 3.
                </p>
              </div>

              {/* Action Buttons */}
              <div className="flex flex-wrap items-center gap-3 flex-shrink-0">
                <button className="flex items-center gap-2 px-4 py-2.5 rounded-lg bg-gray-100 text-gray-700 font-medium hover:bg-gray-200 transition-all shadow-sm">
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                  </svg>
                  <span>Export Roster</span>
                </button>
                <button className="flex items-center gap-2 px-4 py-2.5 rounded-lg bg-gray-100 text-gray-700 font-medium hover:bg-gray-200 transition-all shadow-sm">
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H5a2 2 0 00-2 2v9a2 2 0 002 2h14a2 2 0 002-2V8a2 2 0 00-2-2h-5m-4 0V5a2 2 0 114 0v1m-4 0a2 2 0 104 0m-5 8a2 2 0 100-4 2 2 0 000 4zm0 0c1.306 0 2.417.835 2.83 2M9 14a3.001 3.001 0 00-2.83 2M15 11h3m-3 4h2" />
                  </svg>
                  <span>Batch ID Cards</span>
                </button>
                <button className="flex items-center gap-2 px-6 py-2.5 rounded-lg bg-blue-600 text-white font-medium hover:bg-blue-700 transition-all shadow-md">
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M18 9v3m0 0v3m0-3h3m-3 0h-3m-2-5a4 4 0 11-8 0 4 4 0 018 0zM3 20a6 6 0 0112 0v1H3v-1z" />
                  </svg>
                  <span>+ Enroll New Student</span>
                </button>
              </div>
            </div>

            {/* Stats Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
              <div className="p-4 bg-white rounded-xl shadow-sm flex items-start justify-between">
                <div className="space-y-1">
                  <span className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Total Enrolled</span>
                  <div className="flex items-baseline gap-2">
                    <span className="text-3xl font-bold text-gray-900">1,428</span>
                    <span className="px-2 py-0.5 rounded bg-green-100 text-green-700 text-xs font-bold">+3.8%</span>
                  </div>
                  <p className="text-xs text-gray-600">Active 2024/2025 Session • 100% profiled</p>
                </div>
                <div className="w-11 h-11 rounded-xl bg-blue-100 flex items-center justify-center text-blue-600 flex-shrink-0 shadow-sm">
                  <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
                  </svg>
                </div>
              </div>

              <div className="p-4 bg-white rounded-xl shadow-sm flex items-start justify-between">
                <div className="space-y-1">
                  <span className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Academic Tiers</span>
                  <div className="flex items-baseline gap-2">
                    <span className="text-3xl font-bold text-gray-900">4 Tiers</span>
                    <span className="px-2 py-0.5 rounded bg-blue-100 text-blue-700 text-xs font-bold">Composite</span>
                  </div>
                  <p className="text-xs text-gray-600">EY: 184 | Pri: 612 | JSS: 342 | SSS: 290</p>
                </div>
                <div className="w-11 h-11 rounded-xl bg-blue-100 flex items-center justify-center text-blue-600 flex-shrink-0 shadow-sm">
                  <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
                  </svg>
                </div>
              </div>

              <div className="p-4 bg-white rounded-xl shadow-sm flex items-start justify-between">
                <div className="space-y-1">
                  <span className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Statutory NIN Linked</span>
                  <div className="flex items-baseline gap-2">
                    <span className="text-3xl font-bold text-green-700">97.4%</span>
                    <span className="px-2 py-0.5 rounded bg-green-100 text-green-700 text-xs font-bold">High Trust</span>
                  </div>
                  <p className="text-xs text-gray-600">1,391 Verified via NIMC • 37 Pending</p>
                </div>
                <div className="w-11 h-11 rounded-xl bg-green-100 flex items-center justify-center text-green-600 flex-shrink-0 shadow-sm">
                  <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                  </svg>
                </div>
              </div>

              <div className="p-4 bg-white rounded-xl shadow-sm flex items-start justify-between">
                <div className="space-y-1">
                  <span className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Term Clearance Status</span>
                  <div className="flex items-baseline gap-2">
                    <span className="text-3xl font-bold text-gray-900">94.2%</span>
                    <span className="px-2 py-0.5 rounded bg-orange-100 text-orange-700 text-xs font-bold">Term 2</span>
                  </div>
                  <p className="text-xs text-gray-600">1,345 fully settled • 83 tracking balances</p>
                </div>
                <div className="w-11 h-11 rounded-xl bg-orange-100 flex items-center justify-center text-orange-600 flex-shrink-0 shadow-sm">
                  <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 9V7a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2m2 4h10a2 2 0 002-2v-6a2 2 0 00-2-2H9a2 2 0 00-2 2v6a2 2 0 002 2zm7-5a2 2 0 11-4 0 2 2 0 014 0z" />
                  </svg>
                </div>
              </div>
            </div>

            {/* Tier Filter Pills */}
            <div className="bg-white p-3 rounded-xl shadow-sm flex flex-wrap items-center gap-2">
              <button
                onClick={() => setSelectedTier('all')}
                className={`px-4 py-2 rounded-lg font-medium text-sm transition-all ${
                  selectedTier === 'all'
                    ? 'bg-blue-600 text-white shadow-sm'
                    : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                }`}
              >
                All Tiers (1,428 Learners)
              </button>
              <button
                onClick={() => setSelectedTier('early_years')}
                className={`px-4 py-2 rounded-lg font-medium text-sm transition-all flex items-center gap-2 ${
                  selectedTier === 'early_years'
                    ? 'bg-green-600 text-white shadow-sm'
                    : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                }`}
              >
                <span className="w-2 h-2 rounded-full bg-green-500"></span>
                <span>Early Years & Nursery (184 • 100%)</span>
              </button>
              <button
                onClick={() => setSelectedTier('primary')}
                className={`px-4 py-2 rounded-lg font-medium text-sm transition-all flex items-center gap-2 ${
                  selectedTier === 'primary'
                    ? 'bg-blue-600 text-white shadow-sm'
                    : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                }`}
              >
                <span className="w-2 h-2 rounded-full bg-blue-600"></span>
                <span>Primary Basic 1–6 (612 • 99.2%)</span>
              </button>
              <button
                onClick={() => setSelectedTier('jss')}
                className={`px-4 py-2 rounded-lg font-medium text-sm transition-all flex items-center gap-2 ${
                  selectedTier === 'jss'
                    ? 'bg-orange-600 text-white shadow-sm'
                    : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                }`}
              >
                <span className="w-2 h-2 rounded-full bg-orange-600"></span>
                <span>Junior Secondary (JSS 1–3) (342 • 96.8%)</span>
              </button>
              <button
                onClick={() => setSelectedTier('sss')}
                className={`px-4 py-2 rounded-lg font-medium text-sm transition-all flex items-center gap-2 ${
                  selectedTier === 'sss'
                    ? 'bg-gray-700 text-white shadow-sm'
                    : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                }`}
              >
                <span className="w-2 h-2 rounded-full bg-gray-700"></span>
                <span>Senior Secondary (SSS 1–3) (290 • 98.1%)</span>
              </button>
            </div>

            {/* Search & Filter Bar */}
            <div className="bg-white p-4 rounded-xl shadow-sm space-y-3">
              <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
                {/* Search */}
                <div className="md:col-span-4 relative">
                  <svg className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                  </svg>
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full pl-10 pr-4 py-2 bg-gray-50 text-gray-900 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-600/20 placeholder:text-gray-400"
                    placeholder="Search by name, admission no, NIN, or guardian..."
                  />
                </div>

                {/* Class Filter */}
                <div className="md:col-span-2">
                  <select
                    value={selectedClass}
                    onChange={(e) => setSelectedClass(e.target.value)}
                    className="w-full px-3 py-2 bg-gray-50 text-gray-900 rounded-lg text-sm focus:outline-none cursor-pointer"
                  >
                    <option>All Classes & Arms</option>
                    <option>Nursery 1 & 2</option>
                    <option>Basic 4 Emerald</option>
                    <option>Basic 6 Gold</option>
                    <option>JSS 2 Sapphire</option>
                    <option>SSS 2 Science A</option>
                  </select>
                </div>

                {/* House Filter */}
                <div className="md:col-span-2">
                  <select className="w-full px-3 py-2 bg-gray-50 text-gray-900 rounded-lg text-sm focus:outline-none cursor-pointer">
                    <option>All Houses</option>
                    <option>Blue House (Lugard)</option>
                    <option>Green House (Dan Fodio)</option>
                    <option>Red House (Queen Amina)</option>
                    <option>Yellow House (Moremi)</option>
                  </select>
                </div>

                {/* NIN Status */}
                <div className="md:col-span-2">
                  <select className="w-full px-3 py-2 bg-gray-50 text-gray-900 rounded-lg text-sm focus:outline-none cursor-pointer">
                    <option>NIN: All Statuses</option>
                    <option>NIMC Verified</option>
                    <option>Pending Verification</option>
                    <option>Exempt / Diplomats</option>
                  </select>
                </div>

                {/* Enrollment Status */}
                <div className="md:col-span-2">
                  <select className="w-full px-3 py-2 bg-gray-50 text-gray-900 rounded-lg text-sm focus:outline-none cursor-pointer">
                    <option>Status: All Active</option>
                    <option>Active Enrolled</option>
                    <option>Flagged / Pending</option>
                    <option>Graduating 2025</option>
                  </select>
                </div>
              </div>

              {/* Active Filters */}
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <span className="text-xs font-bold text-gray-400 uppercase tracking-wider">Active Filters:</span>
                <span className="inline-flex items-center gap-2 px-3 py-1 rounded-md bg-gray-100 text-gray-900 text-xs">
                  <span>Tier: All Composite Tiers</span>
                  <button className="text-gray-500 hover:text-red-600 leading-none">✕</button>
                </span>
                <span className="inline-flex items-center gap-2 px-3 py-1 rounded-md bg-gray-100 text-gray-900 text-xs">
                  <span>Session: 2024/2025 Regular</span>
                  <button className="text-gray-500 hover:text-red-600 leading-none">✕</button>
                </span>
                <span className="inline-flex items-center gap-2 px-3 py-1 rounded-md bg-green-100 text-green-700 text-xs font-semibold">
                  <span>NIN Linked &gt; 96%</span>
                  <button className="text-green-700 hover:text-red-600 leading-none">✕</button>
                </span>
                <button className="text-blue-600 hover:underline text-xs font-semibold ml-2">Clear all filters</button>
              </div>
            </div>

            {/* Main Workspace - Table & Dossier */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* Student Table */}
              <div className="lg:col-span-8 bg-white rounded-xl shadow-sm overflow-hidden flex flex-col">
                {/* Table Header */}
                <div className="px-4 py-3 bg-gray-50 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-gray-900">Roster Directory</span>
                    <span className="px-2 py-0.5 rounded-full bg-gray-200 text-gray-700 text-xs font-bold">7 of 1,428 Shown</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-sm text-gray-600">Bulk Actions:</span>
                    <button className="px-3 py-1 bg-white rounded text-gray-700 hover:text-blue-600 text-xs font-medium shadow-sm flex items-center gap-1">
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z" />
                      </svg>
                      <span>Print Slips</span>
                    </button>
                    <button className="px-3 py-1 bg-white rounded text-gray-700 hover:text-blue-600 text-xs font-medium shadow-sm flex items-center gap-1">
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z" />
                      </svg>
                      <span>Parent Broadcast</span>
                    </button>
                  </div>
                </div>

                {/* Table */}
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-gray-100 text-gray-600 text-xs uppercase tracking-wider">
                      <tr>
                        <th className="py-3 px-3 w-10 text-center">
                          <input type="checkbox" className="rounded text-blue-600 focus:ring-0" />
                        </th>
                        <th className="py-3 px-3">Student & Admission</th>
                        <th className="py-3 px-3">Tier & Arm</th>
                        <th className="py-3 px-3">House</th>
                        <th className="py-3 px-3">Primary Guardian</th>
                        <th className="py-3 px-3">Statutory NIN</th>
                        <th className="py-3 px-3">Compliance</th>
                        <th className="py-3 px-3 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                      {dummyStudents.map((student, idx) => (
                        <tr
                          key={student.id}
                          onClick={() => setSelectedStudent(student)}
                          className={`${
                            selectedStudent.id === student.id
                              ? 'bg-blue-50 hover:bg-blue-100'
                              : 'hover:bg-gray-50'
                          } transition-colors cursor-pointer`}
                        >
                          <td className="py-3.5 px-3 text-center">
                            <input
                              type="checkbox"
                              checked={selectedStudent.id === student.id}
                              onChange={() => {}}
                              className="rounded text-blue-600 focus:ring-0"
                            />
                          </td>
                          <td className="py-3.5 px-3">
                            <div className="flex items-center gap-3">
                              <div className={`w-10 h-10 rounded-full ${selectedStudent.id === student.id ? 'bg-blue-600 text-white' : 'bg-gray-200 text-gray-700'} flex items-center justify-center font-bold text-sm flex-shrink-0`}>
                                {student.name.split(' ').map(n => n[0]).join('').substring(0, 2)}
                              </div>
                              <div className="flex flex-col min-w-0">
                                <span className={`font-semibold truncate ${selectedStudent.id === student.id ? 'text-blue-600' : 'text-gray-900'}`}>
                                  {student.name}
                                </span>
                                <span className="text-xs text-gray-600">{student.admissionNo} • {student.gender}</span>
                              </div>
                            </div>
                          </td>
                          <td className="py-3.5 px-3">
                            <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-blue-100 text-blue-700 text-xs font-bold">
                              {student.classArm}
                            </span>
                          </td>
                          <td className="py-3.5 px-3">
                            <div className="flex items-center gap-1.5 text-xs text-gray-900">
                              <span className={`w-2.5 h-2.5 rounded-full ${student.houseColor}`}></span>
                              <span>{student.house}</span>
                            </div>
                          </td>
                          <td className="py-3.5 px-3">
                            <div className="flex flex-col">
                              <span className="text-xs font-semibold text-gray-900">{student.guardian}</span>
                              <span className="text-xs text-gray-600">{student.guardianPhone} ({student.guardianRelation})</span>
                            </div>
                          </td>
                          <td className="py-3.5 px-3">
                            <div className="flex items-center gap-1.5">
                              <svg className="w-4 h-4 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                              </svg>
                              <span className="text-xs font-mono text-gray-900">{student.nin}</span>
                            </div>
                          </td>
                          <td className="py-3.5 px-3">
                            <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full ${student.statusColor === 'bg-green-500' ? 'bg-green-100 text-green-700' : 'bg-orange-100 text-orange-700'} text-xs font-bold`}>
                              <span className={`w-1.5 h-1.5 rounded-full ${student.statusColor}`}></span>
                              {student.status}
                            </span>
                          </td>
                          <td className="py-3.5 px-3 text-right">
                            <div className="inline-flex items-center gap-1">
                              <button
                                onClick={() => setSelectedStudent(student)}
                                className={`px-3 py-1 rounded ${
                                  selectedStudent.id === student.id
                                    ? 'bg-blue-600 text-white'
                                    : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                                } text-xs font-medium shadow-sm`}
                              >
                                Inspect
                              </button>
                              <button className="p-1 rounded text-gray-500 hover:text-gray-700 hover:bg-gray-100">
                                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 5v.01M12 12v.01M12 19v.01M12 6a1 1 0 110-2 1 1 0 010 2zm0 7a1 1 0 110-2 1 1 0 010 2zm0 7a1 1 0 110-2 1 1 0 010 2z" />
                                </svg>
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Pagination */}
                <div className="p-4 bg-gray-50 flex flex-col sm:flex-row items-center justify-between gap-3 text-gray-600 text-sm">
                  <div className="flex items-center gap-2">
                    <span>Showing <span className="font-bold text-gray-900">1–7</span> of <span className="font-bold text-gray-900">1,428</span> student profiles</span>
                    <span className="text-gray-400">•</span>
                    <span>Rows per page:</span>
                    <select className="bg-white text-gray-900 px-2 py-0.5 rounded text-xs">
                      <option>7</option>
                      <option>15</option>
                      <option>50</option>
                      <option>100</option>
                    </select>
                  </div>
                  <div className="flex items-center gap-1">
                    <button className="px-3 py-1 rounded bg-white text-gray-600 hover:text-gray-900 hover:bg-gray-100 text-xs">Previous</button>
                    <button className="px-3 py-1 rounded bg-blue-600 text-white text-xs font-bold">1</button>
                    <button className="px-3 py-1 rounded bg-white text-gray-600 hover:text-gray-900 hover:bg-gray-100 text-xs">2</button>
                    <button className="px-3 py-1 rounded bg-white text-gray-600 hover:text-gray-900 hover:bg-gray-100 text-xs">3</button>
                    <span className="px-1 text-gray-400">...</span>
                    <button className="px-3 py-1 rounded bg-white text-gray-600 hover:text-gray-900 hover:bg-gray-100 text-xs">204</button>
                    <button className="px-3 py-1 rounded bg-white text-gray-600 hover:text-gray-900 hover:bg-gray-100 text-xs">Next</button>
                  </div>
                </div>
              </div>

              {/* Quick Profile Dossier */}
              <div className="lg:col-span-4 bg-white rounded-xl shadow-sm overflow-hidden flex flex-col space-y-4 p-6">
                {/* Header */}
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-3">
                    <div className="relative">
                      <div className="w-16 h-16 rounded-2xl bg-blue-600 text-white flex items-center justify-center text-2xl font-bold shadow-md">
                        {selectedStudent.name.split(' ').map(n => n[0]).join('').substring(0, 2)}
                      </div>
                      <span className="absolute -bottom-1 -right-1 w-5 h-5 rounded-full bg-green-500 text-white flex items-center justify-center shadow-xs">
                        <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                        </svg>
                      </span>
                    </div>
                    <div className="flex flex-col">
                      <span className="text-lg font-bold text-gray-900 leading-tight">{selectedStudent.name}</span>
                      <span className="text-sm text-blue-600 font-semibold">{selectedStudent.admissionNo}</span>
                      <span className="text-xs text-gray-500 mt-0.5">{selectedStudent.classArm} • {selectedStudent.tier.replace('_', ' ')}</span>
                    </div>
                  </div>
                  <span className={`px-2 py-0.5 rounded-full ${selectedStudent.statusColor === 'bg-green-500' ? 'bg-green-100 text-green-700' : 'bg-orange-100 text-orange-700'} text-xs font-bold`}>
                    {selectedStudent.status}
                  </span>
                </div>

                {/* Photo */}
                <div className="relative w-full h-44 rounded-xl overflow-hidden shadow-inner bg-gray-200">
                  <img
                    src={selectedStudent.photoUrl}
                    alt={selectedStudent.name}
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-gray-900/80 via-transparent to-transparent flex items-end p-3">
                    <div className="flex items-center justify-between w-full text-white text-xs">
                      <div className="flex items-center gap-1.5">
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H5a2 2 0 00-2 2v9a2 2 0 002 2h14a2 2 0 002-2V8a2 2 0 00-2-2h-5m-4 0V5a2 2 0 114 0v1m-4 0a2 2 0 104 0m-5 8a2 2 0 100-4 2 2 0 000 4zm0 0c1.306 0 2.417.835 2.83 2M9 14a3.001 3.001 0 00-2.83 2M15 11h3m-3 4h2" />
                        </svg>
                        <span>Smart RFID #8812-B</span>
                      </div>
                      <span className="bg-white/20 backdrop-blur-md px-2 py-0.5 rounded">{selectedStudent.house}</span>
                    </div>
                  </div>
                </div>

                {/* Demographics */}
                <div className="bg-gray-50 p-4 rounded-xl space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-gray-900 uppercase tracking-wider">Statutory Demographics</span>
                    <span className="text-xs font-bold text-green-600">NIMC Authenticated</span>
                  </div>
                  <div className="grid grid-cols-2 gap-2 pt-1 text-sm">
                    <div className="flex flex-col bg-white p-2 rounded-lg">
                      <span className="text-gray-500 text-[11px] font-medium">Date of Birth (Age)</span>
                      <span className="font-semibold text-gray-900">{selectedStudent.dateOfBirth}</span>
                    </div>
                    <div className="flex flex-col bg-white p-2 rounded-lg">
                      <span className="text-gray-500 text-[11px] font-medium">Genotype & Blood</span>
                      <span className="font-semibold text-gray-900">{selectedStudent.bloodGroup}</span>
                    </div>
                    <div className="flex flex-col bg-white p-2 rounded-lg">
                      <span className="text-gray-500 text-[11px] font-medium">State of Origin (LGA)</span>
                      <span className="font-semibold text-gray-900 truncate">{selectedStudent.stateOfOrigin}</span>
                    </div>
                    <div className="flex flex-col bg-white p-2 rounded-lg">
                      <span className="text-gray-500 text-[11px] font-medium">National Identity (NIN)</span>
                      <span className="font-mono font-bold text-blue-600 truncate">{selectedStudent.nin}</span>
                    </div>
                  </div>
                </div>

                {/* Academic Standing */}
                {selectedStudent.tier !== 'EARLY_YEARS' && (
                  <div className="bg-gray-50 p-4 rounded-xl space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-gray-900 uppercase tracking-wider">Academic Standing (Term 2)</span>
                      <span className="px-2 py-0.5 rounded bg-blue-100 text-blue-700 text-xs font-bold">Top 5%</span>
                    </div>
                    <div className="space-y-2 text-sm">
                      <div>
                        <div className="flex justify-between items-center mb-1">
                          <span className="text-gray-600">Weighted Cumulative Average</span>
                          <span className="font-bold text-gray-900">{selectedStudent.academicAverage}% (Rank: {selectedStudent.rank})</span>
                        </div>
                        <div className="w-full bg-gray-200 rounded-full h-2 overflow-hidden">
                          <div className="bg-blue-600 h-2 rounded-full" style={{ width: `${selectedStudent.academicAverage}%` }}></div>
                        </div>
                      </div>
                      <div>
                        <div className="flex justify-between items-center mb-1">
                          <span className="text-gray-600">Term Roll-call Attendance</span>
                          <span className="font-bold text-green-600">{selectedStudent.attendance}% (48 / 49 Days)</span>
                        </div>
                        <div className="w-full bg-gray-200 rounded-full h-2 overflow-hidden">
                          <div className="bg-green-600 h-2 rounded-full" style={{ width: `${selectedStudent.attendance}%` }}></div>
                        </div>
                      </div>
                      <div className="pt-1 flex items-center justify-between text-xs text-gray-600">
                        <span>Behavioral Conduct: <strong className="text-gray-900 font-semibold">Exemplary (+12 Merits)</strong></span>
                        <span>Infractions: <strong className="text-green-600 font-semibold">0 Recorded</strong></span>
                      </div>
                    </div>
                  </div>
                )}

                {/* Guardian Info */}
                <div className="bg-gray-50 p-4 rounded-xl space-y-2">
                  <span className="text-xs font-bold text-gray-900 uppercase tracking-wider">Guardian Authority</span>
                  <div className="space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="text-base font-bold text-gray-900">{selectedStudent.guardian}</span>
                      <span className="px-2 py-0.5 rounded bg-gray-200 text-gray-700 text-xs font-medium">{selectedStudent.guardianRelation} (Primary)</span>
                    </div>
                    <p className="text-sm text-gray-600 flex items-center gap-1.5">
                      <svg className="w-4 h-4 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" />
                      </svg>
                      <span>{selectedStudent.guardianPhone}</span>
                    </p>
                    <p className="text-sm text-gray-600 flex items-center gap-1.5">
                      <svg className="w-4 h-4 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
                      </svg>
                      <span className="truncate">Plot 418 Maitama Extension, Abuja FCT</span>
                    </p>
                  </div>
                </div>

                {/* Action Buttons */}
                <div className="space-y-2 pt-1">
                  <button className="w-full py-2.5 px-4 rounded-lg bg-blue-600 text-white font-semibold flex items-center justify-center gap-2 hover:bg-blue-700 transition-all shadow-md">
                    <span>Full Comprehensive Dossier</span>
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14 5l7 7m0 0l-7 7m7-7H3" />
                    </svg>
                  </button>
                  <div className="grid grid-cols-2 gap-2">
                    <button className="py-2 px-3 rounded-lg bg-gray-100 text-gray-700 font-medium flex items-center justify-center gap-1 hover:bg-gray-200 transition-colors text-sm">
                      <svg className="w-4 h-4 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H5a2 2 0 00-2 2v9a2 2 0 002 2h14a2 2 0 002-2V8a2 2 0 00-2-2h-5m-4 0V5a2 2 0 114 0v1m-4 0a2 2 0 104 0m-5 8a2 2 0 100-4 2 2 0 000 4zm0 0c1.306 0 2.417.835 2.83 2M9 14a3.001 3.001 0 00-2.83 2M15 11h3m-3 4h2" />
                      </svg>
                      <span>Issue Smart ID</span>
                    </button>
                    <button className="py-2 px-3 rounded-lg bg-gray-100 text-gray-700 font-medium flex items-center justify-center gap-1 hover:bg-gray-200 transition-colors text-sm">
                      <svg className="w-4 h-4 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                      </svg>
                      <span>Print Transcript</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </main>
      </div>
    </div>
  )
}
