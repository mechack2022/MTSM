// ============================================================================
// PARENT & GUARDIAN - MY ACCOUNT and SETTINGS
// ============================================================================

import { useState, type FormEvent, type ReactNode } from 'react'
import toast from 'react-hot-toast'
import { Card, EmptyState, Icon, Rise, btn, inputCls, labelCls } from '@/components/attendance/ui'
import { ChildAvatar, FamilyShell, LIVE_TONES, SampleNotice, Tag, fmt } from '@/components/family/ui'
import { PhoneInput } from '@/components/forms/PhoneInput'
import { useChildProfiles, useFamilyChildren, useMyAccount, useUpdateMyAccount } from '@/hooks/use-family'
import type { MyAccount } from '@/lib/family/types'
import { NOTIFICATION_PREFS } from '@/lib/family/dummy'
import { phoneFieldError } from '@/lib/validations/phone'
import keycloak from '@/lib/keycloak'

// ================================================================ My Account

const unique = (list: (string | null | undefined)[]) => [...new Set(list.map((x) => x?.trim()).filter((x): x is string => !!x))]

/** The browser and device this page is open on, e.g. "iPhone · Safari". */
function thisDevice() {
  const ua = navigator.userAgent
  const phone = /iPhone|Android.*Mobile/.test(ua)
  const device = /iPhone/.test(ua) ? 'iPhone' : /iPad/.test(ua) ? 'iPad' : /Android/.test(ua) ? (phone ? 'Android phone' : 'Android tablet') : /Windows/.test(ua) ? 'Windows computer' : /Mac OS/.test(ua) ? 'Mac' : 'Computer'
  const browser = /Edg/.test(ua) ? 'Edge' : /OPR|Opera/.test(ua) ? 'Opera' : /Firefox|FxiOS/.test(ua) ? 'Firefox' : /Chrome|CriOS/.test(ua) ? 'Chrome' : /Safari/.test(ua) ? 'Safari' : 'Browser'
  return { name: `${device} · ${browser}`, phone }
}

export function FamilyAccountPage() {
  const me = useMyAccount()
  const children = useFamilyChildren()
  const failed = me.isError || children.isError
  return (
    <FamilyShell title="My Account" subtitle="Your details as the school holds them.">
      {failed ? (
        <Card><EmptyState icon="error" title="We couldn’t load your account" body="Check your connection and try again. If it keeps happening, contact the school." action={<button onClick={() => { me.refetch(); children.refetch() }} className={btn.primary}>Try again</button>} /></Card>
      ) : !me.data || !children.data ? (
        <Card className="p-10 flex items-center justify-center text-sm text-slate-500 gap-2"><Icon name="progress_activity" className="animate-spin text-[20px]" />Loading your account…</Card>
      ) : <Account g={me.data} />}
    </FamilyShell>
  )
}

function Account({ g }: { g: MyAccount }) {
  const list = useFamilyChildren().data ?? []
  const profiles = useChildProfiles(list.map((c) => c.id))
  const save = useUpdateMyAccount()
  const [form, setForm] = useState<{ firstName: string; lastName: string; email: string; phone: string } | null>(null)
  const [error, setError] = useState<string | null>(null)
  const editing = form !== null
  const start = () => { setError(null); setForm({ firstName: g.firstName ?? '', lastName: g.lastName ?? '', email: g.email ?? '', phone: g.phone ?? '' }) }
  const stop = () => { setError(null); setForm(null) }
  const newEmail = !!form && form.email.trim().toLowerCase() !== (g.email ?? '').toLowerCase()

  const loadingProfiles = profiles.some((p) => p.isLoading)
  const profilesFailed = profiles.some((p) => p.isError)
  const addresses = unique(profiles.map((p) => p.data?.about.homeAddress))
  // The same person on several children is shown once
  const others = new Map<string, { name: string; relationship: string | null; children: string[] }>()
  profiles.forEach((p, i) => p.data?.family.guardians.filter((x) => !x.you).forEach((x) => {
    const key = (x.email ?? x.phone ?? x.name ?? '').toLowerCase()
    const seen = others.get(key)
    if (seen) seen.children.push(list[i].firstName)
    else others.set(key, { name: x.name ?? 'Name not recorded', relationship: x.relationship, children: [list[i].firstName] })
  }))
  const relationship = unique(list.map((c) => c.relationship)).join(', ') || 'Parent or guardian'
  const device = thisDevice()
  const signedInAt = keycloak.tokenParsed?.auth_time

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (!form) return
    const r = { firstName: form.firstName.trim(), lastName: form.lastName.trim(), email: form.email.trim(), phone: form.phone }
    const problem = !r.firstName ? 'Enter your first name.' : !r.lastName ? 'Enter your surname.'
      : !/^\S+@\S+\.\S+$/.test(r.email) ? 'Enter a valid email address.' : phoneFieldError(r.phone, { required: true })
    if (problem) return setError(problem)
    setError(null)
    save.mutate(r, {
      onSuccess: () => { setForm(null); toast.success(newEmail ? `Saved. Open the link we sent to ${r.email} to confirm it.` : 'Your details are saved.') },
      onError: (err) => setError((err as { message?: string }).message || 'Your details could not be saved. Try again.'),
    })
  }
  const changePassword = () => { keycloak.login({ action: 'UPDATE_PASSWORD', redirectUri: window.location.href }).catch(() => toast.error('The password page could not be opened. Try again.')) }

  return (
    <>
      <Rise>
        <Card className="overflow-hidden">
          <div className="h-28 bg-gradient-to-r from-blue-700 via-blue-600 to-indigo-500 relative">
            <div className="absolute inset-0 opacity-15" style={{ backgroundImage: 'radial-gradient(circle at 1px 1px, white 1px, transparent 0)', backgroundSize: '20px 20px' }} />
          </div>
          <div className="relative px-6 pb-6 -mt-12 flex flex-wrap items-start gap-5">
            <span className="w-24 h-24 rounded-full ring-4 ring-white shadow-md flex items-center justify-center text-3xl font-bold text-blue-700 bg-gradient-to-br from-blue-50 to-indigo-100">{g.firstName?.[0]}{g.lastName?.[0]}</span>
            <div className="flex-1 min-w-[220px] pt-14">
              <p className="text-2xl font-bold text-slate-900">{g.fullName}</p>
              <p className="text-sm text-slate-600">{relationship}{g.linkedSince && ` · linked since ${fmt.dayYear(g.linkedSince)}`}</p>
              <div className="flex gap-1.5 mt-2">{g.emailVerified
                ? <Tag cls="bg-teal-50 text-teal-700"><Icon name="verified" className="text-[13px]" />Email verified</Tag>
                : <Tag cls="bg-amber-50 text-amber-800"><Icon name="mark_email_unread" className="text-[13px]" />Email not verified: open the link we sent you</Tag>}</div>
            </div>
            <button onClick={editing ? stop : start} disabled={save.isPending} className={(editing ? btn.secondary : btn.primary) + ' mt-14'}><Icon name={editing ? 'close' : 'edit'} className="text-[18px]" />{editing ? 'Cancel' : 'Edit details'}</button>
          </div>
        </Card>
      </Rise>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
        <Rise i={1} className="xl:col-span-2">
          <Card className="p-6">
            <h3 className="text-sm font-bold text-slate-900 mb-5">Contact details</h3>
            <form onSubmit={submit} noValidate>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                {form ? (
                  <>
                    <div><label htmlFor="acc-first" className={labelCls}>First name</label><input id="acc-first" autoComplete="given-name" className={inputCls} value={form.firstName} onChange={(e) => setForm({ ...form, firstName: e.target.value })} /></div>
                    <div><label htmlFor="acc-last" className={labelCls}>Surname</label><input id="acc-last" autoComplete="family-name" className={inputCls} value={form.lastName} onChange={(e) => setForm({ ...form, lastName: e.target.value })} /></div>
                    <div><label htmlFor="acc-email" className={labelCls}>Email</label><input id="acc-email" type="email" autoComplete="email" className={inputCls} value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></div>
                    <div><label htmlFor="acc-phone" className={labelCls}>Phone</label><PhoneInput id="acc-phone" required value={form.phone} onChange={(phone) => setForm({ ...form, phone })} className={inputCls} /></div>
                  </>
                ) : (
                  <>
                    <Field icon="mail" label="Email" value={g.email} />
                    <Field icon="call" label="Phone" value={g.phone} />
                  </>
                )}
                <div className="md:col-span-2">
                  <Field icon="home" label="Home address" value={loadingProfiles ? 'Loading…' : addresses.join(' · ') || (profilesFailed ? 'Didn’t load' : null)} />
                  <p className="text-xs text-slate-500 mt-1 ml-12">From your children’s school records. Ask the school office to change it.</p>
                </div>
              </div>
              {newEmail && <p className="mt-5 rounded-lg bg-amber-50 text-amber-900 text-sm px-4 py-3 flex gap-2"><Icon name="warning" className="text-[18px] shrink-0" /><span>You will sign in with this new email from now on. Check the spelling: we’ll send a link there for you to confirm it. Your password stays the same.</span></p>}
              {error && <p role="alert" className="mt-5 rounded-lg bg-red-50 text-red-700 text-sm px-4 py-3">{error}</p>}
              {editing && <div className="mt-6 flex justify-end gap-2"><button type="button" className={btn.secondary} onClick={stop} disabled={save.isPending}>Cancel</button><button type="submit" className={btn.primary} disabled={save.isPending}><Icon name="save" className="text-[18px]" />{save.isPending ? 'Saving…' : 'Save'}</button></div>}
            </form>
            {!editing && <p className="mt-6 text-xs text-slate-500 flex items-center gap-1.5"><Icon name="info" className="text-[16px]" />Changing your email also changes how you sign in and where the school sends attendance alerts and report cards.</p>}
          </Card>
        </Rise>
        <div className="flex flex-col gap-5">
          <Rise i={2}>
            <Card className="p-5">
              <p className="text-xs font-bold uppercase text-slate-500 mb-3">Linked children</p>
              {list.length === 0 ? <p className="text-sm text-slate-500">No children linked to your account yet. Ask the school office.</p>
                : <ul className="flex flex-col gap-3">{list.map((c, i) => <li key={c.id} className="flex items-center gap-3"><ChildAvatar child={{ ...c, tone: LIVE_TONES[i % LIVE_TONES.length] }} size="md" /><div className="min-w-0"><p className="text-sm font-semibold text-slate-900">{c.firstName} {c.lastName}</p><p className="text-xs text-slate-500 truncate">{[c.classArm, c.schoolName].filter(Boolean).join(' · ')}</p></div></li>)}</ul>}
            </Card>
          </Rise>
          <Rise i={3}>
            <Card className="p-5">
              <p className="text-xs font-bold uppercase text-slate-500 mb-3">{others.size > 1 ? 'Other guardians' : 'Other guardian'}</p>
              {profilesFailed && <p className="text-sm text-slate-500 mb-2">Some of this didn’t load. <button className="font-semibold text-blue-700" onClick={() => profiles.forEach((p) => p.isError && p.refetch())}>Try again</button></p>}
              {others.size === 0 ? !profilesFailed && <p className="text-sm text-slate-500">{loadingProfiles ? 'Loading…' : 'Nobody else is linked to your children.'}</p>
                : <ul className="flex flex-col gap-3">{[...others.entries()].map(([key, o]) => <li key={key} className="flex items-center gap-3"><span className="w-10 h-10 rounded-full bg-slate-100 text-slate-600 font-bold text-sm flex items-center justify-center shrink-0">{o.name.split(/\s+/).slice(0, 2).map((w) => w[0]).join('').toUpperCase()}</span><div className="min-w-0"><p className="text-sm font-semibold text-slate-900">{o.name}</p><p className="text-xs text-slate-500">{[o.relationship, `linked to ${o.children.join(', ')}`].filter(Boolean).join(' · ')}</p></div></li>)}</ul>}
            </Card>
          </Rise>
        </div>
      </div>

      <Rise i={4}>
        <Card>
          <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between"><div><h3 className="text-sm font-bold text-slate-900">Sign-in and security</h3><p className="text-xs text-slate-500">Where you are signed in now</p></div><button className={btn.ghost} onClick={changePassword}><Icon name="key" className="text-[18px]" />Change password</button></div>
          <div className="px-5 py-3 flex items-center gap-4">
            <span className="w-10 h-10 rounded-lg bg-slate-100 text-slate-500 flex items-center justify-center"><Icon name={device.phone ? 'smartphone' : 'laptop'} className="text-[20px]" /></span>
            <div className="flex-1"><p className="text-sm font-semibold text-slate-900">{device.name}</p>{signedInAt && <p className="text-xs text-slate-500">Signed in {new Date(signedInAt * 1000).toLocaleString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</p>}</div>
            <Tag cls="bg-teal-50 text-teal-700"><span className="w-1.5 h-1.5 rounded-full bg-teal-600 att-breathe" />This device</Tag>
          </div>
        </Card>
      </Rise>
    </>
  )
}

function Field({ icon, label, value }: { icon: string; label: string; value: string | null }) {
  return (
    <div className="flex gap-3">
      <span className="w-9 h-9 rounded-lg bg-slate-50 text-slate-500 flex items-center justify-center shrink-0"><Icon name={icon} className="text-[19px]" /></span>
      <div className="min-w-0"><p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">{label}</p><p className="text-sm font-medium text-slate-900 break-words">{value || 'Not recorded'}</p></div>
    </div>
  )
}

// ================================================================ Settings

type Channel = 'email' | 'sms' | 'whatsapp' | 'push'
const CHANNELS: { id: Channel; label: string; icon: string }[] = [
  { id: 'email', label: 'Email', icon: 'mail' }, { id: 'sms', label: 'SMS', icon: 'sms' }, { id: 'whatsapp', label: 'WhatsApp', icon: 'chat' }, { id: 'push', label: 'App', icon: 'notifications' },
]

export function FamilySettingsPage() {
  const [prefs, setPrefs] = useState(NOTIFICATION_PREFS)
  const [lang, setLang] = useState('English')
  const [digest, setDigest] = useState('daily')
  const [quiet, setQuiet] = useState(true)
  const [twoStep, setTwoStep] = useState(false)
  const flip = (id: string, ch: Channel) => setPrefs((p) => p.map((x) => (x.id === id ? { ...x, [ch]: !x[ch] } : x)))
  return (
    <FamilyShell title="Settings" subtitle="Choose how the school reaches you." actions={<SampleNotice />}>
      <Rise>
        <Card>
          <div className="px-5 py-4 border-b border-slate-100"><h3 className="text-sm font-bold text-slate-900">Notifications</h3><p className="text-xs text-slate-500">Urgent safety messages always come by SMS, whatever you choose here.</p></div>
          <table className="w-full text-sm">
            <thead className="text-[11px] uppercase tracking-wide text-slate-500 bg-slate-50"><tr><th className="text-left px-5 py-2.5">What</th>{CHANNELS.map((c) => <th key={c.id} className="px-3 py-2.5 w-24"><span className="flex flex-col items-center gap-0.5"><Icon name={c.icon} className="text-[18px] text-slate-400" />{c.label}</span></th>)}</tr></thead>
            <tbody className="divide-y divide-slate-100">
              {prefs.map((p) => (
                <tr key={p.id} className="hover:bg-slate-50/60">
                  <td className="px-5 py-3"><p className="font-semibold text-slate-900">{p.label}</p><p className="text-xs text-slate-500">{p.hint}</p></td>
                  {CHANNELS.map((c) => <td key={c.id} className="px-3 py-3 text-center"><Switch on={p[c.id]} onChange={() => flip(p.id, c.id)} label={`${p.label} by ${c.label}`} /></td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      </Rise>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <Rise i={1}>
          <Card className="p-5 flex flex-col gap-5 h-full">
            <h3 className="text-sm font-bold text-slate-900">Preferences</h3>
            <Setting icon="translate" title="Language" hint="For messages and this app">
              <select value={lang} onChange={(e) => setLang(e.target.value)} className={inputCls + ' !w-40 !py-2'}>{['English', 'Yoruba', 'Igbo', 'Hausa', 'French'].map((l) => <option key={l}>{l}</option>)}</select>
            </Setting>
            <Setting icon="summarize" title="Summary email" hint="One email with everything new">
              <div className="flex gap-1 bg-slate-100 rounded-lg p-1">{['off', 'daily', 'weekly'].map((d) => <button key={d} onClick={() => setDigest(d)} className={`px-3 py-1 rounded-md text-xs font-semibold capitalize ${digest === d ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500'}`}>{d}</button>)}</div>
            </Setting>
            <Setting icon="bedtime" title="Quiet hours" hint="No app or WhatsApp alerts 9 pm – 6 am"><Switch on={quiet} onChange={() => setQuiet(!quiet)} label="Quiet hours" /></Setting>
          </Card>
        </Rise>
        <Rise i={2}>
          <Card className="p-5 flex flex-col gap-5 h-full">
            <h3 className="text-sm font-bold text-slate-900">Security and privacy</h3>
            <Setting icon="shield_lock" title="Two-step sign-in" hint="A code by SMS when you sign in on a new device"><Switch on={twoStep} onChange={() => setTwoStep(!twoStep)} label="Two-step sign-in" /></Setting>
            <Setting icon="photo_library" title="Photos of my children" hint="May the school share class photos that include them?"><Switch on onChange={() => undefined} label="Photo consent" /></Setting>
            <Setting icon="download" title="Download my data" hint="Everything the school holds about you and your children"><button className={btn.ghost}>Request</button></Setting>
          </Card>
        </Rise>
      </div>
    </FamilyShell>
  )
}

function Setting({ icon, title, hint, children }: { icon: string; title: string; hint: string; children: ReactNode }) {
  return (
    <div className="flex items-center gap-4">
      <span className="w-10 h-10 rounded-lg bg-slate-50 text-slate-500 flex items-center justify-center shrink-0"><Icon name={icon} className="text-[20px]" /></span>
      <div className="flex-1 min-w-0"><p className="text-sm font-semibold text-slate-900">{title}</p><p className="text-xs text-slate-500">{hint}</p></div>
      {children}
    </div>
  )
}

function Switch({ on, onChange, label }: { on: boolean; onChange: () => void; label: string }) {
  return (
    <button role="switch" aria-checked={on} aria-label={label} onClick={onChange} className={`relative inline-flex w-10 h-6 rounded-full transition-colors ${on ? 'bg-blue-600' : 'bg-slate-300'}`}>
      <span className={`absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white shadow transition-transform ${on ? 'translate-x-4' : ''}`} />
    </button>
  )
}
