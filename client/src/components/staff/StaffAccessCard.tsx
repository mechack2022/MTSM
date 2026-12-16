import { useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import { useRoleOptions, useStaffLogin, useStaffLoginAction } from '@/hooks/use-staff'
import type { AccessRoleCode, StaffLoginStatus } from '@/types/staff'
import type { SchoolSection } from '@/types'

const STATE: Record<StaffLoginStatus['state'], { label: string; tone: string; icon: string; note: string }> = {
  ACTIVE: { label: 'Can sign in', tone: 'bg-green-50 text-green-700 border-green-200', icon: 'check_circle', note: '' },
  DISABLED: {
    label: 'Login turned off', tone: 'bg-slate-100 text-slate-700 border-slate-200', icon: 'block',
    note: 'Their login is off because of their employment status. Activate the staff member to turn it back on.',
  },
  NONE: {
    label: 'No login', tone: 'bg-amber-50 text-amber-800 border-amber-200', icon: 'person_off',
    note: 'This staff member has no login, so they cannot sign in.',
  },
  BROKEN: {
    label: 'Login missing', tone: 'bg-red-50 text-red-700 border-red-200', icon: 'link_off',
    note: 'This record points to a login that no longer exists, so they cannot sign in. Create a new one.',
  },
}

type Confirm = null | 'create' | 'access' | 'resend'

/** The staff member's login and what it lets them do; create a login, change access, resend the email. */
export function StaffAccessCard({ staffId, section, email }: { staffId: string; section: SchoolSection | null; email: string }) {
  const login = useStaffLogin(staffId)
  const options = useRoleOptions(section)
  const action = useStaffLoginAction(staffId)
  const [choice, setChoice] = useState<AccessRoleCode | null>(null)
  const [confirm, setConfirm] = useState<Confirm>(null)
  const [emailFailed, setEmailFailed] = useState(false)

  const status = login.data
  const hasLogin = status?.state === 'ACTIVE' || status?.state === 'DISABLED'
  // Starting point: the access the login has; for a new login, the recorded one, else the job title's suggestion
  const start = status ? (status.accessRole ?? status.suggestedAccess) : null
  useEffect(() => { setChoice(start); setConfirm(null) }, [start, status?.state])

  if (login.isLoading && !login.data) {
    return <Shell><p className="text-sm text-slate-500">Checking their login…</p></Shell>
  }
  if (!status) { // a failed background refresh keeps the last answer
    return (
      <Shell>
        <p className="text-sm text-slate-600">Could not check their login.</p>
        <button onClick={() => login.refetch()} className="mt-2 text-sm font-semibold text-blue-600 hover:underline">Try again</button>
      </Shell>
    )
  }

  const st = STATE[status.state]
  const access = options.data?.access ?? []
  const chosen = access.find(a => a.code === choice)
  const changed = hasLogin && (choice !== status.accessRole || status.recordMismatch)
  const busy = action.isPending

  const run = (kind: 'create' | 'access' | 'resend') => {
    action.mutate({ kind, accessRole: choice ?? undefined }, {
      onSuccess: (res) => {
        setConfirm(null)
        if (kind === 'access') { toast.success(`Access changed to ${res.accessRoleDisplay}`); return }
        setEmailFailed(res.invitationSent === false)
        if (res.invitationSent !== false) toast.success(kind === 'create' ? 'Login created and emailed' : 'Login email sent')
      },
    })
  }

  return (
    <Shell>
      <div className={`flex items-center gap-2 px-3 py-2 rounded-lg border text-sm font-semibold ${st.tone}`}>
        <span className="material-symbols-outlined text-[18px]">{st.icon}</span>
        {st.label}
      </div>
      {st.note && <p className="mt-2 text-xs text-slate-600">{st.note}</p>}

      {hasLogin && (
        <p className="mt-3 text-xs text-slate-500">
          Signs in as <span className="font-medium text-slate-700 break-all">{email}</span>
          {status.accountActivatedAt ? '' : ' · has not signed in yet'}
        </p>
      )}

      <label className="block mt-4 text-xs font-semibold text-slate-600 uppercase tracking-wide" htmlFor="app-access">
        App access
      </label>
      {options.isError ? (
        <p className="mt-1 text-sm text-slate-600">
          Could not load the access levels. <button onClick={() => options.refetch()} className="font-semibold text-blue-600 hover:underline">Try again</button>
        </p>
      ) : (
        <select
          id="app-access"
          value={choice ?? ''}
          disabled={busy || options.isLoading}
          onChange={e => { setChoice(e.target.value as AccessRoleCode); setConfirm(null) }}
          className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-100 outline-none"
        >
          {access.map(a => (
            <option key={a.code} value={a.code} disabled={!a.allowed}>
              {a.label}
              {a.code === status.suggestedAccess ? ' (suggested)' : ''}
              {!a.allowed ? ' (School Admin only)' : ''}
            </option>
          ))}
        </select>
      )}
      {chosen && <p className="mt-1.5 text-xs text-slate-500">{chosen.description}</p>}
      {status.recordMismatch && (
        <p className="mt-2 text-xs text-amber-700">The staff record says different access from their login. Saving fixes both.</p>
      )}

      {emailFailed && (
        <p className="mt-3 rounded-lg bg-amber-50 border border-amber-200 px-3 py-2 text-xs text-amber-800">
          The login is ready, but the email did not go out. Check the email settings, then use Resend login email.
        </p>
      )}

      <div className="mt-4 space-y-2">
        {confirm ? (
          <div className="rounded-lg border border-blue-200 bg-blue-50 p-3">
            <p className="text-xs text-slate-700">
              {confirm === 'create' && <>This creates a login with <b>{chosen?.label}</b> access and emails a temporary password to <b className="break-all">{email}</b>.</>}
              {confirm === 'access' && <>They get <b>{chosen?.label}</b> access the next time they sign in. What they could do before stops.</>}
              {confirm === 'resend' && <>This emails a new temporary password to <b className="break-all">{email}</b>. Their current password stops working.</>}
            </p>
            <div className="mt-2 flex gap-2">
              <button
                onClick={() => run(confirm)}
                disabled={busy}
                className="flex-1 px-3 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold disabled:opacity-50"
              >
                {busy ? 'Working…' : 'Confirm'}
              </button>
              <button onClick={() => setConfirm(null)} disabled={busy} className="px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm text-slate-700 hover:bg-slate-50">
                Cancel
              </button>
            </div>
          </div>
        ) : hasLogin ? (
          <>
            <button
              onClick={() => setConfirm('access')}
              disabled={!changed || !chosen?.allowed}
              className="w-full px-3 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold disabled:bg-slate-200 disabled:text-slate-500"
            >
              Save access
            </button>
            <button
              onClick={() => setConfirm('resend')}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Resend login email
            </button>
          </>
        ) : (
          <button
            onClick={() => setConfirm('create')}
            disabled={!chosen?.allowed}
            className="w-full px-3 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold disabled:bg-slate-200 disabled:text-slate-500"
          >
            Create login
          </button>
        )}
      </div>
    </Shell>
  )
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="bg-white rounded-xl p-5 shadow-sm border border-gray-100">
      <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wide mb-4">App access &amp; login</h3>
      {children}
    </div>
  )
}
