// ============================================================================
// ADMISSION OFFER - the guardian's private link (public, no account)
// ============================================================================
// The offer email links to /admission-offer/<token>. The guardian confirms it is
// them with the child's date of birth, then accepts or declines. The link works
// once, expires on the respond-by date, and locks after 5 wrong dates of birth.
// Data: /api/v1/admission-offer/{token} (OfferPortalController).
// ============================================================================

import { useEffect, useState, type ReactNode } from 'react'
import { useParams } from 'react-router-dom'
import { Icon } from '@/components/config-inheritance/ConfigInheritance'
import { offerApi } from '@/hooks/use-admissions'
import { fmtDate, fmtDateTime, type OfferView } from '@/lib/admissions/meta'
import { formatOrgName } from '@/lib/format-name'

const field =
  'w-full px-4 py-3 rounded-xl bg-white ring-1 ring-slate-300 text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600 placeholder:text-slate-400'

export default function AdmissionOfferPage() {
  const { token = '' } = useParams<{ token: string }>()
  const [offer, setOffer] = useState<OfferView | null>(null)
  const [loadError, setLoadError] = useState('')
  const [dob, setDob] = useState('')
  const [choice, setChoice] = useState<'accept' | 'decline' | null>(null)
  const [reason, setReason] = useState('')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    offerApi
      .view(token)
      .then(setOffer)
      .catch((e: Error) => setLoadError(e.message))
  }, [token])

  const submit = async () => {
    if (!choice || !dob) return
    setSaving(true)
    setError('')
    try {
      setOffer(await offerApi.respond(token, dob, choice === 'accept', choice === 'decline' ? reason.trim() || undefined : undefined))
    } catch (e) {
      setError((e as Error).message)
      // The link may now be locked: show its current state
      offerApi.view(token).then(setOffer).catch(() => undefined)
    } finally {
      setSaving(false)
    }
  }

  const child = offer ? `${offer.childFirstName} ${offer.childLastName}` : ''

  return (
    <div className="min-h-screen bg-slate-50 flex items-start justify-center px-4 py-10 sm:py-16">
      <div className="w-full max-w-lg flex flex-col gap-5">
        <div className="text-center">
          <div className="w-12 h-12 mx-auto rounded-xl bg-blue-600 text-white flex items-center justify-center">
            <Icon name="school" className="text-[26px]" />
          </div>
          <p className="mt-3 text-sm font-semibold text-slate-500">{formatOrgName(offer?.schoolName) || 'Admissions'}</p>
          <h1 className="text-2xl font-bold text-slate-900 mt-1">Offer of admission</h1>
        </div>

        <div className="bg-white rounded-2xl shadow-sm ring-1 ring-slate-200 p-6 flex flex-col gap-5">
          {!offer && !loadError && <p className="text-slate-500 text-center">Loading the offer…</p>}

          {loadError && (
            <div className="text-center flex flex-col gap-2">
              <Icon name="link_off" className="text-[36px] text-slate-400" />
              <p className="text-slate-700">{loadError}</p>
            </div>
          )}

          {offer && (
            <>
              <div>
                <p className="text-slate-700">Dear {offer.guardianFirstName},</p>
                <p className="text-slate-700 mt-2">
                  {formatOrgName(offer.schoolName)} is pleased to offer <b>{child}</b> a place in <b>{offer.level}</b>
                  {offer.intake ? <> ({offer.intake})</> : null}.
                </p>
              </div>

              {offer.state === 'ACCEPTED' && (
                <Outcome tone="teal" icon="check_circle" title="You accepted the offer">
                  {offer.answeredAt ? `Recorded on ${fmtDateTime(offer.answeredAt)}. ` : ''}A confirmation has been emailed to you. The school will contact
                  you about the next steps, such as fees and the start date.
                </Outcome>
              )}
              {offer.state === 'DECLINED' && (
                <Outcome tone="slate" icon="cancel" title="You declined the offer">
                  {offer.answeredAt ? `Recorded on ${fmtDateTime(offer.answeredAt)}. ` : ''}If this was a mistake, please contact the school.
                </Outcome>
              )}
              {(offer.state === 'EXPIRED' || offer.state === 'LOCKED' || offer.state === 'CLOSED') && (
                <Outcome tone="amber" icon={offer.state === 'LOCKED' ? 'lock' : 'event_busy'} title="This link can no longer be used">
                  {offer.notice}
                </Outcome>
              )}

              {offer.state === 'OPEN' && (
                <>
                  {offer.respondBy && (
                    <p className="text-sm text-slate-600 bg-slate-50 rounded-lg p-3">
                      Please answer by <b>{fmtDate(offer.respondBy)}</b>. This link is for you only and works once.
                    </p>
                  )}

                  <div>
                    <label className="block text-sm font-semibold text-slate-900 mb-1.5">{offer.childFirstName}'s date of birth</label>
                    <input type="date" value={dob} onChange={(e) => setDob(e.target.value)} className={field} max={new Date().toISOString().slice(0, 10)} />
                    <p className="text-xs text-slate-500 mt-1">This confirms you are the parent or guardian the school wrote to.</p>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <Choice active={choice === 'accept'} onClick={() => setChoice('accept')} icon="thumb_up" label="Accept the offer" />
                    <Choice active={choice === 'decline'} onClick={() => setChoice('decline')} icon="thumb_down" label="Decline the offer" />
                  </div>

                  {choice === 'decline' && (
                    <div>
                      <label className="block text-sm font-semibold text-slate-900 mb-1.5">
                        Reason <span className="font-normal text-slate-500">(optional)</span>
                      </label>
                      <input value={reason} onChange={(e) => setReason(e.target.value)} maxLength={500} className={field} placeholder="e.g. We have chosen another school" />
                    </div>
                  )}

                  {error && (
                    <p className="text-sm text-red-700 bg-red-50 rounded-lg p-3 flex gap-2">
                      <Icon name="error" className="text-[18px] shrink-0" />
                      {error}
                    </p>
                  )}

                  <button
                    type="button"
                    disabled={!dob || !choice || saving}
                    onClick={submit}
                    className={`w-full py-3 rounded-xl text-white font-semibold disabled:opacity-50 disabled:cursor-not-allowed ${
                      choice === 'decline' ? 'bg-slate-700 hover:bg-slate-800' : 'bg-blue-600 hover:bg-blue-700'
                    }`}
                  >
                    {saving ? 'Saving…' : choice === 'decline' ? `Decline the offer for ${offer.childFirstName}` : `Accept the offer for ${offer.childFirstName}`}
                  </button>
                </>
              )}
            </>
          )}
        </div>
        <p className="text-xs text-slate-500 text-center">Questions about the offer? Reply to the offer email or contact the school's admissions office.</p>
      </div>
    </div>
  )
}

function Choice({ active, onClick, icon, label }: { active: boolean; onClick: () => void; icon: string; label: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`p-4 rounded-xl ring-1 flex flex-col items-center gap-1.5 text-sm font-semibold ${
        active ? 'ring-2 ring-blue-600 bg-blue-50 text-blue-800' : 'ring-slate-300 text-slate-700 hover:bg-slate-50'
      }`}
    >
      <Icon name={icon} className="text-[24px]" />
      {label}
    </button>
  )
}

function Outcome({ tone, icon, title, children }: { tone: 'teal' | 'slate' | 'amber'; icon: string; title: string; children: ReactNode }) {
  const cls = { teal: 'bg-teal-50 text-teal-900', slate: 'bg-slate-100 text-slate-800', amber: 'bg-amber-50 text-amber-900' }[tone]
  return (
    <div className={`rounded-xl p-4 flex gap-3 ${cls}`}>
      <Icon name={icon} className="text-[24px] shrink-0" />
      <div>
        <p className="font-semibold">{title}</p>
        <p className="text-sm mt-1">{children}</p>
      </div>
    </div>
  )
}
