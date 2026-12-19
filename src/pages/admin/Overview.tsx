import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '@/lib/supabase'
import { Radar, Send, Hourglass, ListChecks, Activity, Flag, ArrowRight, Users, TrendingUp, Banknote } from 'lucide-react'

interface Status { providers: { provider: string; status: string; last_success_at: string | null }[]; counts: { published: number; awaiting_approval: number; processing: number; failed: number } }
interface Usage { model_calls_24h: number; model_limit: number; errors_24h: number; rate_limited_24h: number }
interface Heartbeat { at: string; sync?: { live: number; settled: number; checked: number }; job?: { status: string } }
interface Audit { id: string; action: string; created_at: string }

const ago = (iso: string | null | undefined) => {
  if (!iso) return 'never'
  const s = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 1000))
  if (s < 60) return `${s}s ago`
  if (s < 3600) return `${Math.floor(s / 60)} min ago`
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`
  return `${Math.floor(s / 86400)} d ago`
}
const NAMES: Record<string, string> = { gemini: 'AI model', sports_data: 'football-data.org', search_grounding: 'News feeds' }

function useCount(target: number | null, ms = 800) {
  const [v, setV] = useState(0)
  useEffect(() => {
    if (target == null) return
    let raf = 0; const t0 = performance.now()
    const tick = (n: number) => { const t = Math.min(1, (n - t0) / ms); setV(target * (1 - Math.pow(1 - t, 3))); if (t < 1) raf = requestAnimationFrame(tick) }
    raf = requestAnimationFrame(tick); return () => cancelAnimationFrame(raf)
  }, [target, ms])
  return Math.round(v)
}

function Stat({ icon, label, value, tone, to, pulse }: { icon: React.ReactNode; label: string; value: number | null; tone: string; to?: string; pulse?: boolean }) {
  const n = useCount(value)
  const body = (
    <div className="group relative overflow-hidden rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-md">
      <div className={`mb-3 flex h-9 w-9 items-center justify-center rounded-xl ${tone}`}>{icon}</div>
      <p className="font-display text-3xl font-bold tabular-nums text-slate-900">{value == null ? '—' : n}</p>
      <p className="mt-0.5 text-xs font-medium text-slate-500">{label}</p>
      {pulse && value != null && value > 0 && <span className="absolute right-3 top-3 flex h-2.5 w-2.5"><span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" /><span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-emerald-500" /></span>}
    </div>
  )
  return to ? <Link to={to}>{body}</Link> : body
}

export default function AdminOverview() {
  const [isSuper, setIsSuper] = useState(false)
  useEffect(() => { supabase.rpc('is_super_admin').then(({ data }) => setIsSuper(data === true)) }, [])   // only shows the button; the server enforces access
  const [status, setStatus] = useState<Status | null>(null)
  const [usage, setUsage] = useState<Usage | null>(null)
  const [beat, setBeat] = useState<Heartbeat | null>(null)
  const [audit, setAudit] = useState<Audit[]>([])
  const [live, setLive] = useState<number | null>(null)
  const [pending, setPending] = useState<number | null>(null)
  const [users, setUsers] = useState<number | null>(null)
  const [perf, setPerf] = useState<{ settled: number; won: number } | null>(null)
  const [, tick] = useState(0)

  const load = useCallback(async () => {
    const [s, u, b, a, l, p, us, pf] = await Promise.all([
      supabase.rpc('admin_engine_status'),
      supabase.rpc('admin_engine_usage'),
      supabase.from('app_settings').select('value').eq('key', 'scheduler_last_run').maybeSingle(),
      supabase.from('audit_logs').select('id, action, created_at').order('created_at', { ascending: false }).limit(8),
      supabase.from('matches').select('id', { count: 'exact', head: true }).eq('status', 'LIVE'),
      supabase.from('predictions').select('id', { count: 'exact', head: true }).eq('settlement_result', 'PENDING').not('report_id', 'is', null),
      supabase.from('profiles').select('id', { count: 'exact', head: true }),
      supabase.rpc('performance_centre'),
    ])
    if (s.data) setStatus(s.data as Status)
    if (u.data) setUsage(u.data as Usage)
    setBeat((b.data?.value as Heartbeat) ?? null)
    setAudit((a.data as Audit[]) ?? [])
    setLive(l.count ?? 0); setPending(p.count ?? 0); setUsers(us.count ?? 0)
    if (pf.data) setPerf(pf.data as { settled: number; won: number })
  }, [])

  useEffect(() => { load(); const id = setInterval(load, 15_000); const t = setInterval(() => tick((x) => x + 1), 1000); return () => { clearInterval(id); clearInterval(t) } }, [load])

  const beatAge = beat ? (Date.now() - new Date(beat.at).getTime()) / 1000 : null
  const healthy = beatAge != null && beatAge < 180
  const hit = perf && perf.settled > 0 ? Math.round((perf.won / perf.settled) * 100) : null

  return (
    <>
      <style>{`@keyframes ov-sweep { 0% { transform: translateX(-100%); } 100% { transform: translateX(400%); } }`}</style>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900">Overview</h1>
          <p className="text-sm text-slate-500">Everything that is happening on the platform, live.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {isSuper && <Link to="/admin/withdrawals" className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-[#fff] shadow-sm transition hover:bg-emerald-700"><Banknote size={15} className="keep" /> <span className="text-[#fff]">Withdraw</span></Link>}
          <Link to="/admin/desk" className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-[#fff] shadow-sm transition hover:bg-slate-800"><Radar size={15} className="keep text-emerald-400" /> <span className="text-[#fff]">Open Analysis Desk</span> <ArrowRight size={14} /></Link>
        </div>
      </div>

      <div className="relative overflow-hidden rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="pointer-events-none absolute inset-x-0 top-0 h-0.5 overflow-hidden"><div className={`h-0.5 w-1/4 ${healthy ? 'bg-emerald-500' : 'bg-amber-400'}`} style={{ animation: 'ov-sweep 3s linear infinite' }} /></div>
        <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
          <div className="flex items-center gap-3">
            <span className="relative flex h-3 w-3"><span className={`absolute inline-flex h-full w-full rounded-full opacity-75 ${healthy ? 'animate-ping bg-emerald-400' : 'bg-amber-300'}`} /><span className={`relative inline-flex h-3 w-3 rounded-full ${healthy ? 'bg-emerald-500' : 'bg-amber-500'}`} /></span>
            <div>
              <p className="text-sm font-semibold text-slate-900">{healthy ? 'Auto-runner is working' : 'Auto-runner has not reported recently'}</p>
              <p className="text-xs text-slate-500">Last tick {ago(beat?.at)} · runs every minute</p>
            </div>
          </div>
          {beat?.sync && <p className="text-xs text-slate-500">Last sync: {beat.sync.checked} checked · <b className="text-slate-700">{beat.sync.live}</b> live · {beat.sync.settled} settled</p>}
          <div className="ml-auto flex flex-wrap gap-2">
            {(status?.providers ?? []).map((p) => {
              const ok = p.status === 'operational' || p.status === 'ok'
              return <span key={p.provider} className={`rounded-full px-3 py-1 text-xs font-semibold ${ok ? 'bg-emerald-50 text-emerald-700' : p.status === 'unconfigured' ? 'bg-slate-100 text-slate-500' : 'bg-amber-50 text-amber-700'}`}>{NAMES[p.provider] ?? p.provider}: {p.status}</span>
            })}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat to="/admin/desk" icon={<Send size={17} className="text-emerald-600" />} tone="bg-emerald-50" label="Published on site" value={status?.counts.published ?? null} />
        <Stat to="/admin/desk" icon={<Hourglass size={17} className="text-amber-600" />} tone="bg-amber-50" label="Awaiting review" value={status?.counts.awaiting_approval ?? null} />
        <Stat to="/admin/results" icon={<Activity size={17} className="text-red-500" />} tone="bg-red-50" label="Matches live now" value={live} pulse />
        <Stat to="/admin/results" icon={<ListChecks size={17} className="text-sky-600" />} tone="bg-sky-50" label="Picks awaiting result" value={pending} />
        <Stat icon={<Flag size={17} className="text-violet-600" />} tone="bg-violet-50" label="Analyses running" value={status?.counts.processing ?? null} pulse />
        <Stat icon={<TrendingUp size={17} className="text-emerald-600" />} tone="bg-emerald-50" label="Hit rate (%)" value={hit} />
        <Stat to="/admin/users" icon={<Users size={17} className="text-slate-600" />} tone="bg-slate-100" label="Accounts" value={users} />
        <Stat icon={<Activity size={17} className="text-amber-600" />} tone="bg-amber-50" label="Errors in 24h" value={usage?.errors_24h ?? null} />
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <p className="mb-3 text-sm font-semibold text-slate-900">AI model usage today</p>
          {usage ? (
            <>
              <div className="h-2.5 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-sky-500 transition-all duration-1000" style={{ width: `${Math.min(100, (usage.model_calls_24h / Math.max(1, usage.model_limit)) * 100)}%` }} /></div>
              <p className="mt-2 text-xs text-slate-500"><b className="text-slate-800">{usage.model_calls_24h}</b> of {usage.model_limit} model calls in the last 24 hours · {usage.rate_limited_24h} rate-limited</p>
            </>
          ) : <div className="h-6 animate-pulse rounded bg-slate-100" />}
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <p className="mb-3 text-sm font-semibold text-slate-900">Recent activity</p>
          <ul className="space-y-2">
            {audit.length === 0 && <li className="text-xs text-slate-400">Nothing yet.</li>}
            {audit.map((a) => (
              <li key={a.id} className="flex items-center justify-between gap-3 text-xs"><span className="truncate font-medium text-slate-700">{a.action.replace(/_/g, ' ')}</span><span className="shrink-0 text-slate-400">{ago(a.created_at)}</span></li>
            ))}
          </ul>
          <Link to="/admin/audit" className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-emerald-600 hover:underline">All audit logs <ArrowRight size={12} /></Link>
        </div>
      </div>
    </>
  )
}
