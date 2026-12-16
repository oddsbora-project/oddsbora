import { Link } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'
import { fmtEAT, timeLeft, useMySubscription } from '@/lib/subscription'

export default function SubscriptionStatus() {
  const { sub, loading } = useMySubscription()
  if (loading) return <div className="mt-3 h-24 animate-pulse rounded-xl bg-black/5" />
  if (!sub) return <p className="mt-3 text-sm text-slate-500">Subscription details are unavailable right now.</p>
  const paid = sub.status === 'active'
  const pct = sub.daily_limit ? Math.min(100, (sub.used_today / sub.daily_limit) * 100) : 0
  return (
    <div className="mt-3">
      <div className="flex items-center justify-between gap-2">
        <span className={`rounded-full px-3 py-1 text-xs font-bold uppercase tracking-wide ${paid ? 'bg-signal-green text-navy-950' : sub.status === 'admin' ? 'bg-violet-100 text-violet-700' : 'bg-slate-100 text-slate-600'}`}>
          {sub.status === 'admin' ? 'Admin · unlimited' : sub.plan_name}
        </span>
        <span className="text-xs font-semibold text-slate-500">{paid ? 'Active' : sub.status === 'admin' ? 'Staff access' : 'Free plan'}</span>
      </div>
      {sub.tagline && sub.status !== 'admin' && <p className="mt-2 text-sm text-slate-600">{sub.tagline}</p>}

      {paid && (
        <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
          <div className="rounded-xl bg-slate-50 p-2.5"><p className="text-slate-400">Activated</p><p className="mt-0.5 font-semibold text-navy-950">{fmtEAT(sub.starts_at)}</p></div>
          <div className="rounded-xl bg-slate-50 p-2.5"><p className="text-slate-400">Expires</p><p className="mt-0.5 font-semibold text-navy-950">{fmtEAT(sub.expires_at)}</p></div>
          <div className="col-span-2 rounded-xl bg-navy-950 p-3 text-white">
            <p className="text-white/50">Time remaining</p>
            <p className="font-display text-2xl font-bold text-signal-green">{timeLeft(sub.expires_at)}</p>
          </div>
        </div>
      )}

      {!sub.unlimited && sub.daily_limit != null && (
        <div className="mt-3">
          <div className="flex items-end justify-between text-xs text-slate-500">
            <span>Today's analyses (resets at midnight EAT)</span>
            <span className="font-semibold text-navy-950">{sub.used_today} of {sub.daily_limit} used · {sub.remaining_today} left</span>
          </div>
          <div className="mt-1.5 h-2.5 overflow-hidden rounded-full bg-black/5"><div className="h-full rounded-full bg-gradient-to-r from-signal-green to-sky-400 transition-all duration-700" style={{ width: `${pct}%` }} /></div>
          {!paid && <p className="mt-2 text-[11px] text-slate-400">Opening the same analysis again never uses another one.</p>}
        </div>
      )}

      {sub.status !== 'admin' && sub.plan !== 'mzito' && (
        <Link to="/subscription" className="mt-3 flex items-center justify-center gap-1.5 rounded-xl bg-navy-950 py-2.5 text-sm font-semibold text-white">
          {paid ? 'Upgrade to MZITO' : 'See SHIKA and MZITO'} <ArrowRight size={14} />
        </Link>
      )}
      {sub.status === 'active' && sub.plan === 'mzito' && <Link to="/subscription" className="mt-3 block rounded-xl bg-signal-green py-2.5 text-center text-sm font-semibold text-navy-950">Renew MZITO</Link>}
      {paid && sub.plan === 'shika' && <p className="mt-2 text-center text-[11px] text-slate-400">When it expires you return to RADA automatically.</p>}
    </div>
  )
}
