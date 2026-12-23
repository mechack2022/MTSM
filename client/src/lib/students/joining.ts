// How a learner joins the school (backend JoiningRoute). A direct enrolment (no admission
// application) must say which; through Admissions it is set automatically.

export type JoiningRoute = 'MIGRATED' | 'TRANSFER' | 'GOVERNMENT_PLACEMENT' | 'RETURNING' | 'SPECIAL_PLACEMENT'

export const JOINING_ROUTES: { value: JoiningRoute; label: string; hint: string; icon: string; notePlaceholder: string }[] = [
  { value: 'MIGRATED', label: 'Existing learner', hint: 'Already in the school before it started using the system', icon: 'move_down', notePlaceholder: 'Optional, e.g. in JSS 2 since 2025' },
  { value: 'TRANSFER', label: 'Transfer', hint: 'Coming from another school, with a transfer letter or last report', icon: 'swap_horiz', notePlaceholder: 'Previous school, e.g. Kings College, Abuja' },
  { value: 'GOVERNMENT_PLACEMENT', label: 'Government placement', hint: 'Placed by the ministry or board (common entrance, BECE)', icon: 'account_balance', notePlaceholder: 'Placement letter or list reference' },
  { value: 'RETURNING', label: 'Returning learner', hint: 'Left the school before and is coming back', icon: 'undo', notePlaceholder: 'Optional, e.g. left in 2025 for a family move' },
  { value: 'SPECIAL_PLACEMENT', label: 'Special placement', hint: 'Placed by the head: staff child, scholarship, exchange', icon: 'star', notePlaceholder: 'Reason (required), e.g. scholarship from the PTA' },
]

export const joiningLabel = (route: string | null | undefined) =>
  route === 'ADMISSIONS' ? 'Through admissions' : (JOINING_ROUTES.find((r) => r.value === route)?.label ?? 'Not recorded')
