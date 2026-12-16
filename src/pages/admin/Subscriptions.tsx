import { useCallback, useEffect, useState } from 'react'
import { RefreshCw, Search, ShieldOff, Gift } from 'lucide-react'
import { supabase } from '@/lib/supabase'
import { useLiveTick } from '@/lib/live'
import { fmtEAT } from '@/lib/subscription'

type Overview = { active_shika: number; active_mzito: number; revenue_total: number; revenue_today: number; revenue_30d: number; pending: number; failed: number; successful: number; total_users: number }
type Subscriber = { user_id: string; email: string; plan: string; status: string; starts_at: string; expires_at: string; source: string; membership_id: string; used_today: number }
type PayRow = { id: string; email: string | null; plan: string; amount: number; status: string; internal_reference: string; provider_reference: string | null; receipt_number: string | null; phone_masked: string | null; result_desc: string | null; created_at: string; verified_at: string | null }
type PlanRow = { slug: string; name: string; price_kes: number; duration_hours: number | null; daily_analysis_limit: number; is_active: boolean }

const TABS = [['overview', 'Overview'], ['subs', 'Subscribers'], ['pays', 'Payments'], ['plans', 'Plans'], ['grant', 'Grant / revoke']] as const
const STATUS: Record<string, string> = {
  successful: 'bg-green-500/15 text-green-600 border-green-500/30', active: 'bg-green-500/15 text-green-600 border-green-500/30',
  pending: 'bg-amber-500/15 text-amber-600 border-amber-500/30', initiated: 'bg-amber-500/15 text-amber-600 border-amber-500/30',
  failed: 'bg-red-500/15 text-red-600 border-red-500/30', cancelled: 'bg-slate-500/15 text-slate-500 border-slate-500/30',
  expired: 'bg-slate-500/15 text-slate-500 border-slate-500/30', mismatch: 'bg-red-500/15 text-red-600 border-red-500/30', revoked: 'bg-slate-500/15 text-slate-500 border-slate-500/30',
}
const chip = (s: string) => <span className={`rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase ${STATUS[s] ?? 'border-navy-700 text-white/60'}`}>{s}</span>
const kes = (n: number) => `KSh ${Number(n).toLocaleString('en-KE')}`
const inp = 'w-full rounded-lg border border-navy-700 bg-navy-950 px-3 py-2 text-sm text-white outline-none focus:border-signal-green'

export default function Subscriptions() {
  const [tab, setTab] = useState<(typeof TABS)[number][0]>('overview')
  const [ov, setOv] = useState<Overview | null>(null)
  const [subs, setSubs] = useState<Subscriber[] | null>(null)
  const [pays, setPays] = useState<PayRow[] | null>(null)
  const [plans, setPlans] = useState<PlanRow[]>([])
  const [q, setQ] = useState('')
  const [pf, setPf] = useState('')
  const [msg, setMsg] = useState<string | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const tick = useLiveTick(['memberships'])

  const load = useCallback(async () => {
    const [a, b, c, d] = await Promise.all([
      supabase.rpc('admin_subscription_overview'),
      supabase.rpc('admin_list_subscribers', { p_search: q || null, p_limit: 200 }),
      supabase.rpc('admin_list_payments', { p_status: pf || null, p_limit: 200 }),
      supabase.from('subscription_plans').select('slug, name, price_kes, duration_hours, daily_analysis_limit, is_active').order('display_order'),
    ])
    if (a.data) setOv(a.data as Overview)
    setSubs((b.data as Subscriber[]) ?? [])
    setPays((c.data as PayRow[]) ?? [])
    setPlans((d.data as PlanRow[]) ?? [])
  }, [q, pf])
  useEffect(() => { load() }, [load, tick])

  async function verify(ref: string) {
    setBusy(ref); setMsg(null)
    const { data, error } = await supabase.functions.invoke('smartpay-pay', { body: { action: 'reconcile', reference: ref } })
    setMsg(error || !data?.ok ? 'Could not verify with the payment provider.' : `Verified: status is now ${data.status}.`)
    setBusy(null); load()
  }
  async function revoke(userId: string, email: string) {
    const reason = window.prompt(`Revoke paid access for ${email}? Enter the reason (recorded in the audit log):`)
    if (!reason || reason.trim().length < 3) return
    const { error } = await supabase.rpc('admin_revoke_plan', { p_user: userId, p_reason: reason.trim() })
    setMsg(error ? error.message : 'Access revoked and logged.'); load()
  }

  const Card = ({ l, v, n }: { l: string; v: string; n?: string }) => (
    <div className="rounded-xl bg-navy-900 border border-navy-700 p-4"><p className="text-[11px] uppercase tracking-wide text-white/40">{l}</p><p className="mt-1 text-2xl font-bold text-white">{v}</p>{n && <p className="text-xs text-white/40">{n}</p>}</div>
  )

  return (
    <div className="max-w-5xl">
      <div className="flex items-center justify-between gap-2">
        <h1 className="text-xl font-bold text-white">Subscriptions</h1>
        <button onClick={load} className="flex items-center gap-1.5 rounded-lg border border-navy-700 px-3 py-1.5 text-xs text-white/70"><RefreshCw size={13} /> Refresh</button>
      </div>
      <p className="mb-3 mt-1 text-sm text-white/50">Plans, payments and access. Access is activated only by a confirmed M-Pesa payment or an admin grant, and every manual change is logged.</p>
      <div className="mb-4 flex flex-wrap gap-2">
        {TABS.map(([k, l]) => <button key={k} onClick={() => { setTab(k); setMsg(null) }} className={`rounded-full border px-4 py-2 text-sm font-semibold ${tab === k ? 'border-signal-green bg-signal-green text-navy-950' : 'border-navy-700 text-white/70'}`}>{l}</button>)}
      </div>
      {msg && <p className="mb-4 rounded-xl border border-navy-700 bg-navy-900 p-3 text-sm text-white/80">{msg}</p>}

      {tab === 'overview' && (ov ? (
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <Card l="Active SHIKA" v={String(ov.active_shika)} />
          <Card l="Active MZITO" v={String(ov.active_mzito)} />
          <Card l="Total users" v={String(ov.total_users)} />
          <Card l="Pending payments" v={String(ov.pending)} />
          <Card l="Revenue today" v={kes(ov.revenue_today)} />
          <Card l="Last 30 days" v={kes(ov.revenue_30d)} />
          <Card l="All time" v={kes(ov.revenue_total)} n={`${ov.successful} confirmed`} />
          <Card l="Failed / cancelled" v={String(ov.failed)} />
        </div>
      ) : <p className="text-sm text-white/40">Loading…</p>)}

      {tab === 'subs' && (
        <>
          <div className="relative mb-3"><Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-white/40" /><input className={inp + ' pl-9'} placeholder="Search by email" value={q} onChange={(e) => setQ(e.target.value)} /></div>
          <div className="space-y-2">
            {subs?.length === 0 && <p className="rounded-xl border border-navy-700 bg-navy-900 p-4 text-sm text-white/50">No paid subscribers yet.</p>}
            {subs?.map((s) => (
              <div key={s.membership_id} className="rounded-xl border border-navy-700 bg-navy-900 p-3 text-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-semibold text-white">{s.email}</p>
                  <span className="flex items-center gap-2"><span className="text-xs font-bold uppercase text-signal-green">{s.plan}</span>{chip(s.status === 'active' && new Date(s.expires_at) < new Date() ? 'expired' : s.status)}</span>
                </div>
                <p className="mt-1 text-xs text-white/45">{fmtEAT(s.starts_at)} → {fmtEAT(s.expires_at)} · via {s.source} · {s.used_today} used today</p>
                {s.status === 'active' && new Date(s.expires_at) > new Date() && <button onClick={() => revoke(s.user_id, s.email)} className="mt-2 flex items-center gap-1 text-xs font-semibold text-red-500"><ShieldOff size={12} /> Revoke</button>}
              </div>
            ))}
          </div>
        </>
      )}

      {tab === 'pays' && (
        <>
          <select className={inp + ' mb-3 max-w-xs'} value={pf} onChange={(e) => setPf(e.target.value)}>
            <option value="">All statuses</option>{['successful', 'pending', 'initiated', 'failed', 'cancelled', 'expired', 'mismatch'].map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
          <div className="space-y-2">
            {pays?.length === 0 && <p className="rounded-xl border border-navy-700 bg-navy-900 p-4 text-sm text-white/50">No payments yet.</p>}
            {pays?.map((p) => (
              <div key={p.id} className="rounded-xl border border-navy-700 bg-navy-900 p-3 text-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-semibold text-white">{kes(p.amount)} · <span className="uppercase text-signal-green">{p.plan}</span></p>{chip(p.status)}
                </div>
                <p className="mt-1 text-xs text-white/45">{p.email ?? 'deleted user'} · {p.phone_masked ?? ''} · {fmtEAT(p.created_at)}</p>
                <p className="mt-0.5 break-all font-mono text-[11px] text-white/35">{p.internal_reference}{p.receipt_number ? ` · receipt ${p.receipt_number}` : ''}</p>
                {['pending', 'initiated', 'expired', 'failed'].includes(p.status) && p.provider_reference && (
                  <button disabled={busy === p.internal_reference} onClick={() => verify(p.internal_reference)} className="mt-2 rounded-lg border border-navy-700 px-3 py-1 text-xs font-semibold text-white/80 disabled:opacity-50">{busy === p.internal_reference ? 'Checking…' : 'Verify with provider'}</button>
                )}
              </div>
            ))}
          </div>
        </>
      )}

      {tab === 'plans' && <PlanEditor plans={plans} onSaved={(m) => { setMsg(m); load() }} />}
      {tab === 'grant' && <GrantForm plans={plans} onDone={(m) => { setMsg(m); load() }} />}
    </div>
  )
}

function PlanEditor({ plans, onSaved }: { plans: PlanRow[]; onSaved: (m: string) => void }) {
  const [edit, setEdit] = useState<Record<string, PlanRow>>({})
  const row = (p: PlanRow) => edit[p.slug] ?? p
  const set = (p: PlanRow, patch: Partial<PlanRow>) => setEdit((e) => ({ ...e, [p.slug]: { ...row(p), ...patch } }))
  async function save(p: PlanRow) {
    const r = row(p)
    const { error } = await supabase.rpc('admin_update_plan', { p_slug: r.slug, p_price: r.price_kes, p_hours: r.duration_hours ?? 0, p_limit: r.daily_analysis_limit, p_active: r.is_active })
    onSaved(error ? error.message : `${r.name} updated. New payments use the new price; active subscriptions are not changed.`)
  }
  return (
    <div className="space-y-3">
      {plans.map((p) => { const r = row(p); return (
        <div key={p.slug} className="rounded-xl border border-navy-700 bg-navy-900 p-4">
          <p className="mb-3 font-bold text-white">{p.name}</p>
          <div className="grid grid-cols-3 gap-3 text-xs text-white/50">
            <label>Price (KSh)<input type="number" min={0} className={inp + ' mt-1'} value={r.price_kes} onChange={(e) => set(p, { price_kes: Number(e.target.value) })} disabled={p.slug === 'rada'} /></label>
            <label>Hours<input type="number" min={0} className={inp + ' mt-1'} value={r.duration_hours ?? 0} onChange={(e) => set(p, { duration_hours: Number(e.target.value) })} disabled={p.slug === 'rada'} /></label>
            <label>Per day<input type="number" min={0} className={inp + ' mt-1'} value={r.daily_analysis_limit} onChange={(e) => set(p, { daily_analysis_limit: Number(e.target.value) })} /></label>
          </div>
          <div className="mt-3 flex items-center justify-between">
            <label className="flex items-center gap-2 text-xs text-white/60"><input type="checkbox" checked={r.is_active} onChange={(e) => set(p, { is_active: e.target.checked })} disabled={p.slug === 'rada'} /> Offered for sale</label>
            <button onClick={() => save(p)} className="rounded-lg bg-signal-green px-4 py-1.5 text-sm font-semibold text-navy-950">Save</button>
          </div>
        </div>
      ) })}
    </div>
  )
}

function GrantForm({ plans, onDone }: { plans: PlanRow[]; onDone: (m: string) => void }) {
  const [email, setEmail] = useState('')
  const [found, setFound] = useState<{ user_id: string; email: string }[]>([])
  const [uid, setUid] = useState('')
  const [plan, setPlan] = useState('shika')
  const [hours, setHours] = useState('')
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState(false)
  async function find() { const { data } = await supabase.rpc('admin_find_user', { p_email: email }); setFound((data as { user_id: string; email: string }[]) ?? []); setUid('') }
  async function grant() {
    setBusy(true)
    const { error } = await supabase.rpc('admin_grant_plan', { p_user: uid, p_plan: plan, p_hours: hours ? Number(hours) : null, p_reason: reason.trim() })
    setBusy(false)
    if (error) { onDone(error.message); return }
    setReason(''); setHours(''); onDone('Plan granted and logged.')
  }
  return (
    <div className="space-y-3 rounded-xl border border-navy-700 bg-navy-900 p-4">
      <p className="flex items-center gap-1.5 font-bold text-white"><Gift size={15} className="text-signal-green" /> Grant access manually</p>
      <div className="flex gap-2"><input className={inp} placeholder="User email" value={email} onChange={(e) => setEmail(e.target.value)} /><button onClick={find} className="rounded-lg border border-navy-700 px-4 text-sm text-white/80">Find</button></div>
      {found.map((f) => <label key={f.user_id} className="flex items-center gap-2 text-sm text-white/80"><input type="radio" name="u" checked={uid === f.user_id} onChange={() => setUid(f.user_id)} />{f.email}</label>)}
      <div className="grid grid-cols-2 gap-3 text-xs text-white/50">
        <label>Plan<select className={inp + ' mt-1'} value={plan} onChange={(e) => setPlan(e.target.value)}>{plans.filter((p) => p.price_kes > 0).map((p) => <option key={p.slug} value={p.slug}>{p.name}</option>)}</select></label>
        <label>Hours (blank = plan default)<input type="number" min={1} className={inp + ' mt-1'} value={hours} onChange={(e) => setHours(e.target.value)} /></label>
      </div>
      <textarea className={inp} rows={2} placeholder="Reason (required, recorded in the audit log)" value={reason} onChange={(e) => setReason(e.target.value)} />
      <button disabled={!uid || reason.trim().length < 3 || busy} onClick={grant} className="rounded-lg bg-signal-green px-5 py-2 text-sm font-semibold text-navy-950 disabled:opacity-40">{busy ? 'Granting…' : 'Grant access'}</button>
      <p className="text-[11px] text-white/35">Granting replaces any active paid plan for that user. To remove access, use Revoke on the Subscribers tab.</p>
    </div>
  )
}
