import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Check, Crown, Loader2, ShieldCheck, X, AlertTriangle, Smartphone } from 'lucide-react'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/lib/auth-context'
import { USAGE_EVENT, durationLabel, fmtEAT, useMySubscription, usePlans, type Plan } from '@/lib/subscription'

type PurchaseCheck = { action: 'new' | 'renew' | 'upgrade' | 'blocked'; reason?: string; current_plan?: string; current_expires_at?: string; new_expires_at?: string }
type Phase = 'form' | 'sending' | 'pending' | 'success' | 'failed'
const PENDING_KEY = 'oddsbora-pending-pay'
// An M-Pesa prompt lives for about a minute or two on the phone. A pending payment is remembered for 3 minutes at most,
// and the waiting screen gives up after 2 minutes, so a stuck prompt can never come back later.
const PENDING_TTL_MS = 3 * 60_000
const POLL_EVERY_MS = 4000
const MAX_POLLS = 30 // 30 x 4s = 2 minutes
const kes = (n: number) => (n === 0 ? 'Free' : `KSh ${n.toLocaleString('en-KE')}`)

function readPending(): { reference: string; plan: string; at: number } | null {
  try {
    const v = JSON.parse(localStorage.getItem(PENDING_KEY) || 'null')
    if (v && Date.now() - v.at < PENDING_TTL_MS) return v
    if (v) localStorage.removeItem(PENDING_KEY) // expired: forget it so it never reopens
    return null
  } catch { return null }
}
const savePending = (v: object | null) => { try { v ? localStorage.setItem(PENDING_KEY, JSON.stringify(v)) : localStorage.removeItem(PENDING_KEY) } catch { /* storage unavailable */ } }

function explain(c: PurchaseCheck | null, p: Plan): string {
  if (!c) return ''
  const dur = durationLabel(p.duration_hours)
  if (c.action === 'new') return `Your ${p.name} access starts the moment M-Pesa confirms payment and runs for ${dur} from then. When it ends you return to RADA automatically.`
  if (c.action === 'renew') return `You already have ${p.name}. Renewing adds ${dur} on top of your current expiry, so no time is lost. New expiry: ${fmtEAT(c.new_expires_at)}.`
  if (c.action === 'upgrade') return `This upgrades you to ${p.name} straight away. Your remaining ${(c.current_plan || '').toUpperCase()} time is added on top of the ${dur}, so nothing is wasted. New expiry: ${fmtEAT(c.new_expires_at)}.`
  if (c.reason === 'higher_plan_active') return `You already have ${(c.current_plan || '').toUpperCase()}, which includes everything in ${p.name}. You can renew it from this page instead.`
  return 'This plan is not available right now.'
}

function PayDialog({ plan, onClose, onDone }: { plan: Plan; onClose: () => void; onDone: () => void }) {
  const { user } = useAuth()
  const [phase, setPhase] = useState<Phase>('form')
  const [phone, setPhone] = useState('')
  const [check, setCheck] = useState<PurchaseCheck | null>(null)
  const [configured, setConfigured] = useState<boolean | null>(null)
  const [err, setErr] = useState<string | null>(null)
  const [ref, setRef] = useState<string | null>(null)
  const [final, setFinal] = useState<string | null>(null)
  const [waited, setWaited] = useState(0)
  const timer = useRef<ReturnType<typeof setInterval> | null>(null)
  const settled = useRef(false) // true once the payment reached a final state

  const stop = () => { if (timer.current) { clearInterval(timer.current); timer.current = null } }
  useEffect(() => stop, [])

  useEffect(() => {
    const p = readPending()
    if (p && p.plan === plan.slug) { setRef(p.reference); setPhase('pending'); return }
    supabase.rpc('plan_purchase_check', { p_plan: plan.slug }).then(({ data }) => setCheck(data as PurchaseCheck))
    supabase.functions.invoke('smartpay-pay', { body: { action: 'config' } }).then(({ data }) => setConfigured(!!data?.configured))
    if (user) supabase.from('profiles').select('phone').eq('id', user.id).maybeSingle().then(({ data }) => { if (data?.phone) setPhone((p) => p || String(data.phone)) })
  }, [plan.slug, user])

  const poll = useCallback(async (reference: string) => {
    const { data } = await supabase.functions.invoke('smartpay-pay', { body: { action: 'status', reference } })
    const s = data?.status as string | undefined
    if (s === 'successful') { settled.current = true; stop(); savePending(null); setPhase('success'); window.dispatchEvent(new Event(USAGE_EVENT)); onDone() }
    else if (s && ['failed', 'cancelled', 'expired', 'mismatch'].includes(s)) { settled.current = true; stop(); savePending(null); setFinal(s); setPhase('failed') }
  }, [onDone])

  useEffect(() => {
    if (phase !== 'pending' || !ref) return
    let n = 0
    settled.current = false
    setWaited(0)
    poll(ref)
    timer.current = setInterval(async () => {
      n += 1; setWaited(n * (POLL_EVERY_MS / 1000))
      if (n >= MAX_POLLS) {
        // Give up waiting: one last look, then reset so the next attempt starts clean.
        stop()
        await poll(ref)
        if (!settled.current) { savePending(null); setFinal('timeout'); setPhase('failed') }
        return
      }
      poll(ref)
    }, POLL_EVERY_MS)
    return stop
  }, [phase, ref, poll])

  // Closing the window never leaves a waiting screen behind. If the payment did go through, access still activates by itself.
  function close() { stop(); if (phase === 'pending') savePending(null); onClose() }

  function reset() { stop(); savePending(null); settled.current = false; setPhase('form'); setErr(null); setRef(null); setFinal(null); setWaited(0) }

  async function pay() {
    setErr(null); setPhase('sending')
    const { data, error } = await supabase.functions.invoke('smartpay-pay', { body: { action: 'initiate', plan: plan.slug, phone } })
    if (error || !data?.ok) {
      const r = data?.reason
      setErr(r === 'pending_exists' ? 'A payment prompt was just sent. Check your phone, or wait two minutes and try again.'
        : r === 'rate_limited' ? 'Too many attempts. Please wait a few minutes.'
        : r === 'higher_plan_active' ? 'You already have a higher plan active.'
        : data?.error || 'We could not start the payment. Please try again.')
      setPhase('form'); return
    }
    settled.current = false
    setRef(data.reference); savePending({ reference: data.reference, plan: plan.slug, at: Date.now() }); setPhase('pending')
  }

  const blocked = check?.action === 'blocked'
  const secondsLeft = Math.max(0, MAX_POLLS * (POLL_EVERY_MS / 1000) - waited)
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-0 sm:items-center sm:p-4" role="dialog" aria-modal="true">
      <div className="max-h-[92vh] w-full max-w-md overflow-y-auto rounded-t-3xl bg-white p-5 shadow-2xl sm:rounded-3xl">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-signal-green">{plan.name}</p>
            <h2 className="font-display text-xl font-bold text-navy-950">{kes(plan.price_kes)} · {durationLabel(plan.duration_hours)}</h2>
          </div>
          <button onClick={close} aria-label="Close" className="rounded-full p-1.5 text-slate-400 hover:bg-black/5"><X size={18} /></button>
        </div>

        {phase === 'form' || phase === 'sending' ? (
          <>
            <div className="mt-3 rounded-xl border border-black/5 bg-slate-50 p-3 text-sm leading-relaxed text-slate-600">
              {check ? explain(check, plan) : <span className="inline-block h-10 w-full animate-pulse rounded bg-black/5" />}
            </div>
            {configured === false && <p className="mt-3 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800"><AlertTriangle size={16} className="mt-0.5 shrink-0" /> Payments are being set up and will be available shortly.</p>}
            {!blocked && (
              <>
                <label className="mt-4 block text-xs font-semibold text-slate-500" htmlFor="mpesa">M-Pesa number</label>
                <div className="relative mt-1">
                  <Smartphone size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input id="mpesa" inputMode="tel" autoComplete="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="0712 345 678"
                    className="w-full rounded-xl border border-black/10 py-3 pl-9 pr-3 text-sm text-navy-950 outline-none focus:border-signal-green focus:ring-2 focus:ring-signal-green/20" />
                </div>
                <p className="mt-1.5 text-[11px] text-slate-400">You'll get an M-Pesa prompt on this number. We don't store your number.</p>
              </>
            )}
            {err && <p className="mt-3 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{err}</p>}
            <button disabled={blocked || phase === 'sending' || configured === false || !check || phone.replace(/\D/g, '').length < 9} onClick={pay}
              className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-signal-green py-3 text-sm font-bold text-navy-950 transition disabled:opacity-40">
              {phase === 'sending' ? <><Loader2 size={16} className="animate-spin" /> Sending prompt…</> : `Pay ${kes(plan.price_kes)} with M-Pesa`}
            </button>
            <p className="mt-3 text-center text-[11px] leading-relaxed text-slate-400">OddsBora provides sports intelligence and analytical insights, not guaranteed betting outcomes. 18+ only. Please gamble responsibly.</p>
          </>
        ) : phase === 'pending' ? (
          <div className="py-6 text-center">
            <Loader2 size={34} className="mx-auto animate-spin text-signal-green" />
            <p className="mt-4 font-display text-lg font-bold text-navy-950">Check your phone</p>
            <p className="mt-1 text-sm text-slate-600">Enter your M-Pesa PIN to approve KSh {plan.price_kes}. We'll unlock {plan.name} as soon as the payment is confirmed.</p>
            {waited >= 60 && <p className="mt-3 text-xs text-slate-500">Still waiting ({secondsLeft}s left). If you've already paid, your access activates automatically, and you can close this window.</p>}
            <p className="mt-3 text-[11px] text-slate-400">Closed your browser by mistake? Your access still activates once M-Pesa confirms.</p>
            <div className="mt-4 flex items-center justify-center gap-2">
              <button onClick={() => ref && poll(ref)} className="rounded-full border border-black/10 px-4 py-2 text-xs font-semibold text-navy-950">Check again</button>
              <button onClick={reset} className="rounded-full px-4 py-2 text-xs font-semibold text-slate-500 hover:bg-black/5">Cancel and start over</button>
            </div>
          </div>
        ) : phase === 'success' ? (
          <div className="py-6 text-center">
            <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-signal-green/15"><Check size={28} className="text-signal-green" /></span>
            <p className="mt-4 font-display text-lg font-bold text-navy-950">{plan.name} is active</p>
            <p className="mt-1 text-sm text-slate-600">Payment confirmed. Your access is live now.</p>
            <Link to="/markets" onClick={onClose} className="mt-4 inline-block rounded-xl bg-navy-950 px-5 py-2.5 text-sm font-semibold text-white">Go to Markets</Link>
          </div>
        ) : (
          <div className="py-6 text-center">
            <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-red-50"><X size={28} className="text-red-500" /></span>
            <p className="mt-4 font-display text-lg font-bold text-navy-950">{final === 'cancelled' ? 'Payment cancelled' : final === 'expired' || final === 'timeout' ? 'Prompt timed out' : final === 'mismatch' ? 'Payment needs review' : 'Payment did not go through'}</p>
            <p className="mt-1 text-sm text-slate-600">
              {final === 'mismatch' ? "We couldn't verify the amount. Nothing was activated. Please contact support with your account number."
                : final === 'timeout' ? "We didn't get a confirmation from M-Pesa. If you did pay, your access activates automatically within a minute or two. Otherwise you can try again."
                : 'No access was activated and you were not charged for this attempt. You can try again.'}
            </p>
            <button onClick={reset} className="mt-4 rounded-xl bg-signal-green px-5 py-2.5 text-sm font-bold text-navy-950">Try again</button>
          </div>
        )}
      </div>
    </div>
  )
}

export default function Subscription() {
  const plans = usePlans()
  const { sub, reload } = useMySubscription()
  const [pay, setPay] = useState<Plan | null>(null)
  useEffect(() => {
    const p = readPending()
    if (p && plans.length) { const pl = plans.find((x) => x.slug === p.plan); if (pl) setPay(pl) }
  }, [plans])
  // If the plan became active after the payment started, the waiting payment is finished: forget it.
  useEffect(() => {
    const p = readPending()
    if (p && sub?.status === 'active' && sub.starts_at && new Date(sub.starts_at).getTime() >= p.at - 60_000) savePending(null)
  }, [sub])

  const cur = sub?.status === 'admin' ? 'admin' : sub?.plan
  const rows: [string, (p: Plan) => string][] = [
    ['Price', (p) => kes(p.price_kes)],
    ['Access', (p) => durationLabel(p.duration_hours) === 'free' ? 'Always' : durationLabel(p.duration_hours)],
    ['Full analyses a day', (p) => String(p.daily_analysis_limit)],
    ['Members-only archive', (p) => (p.price_kes > 0 ? 'Yes' : '—')],
    ['Track record', () => 'Yes'],
  ]

  return (
    <div className="mx-auto max-w-5xl px-4 py-6">
      <header className="text-center">
        <p className="text-[11px] font-bold uppercase tracking-widest text-signal-green">OddsBora plans</p>
        <h1 className="mt-1 font-display text-3xl font-bold text-navy-950">Pick how deep you want to go</h1>
        <p className="mx-auto mt-2 max-w-xl text-sm text-slate-600">Start free with RADA. Pay once for a day or a week. No auto-renewal, no hidden charges.</p>
      </header>

      <div className="mt-6 grid gap-4 md:grid-cols-3">
        {plans.map((p) => {
          const hero = p.slug === 'mzito'
          const mine = cur === p.slug
          return (
            <section key={p.slug} className={`relative flex flex-col rounded-3xl p-5 shadow-sm ${hero ? 'bg-navy-950 text-white ring-2 ring-signal-green md:-mt-2 md:pb-7' : 'border border-black/10 bg-white text-navy-950'}`}>
              {hero && <span className="absolute -top-3 left-1/2 -translate-x-1/2 rounded-full bg-signal-green px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-navy-950">Best value</span>}
              <div className="flex items-center justify-between">
                <h2 className="font-display text-xl font-bold">{p.name}</h2>
                {hero && <Crown size={18} className="text-signal-green" />}
              </div>
              <p className={`mt-1 text-sm ${hero ? 'text-white/70' : 'text-slate-500'}`}>{p.tagline}</p>
              <p className="mt-4 font-display text-4xl font-bold">{kes(p.price_kes)}</p>
              <p className={`text-xs ${hero ? 'text-white/50' : 'text-slate-400'}`}>{p.price_kes ? `for ${durationLabel(p.duration_hours)}` : 'no payment needed'}</p>
              <ul className="mt-4 flex-1 space-y-2 text-sm">
                {(p.features ?? []).map((f) => <li key={f} className="flex items-start gap-2"><Check size={15} className="mt-0.5 shrink-0 text-signal-green" /><span className={hero ? 'text-white/85' : 'text-slate-600'}>{f}</span></li>)}
              </ul>
              {p.price_kes === 0 ? (
                <p className={`mt-5 rounded-xl py-2.5 text-center text-sm font-semibold ${mine ? 'bg-slate-100 text-slate-600' : 'bg-slate-50 text-slate-400'}`}>{mine ? 'Your current plan' : 'Included for everyone'}</p>
              ) : (
                <button onClick={() => setPay(p)} className={`mt-5 rounded-xl py-3 text-sm font-bold transition active:scale-[.98] ${hero ? 'bg-signal-green text-navy-950' : 'bg-navy-950 text-white'}`}>
                  {mine ? `Renew ${p.name}` : `Get ${p.name}`}
                </button>
              )}
            </section>
          )
        })}
      </div>

      {sub?.status === 'active' && (
        <p className="mt-4 rounded-2xl border border-black/5 bg-slate-50 p-3 text-center text-sm text-slate-600">
          You have <b className="text-navy-950">{sub.plan_name}</b> until <b className="text-navy-950">{fmtEAT(sub.expires_at)}</b>. Renewing adds time to it, and upgrading keeps your remaining time.
        </p>
      )}

      {plans.length > 0 && (
        <div className="mt-6 overflow-x-auto rounded-2xl border border-black/10 bg-white">
          <table className="w-full min-w-[420px] text-sm">
            <thead><tr className="border-b border-black/5 text-left text-xs uppercase tracking-wide text-slate-400"><th className="p-3 font-semibold">Compare</th>{plans.map((p) => <th key={p.slug} className="p-3 font-bold text-navy-950">{p.name}</th>)}</tr></thead>
            <tbody>{rows.map(([l, f]) => <tr key={l} className="border-b border-black/5 last:border-0"><td className="p-3 text-slate-500">{l}</td>{plans.map((p) => <td key={p.slug} className="p-3 font-semibold text-navy-950">{f(p)}</td>)}</tr>)}</tbody>
          </table>
        </div>
      )}

      <div className="mt-6 flex items-start gap-2.5 rounded-2xl bg-black/[0.03] p-4 text-xs leading-relaxed text-slate-600">
        <ShieldCheck size={16} className="mt-0.5 shrink-0 text-signal-green" />
        <p>OddsBora provides sports intelligence and analytical insights, not guaranteed betting outcomes. 18+ only. Please gamble responsibly. Your plan is activated only after M-Pesa confirms payment, and the time counts from that moment. Your daily allowance resets at midnight EAT.</p>
      </div>

      {pay && <PayDialog plan={pay} onClose={() => setPay(null)} onDone={reload} />}
    </div>
  )
}
