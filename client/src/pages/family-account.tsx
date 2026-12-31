// ============================================================================
// PARENT & GUARDIAN - MY ACCOUNT and SETTINGS
// ============================================================================

import { useState, type FormEvent, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import toast from 'react-hot-toast'
import { Card, EmptyState, Icon, Rise, btn, inputCls, labelCls } from '@/components/attendance/ui'
import { ChildAvatar, FamilyShell, LIVE_TONES, Tag, fmt } from '@/components/family/ui'
import { printPack } from '@/components/family/MovingSchool'
import { PhoneInput } from '@/components/forms/PhoneInput'
import { fetchTransferPack, useChildProfiles, useEmailChoices, useFamilyChildren, useMyAccount, useSaveEmailChoices, useUpdateMyAccount } from '@/hooks/use-family'
import type { EmailChoices, MyAccount } from '@/lib/family/types'
import { phoneFieldError } from '@/lib/validations/phone'
import keycloak from '@/lib/keycloak'

// ================================================================ My Account

const unique = (list: (string | null | undefined)[]) => [...new Set(list.map((x) => x?.trim()).filter((x): x is string => !!x))]

/** Keycloak's own page; it comes back here afterwards. */
const changePassword = () => { keycloak.login({ action: 'UPDATE_PASSWORD', redirectUri: window.location.href }).catch(() => toast.error('The password page could not be opened. Try again.')) }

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

const EMAILS: { id: keyof EmailChoices; icon: string; label: string; hint: string }[] = [
  { id: 'absence', icon: 'event_busy', label: 'Attendance', hint: 'When your child is marked absent today' },
  { id: 'results', icon: 'workspace_premium', label: 'Results', hint: 'Report cards, as a PDF' },
  { id: 'announcements', icon: 'campaign', label: 'Announcements', hint: 'School news. Important notices are always emailed' },
  { id: 'requests', icon: 'inbox', label: 'Requests and meetings', hint: 'When the school answers something you asked for' },
]
const OTHER_CHANNELS = [{ label: 'SMS', icon: 'sms' }, { label: 'WhatsApp', icon: 'chat' }, { label: 'App', icon: 'notifications' }]

export function FamilySettingsPage() {
  const choices = useEmailChoices()
  const save = useSaveEmailChoices()
  const { data: me } = useMyAccount()
  const children = useFamilyChildren()
  const [opening, setOpening] = useState<string | null>(null)
  const c = choices.data
  const record = async (id: string) => {
    setOpening(id)
    try { printPack(await fetchTransferPack(id)) } catch (e) { toast.error((e as { message?: string }).message || 'The record could not be opened. Try again.') } finally { setOpening(null) }
  }
  const th = 'px-3 py-2.5 w-24'
  return (
    <FamilyShell title="Settings" subtitle="Choose how the school reaches you.">
      <Rise>
        <Card>
          <div className="px-5 py-4 border-b border-slate-100"><h3 className="text-sm font-bold text-slate-900">Notifications</h3><p className="text-xs text-slate-500">For all your children’s schools. Only email is available for now. Everything is always in these pages, whatever you choose.</p></div>
          {choices.isError ? <p className="px-5 py-8 text-center text-sm text-slate-500">Your choices didn’t load. <button className="font-semibold text-blue-700" onClick={() => choices.refetch()}>Try again</button></p> : (
            <table className="w-full text-sm">
              <thead className="text-[11px] uppercase tracking-wide text-slate-500 bg-slate-50"><tr><th className="text-left px-5 py-2.5">What</th>{[{ label: 'Email', icon: 'mail' }, ...OTHER_CHANNELS].map((x) => <th key={x.label} className={th}><span className="flex flex-col items-center gap-0.5"><Icon name={x.icon} className="text-[18px] text-slate-400" />{x.label}</span></th>)}</tr></thead>
              <tbody className="divide-y divide-slate-100">
                {EMAILS.map((e) => (
                  <tr key={e.id} className="hover:bg-slate-50/60">
                    <td className="px-5 py-3"><p className="font-semibold text-slate-900">{e.label}</p><p className="text-xs text-slate-500">{e.hint}</p></td>
                    <td className="px-3 py-3 text-center">{c ? <Switch on={c[e.id]} disabled={save.isPending} onChange={() => save.mutate({ ...c, [e.id]: !c[e.id] })} label={`${e.label} by email`} /> : '…'}</td>
                    {OTHER_CHANNELS.map((x) => <td key={x.label} className="px-3 py-3 text-center text-slate-400" title={`${x.label} isn’t available yet`}>—</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Card>
      </Rise>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <Rise i={1}>
          <Card className="p-5 flex flex-col gap-5 h-full">
            <h3 className="text-sm font-bold text-slate-900">Where we reach you</h3>
            <Setting icon="mail" title={me?.email ?? 'Email'} hint={!me ? 'Your email' : me.emailVerified ? 'Your email, verified' : 'Not verified yet: open the link we sent you'}><Link to="/family/account" className={btn.ghost}>Change</Link></Setting>
            <Setting icon="call" title={me?.phone ?? 'No phone number'} hint="The number the school calls"><Link to="/family/account" className={btn.ghost}>Change</Link></Setting>
          </Card>
        </Rise>
        <Rise i={2}>
          <Card className="p-5 flex flex-col gap-5 h-full">
            <h3 className="text-sm font-bold text-slate-900">Security and privacy</h3>
            <Setting icon="key" title="Password" hint="Change the password you sign in with"><button onClick={changePassword} className={btn.ghost}>Change</button></Setting>
            {(children.data ?? []).map((k) => (
              <Setting key={k.id} icon="download" title={`${k.firstName}’s record`} hint={`What ${k.schoolName ?? 'the school'} holds: details, health and attendance`}>
                <button onClick={() => record(k.id)} disabled={opening !== null} className={btn.ghost}>{opening === k.id ? 'Opening…' : 'Download'}</button>
              </Setting>
            ))}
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

function Switch({ on, onChange, label, disabled }: { on: boolean; onChange: () => void; label: string; disabled?: boolean }) {
  return (
    <button role="switch" aria-checked={on} aria-label={label} disabled={disabled} onClick={onChange} className={`relative inline-flex w-10 h-6 rounded-full transition-colors ${on ? 'bg-blue-600' : 'bg-slate-300'}`}>
      <span className={`absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white shadow transition-transform ${on ? 'translate-x-4' : ''}`} />
    </button>
  )
}
