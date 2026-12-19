import { useCallback, useEffect, useRef, useState } from 'react'
import { Banknote, Loader2, ShieldCheck, Lock, RefreshCw, AlertTriangle, CheckCircle2, X } from 'lucide-react'
import { supabase } from '@/lib/supabase'

// Super admin only. Takes earnings out through Smartpay (M-Pesa to a phone number).
// The screen only decides what to show: the database and the server function enforce every rule.

interface Summary { earned: number; withdrawn: number; available: number; in_flight: number; min: number; max: number; daily_limit: number; daily_used: number }
interface Row { id: string; phone: string; amount: number; fee: number; status: string; provider_reference: string | null; transaction_id: string | null; response_desc: string | null; created_at: string }
interface Cfg { configured: boolean; key: boolean; login: boolean }

const kes = (n: number) => 'KSh ' + Math.round(n).toLocaleString('en-KE')
const when = (iso: string) => new Date(iso).toLocaleString('en-KE', { timeZone: 'Africa/Nairobi', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
const mask = (p: string) => '0' + p.slice(3, 4) + '•• ••• ' + p.slice(-3)
// Smartpay's published B2C fee, added on top of the amount.
const feeFor = (a: number) => (a <= 100 ? 0 : a <= 1000 ? 10 : a <= 5000 ? 15 : a <= 20000 ? 20 : 25)

const BADGE: Record<string, { t: string; c: string }> = {
  pending: { t: 'Starting', c: 'bg-sky-500/15 text-sky-400' },
  processing: { t: 'Sending', c: 'bg-sky-500/15 text-sky-400' },
  completed: { t: 'Sent', c: 'bg-emerald-500/15 text-emerald-400' },
  failed: { t: 'Failed, nothing sent', c: 'bg-red-500/15 text-red-400' },
  timed_out: { t: 'Timed out, refunded', c: 'bg-red-500/15 text-red-400' },
  reversed: { t: 'Reversed', c: 'bg-amber-500/15 text-amber-400' },
  unknown: { t: 'Check Smartpay', c: 'bg-amber-500/15 text-amber-400' },
}
const inp = 'w-full rounded-lg bg-navy-950 border border-navy-700 px-3 py-2 text-sm text-white placeholder:text-white/30 focus:outline-none focus:border-signal-green'

export default function Withdrawals() {
  const [allowed, setAllowed] = useState<boolean | null>(null)
  const [sum, setSum] = useState<Summary | null>(null)
  const [rows, setRows] = useState<Row[]>([])
  const [cfg, setCfg] = useState<Cfg | null>(null)
  const [phone, setPhone] = useState('')
  const [amount, setAmount] = useState('')
  const [confirm, setConfirm] = useState(false)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const key = useRef('')

  const load = useCallback(async () => {
    const [s, r] = await Promise.all([
      supabase.rpc('withdraw_summary'),
      supabase.from('withdrawals').select('id, phone, amount, fee, status, provider_reference, transaction_id, response_desc, created_at').order('created_at', { ascending: false }).limit(30),
    ])
    if (s.data) setSum(s.data as Summary)
    const list = (r.data as Row[]) ?? []
    setRows(list)
    return list
  }, [])

  useEffect(() => {
    supabase.rpc('is_super_admin').then(({ data }) => setAllowed(data === true))
  }, [])
  useEffect(() => {
    if (allowed !== true) return
    load().then((l) => { if (l[0]) setPhone((p) => p || '0' + l[0].phone.slice(3)) })
    supabase.functions.invoke('smartpay-payout', { body: { action: 'config' } }).then(({ data }) => { if (data) setCfg(data as Cfg) })
  }, [allowed, load])

  // While something is on its way, ask Smartpay for the result every few seconds.
  const active = rows.find((r) => r.status === 'processing')
  useEffect(() => {
    if (!active) return
    const id = window.setInterval(async () => {
      await supabase.functions.invoke('smartpay-payout', { body: { action: 'refresh', id: active.id } })
      await load()
    }, 5000)
    return () => window.clearInterval(id)
  }, [active, load])

  const a = Math.floor(Number(amount))
  const valid = Number.isFinite(a) && a >= (sum?.min ?? 10)
  const fee = valid ? feeFor(a) : 0
  const tooMuch = valid && sum ? a + fee > sum.available : false
  const phoneOk = /^(0|\+?254)?[17]\d{8}$/.test(phone.replace(/\s/g, ''))
  const canSend = !!cfg?.configured && valid && !tooMuch && phoneOk && !busy && !active && (sum?.in_flight ?? 0) === 0

  const openConfirm = () => { key.current = crypto.randomUUID(); setMsg(null); setConfirm(true) }
  const send = async () => {
    setBusy(true); setMsg(null)
    const { data, error } = await supabase.functions.invoke('smartpay-payout', { body: { action: 'send', amount: a, phone, key: key.current } })
    setBusy(false); setConfirm(false)
    if (error) { setMsg({ ok: false, text: 'Could not reach the server. Check the list below before trying again.' }) }
    else if (data?.ok) { setMsg({ ok: true, text: `${kes(data.amount)} is on its way to ${phone}. The status below updates by itself.` }); setAmount('') }
    else setMsg({ ok: false, text: data?.error ?? 'The withdrawal did not go through.' })
    await load()
  }
  const settle = async (r: Row, outcome: 'failed' | 'completed') => {
    const q = outcome === 'failed' ? 'Confirm: you checked Smartpay and NO money left for this withdrawal? Its amount will count as available again.' : 'Confirm: you checked Smartpay and the money WAS sent?'
    if (!window.confirm(q)) return
    const { error } = await supabase.rpc('withdraw_resolve', { p_id: r.id, p_outcome: outcome })
    if (error) setMsg({ ok: false, text: error.message })
    await load()
  }

  if (allowed === null) return <div className="flex items-center gap-2 text-sm text-white/60"><Loader2 size={16} className="animate-spin" /> Loading…</div>
  if (!allowed) return <div className="card text-sm text-white/70">This page is for the super admin only.</div>

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <div>
        <h1 className="flex items-center gap-2 text-xl font-bold"><Banknote size={20} className="text-emerald-400" /> Withdraw earnings</h1>
        <p className="mt-1 flex items-center gap-1.5 text-sm text-white/60"><ShieldCheck size={14} /> Super admin only. Every withdrawal is recorded in the audit log.</p>
      </div>

      {cfg && !cfg.configured && (
        <div className="card flex gap-3 border-amber-500/40 text-sm text-amber-300" role="alert">
          <AlertTriangle size={18} className="mt-0.5 shrink-0" />
          <div>
            <p className="font-semibold">Withdrawals are not switched on yet.</p>
            <p className="mt-1 text-amber-300/80">Smartpay payouts need your Smartpay login. In Supabase, open Edge Functions, then Secrets, and add <b>SMARTPAY_B2C_USERNAME</b> (the email or phone you log in to Smartpay with) and <b>SMARTPAY_B2C_PASSWORD</b>. Type them there yourself; never send them in chat.</p>
          </div>
        </div>
      )}

      <div className="grid grid-cols-2 gap-3">
        <div className="card"><p className="text-[11px] uppercase tracking-wide text-white/50">Available to withdraw</p><p className="mt-1 text-2xl font-bold text-emerald-400">{sum ? kes(sum.available) : '…'}</p></div>
        <div className="card"><p className="text-[11px] uppercase tracking-wide text-white/50">Total earned</p><p className="mt-1 text-2xl font-bold">{sum ? kes(sum.earned) : '…'}</p></div>
        <div className="card"><p className="text-[11px] uppercase tracking-wide text-white/50">Withdrawn, with fees</p><p className="mt-1 text-lg font-semibold">{sum ? kes(sum.withdrawn) : '…'}</p></div>
        <div className="card"><p className="text-[11px] uppercase tracking-wide text-white/50">Left for today</p><p className="mt-1 text-lg font-semibold">{sum ? kes(Math.max(0, Math.min(sum.daily_limit - sum.daily_used, sum.max))) : '…'}</p></div>
      </div>
      <p className="text-xs text-white/45">Earned is the total of confirmed member payments recorded by OddsBora. The money itself sits in your Smartpay wallet.</p>

      <div className="card space-y-3">
        <div>
          <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-white/50">Send to</p>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <button type="button" aria-pressed="true" className="rounded-lg border border-signal-green bg-signal-green/10 px-3 py-2 text-sm font-semibold text-emerald-400">M-Pesa</button>
            {['Bank account', 'Airtel Money', 'Till / Paybill'].map((n) => (
              <button key={n} type="button" disabled title="Smartpay payouts only support M-Pesa phone numbers" className="flex items-center justify-center gap-1 rounded-lg border border-white/10 px-3 py-2 text-sm text-white/35"><Lock size={11} /> {n}</button>
            ))}
          </div>
          <p className="mt-2 text-xs text-white/45">Smartpay can only pay out to M-Pesa phone numbers. The others stay locked until a payout provider that supports them is added.</p>
        </div>

        <label className="block text-xs text-white/60">M-Pesa number
          <input value={phone} onChange={(e) => setPhone(e.target.value)} inputMode="tel" placeholder="0712 345 678" className={inp + ' mt-1'} />
        </label>
        <label className="block text-xs text-white/60">Amount (KSh, minimum {sum?.min ?? 10})
          <input value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^\d]/g, ''))} inputMode="numeric" placeholder="e.g. 10" className={inp + ' mt-1'} />
        </label>
        {sum && sum.available > 0 && (
          <button type="button" className="text-xs font-semibold text-emerald-400 hover:underline" onClick={() => { let x = Math.min(sum.available, sum.max); while (x > 0 && x + feeFor(x) > sum.available) x--; setAmount(String(Math.max(0, x))) }}>Use the most I can withdraw</button>
        )}
        {valid && (
          <p className="text-sm text-white/70">Fee {kes(fee)}. Total taken from your wallet: <b>{kes(a + fee)}</b>.{tooMuch && <span className="ml-1 text-red-400">That is more than the {kes(sum?.available ?? 0)} available.</span>}</p>
        )}
        {amount && !valid && <p className="text-sm text-red-400">The smallest withdrawal is {kes(sum?.min ?? 10)}.</p>}
        {phone && !phoneOk && <p className="text-sm text-red-400">Enter a valid Safaricom M-Pesa number.</p>}
        {msg && <p role="status" className={`text-sm ${msg.ok ? 'text-emerald-400' : 'text-red-400'}`}>{msg.text}</p>}
        <button onClick={openConfirm} disabled={!canSend} className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-signal-green px-4 py-3 text-sm font-bold text-navy-950 disabled:opacity-40">
          <Banknote size={16} /> Withdraw
        </button>
        {(active || (sum?.in_flight ?? 0) > 0) && <p className="text-xs text-white/50">One withdrawal at a time. The next one opens when this one has finished or been settled.</p>}
      </div>

      <div className="card">
        <div className="mb-2 flex items-center justify-between">
          <p className="text-sm font-semibold">Recent withdrawals</p>
          <button onClick={() => void load()} className="inline-flex items-center gap-1 text-xs text-white/55 hover:text-white"><RefreshCw size={12} /> Refresh</button>
        </div>
        {rows.length === 0 ? <p className="py-3 text-sm text-white/50">No withdrawals yet.</p> : (
          <ul className="divide-y divide-white/10">
            {rows.map((r) => {
              const b = BADGE[r.status] ?? { t: r.status, c: 'bg-white/10 text-white/60' }
              return (
                <li key={r.id} className="py-3">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-semibold">{kes(r.amount)} <span className="font-normal text-white/50">to {mask(r.phone)}</span></p>
                    <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${b.c}`}>{b.t}</span>
                  </div>
                  <p className="mt-0.5 text-xs text-white/50">{when(r.created_at)} · fee {kes(r.fee)}{r.transaction_id ? ` · M-Pesa ${r.transaction_id}` : ''}</p>
                  {r.status === 'unknown' && (
                    <div className="mt-2 rounded-lg border border-amber-500/30 p-2.5 text-xs text-amber-300">
                      <p>We did not get a clear answer from Smartpay. Open your Smartpay dashboard and look for this payout, then tell us what you see:</p>
                      <div className="mt-2 flex flex-wrap gap-2">
                        <button onClick={() => settle(r, 'failed')} className="inline-flex items-center gap-1 rounded-md bg-white/10 px-2.5 py-1.5 font-semibold text-white"><X size={12} /> No money left</button>
                        <button onClick={() => settle(r, 'completed')} className="inline-flex items-center gap-1 rounded-md bg-white/10 px-2.5 py-1.5 font-semibold text-white"><CheckCircle2 size={12} /> Money was sent</button>
                      </div>
                    </div>
                  )}
                </li>
              )
            })}
          </ul>
        )}
      </div>

      {confirm && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-4 sm:items-center" role="dialog" aria-modal="true" aria-label="Confirm withdrawal">
          <div className="w-full max-w-sm rounded-2xl bg-white p-5 text-navy-950 shadow-xl">
            <h2 className="text-lg font-bold">Confirm withdrawal</h2>
            <p className="mt-2 text-sm">Send <b>{kes(a)}</b> by M-Pesa to <b>{phone}</b>?</p>
            <p className="mt-1 text-xs text-slate-500">A KSh {fee} fee is added, so {kes(a + fee)} leaves your Smartpay wallet. This cannot be undone.</p>
            <div className="mt-4 flex gap-2">
              <button onClick={() => setConfirm(false)} disabled={busy} className="flex-1 rounded-xl border border-black/15 py-2.5 text-sm font-semibold">Cancel</button>
              <button onClick={send} disabled={busy} className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-navy-950 py-2.5 text-sm font-bold text-white disabled:opacity-60">
                {busy && <Loader2 size={14} className="animate-spin" />} Send money
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
