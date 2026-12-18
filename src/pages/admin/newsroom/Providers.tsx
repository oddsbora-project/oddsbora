import { useCallback, useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { fmtDateTime } from '@/lib/news'
import { Notice, btnGhost, card } from './ui'

interface P {
  id: string; name: string; kind: 'llm' | 'search' | 'news' | 'football_data'; enabled: boolean; priority: number; secret_env: string; extra_env: string[]
  license_status: string; license_note: string | null; daily_limit: number | null; implemented: boolean; note: string | null
  health: { state: string; open_until: string | null; quota_exhausted_until: string | null; last_error: string | null; last_failure_at: string | null; last_success_at: string | null; consecutive_failures: number } | null
  calls_24h: number; ok_24h: number; errors_24h: number; tokens_24h: number; avg_ms_24h: number | null; key_present: boolean; unavailable_reason: string | null; used_day: number
}
const KIND: Record<string, string> = { llm: 'AI writing and checking', search: 'Web research', news: 'News discovery', football_data: 'Football data' }
const LIC: Record<string, { t: string; c: string }> = {
  commercial_ok: { t: 'Commercial use OK', c: 'bg-emerald-50 text-emerald-700' }, check_terms: { t: 'Confirm terms', c: 'bg-amber-50 text-amber-700' },
  paid_required: { t: 'Paid plan needed', c: 'bg-orange-50 text-orange-700' }, not_allowed: { t: 'Not permitted', c: 'bg-red-50 text-red-700' },
}
function state(p: P): { t: string; c: string } {
  if (!p.implemented) return { t: 'No adapter yet', c: 'bg-slate-100 text-slate-500' }
  if (p.license_status === 'not_allowed') return { t: 'Blocked', c: 'bg-red-50 text-red-700' }
  if (!p.enabled) return { t: 'Disabled', c: 'bg-slate-100 text-slate-500' }
  if (!p.key_present) return { t: 'Secret not set', c: 'bg-amber-50 text-amber-700' }
  if (p.unavailable_reason) return { t: p.unavailable_reason.replace(/^./, (c) => c.toUpperCase()), c: 'bg-red-50 text-red-700' }
  return { t: 'Active', c: 'bg-emerald-50 text-emerald-700' }
}

export default function Providers() {
  const [list, setList] = useState<P[] | null>(null)
  const [msg, setMsg] = useState<{ k: 'ok' | 'error' | 'warn'; t: string } | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const load = useCallback(async () => {
    const { data, error } = await supabase.functions.invoke('news-engine', { body: { action: 'providers' } })
    if (error || !data?.ok) { setMsg({ k: 'error', t: data?.error || 'Could not load providers' }); return }
    setList(data.providers as P[])
  }, [])
  useEffect(() => { load(); const t = setInterval(load, 15000); return () => clearInterval(t) }, [load])

  async function toggle(p: P) {
    setBusy(p.id); setMsg(null)
    const { error } = await supabase.rpc('admin_ai_provider_set', { p_id: p.id, p_enabled: !p.enabled, p_priority: null })
    setBusy(null); if (error) setMsg({ k: 'error', t: error.message }); else load()
  }
  async function test(p: P) {
    setBusy(p.id); setMsg(null)
    const { data, error } = await supabase.functions.invoke('news-engine', { body: { action: 'test_provider', provider: p.id } })
    setBusy(null)
    setMsg(error || !data?.ok ? { k: 'error', t: 'Test could not run' } : { k: data.ok && data.message === 'Working' ? 'ok' : 'warn', t: `${p.name}: ${data.message}${data.ms ? ` (${data.ms} ms)` : ''}` }); load()
  }
  async function reset(p: P) {
    setBusy(p.id); await supabase.rpc('admin_ai_provider_reset', { p_id: p.id }); setBusy(null); load()
  }

  if (!list) return <p className="text-sm text-slate-500">{msg?.t ?? 'Loading…'}</p>
  const active = list.filter((p) => state(p).t === 'Active').length
  const down = list.filter((p) => p.enabled && p.key_present && p.unavailable_reason && !['disabled'].includes(p.unavailable_reason))
  const warn = list.filter((p) => p.daily_limit && p.used_day >= p.daily_limit * 0.8)
  const missing = list.filter((p) => p.enabled && p.implemented && p.license_status !== 'not_allowed' && !p.key_present)
  const fails = list.filter((p) => p.health?.last_error && p.health.last_failure_at && Date.now() - +new Date(p.health.last_failure_at) < 24 * 3600_000)

  return (
    <div className="space-y-4">
      {msg && <Notice kind={msg.k}>{msg.t}</Notice>}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <div className={card}><p className="text-[11px] font-semibold uppercase text-slate-400">Connected</p><p className="mt-1 text-2xl font-extrabold text-slate-800">{list.filter((p) => p.key_present).length}</p></div>
        <div className={card}><p className="text-[11px] font-semibold uppercase text-slate-400">Active now</p><p className="mt-1 text-2xl font-extrabold text-emerald-600">{active}</p></div>
        <div className={card}><p className="text-[11px] font-semibold uppercase text-slate-400">Unavailable</p><p className={`mt-1 text-2xl font-extrabold ${down.length ? 'text-red-600' : 'text-slate-800'}`}>{down.length}</p></div>
        <div className={card}><p className="text-[11px] font-semibold uppercase text-slate-400">Calls in 24 h</p><p className="mt-1 text-2xl font-extrabold text-slate-800">{list.reduce((a, p) => a + p.calls_24h, 0)}</p></div>
      </div>
      {warn.length > 0 && <Notice kind="warn">Quota warning: {warn.map((p) => `${p.name} has used ${p.used_day} of ${p.daily_limit} requests today`).join('. ')}.</Notice>}
      {missing.length > 0 && <Notice kind="warn">Not connected yet. Add these secrets in Supabase to activate: {missing.map((p) => [p.secret_env, ...p.extra_env].join(' + ')).join(', ')}.</Notice>}

      {(['llm', 'search', 'news', 'football_data'] as const).map((k) => (
        <section key={k} className="space-y-2">
          <h3 className="text-sm font-bold text-slate-800">{KIND[k]}</h3>
          {list.filter((p) => p.kind === k).map((p) => {
            const s = state(p); const l = LIC[p.license_status]
            return (
              <div key={p.id} className={`${card} space-y-2`}>
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-sm font-bold text-slate-800">{p.name}</p>
                  <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${s.c}`}>{s.t}</span>
                  <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${l.c}`}>{l.t}</span>
                  <span className="ml-auto text-[11px] text-slate-400">Priority {p.priority}</span>
                </div>
                {p.note && <p className="text-xs text-slate-500">{p.note}</p>}
                {p.license_note && <p className="text-[11px] text-slate-400">{p.license_note}</p>}
                <p className="text-[11px] text-slate-500">Secret name: <code className="rounded bg-slate-100 px-1.5 py-0.5">{[p.secret_env, ...p.extra_env].join(' + ')}</code> · {p.key_present ? <b className="text-emerald-700">found</b> : <b className="text-amber-700">not set</b>}</p>
                <p className="text-[11px] text-slate-500">24 h: {p.calls_24h} calls · {p.errors_24h} failed{p.avg_ms_24h ? ` · ${p.avg_ms_24h} ms avg` : ''}{p.tokens_24h ? ` · ${p.tokens_24h.toLocaleString()} tokens` : ''}{p.daily_limit ? ` · limit ${p.daily_limit}/day` : ''}</p>
                {p.health?.last_error && <p className="text-[11px] text-red-600">Last error{p.health.last_failure_at ? ` (${fmtDateTime(p.health.last_failure_at)})` : ''}: {p.health.last_error}</p>}
                {p.health?.quota_exhausted_until && +new Date(p.health.quota_exhausted_until) > Date.now() && <p className="text-[11px] text-amber-700">Quota used. Next check {fmtDateTime(p.health.quota_exhausted_until)}.</p>}
                <div className="flex flex-wrap gap-2">
                  <button disabled={busy === p.id || p.license_status === 'not_allowed' || !p.implemented} className={btnGhost} onClick={() => toggle(p)}>{p.enabled ? 'Disable' : 'Enable'}</button>
                  <button disabled={busy === p.id || !p.implemented || !p.key_present} className={btnGhost} onClick={() => test(p)}>Test</button>
                  {p.health && (p.health.open_until || p.health.quota_exhausted_until || p.health.consecutive_failures > 0) && <button disabled={busy === p.id} className={btnGhost} onClick={() => reset(p)}>Clear cooldown</button>}
                </div>
              </div>
            )
          })}
        </section>
      ))}

      {fails.length > 0 && (
        <section className={card}><h3 className="mb-2 text-sm font-bold text-slate-800">Recent API failures</h3>
          {fails.map((p) => <p key={p.id} className="border-t border-slate-100 py-1.5 text-xs text-slate-600"><b>{p.name}</b> · {fmtDateTime(p.health!.last_failure_at)} · {p.health!.last_error}</p>)}</section>
      )}
      <p className="text-[11px] text-slate-400">Secrets are stored only in Supabase Edge Function secrets. They are never saved in the database, shown here, or sent to the browser. Licence labels are a starting point. Confirm each provider&apos;s terms before relying on it for production.</p>
    </div>
  )
}
