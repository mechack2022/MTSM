// ============================================================================
// PARENT & GUARDIAN - MY ACCOUNT and SETTINGS
// ============================================================================

import { useState, type ReactNode } from 'react'
import { Card, Icon, Rise, btn, inputCls, labelCls } from '@/components/attendance/ui'
import { ChildAvatar, FamilyShell, SampleNotice, Tag, fmt } from '@/components/family/ui'
import { CHILDREN, CO_GUARDIAN, GUARDIAN, LOGIN_ACTIVITY, NOTIFICATION_PREFS } from '@/lib/family/dummy'

// ================================================================ My Account

export function FamilyAccountPage() {
  const [editing, setEditing] = useState(false)
  const g = GUARDIAN
  return (
    <FamilyShell title="My Account" subtitle="Your details as the school holds them." actions={<SampleNotice />}>
      <Rise>
        <Card className="overflow-hidden">
          <div className="h-28 bg-gradient-to-r from-blue-700 via-blue-600 to-indigo-500 relative">
            <div className="absolute inset-0 opacity-15" style={{ backgroundImage: 'radial-gradient(circle at 1px 1px, white 1px, transparent 0)', backgroundSize: '20px 20px' }} />
          </div>
          <div className="relative px-6 pb-6 -mt-12 flex flex-wrap items-start gap-5">
            <div className="relative">
              <span className="w-24 h-24 rounded-full bg-white ring-4 ring-white shadow-md flex items-center justify-center text-3xl font-bold text-blue-700 bg-gradient-to-br from-blue-50 to-indigo-100">{g.firstName[0]}{g.lastName[0]}</span>
              <button className="absolute bottom-0 right-0 w-8 h-8 rounded-full bg-slate-900 text-white flex items-center justify-center ring-2 ring-white" aria-label="Change photo"><Icon name="photo_camera" className="text-[16px]" /></button>
            </div>
            <div className="flex-1 min-w-[220px] pt-14">
              <p className="text-2xl font-bold text-slate-900">{g.title} {g.firstName} {g.lastName}</p>
              <p className="text-sm text-slate-600">{g.relationship} · parent since {fmt.dayYear(g.since)}</p>
              <div className="flex gap-1.5 mt-2"><Tag cls="bg-teal-50 text-teal-700"><Icon name="verified" className="text-[13px]" />Email verified</Tag><Tag cls="bg-teal-50 text-teal-700"><Icon name="verified" className="text-[13px]" />Phone verified</Tag></div>
            </div>
            <button onClick={() => setEditing(!editing)} className={(editing ? btn.secondary : btn.primary) + ' mt-14'}><Icon name={editing ? 'close' : 'edit'} className="text-[18px]" />{editing ? 'Cancel' : 'Edit details'}</button>
          </div>
        </Card>
      </Rise>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
        <Rise i={1} className="xl:col-span-2">
          <Card className="p-6">
            <h3 className="text-sm font-bold text-slate-900 mb-5">Contact details</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <Field icon="mail" label="Email" value={g.email} editing={editing} />
              <Field icon="call" label="Phone" value={g.phone} editing={editing} />
              <Field icon="phone_android" label="Other phone" value={g.altPhone} editing={editing} />
              <Field icon="work" label="Occupation" value={`${g.occupation}, ${g.employer}`} editing={editing} />
              <div className="md:col-span-2"><Field icon="home" label="Home address" value={g.address} editing={editing} /></div>
            </div>
            {editing && <div className="mt-6 flex justify-end gap-2"><button className={btn.secondary} onClick={() => setEditing(false)}>Cancel</button><button className={btn.primary} onClick={() => setEditing(false)}><Icon name="save" className="text-[18px]" />Save</button></div>}
            {!editing && <p className="mt-6 text-xs text-slate-500 flex items-center gap-1.5"><Icon name="info" className="text-[16px]" />Changing your email or phone also changes where the school sends attendance alerts and report cards.</p>}
          </Card>
        </Rise>
        <div className="flex flex-col gap-5">
          <Rise i={2}>
            <Card className="p-5">
              <p className="text-xs font-bold uppercase text-slate-500 mb-3">Linked children</p>
              <ul className="flex flex-col gap-3">{CHILDREN.map((c) => <li key={c.id} className="flex items-center gap-3"><ChildAvatar child={c} size="md" /><div className="min-w-0"><p className="text-sm font-semibold text-slate-900">{c.firstName} {c.lastName}</p><p className="text-xs text-slate-500 truncate">{c.arm} · {c.school}</p></div></li>)}</ul>
            </Card>
          </Rise>
          <Rise i={3}>
            <Card className="p-5">
              <p className="text-xs font-bold uppercase text-slate-500 mb-3">Other guardian</p>
              <div className="flex items-center gap-3"><span className="w-10 h-10 rounded-full bg-slate-100 text-slate-600 font-bold text-sm flex items-center justify-center">KA</span><div><p className="text-sm font-semibold text-slate-900">{CO_GUARDIAN.name}</p><p className="text-xs text-slate-500">{CO_GUARDIAN.relationship} · has their own login</p></div></div>
            </Card>
          </Rise>
        </div>
      </div>

      <Rise i={4}>
        <Card>
          <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between"><div><h3 className="text-sm font-bold text-slate-900">Sign-in and security</h3><p className="text-xs text-slate-500">Recent sign-ins to your account</p></div><button className={btn.ghost}><Icon name="key" className="text-[18px]" />Change password</button></div>
          <ul className="divide-y divide-slate-100">
            {LOGIN_ACTIVITY.map((l) => (
              <li key={l.when} className="px-5 py-3 flex items-center gap-4">
                <span className="w-10 h-10 rounded-lg bg-slate-100 text-slate-500 flex items-center justify-center"><Icon name={l.device.startsWith('iPhone') ? 'smartphone' : 'laptop'} className="text-[20px]" /></span>
                <div className="flex-1"><p className="text-sm font-semibold text-slate-900">{l.device}</p><p className="text-xs text-slate-500">{l.place} · {fmt.weekday(l.when)} at {fmt.time(l.when)}</p></div>
                {l.current ? <Tag cls="bg-teal-50 text-teal-700"><span className="w-1.5 h-1.5 rounded-full bg-teal-600 att-breathe" />This device</Tag> : <button className="text-xs font-semibold text-slate-500 hover:text-red-600">Sign out</button>}
              </li>
            ))}
          </ul>
        </Card>
      </Rise>
    </FamilyShell>
  )
}

function Field({ icon, label, value, editing }: { icon: string; label: string; value: string; editing: boolean }) {
  return editing ? (
    <div><label className={labelCls}>{label}</label><input className={inputCls} defaultValue={value} /></div>
  ) : (
    <div className="flex gap-3">
      <span className="w-9 h-9 rounded-lg bg-slate-50 text-slate-500 flex items-center justify-center shrink-0"><Icon name={icon} className="text-[19px]" /></span>
      <div className="min-w-0"><p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">{label}</p><p className="text-sm font-medium text-slate-900">{value}</p></div>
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
