# Frontend Integration Guide - Class Arms Management

This guide shows how to integrate the Class Arms backend API with the frontend UI.

## 📁 Files Created

1. **Types**: `/client/src/types/class-arm.ts`
2. **API Service**: `/client/src/api/class-arms.ts`
3. **React Query Hooks**: `/client/src/hooks/use-class-arms.ts`

## 🔄 How to Update Your UI Components

### 1. Replace Hardcoded Class Names

**Before** (in `classes-management.tsx`):
```typescript
const tierClasses: Record<string, string[]> = {
  EARLY_YEARS: ['Creche', 'Pre-Nursery', 'Nursery 1', 'Nursery 2'],
  PRIMARY: ['Primary 1', 'Primary 2', 'Primary 3', 'Primary 4', 'Primary 5', 'Primary 6'],
  JUNIOR_SECONDARY: ['JSS 1', 'JSS 2', 'JSS 3'],
  SENIOR_SECONDARY: ['SSS 1', 'SSS 2', 'SSS 3'],
}
```

**After** (fetch from backend):
```typescript
import { useAvailableClassNames } from '@/hooks/use-class-arms'
import type { SchoolSection } from '@/types/class-arm'

function ClassesManagementPage() {
  const [selectedTier, setSelectedTier] = useState<SchoolSection | null>(null)

  // Fetch available class names for the selected section
  const { data: availableClassNames, isLoading } = useAvailableClassNames(selectedTier)

  // Convert enum values to display format
  const classNamesDisplay = availableClassNames?.map(enumValue => {
    // The backend returns both the enum and display name
    // e.g., { value: "PRIMARY_1", displayName: "Primary 1" }
    return formatEnumToDisplay(enumValue)
  }) || []

  return (
    // Use classNamesDisplay instead of tierClasses[selectedTier]
  )
}

// Helper function to format enum values for display
function formatEnumToDisplay(enumValue: string): string {
  return enumValue
    .replace(/_/g, ' ')
    .split(' ')
    .map(word => word.charAt(0) + word.slice(1).toLowerCase())
    .join(' ')
}
```

### 2. Replace Hardcoded Arm Name Presets

**Before** (in `class-stream-configuration.tsx` lines 892-936):
```typescript
// Hardcoded presets
{isEarlyYears
  ? ['Sunshine', 'Rainbow', 'Stars', 'Dolphins', 'Butterflies', 'Little Angels', 'Bluebell', 'Daisy'].map(
      (preset) => (
        <button
          key={preset}
          type="button"
          onClick={() => setNewArmName(`${classLevel.name} ${preset}`)}
          className="px-3 py-1 rounded-full bg-gray-100 hover:bg-blue-600 hover:text-white text-xs font-medium text-gray-700 transition-colors"
        >
          {preset}
        </button>
      )
    )
  : // ... more hardcoded arrays
}
```

**After** (fetch from backend):
```typescript
import { useAvailableArmNames } from '@/hooks/use-class-arms'
import type { SchoolSection } from '@/types/class-arm'

function ClassStreamConfigurationPage() {
  const { classId } = useParams<{ classId: string }>()

  // Determine school section based on classId
  const schoolSection = getSchoolSectionFromClassId(classId)

  // Fetch available arm names for this section
  const { data: availableArmNames, isLoading: loadingArmNames } = useAvailableArmNames(schoolSection)

  return (
    <div className="flex flex-wrap gap-2">
      {availableArmNames?.map((armName) => (
        <button
          key={armName}
          type="button"
          onClick={() => setNewArmName(formatArmName(armName))}
          className="px-3 py-1 rounded-full bg-gray-100 hover:bg-blue-600 hover:text-white text-xs font-medium text-gray-700 transition-colors"
        >
          {formatArmName(armName)}
        </button>
      ))}
    </div>
  )
}

// Helper to determine section from classId
function getSchoolSectionFromClassId(classId?: string): SchoolSection | null {
  if (!classId) return null

  if (['creche', 'pre-nursery', 'nursery-1', 'nursery-2'].includes(classId)) {
    return 'EARLY_YEARS'
  }
  if (classId.startsWith('primary')) {
    return 'PRIMARY'
  }
  if (classId.startsWith('jss')) {
    return 'JUNIOR_SECONDARY'
  }
  if (classId.startsWith('sss')) {
    return 'SENIOR_SECONDARY'
  }
  return null
}

// Helper to format arm name for display
function formatArmName(armName: string): string {
  return armName
    .replace(/_/g, ' ')
    .split(' ')
    .map(word => word.charAt(0) + word.slice(1).toLowerCase())
    .join(' ')
}
```

### 3. Load Eligible Staff for Lead Caregiver Dropdown

**Before** (lines 990-1024 - hardcoded staff):
```typescript
<select className="...">
  <option value="">-- Assign Later (Pending Allocation) --</option>
  {isEarlyYears ? (
    <>
      <option value="t1">Miss Joy Bassey (TRCN Certified Montessori Lead)</option>
      <option value="t2">Mrs. Esther Okoro (Early Childhood Dip.)</option>
      // ... hardcoded staff
    </>
  ) : // ... more hardcoded staff
  }
</select>
```

**After** (fetch from backend):
```typescript
import { useEligibleStaffForSection } from '@/hooks/use-class-arms'

function ClassStreamConfigurationPage() {
  const schoolSection = getSchoolSectionFromClassId(classId)

  // Fetch eligible staff for this section
  const { data: eligibleStaff, isLoading: loadingStaff } = useEligibleStaffForSection(schoolSection)

  return (
    <select className="..." disabled={loadingStaff}>
      <option value="">-- Assign Later (Pending Allocation) --</option>
      {eligibleStaff?.map((staff) => (
        <option key={staff.id} value={staff.id}>
          {staff.fullName} ({staff.primaryRoleDisplay})
        </option>
      ))}
    </select>
  )
}
```

### 4. Create a New Class Arm

```typescript
import { useCreateClassArm } from '@/hooks/use-class-arms'
import type { CreateClassArmRequest } from '@/types/class-arm'

function AddClassArmForm() {
  const createMutation = useCreateClassArm()

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    const data: CreateClassArmRequest = {
      schoolSection: 'JUNIOR_SECONDARY', // From form
      className: 'JSS_1', // Selected from dropdown (enum value)
      armName: 'SUNSHINE', // Selected from preset buttons (enum value)
      capacity: 30,
      leadCaregiverId: selectedStaffId || null,
      academicYearId: currentAcademicYearId || null,
      isActive: true,
    }

    try {
      await createMutation.mutateAsync(data)
      // Success! Toast notification is shown automatically
      // Reset form or navigate away
    } catch (error) {
      // Error! Toast notification is shown automatically
      console.error('Failed to create class arm:', error)
    }
  }

  return (
    <form onSubmit={handleSubmit}>
      {/* Your form fields */}
      <button
        type="submit"
        disabled={createMutation.isPending}
      >
        {createMutation.isPending ? 'Creating...' : 'Create Class Arm'}
      </button>
    </form>
  )
}
```

### 5. List All Class Arms for a School

```typescript
import { useClassArms } from '@/hooks/use-class-arms'

function ClassArmsList() {
  // Fetch all class arms (or filter by section/academic year)
  const { data: classArms, isLoading, error } = useClassArms({
    section: 'JUNIOR_SECONDARY', // Optional filter
    // academicYearId: '123', // Optional filter
  })

  if (isLoading) {
    return <div>Loading class arms...</div>
  }

  if (error) {
    return <div>Error loading class arms</div>
  }

  return (
    <div>
      {classArms?.map((classArm) => (
        <div key={classArm.id} className="...">
          <h3>{classArm.fullName}</h3>
          <p>Section: {classArm.schoolSectionDisplay}</p>
          <p>Capacity: {classArm.currentEnrollment} / {classArm.capacity}</p>
          <p>Available: {classArm.availableCapacity}</p>
          {classArm.isFull && <span className="badge-red">Full</span>}
          {classArm.leadCaregiverName && (
            <p>Lead: {classArm.leadCaregiverName}</p>
          )}
        </div>
      ))}
    </div>
  )
}
```

## 🎯 Key Benefits

1. **No Hardcoded Data**: All class names and arm names come from the backend
2. **Easy to Modify**: Add new options in the backend enum, frontend picks them up automatically
3. **Type Safety**: Full TypeScript support with proper types
4. **Smart Caching**: React Query caches enum values for 1 hour (they rarely change)
5. **Automatic Toasts**: Success/error messages handled automatically
6. **Validation**: Backend validates duplicates (can't create "JSS 1 Sunshine" twice)
7. **Multi-tenancy Safe**: Each school can only see/modify their own class arms

## 🔍 Important Notes

### Enum Value vs Display Name

The backend returns enum values (e.g., `PRIMARY_1`, `SUNSHINE`) with their display names (e.g., "Primary 1", "Sunshine").

**When sending data to backend**, use the enum value:
```typescript
{
  className: 'PRIMARY_1', // ✅ Correct - enum value
  armName: 'SUNSHINE',    // ✅ Correct - enum value
}
```

**When displaying to users**, use the display name or format the enum:
```typescript
// Option 1: Use the display name from API response
classArm.classNameDisplay // "Primary 1"
classArm.armNameDisplay   // "Sunshine"

// Option 2: Format the enum value
formatEnumToDisplay('PRIMARY_1') // "Primary 1"
formatEnumToDisplay('SUNSHINE')   // "Sunshine"
```

### Handling Duplicates

The backend will return a 409 Conflict error if you try to create a duplicate:

```typescript
// This will fail if "JSS 1 Sunshine" already exists
const data = {
  schoolSection: 'JUNIOR_SECONDARY',
  className: 'JSS_1',
  armName: 'SUNSHINE',
  capacity: 30,
}

try {
  await createMutation.mutateAsync(data)
} catch (error) {
  // Error message: "Class arm 'JSS 1 Sunshine' already exists"
  // Toast notification is shown automatically
}
```

## 📋 Complete Integration Checklist

- [x] Types created (`/types/class-arm.ts`)
- [x] API service created (`/api/class-arms.ts`)
- [x] React Query hooks created (`/hooks/use-class-arms.ts`)
- [ ] Update `classes-management.tsx` to fetch class names dynamically
- [x] Update `class-stream-configuration.tsx` to fetch arm names dynamically
- [x] Update staff dropdown to fetch eligible staff only
- [ ] Integrate create form with backend
- [ ] Integrate update form with backend
- [ ] Add class arms listing page
- [ ] Test duplicate prevention
- [ ] Test capacity validation
- [ ] Test staff eligibility filtering

## 🚀 Next Steps

1. Update the UI components following the examples above
2. Test the integration with the backend
3. Remove all hardcoded arrays
4. Add error handling and loading states
5. Test the duplicate prevention feature
