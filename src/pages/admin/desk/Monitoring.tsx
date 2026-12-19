import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { Activity } from 'lucide-react'
import { hd, panel } from './ui'

interface Mon {
  providers: { provider: string; calls: number; ok: number; errors: number; rate_limited: number; last_ok: string | null; last_error: string | null }[]
  jobs: { queued: number; processing: number; waiting_quota: number; failed_24h: number; completed_24h: number; last_failure: string | null }
  cooldown: { until?: string | null; reason?: string; wait_seconds?: number }
  status: { provider: string; status: string; last_error: string | null; last_success_at: string | null }[]
  settings: Record<string, unknown>
}
const NAMES: [string, string, string][] = [['sports_data', 'Football-data.org', 'sports_data'], ['football_api', 'Football API', 'football_api'], ['gemini', 'Gemini', 'gemini']]
const ago = (iso: string | null) => { if (!iso) return 'never'; const m = Math.round((Date.now() - new Date(iso).getTime()) / 60000); return m < 1 ? 'just now' : m < 90 ? `${m} min ago` : `${Math.round(m / 60)} h ago` }

/** "Connected" and "returning usable data" are shown separately: a key can be accepted while every request still fails. */
export default function Monitoring({ tick }: { tick: number }) {
  const [m, setM] = useState<Mon | null>(null)
  const [err, setErr] = useState<string | null>(null)
  useEffect(() => { supabase.rpc('admin_monitoring').then(({ data, error }) => { if (error) setErr(error.message); else setM(data as Mon) }) }, [tick])
  if (err) return <p className="text-xs text-red-600">{err}</p>
  if (!m) return null
  const paused = m.cooldown?.until && new Date(m.cooldown.until).getTime() > Date.now()
  const conc = Number(m.settings.analysis_concurrency ?? 5)
  return (
    <section className={panel}>
      <div className="mb-3 flex items-center gap-2"><Activity size={14} className="text-slate-400" /><p className={hd}>Monitoring (last 24 hours)</p></div>
      <div className="grid gap-2 md:grid-cols-3">
        {NAMES.map(([key, label]) => {
          const p = m.providers.find((x) => x.provider === key); const st = m.status.find((x) => x.provider === key)
          const online = st?.status === 'operational'; const usable = !!p && p.ok > 0 && (!st?.last_error_at || p.last_ok != null)
          return (
            <div key={key} className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs">
              <p className="font-semibold text-slate-800">{label}</p>
              <p className="mt-0.5 flex flex-wrap gap-1.5">
                <span className={`rounded-full px-1.5 py-0.5 font-semibold ${online ? 'bg-emerald-100 text-emerald-800' : st ? 'bg-amber-100 text-amber-800' : 'bg-slate-200 text-slate-600'}`}>{online ? 'connected' : st ? 'problem' : 'no calls yet'}</span>
                <span className={`rounded-full px-1.5 py-0.5 font-semibold ${usable ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-600'}`}>{usable ? 'returning data' : 'no usable data'}</span>
              </p>
              <p className="mt-1 text-slate-500">{p ? `${p.calls} calls · ${p.errors} errors · ${p.rate_limited} rate-limited` : 'No calls in 24 hours'} · last success {ago(p?.last_ok ?? st?.last_success_at ?? null)}</p>
              {st?.last_error && st.status !== 'operational' && <p className="mt-1 text-amber-800">{st.last_error}</p>}
            </div>
          )
        })}
      </div>
      <div className="mt-2 grid grid-cols-2 gap-2 text-center md:grid-cols-5">
        {[['Queued', m.jobs.queued], ['Processing', `${m.jobs.processing}/${conc}`], ['Waiting for quota', m.jobs.waiting_quota], ['Done (24h)', m.jobs.completed_24h], ['Failed (24h)', m.jobs.failed_24h]].map(([l, v]) => (
          <div key={l as string} className="rounded-xl bg-slate-50 py-2"><p className="text-[11px] text-slate-500">{l}</p><p className="font-display text-lg font-bold text-slate-900">{v}</p></div>
        ))}
      </div>
      {paused && <p className="mt-2 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800">Analysis is paused until {new Date(m.cooldown.until!).toLocaleTimeString('en-KE', { timeZone: 'Africa/Nairobi', hour: '2-digit', minute: '2-digit' })} because the model hit its rate limit. Queued jobs are kept and resume on their own. {m.cooldown.reason}</p>}
      {m.jobs.last_failure && m.jobs.failed_24h > 0 && <p className="mt-2 text-xs text-red-700">Last failure: {m.jobs.last_failure}</p>}
    </section>
  )
}
