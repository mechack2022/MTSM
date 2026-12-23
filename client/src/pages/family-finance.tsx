// ============================================================================
// PARENT & GUARDIAN - FINANCE
// ============================================================================
// Fees & Payments (what is owed per child, pay now) and Payment History.
// Sample data for now; no real payment is taken.
// ============================================================================

import { useMemo, useState } from 'react'
import { Card, CountUp, Dialog, Icon, Rise, btn } from '@/components/attendance/ui'
import { TablePager, usePagination } from '@/components/table/TablePager'
import { Bar, ChildAvatar, FamilyShell, SampleNotice, TONE, Tag, daysFrom, fmt } from '@/components/family/ui'
import { CHILDREN, FEES, PAYMENTS, TODAY, childById, feeTotals, naira, type ChildId, type Payment } from '@/lib/family/dummy'

// ================================================================ Fees & Payments

export function FamilyFeesPage() {
  const [sel, setSel] = useState<ChildId>(CHILDREN.find((c) => feeTotals(c.id).balance > 0)?.id ?? CHILDREN[0].id)
  const [paying, setPaying] = useState<{ ids: ChildId[] } | null>(null)
  const totals = CHILDREN.map((c) => ({ c, ...feeTotals(c.id) }))
  const owed = totals.reduce((a, t) => a + t.balance, 0)
  const billed = totals.reduce((a, t) => a + t.total, 0)
  const paid = billed - owed
  const due = FEES[sel].due
  const left = daysFrom(TODAY, due)
  const fee = FEES[sel]
  const child = childById(sel)
  const ft = feeTotals(sel)

  return (
    <FamilyShell title="Fees & Payments" subtitle="Second Term 2026/2027 fees for each child. Pay one child or everyone at once." actions={<SampleNotice />}>
      <Rise>
        <Card className="overflow-hidden">
          <div className="grid grid-cols-1 lg:grid-cols-[1fr_auto]">
            <div className="p-6 flex flex-wrap items-center gap-8">
              <Donut parts={totals.map((t) => ({ value: t.paid, hex: TONE[t.c.tone].hex }))} total={billed} />
              <div className="flex-1 min-w-[260px]">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Left to pay for the family</p>
                <p className="text-4xl font-bold text-slate-900 tabular-nums">{naira(owed)}</p>
                <p className="text-sm text-slate-500 mt-1">{naira(paid)} paid of {naira(billed)} · due by <b className="text-slate-800">{fmt.long(due)}</b></p>
                <div className="mt-2 flex flex-wrap gap-3 text-xs text-slate-600">
                  {totals.map((t) => <span key={t.c.id} className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-sm" style={{ background: TONE[t.c.tone].hex }} />{t.c.firstName} paid {naira(t.paid)}</span>)}
                </div>
                <div className="mt-3 flex flex-wrap gap-2">
                  <Tag cls={left <= 7 ? 'bg-red-50 text-red-700' : 'bg-amber-50 text-amber-800'}><Icon name="schedule" className="text-[13px]" />{left} days left</Tag>
                  <Tag><Icon name="info" className="text-[13px]" />5% late fee after the due date</Tag>
                </div>
              </div>
            </div>
            <div className="p-6 bg-slate-50 border-t lg:border-t-0 lg:border-l border-slate-100 flex flex-col justify-center gap-3 min-w-[280px]">
              <button disabled={!owed} onClick={() => setPaying({ ids: CHILDREN.filter((c) => feeTotals(c.id).balance > 0).map((c) => c.id) })} className={btn.primary + ' justify-center !py-3'}>
                <Icon name="payments" className="text-[20px]" />Pay everything · {naira(owed)}
              </button>
              <p className="text-xs text-slate-500 text-center">Card, bank transfer or USSD. Receipts come by email.</p>
            </div>
          </div>
        </Card>
      </Rise>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {totals.map((t, i) => {
          const on = t.c.id === sel
          const pct = Math.round((t.paid / t.total) * 100)
          return (
            <Rise key={t.c.id} i={i + 1}>
              <button onClick={() => setSel(t.c.id)} className={`w-full text-left bg-white rounded-xl shadow-sm p-5 transition-all ${on ? 'ring-2 ring-blue-600 shadow-md' : 'ring-1 ring-slate-200/70 hover:ring-slate-300'}`}>
                <div className="flex items-center gap-3">
                  <ChildAvatar child={t.c} size="md" />
                  <div className="flex-1 min-w-0"><p className="font-bold text-slate-900">{t.c.firstName}</p><p className="text-xs text-slate-500 truncate">{t.c.arm}</p></div>
                  {t.balance ? <Tag cls="bg-amber-50 text-amber-800">{pct}% paid</Tag> : <Tag cls="bg-teal-50 text-teal-700"><Icon name="check_circle" className="text-[13px]" />Paid</Tag>}
                </div>
                <div className="mt-4 flex items-end justify-between">
                  <div><p className="text-[11px] font-semibold uppercase text-slate-500">{t.balance ? 'Balance' : 'Total paid'}</p><p className="text-xl font-bold text-slate-900 tabular-nums">{naira(t.balance || t.paid)}</p></div>
                  <p className="text-xs text-slate-500">of {naira(t.total)}</p>
                </div>
                <Bar value={pct} tone={t.balance ? 'bg-amber-500' : 'bg-teal-600'} className="h-2 mt-2" />
              </button>
            </Rise>
          )
        })}
      </div>

      <Rise i={4} key={sel}>
        <Card>
          <div className="px-5 py-4 border-b border-slate-100 flex flex-wrap items-center gap-3">
            <ChildAvatar child={child} size="sm" />
            <div className="flex-1"><h3 className="text-sm font-bold text-slate-900">{child.firstName}’s invoice · {fee.term}</h3><p className="text-xs text-slate-500">Invoice {child.admissionNumber.split('/')[0]}-INV-{child.admissionNumber.slice(-4)} · issued 17 Dec 2026</p></div>
            <button className={btn.ghost}><Icon name="download" className="text-[18px]" />Invoice PDF</button>
            {ft.balance > 0 && <button onClick={() => setPaying({ ids: [sel] })} className={btn.primary}><Icon name="payments" className="text-[18px]" />Pay {naira(ft.balance)}</button>}
          </div>
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-[11px] uppercase tracking-wide text-slate-500"><tr><th className="text-left px-5 py-2.5">Item</th><th className="text-right px-5 py-2.5">Amount</th><th className="text-right px-5 py-2.5">Paid</th><th className="text-right px-5 py-2.5">Balance</th><th className="px-5 py-2.5 w-32" /></tr></thead>
            <tbody className="divide-y divide-slate-100">
              {fee.lines.map((l) => {
                const bal = l.amount - Math.min(l.paid, l.amount)
                return (
                  <tr key={l.item} className="hover:bg-slate-50/60">
                    <td className="px-5 py-3 font-medium text-slate-800">{l.item}{l.optional && <span className="ml-2 text-[10px] font-bold uppercase text-slate-400">Optional</span>}</td>
                    <td className="px-5 py-3 text-right tabular-nums text-slate-600">{naira(l.amount)}</td>
                    <td className="px-5 py-3 text-right tabular-nums text-slate-600">{naira(Math.min(l.paid, l.amount))}</td>
                    <td className={`px-5 py-3 text-right tabular-nums font-semibold ${bal ? 'text-slate-900' : 'text-teal-700'}`}>{bal ? naira(bal) : '—'}</td>
                    <td className="px-5 py-3"><Bar value={(Math.min(l.paid, l.amount) / l.amount) * 100} tone={bal ? 'bg-amber-500' : 'bg-teal-600'} className="h-1.5" /></td>
                  </tr>
                )
              })}
            </tbody>
            <tfoot className="bg-slate-50 font-bold text-slate-900"><tr><td className="px-5 py-3">Total</td><td className="px-5 py-3 text-right tabular-nums">{naira(ft.total)}</td><td className="px-5 py-3 text-right tabular-nums">{naira(ft.paid)}</td><td className="px-5 py-3 text-right tabular-nums">{naira(ft.balance)}</td><td /></tr></tfoot>
          </table>
        </Card>
      </Rise>

      <Rise i={5}>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {[
            { icon: 'account_balance', title: 'Bank transfer', body: 'Zenith Bank · 10 1234 5678 · use the admission number as the narration.' },
            { icon: 'dialpad', title: 'USSD', body: 'Dial *966*000*BFC# and follow the prompts.' },
            { icon: 'storefront', title: 'At the bursary', body: 'Mon–Fri, 8 am – 3 pm. Bring the invoice.' },
          ].map((m) => (
            <Card key={m.title} className="p-4 flex gap-3"><span className="w-10 h-10 rounded-lg bg-slate-100 text-slate-600 flex items-center justify-center shrink-0"><Icon name={m.icon} className="text-[20px]" /></span><div><p className="text-sm font-semibold text-slate-900">{m.title}</p><p className="text-xs text-slate-500">{m.body}</p></div></Card>
          ))}
        </div>
      </Rise>

      {paying && <PayDialog ids={paying.ids} onClose={() => setPaying(null)} />}
    </FamilyShell>
  )
}

function Donut({ parts, total }: { parts: { value: number; hex: string }[]; total: number }) {
  const size = 132, stroke = 14, r = (size - stroke) / 2, c = 2 * Math.PI * r
  let acc = 0
  const gap = 3
  const paid = parts.reduce((a, p) => a + p.value, 0)
  return (
    <div className="relative" style={{ width: size, height: size }} role="img" aria-label={`${Math.round((paid / total) * 100)}% paid`}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#f1f5f9" strokeWidth={stroke} />
        {parts.filter((p) => p.value > 0).map((p, i) => {
          const len = (p.value / total) * c
          const el = <circle key={i} cx={size / 2} cy={size / 2} r={r} fill="none" stroke={p.hex} strokeWidth={stroke} strokeDasharray={`${Math.max(0, len - gap)} ${c}`} strokeDashoffset={-acc} strokeLinecap="butt" style={{ transition: 'stroke-dasharray 0.8s' }} />
          acc += len
          return el
        })}
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center"><p className="text-2xl font-bold text-slate-900 tabular-nums"><CountUp value={Math.round((paid / total) * 100)} suffix="%" /></p><p className="text-[10px] font-semibold uppercase text-slate-500">paid</p></div>
    </div>
  )
}

function PayDialog({ ids, onClose }: { ids: ChildId[]; onClose: () => void }) {
  const [method, setMethod] = useState<'card' | 'transfer' | 'ussd'>('card')
  const [step, setStep] = useState<'choose' | 'done'>('choose')
  const [picked, setPicked] = useState<ChildId[]>(ids)
  const amount = picked.reduce((a, id) => a + feeTotals(id).balance, 0)
  return (
    <Dialog title={step === 'done' ? 'Payment received' : 'Pay school fees'} icon={step === 'done' ? 'check_circle' : 'payments'} tone={step === 'done' ? 'teal' : 'blue'} onClose={onClose}
      footer={step === 'done' ? <button className={btn.primary} onClick={onClose}>Done</button> : (
        <>
          <button className={btn.secondary} onClick={onClose}>Cancel</button>
          <button className={btn.primary} disabled={!amount} onClick={() => setStep('done')}><Icon name="lock" className="text-[18px]" />Pay {naira(amount)}</button>
        </>
      )}>
      {step === 'done' ? (
        <div className="text-center py-4 flex flex-col items-center gap-3">
          <span className="w-16 h-16 rounded-full bg-teal-50 text-teal-600 flex items-center justify-center att-pop"><Icon name="task_alt" className="text-[36px]" /></span>
          <p className="text-lg font-bold text-slate-900">{naira(amount)} paid</p>
          <p className="text-sm text-slate-500">This is a preview, so no money moved. A receipt would go to your email and appear in Payment History.</p>
        </div>
      ) : (
        <div className="flex flex-col gap-5">
          <div>
            <p className="text-xs font-semibold text-slate-700 mb-2">For</p>
            <div className="flex flex-col gap-2">
              {CHILDREN.filter((c) => feeTotals(c.id).balance > 0).map((c) => {
                const on = picked.includes(c.id)
                return (
                  <label key={c.id} className={`flex items-center gap-3 rounded-lg px-3 py-2.5 cursor-pointer ring-1 ${on ? 'ring-blue-600 bg-blue-50/50' : 'ring-slate-200'}`}>
                    <input type="checkbox" checked={on} onChange={() => setPicked(on ? picked.filter((x) => x !== c.id) : [...picked, c.id])} className="w-4 h-4 accent-blue-600" />
                    <ChildAvatar child={c} size="sm" /><span className="flex-1 text-sm font-semibold text-slate-800">{c.firstName}</span><b className="text-sm tabular-nums">{naira(feeTotals(c.id).balance)}</b>
                  </label>
                )
              })}
            </div>
          </div>
          <div>
            <p className="text-xs font-semibold text-slate-700 mb-2">How</p>
            <div className="grid grid-cols-3 gap-2">
              {([['card', 'credit_card', 'Card'], ['transfer', 'account_balance', 'Transfer'], ['ussd', 'dialpad', 'USSD']] as const).map(([k, ic, l]) => (
                <button key={k} onClick={() => setMethod(k)} className={`rounded-lg py-3 flex flex-col items-center gap-1 text-sm font-semibold ring-1 ${method === k ? 'ring-2 ring-blue-600 bg-blue-50 text-blue-700' : 'ring-slate-200 text-slate-600 hover:bg-slate-50'}`}><Icon name={ic} className="text-[22px]" />{l}</button>
              ))}
            </div>
          </div>
          <div className="rounded-lg bg-slate-50 px-4 py-3 flex justify-between text-sm"><span className="text-slate-600">Total</span><b className="text-lg tabular-nums">{naira(amount)}</b></div>
        </div>
      )}
    </Dialog>
  )
}

// ================================================================ Payment History

const PAY_STATUS: Record<Payment['status'], { label: string; cls: string; icon: string }> = {
  SUCCESS: { label: 'Paid', cls: 'bg-teal-50 text-teal-700', icon: 'check_circle' },
  PENDING: { label: 'Pending', cls: 'bg-amber-50 text-amber-800', icon: 'schedule' },
  FAILED: { label: 'Failed', cls: 'bg-red-50 text-red-700', icon: 'error' },
}
const METHOD_ICON: Record<Payment['method'], string> = { Card: 'credit_card', 'Bank transfer': 'account_balance', USSD: 'dialpad', 'Cash at bursary': 'payments' }

export function FamilyPaymentsPage() {
  const [who, setWho] = useState<ChildId | 'ALL'>('ALL')
  const [q, setQ] = useState('')
  const rows = useMemo(() => PAYMENTS.filter((p) => (who === 'ALL' || p.child === who) && (!q || `${p.description} ${p.reference}`.toLowerCase().includes(q.toLowerCase()))), [who, q])
  const pager = usePagination(rows, { pageSize: 10, resetOn: [who, q] })
  const ok = PAYMENTS.filter((p) => p.status === 'SUCCESS')
  const session = ok.filter((p) => p.date >= '2026-09-01').reduce((a, p) => a + p.amount, 0)
  const last = ok.filter((p) => p.date >= '2025-09-01' && p.date < '2026-09-01').reduce((a, p) => a + p.amount, 0)
  // by term, stacked by child
  const terms = [
    { label: '2nd 25/26', from: '2026-01-01', to: '2026-03-31' }, { label: '3rd 25/26', from: '2026-04-01', to: '2026-08-31' },
    { label: '1st 26/27', from: '2026-09-01', to: '2026-12-10' }, { label: '2nd 26/27', from: '2026-12-11', to: '2027-03-31' },
  ].map((t) => ({ ...t, by: CHILDREN.map((c) => ({ c, v: ok.filter((p) => p.child === c.id && p.date >= t.from && p.date <= t.to).reduce((a, p) => a + p.amount, 0) })) }))
  const max = Math.max(...terms.map((t) => t.by.reduce((a, b) => a + b.v, 0)))
  const [hi, setHi] = useState<number | null>(null)

  return (
    <FamilyShell title="Payment History" subtitle="Every payment made to the school, with receipts." actions={<SampleNotice />}>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <Rise>
            <Card className="p-5 h-full bg-gradient-to-br from-slate-900 to-slate-700 text-white">
              <p className="text-xs uppercase tracking-wider text-slate-300 font-semibold">Paid this session (2026/2027)</p>
              <p className="text-3xl font-bold tabular-nums mt-1">{naira(session)}</p>
              <p className="text-sm text-slate-300 mt-1">{naira(last)} last session</p>
              <div className="mt-4 grid grid-cols-3 gap-2 text-center text-xs">
                <div className="rounded-lg bg-white/10 py-2"><p className="text-lg font-bold">{ok.length}</p><p className="text-slate-300">payments</p></div>
                <div className="rounded-lg bg-white/10 py-2"><p className="text-lg font-bold">{PAYMENTS.filter((p) => p.status === 'FAILED').length}</p><p className="text-slate-300">failed</p></div>
                <div className="rounded-lg bg-white/10 py-2"><p className="text-lg font-bold">{CHILDREN.length}</p><p className="text-slate-300">children</p></div>
              </div>
            </Card>
          </Rise>
          <Rise i={1}>
            <Card className="p-5">
              <p className="text-sm font-bold text-slate-900">Paid per term</p>
              <div className="flex gap-3 text-[11px] text-slate-600 mt-1 mb-3">{CHILDREN.map((c) => <span key={c.id} className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-sm" style={{ background: TONE[c.tone].hex }} />{c.firstName}</span>)}</div>
              <div className="flex items-end gap-4 h-40 relative">
                {terms.map((t, i) => {
                  const sum = t.by.reduce((a, b) => a + b.v, 0)
                  return (
                    <div key={t.label} className="flex-1 flex flex-col items-center gap-1 h-full justify-end" onMouseEnter={() => setHi(i)} onMouseLeave={() => setHi(null)}>
                      <span className="text-[10px] font-bold text-slate-600 tabular-nums">{sum ? `₦${Math.round(sum / 1000)}k` : ''}</span>
                      <div className="w-full flex flex-col-reverse gap-[2px] att-grow" style={{ height: `${(sum / max) * 110}px` }}>
                        {t.by.filter((b) => b.v).map((b, j, arr) => <span key={b.c.id} className={`w-full ${j === arr.length - 1 ? 'rounded-t-[4px]' : ''}`} style={{ flex: b.v, background: TONE[b.c.tone].hex, opacity: hi === null || hi === i ? 1 : 0.45 }} />)}
                      </div>
                      <span className="text-[10px] text-slate-500">{t.label}</span>
                    </div>
                  )
                })}
                {hi !== null && (
                  <div className="absolute -top-2 left-1/2 -translate-x-1/2 px-2.5 py-1.5 rounded-lg bg-slate-900 text-white text-[11px] shadow-lg pointer-events-none whitespace-nowrap">
                    <b>{terms[hi].label}</b> · {terms[hi].by.filter((b) => b.v).map((b) => `${b.c.firstName} ${naira(b.v)}`).join(' · ') || 'nothing yet'}
                  </div>
                )}
              </div>
            </Card>
          </Rise>
      </div>

        <Rise i={2}>
          <Card>
            <div className="px-5 py-4 border-b border-slate-100 flex flex-wrap items-center gap-2">
              {(['ALL', ...CHILDREN.map((c) => c.id)] as const).map((id) => (
                <button key={id} onClick={() => setWho(id)} className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-sm font-semibold ${who === id ? 'bg-slate-900 text-white' : 'ring-1 ring-slate-200 text-slate-600 hover:bg-slate-50'}`}>
                  {id !== 'ALL' && <ChildAvatar child={childById(id)} size="xs" />}{id === 'ALL' ? 'Everyone' : childById(id).firstName}
                </button>
              ))}
              <div className="ml-auto relative">
                <Icon name="search" className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[18px] text-slate-400" />
                <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search description or receipt" className="pl-8 pr-3 py-2 rounded-lg bg-slate-50 border border-slate-200 text-sm w-60 focus:outline-none focus:ring-2 focus:ring-blue-600/30" />
              </div>
            </div>
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-[11px] uppercase tracking-wide text-slate-500"><tr><th className="text-left px-5 py-2.5">Date</th><th className="text-left px-5 py-2.5">For</th><th className="text-left px-5 py-2.5">Description</th><th className="text-left px-5 py-2.5">Method</th><th className="text-right px-5 py-2.5">Amount</th><th className="px-5 py-2.5">Status</th><th className="px-3 py-2.5" /></tr></thead>
              <tbody className="divide-y divide-slate-100">
                {pager.pageRows.map((p) => {
                  const c = childById(p.child)
                  const s = PAY_STATUS[p.status]
                  return (
                    <tr key={p.id} className="hover:bg-slate-50/60">
                      <td className="px-5 py-3 text-slate-600 whitespace-nowrap">{fmt.dayYear(p.date)}</td>
                      <td className="px-5 py-3"><span className="flex items-center gap-2 font-medium text-slate-800"><ChildAvatar child={c} size="xs" />{c.firstName}</span></td>
                      <td className="px-5 py-3"><p className="font-medium text-slate-900">{p.description}</p><p className="text-[11px] text-slate-400 font-mono">{p.reference}</p></td>
                      <td className="px-5 py-3 text-slate-600"><span className="flex items-center gap-1.5"><Icon name={METHOD_ICON[p.method]} className="text-[16px] text-slate-400" />{p.method}</span></td>
                      <td className={`px-5 py-3 text-right tabular-nums font-bold ${p.status === 'FAILED' ? 'text-slate-400' : 'text-slate-900'}`}>{naira(p.amount)}</td>
                      <td className="px-5 py-3 text-center"><Tag cls={s.cls}><Icon name={s.icon} className="text-[13px]" />{s.label}</Tag></td>
                      <td className="px-3 py-3">{p.status === 'SUCCESS' ? <button className="w-8 h-8 rounded-lg hover:bg-slate-100 text-slate-500 hover:text-blue-700 flex items-center justify-center" aria-label="Download receipt" title="Receipt"><Icon name="receipt" className="text-[18px]" /></button> : p.status === 'FAILED' ? <button className="text-xs font-semibold text-blue-700 hover:underline">Retry</button> : null}</td>
                    </tr>
                  )
                })}
                {rows.length === 0 && <tr><td colSpan={7} className="px-5 py-12 text-center text-slate-500">No payments match.</td></tr>}
              </tbody>
            </table>
            <TablePager pager={pager} noun="payments" />
          </Card>
        </Rise>
    </FamilyShell>
  )
}
