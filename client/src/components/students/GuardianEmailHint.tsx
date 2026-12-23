// The note under a guardian email field: who this email belongs to, as far as this school may know.

import type { GuardianLookup } from '@/hooks/use-guardian-lookup'
import { Icon } from '@/components/config-inheritance/ConfigInheritance'

export function GuardianEmailHint({ result, checking }: { result: GuardianLookup | undefined; checking: boolean }) {
  if (checking) {
    return (
      <p className="mt-1.5 text-xs text-slate-500 flex items-center gap-1.5">
        <Icon name="progress_activity" className="text-[14px] animate-spin" /> Checking the email…
      </p>
    )
  }
  if (!result || result.status === 'NEW') return null
  if (result.status === 'UNUSABLE') {
    return (
      <p className="mt-1.5 text-xs text-red-700 flex items-start gap-1.5">
        <Icon name="error" className="text-[14px] mt-px" /> {result.message}
      </p>
    )
  }
  const here = result.status === 'HERE'
  return (
    <div className={`mt-2 rounded-lg px-3 py-2.5 text-xs flex items-start gap-2 ${here ? 'bg-blue-50 text-blue-900' : 'bg-teal-50 text-teal-900'}`}>
      <Icon name={here ? 'family_restroom' : 'verified_user'} className="text-[16px] mt-px" />
      <div>
        <p className="font-semibold">{here ? 'Known parent' : 'Existing parent account'}</p>
        <p className="mt-0.5">{result.message}</p>
        {here && result.children.length > 0 && (
          <ul className="mt-1 list-disc pl-4">
            {result.children.map((c) => (
              <li key={c.name}>
                {c.name}
                {c.className ? ` · ${c.className}` : ''}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}
