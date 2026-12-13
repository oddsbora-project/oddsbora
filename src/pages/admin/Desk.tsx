import { useCallback, useEffect, useState, FormEvent } from 'react'
import { supabase } from '@/lib/supabase'
import { Loader2, Play, RefreshCw, X, Check, Send, EyeOff, RotateCcw, AlertTriangle, Plus, Download } from 'lucide-react'

// ── Types ───────────────────────────────────────────────────────────────
type MatchRef = { kickoff_at: string; home: { name: string }; away: { name: string }; league: { name: string } }
interface Job {
  id: string; status: string; stage: string | null; attempts: number; max_attempts: number
  last_error: string | null; created_at: string; is_reanalysis: boolean; match: MatchRef
}
interface Rep {
  id: string; match_id: string; version: number; is_current: boolean; review_status: string; review_flags: string[]
  visibility: 'UNPUBLISHED' | 'PUBLIC' | 'MEMBERS_ONLY'; published_at: string | null
  predicted_outcome: string; prob_home: number; prob_draw: number; prob_away: number
  featured_selection: string | null; featured_model_prob: number | null; featured_market_prob: number | null
  featured_odds: number | null; edge: number | null; confidence: string; risk: string
  summary: string; editorial_summary: string | null; rejected_reason: string | null; model_version: string
  match: MatchRef
}
interface Usage { model_calls_24h: number; research_calls_24h: number; rate_limited_24h: number; errors_24h: number; model_limit: number; search_limit: number }
interface Prov { provider: string; status: string; last_success_at: string | null; last_error: string | null }

const MATCH_SEL = 'match:matches!inner(kickoff_at, home:teams!matches_home_team_id_fkey(name), away:teams!matches_away_team_id_fkey(name), league:leagues(name))'
const fmt = (iso: string) => new Date(iso).toLocaleString('en-KE', { timeZone: 'Africa/Nairobi', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
const card = 'rounded-xl border border-navy-700 bg-navy-900 p-4'
const input = 'w-full rounded-lg bg-navy-950 border border-navy-700 px-3 py-2 text-sm text-white placeholder:text-white/30 focus:outline-none focus:border-signal-green'
const btn = 'inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold disabled:opacity-50'
const num = (v: string) => (v.trim() === '' ? null : Number(v))

// A Nairobi wall-clock time (from <input type="datetime-local">) as an absolute instant
const nairobiToIso = (local: string) => new Date(local + ':00+03:00').toISOString()

export default function Desk() {
  const [jobs, setJobs] = useState<Job[]>([])
  const [reports, setReports] = useState<Rep[]>([])
  const [usage, setUsage] = useState<Usage | null>(null)
  const [prov, setProv] = useState<Prov[]>([])
  const [busy, setBusy] = useState<string | null>(null)
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const [running, setRunning] = useState(false)

  const load = useCallback(async () => {
    const [j, r, u, p] = await Promise.all([
      supabase.from('analysis_jobs').select(`id, status, stage, attempts, max_attempts, last_error, created_at, is_reanalysis, ${MATCH_SEL}`).order('created_at', { ascending: false }).limit(30),
      supabase.from('analysis_reports').select(`id, match_id, version, is_current, review_status, review_flags, visibility, published_at, predicted_outcome, prob_home, prob_draw, prob_away, featured_selection, featured_model_prob, featured_market_prob, featured_odds, edge, confidence, risk, summary, editorial_summary, rejected_reason, model_version, ${MATCH_SEL}`).order('created_at', { ascending: false }).limit(40),
      supabase.rpc('admin_engine_usage'),
      supabase.from('engine_status').select('provider, status, last_success_at, last_error'),
    ])
    setJobs((j.data as unknown as Job[]) ?? [])
    setReports((r.data as unknown as Rep[]) ?? [])
    setUsage((u.data as Usage) ?? null)
    setProv((p.data as Prov[]) ?? [])
  }, [])

  useEffect(() => { load() }, [load])

  const say = (ok: boolean, text: string) => setMsg({ ok, text })

  async function engine(action: string, job_id?: string, extra: Record<string, unknown> = {}) {
    const { data, error } = await supabase.functions.invoke('analysis-engine', { body: { action, job_id, ...extra } })
    if (error) {
      let detail = error.message
      try { const b = await (error as unknown as { context: Response }).context.json(); if (b?.error) detail = b.error } catch { /* keep default */ }
      throw new Error(detail)
    }
    return data as Record<string, unknown>
  }

  // Works through the queue one job at a time (each call is one job, so a long queue never times out)
  async function runQueue() {
    setRunning(true); setMsg(null)
    let failed = false
    try {
      for (let i = 0; i < 10; i++) {
        const res = await engine('run')
        if (res.idle) break
        if (res.status === 'failed' || res.status === 'retry_queued') { failed = true; say(false, String(res.error ?? 'A job failed')) }
        await load()
      }
      if (!failed) say(true, 'Queue processed.')
    } catch (e) { say(false, (e as Error).message) }
    setRunning(false); load()
  }

  async function rpc(label: string, fn: string, args: Record<string, unknown>) {
    setBusy(label); setMsg(null)
    const { error } = await supabase.rpc(fn, args)
    setBusy(null)
    if (error) say(false, error.message); else { say(true, 'Done.'); load() }
    return !error
  }

  const queued = jobs.filter((j) => j.status === 'pending' || j.status === 'processing').length
  const review = reports.filter((r) => !r.published_at && r.is_current && (r.review_status === 'completed' || r.review_status === 'review_required' || r.review_status === 'approved'))
  const live = reports.filter((r) => r.published_at && r.is_current)

  return (
    <div className="max-w-5xl mx-auto space-y-6 text-white">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-bold">Analysis Desk</h1>
        <button onClick={load} className={`${btn} bg-navy-900 border border-navy-700`}><RefreshCw size={13} /> Refresh</button>
      </div>

      {msg && (
        <div className={`rounded-lg px-3 py-2 text-sm ${msg.ok ? 'bg-signal-green/10 text-signal-green' : 'bg-red-500/10 text-red-300'}`}>{msg.text}</div>
      )}

      {/* Engine health */}
      <div className={card}>
        <p className="text-xs font-mono uppercase tracking-wide text-white/50 mb-3">Engine</p>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-sm">
          <Tile label="Model calls (24h)" value={usage ? `${usage.model_calls_24h} / ${usage.model_limit}` : '—'} />
          <Tile label="Research calls (24h)" value={usage ? `${usage.research_calls_24h} / ${usage.search_limit}` : '—'} />
          <Tile label="Rate-limited (24h)" value={usage ? String(usage.rate_limited_24h) : '—'} />
          <Tile label="Errors (24h)" value={usage ? String(usage.errors_24h) : '—'} />
        </div>
        <div className="flex flex-wrap gap-2 mt-3">
          {prov.map((p) => (
            <span key={p.provider} title={p.last_error ?? ''} className={`text-xs px-2.5 py-1 rounded-full ${p.status === 'operational' ? 'bg-signal-green/15 text-signal-green' : p.status === 'degraded' ? 'bg-signal-yellow/15 text-signal-yellow' : 'bg-white/10 text-white/60'}`}>
              {p.provider === 'search_grounding' ? 'Web research' : 'AI model'}: {p.status}
            </span>
          ))}
        </div>
        {prov.find((p) => p.provider === 'search_grounding')?.status === 'degraded' && (
          <p className="text-xs text-signal-yellow mt-2">Web research is failing, so reports are produced without live research and flagged. Check billing on the Google AI project.</p>
        )}
      </div>

      <ProviderFixtures engine={engine} onDone={(m, ok) => { say(ok, m); load() }} onQueued={runQueue} />

      <NewFixture onDone={(m, ok) => { say(ok, m); load() }} onQueued={runQueue} />

      {/* Queue */}
      <div className={card}>
        <div className="flex items-center justify-between mb-3">
          <p className="text-xs font-mono uppercase tracking-wide text-white/50">Jobs ({queued} waiting)</p>
          <button disabled={running || !queued} onClick={runQueue} className={`${btn} bg-signal-green text-navy-950`}>
            {running ? <Loader2 size={13} className="animate-spin" /> : <Play size={13} />} Run queue
          </button>
        </div>
        {jobs.length === 0 ? <p className="text-sm text-white/40">No jobs yet.</p> : (
          <div className="space-y-2">
            {jobs.map((j) => (
              <div key={j.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg bg-navy-950 px-3 py-2 text-sm">
                <span className="font-semibold min-w-0 flex-1">{j.match.home.name} v {j.match.away.name}{j.is_reanalysis && <span className="ml-2 text-[10px] text-signal-yellow">RE-ANALYSIS</span>}</span>
                <span className="text-xs text-white/40">{fmt(j.match.kickoff_at)}</span>
                <span className={`text-xs px-2 py-0.5 rounded-full ${j.status === 'completed' ? 'bg-signal-green/15 text-signal-green' : j.status === 'failed' ? 'bg-red-500/15 text-red-300' : j.status === 'cancelled' ? 'bg-white/10 text-white/50' : 'bg-signal-yellow/15 text-signal-yellow'}`}>
                  {j.status}{j.stage && (j.status === 'processing' || j.status === 'pending') ? ` · ${j.stage.replace(/_/g, ' ')}` : ''}
                </span>
                {(j.status === 'pending' || j.status === 'processing') && (
                  <button onClick={async () => { try { await engine('cancel', j.id); load() } catch (e) { say(false, (e as Error).message) } }} className={`${btn} bg-white/10`}><X size={12} /> Cancel</button>
                )}
                {j.status === 'failed' && (
                  <button onClick={async () => { try { await engine('retry', j.id); load() } catch (e) { say(false, (e as Error).message) } }} className={`${btn} bg-white/10`}><RotateCcw size={12} /> Retry</button>
                )}
                {j.last_error && j.status !== 'completed' && <p className="basis-full text-xs text-red-300/80">{j.last_error}</p>}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Review */}
      <div>
        <p className="text-xs font-mono uppercase tracking-wide text-white/50 mb-3">Awaiting review ({review.length})</p>
        {review.length === 0 && <p className="text-sm text-white/40">Nothing waiting.</p>}
        <div className="space-y-3">
          {review.map((r) => <ReviewCard key={r.id} r={r} busy={busy} rpc={rpc} />)}
        </div>
      </div>

      {/* Live */}
      <div>
        <p className="text-xs font-mono uppercase tracking-wide text-white/50 mb-3">Published ({live.length})</p>
        <div className="space-y-2">
          {live.map((r) => (
            <div key={r.id} className="flex flex-wrap items-center gap-3 rounded-lg bg-navy-900 border border-navy-700 px-3 py-2 text-sm">
              <span className="font-semibold flex-1 min-w-0">{r.match.home.name} v {r.match.away.name}</span>
              <span className="text-xs text-white/40">{fmt(r.match.kickoff_at)}</span>
              <span className={`text-xs px-2 py-0.5 rounded-full ${r.visibility === 'PUBLIC' ? 'bg-signal-green/15 text-signal-green' : r.visibility === 'MEMBERS_ONLY' ? 'bg-violet-500/20 text-violet-300' : 'bg-white/10 text-white/50'}`}>{r.visibility.replace('_', ' ')}</span>
              <button disabled={!!busy} onClick={() => rpc('un' + r.id, 'admin_unpublish_report', { p_report: r.id })} className={`${btn} bg-white/10`}><EyeOff size={12} /> Unpublish</button>
              <ReanalyseButton r={r} busy={busy} rpc={rpc} />
            </div>
          ))}
          {live.length === 0 && <p className="text-sm text-white/40">Nothing published yet.</p>}
        </div>
      </div>
    </div>
  )
}

function Tile({ label, value }: { label: string; value: string }) {
  return <div className="rounded-lg bg-navy-950 p-3"><p className="text-[11px] text-white/40">{label}</p><p className="text-lg font-bold">{value}</p></div>
}

function ReanalyseButton({ r, busy, rpc }: { r: Rep; busy: string | null; rpc: (l: string, f: string, a: Record<string, unknown>) => Promise<boolean> }) {
  return (
    <button disabled={!!busy} onClick={() => rpc('re' + r.id, 'admin_submit_analysis', { p_match: r.match_id, p_markets: null, p_reanalyze: true })} className={`${btn} bg-white/10`}>
      <RefreshCw size={12} /> Re-analyse
    </button>
  )
}

function ReviewCard({ r, busy, rpc }: { r: Rep; busy: string | null; rpc: (l: string, f: string, a: Record<string, unknown>) => Promise<boolean> }) {
  const [note, setNote] = useState(r.editorial_summary ?? r.summary)
  const [vis, setVis] = useState<'PUBLIC' | 'MEMBERS_ONLY'>('PUBLIC')
  const [reason, setReason] = useState('')
  const approved = r.review_status === 'approved'
  return (
    <div className={card}>
      <div className="flex flex-wrap items-center gap-2 mb-2">
        <p className="font-semibold">{r.match.home.name} v {r.match.away.name}</p>
        <span className="text-xs text-white/40">{r.match.league?.name} · {fmt(r.match.kickoff_at)} · v{r.version}</span>
        <span className={`ml-auto text-xs px-2 py-0.5 rounded-full ${approved ? 'bg-signal-green/15 text-signal-green' : r.review_status === 'review_required' ? 'bg-signal-yellow/15 text-signal-yellow' : 'bg-white/10 text-white/60'}`}>
          {approved ? 'approved' : r.review_status.replace('_', ' ')}
        </span>
      </div>
      {r.review_flags?.length > 0 && (
        <ul className="mb-3 space-y-1">
          {r.review_flags.map((f, i) => <li key={i} className="flex gap-2 text-xs text-signal-yellow"><AlertTriangle size={13} className="shrink-0 mt-0.5" />{f}</li>)}
        </ul>
      )}
      <div className="grid grid-cols-3 gap-2 text-center text-xs mb-3">
        <div className="rounded-lg bg-navy-950 py-2"><p className="text-white/40">Home</p><p className="text-base font-bold">{r.prob_home}%</p></div>
        <div className="rounded-lg bg-navy-950 py-2"><p className="text-white/40">Draw</p><p className="text-base font-bold">{r.prob_draw}%</p></div>
        <div className="rounded-lg bg-navy-950 py-2"><p className="text-white/40">Away</p><p className="text-base font-bold">{r.prob_away}%</p></div>
      </div>
      <p className="text-sm text-white/70 mb-1">
        {r.featured_selection ? <>Featured: <span className="text-signal-green font-semibold">{r.featured_selection}</span> · model {r.featured_model_prob}% vs market {r.featured_market_prob}% · edge {r.edge} pts · odds {r.featured_odds}</> : 'No odds, so no featured selection and no edge.'}
      </p>
      <p className="text-xs text-white/40 mb-3">Confidence {r.confidence.toLowerCase()} · risk {r.risk.toLowerCase().replace('_', ' ')} · {r.model_version}</p>

      <label className="text-xs text-white/50">Public summary (edit if needed, then approve)</label>
      <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={3} disabled={approved} className={`${input} mt-1 mb-3`} />

      {!approved ? (
        <div className="flex flex-wrap gap-2 items-center">
          <button disabled={!!busy} onClick={() => rpc('ap' + r.id, 'admin_approve_report', { p_report: r.id, p_editorial: note })} className={`${btn} bg-signal-green text-navy-950`}><Check size={13} /> Approve</button>
          <input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Reason to reject" className={`${input} !w-auto flex-1 min-w-[140px]`} />
          <button disabled={!!busy || !reason.trim()} onClick={() => rpc('rj' + r.id, 'admin_reject_report', { p_report: r.id, p_reason: reason })} className={`${btn} bg-red-500/20 text-red-300`}><X size={13} /> Reject</button>
          <ReanalyseButton r={r} busy={busy} rpc={rpc} />
        </div>
      ) : (
        <div className="flex flex-wrap gap-2 items-center">
          <select value={vis} onChange={(e) => setVis(e.target.value as 'PUBLIC' | 'MEMBERS_ONLY')} className={`${input} !w-auto`}>
            <option value="PUBLIC">Public (BORA OPEN)</option>
            <option value="MEMBERS_ONLY">Members only (BORA EDGE)</option>
          </select>
          <button disabled={!!busy} onClick={() => rpc('pb' + r.id, 'admin_publish_report', { p_report: r.id, p_visibility: vis, p_publish_at: null })} className={`${btn} bg-signal-green text-navy-950`}><Send size={13} /> Publish now</button>
        </div>
      )}
    </div>
  )
}

function NewFixture({ onDone, onQueued }: { onDone: (m: string, ok: boolean) => void; onQueued: () => void }) {
  const [f, setF] = useState({ league: '', country: '', home: '', away: '', kickoff: '', bookmaker: '', h: '', d: '', a: '', over: '', under: '', yes: '', no: '' })
  const [saving, setSaving] = useState(false)
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF((s) => ({ ...s, [k]: e.target.value }))

  async function submit(e: FormEvent) {
    e.preventDefault()
    setSaving(true)
    try {
      const hasOdds = [f.h, f.d, f.a, f.over, f.under, f.yes, f.no].some((v) => v.trim())
      if (hasOdds && !f.bookmaker.trim()) throw new Error('Name the bookmaker the odds came from.')
      const { data: matchId, error: e1 } = await supabase.rpc('admin_create_fixture', {
        p_league: f.league, p_country: f.country, p_home: f.home, p_away: f.away, p_kickoff: nairobiToIso(f.kickoff),
      })
      if (e1) throw new Error(e1.message)
      if (hasOdds) {
        const { error: e2 } = await supabase.rpc('admin_set_odds', {
          p_match: matchId, p_bookmaker: f.bookmaker, p_home: num(f.h), p_draw: num(f.d), p_away: num(f.a),
          p_over: num(f.over), p_under: num(f.under), p_yes: num(f.yes), p_no: num(f.no),
        })
        if (e2) throw new Error('Fixture saved, but odds were rejected: ' + e2.message)
      }
      const { error: e3 } = await supabase.rpc('admin_submit_analysis', { p_match: matchId, p_markets: null, p_reanalyze: false })
      if (e3) throw new Error('Fixture saved, but the analysis could not be queued: ' + e3.message)
      setF({ league: f.league, country: f.country, home: '', away: '', kickoff: '', bookmaker: f.bookmaker, h: '', d: '', a: '', over: '', under: '', yes: '', no: '' })
      onDone('Fixture added and queued for analysis.', true)
      onQueued()
    } catch (err) { onDone((err as Error).message, false) }
    setSaving(false)
  }

  return (
    <form onSubmit={submit} className={card}>
      <p className="text-xs font-mono uppercase tracking-wide text-white/50 mb-1">New fixture (manual)</p>
      <p className="text-xs text-white/40 mb-3">Use this only for matches outside the football-data.org list. Manual fixtures have no verified statistics, so their reports are flagged.</p>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <input required placeholder="League (e.g. Premier League)" value={f.league} onChange={set('league')} className={input} />
        <input placeholder="Country (optional)" value={f.country} onChange={set('country')} className={input} />
        <input required placeholder="Home team" value={f.home} onChange={set('home')} className={input} />
        <input required placeholder="Away team" value={f.away} onChange={set('away')} className={input} />
        <div className="sm:col-span-2">
          <label className="text-xs text-white/50">Kickoff (Nairobi time)</label>
          <input required type="datetime-local" value={f.kickoff} onChange={set('kickoff')} className={`${input} mt-1`} />
        </div>
      </div>
      <p className="text-xs text-white/50 mt-4 mb-2">Odds (optional but recommended; decimal, from a named bookmaker). Without them no edge is calculated.</p>
      <div className="grid grid-cols-3 sm:grid-cols-7 gap-2">
        <input placeholder="Bookmaker" value={f.bookmaker} onChange={set('bookmaker')} className={`${input} col-span-3 sm:col-span-7`} />
        <input inputMode="decimal" placeholder="Home" value={f.h} onChange={set('h')} className={input} />
        <input inputMode="decimal" placeholder="Draw" value={f.d} onChange={set('d')} className={input} />
        <input inputMode="decimal" placeholder="Away" value={f.a} onChange={set('a')} className={input} />
        <input inputMode="decimal" placeholder="Over 2.5" value={f.over} onChange={set('over')} className={input} />
        <input inputMode="decimal" placeholder="Under 2.5" value={f.under} onChange={set('under')} className={input} />
        <input inputMode="decimal" placeholder="BTTS yes" value={f.yes} onChange={set('yes')} className={input} />
        <input inputMode="decimal" placeholder="BTTS no" value={f.no} onChange={set('no')} className={input} />
      </div>
      <button disabled={saving} className={`${btn} bg-signal-green text-navy-950 mt-4 !px-4 !py-2 text-sm`}>
        {saving ? <Loader2 size={14} className="animate-spin" /> : <Plus size={14} />} Add and analyse
      </button>
    </form>
  )
}

interface PFixture { id: number; kickoff: string; competition: string; code: string; home: string; away: string; home_crest: string | null; away_crest: string | null }
const emptyOdds = { bookmaker: '', h: '', d: '', a: '', over: '', under: '', yes: '', no: '' }

function ProviderFixtures({ engine, onDone, onQueued }: {
  engine: (action: string, job_id?: string, extra?: Record<string, unknown>) => Promise<Record<string, unknown>>
  onDone: (m: string, ok: boolean) => void; onQueued: () => void
}) {
  const [list, setList] = useState<PFixture[] | null>(null)
  const [loading, setLoading] = useState(false)
  const [open, setOpen] = useState<number | null>(null)
  const [odds, setOdds] = useState(emptyOdds)
  const [working, setWorking] = useState<number | null>(null)
  const setO = (k: keyof typeof emptyOdds) => (e: { target: { value: string } }) => setOdds((s) => ({ ...s, [k]: e.target.value }))

  async function load() {
    setLoading(true)
    try { const r = await engine('fixtures', undefined, { days: 3 }); setList((r.fixtures as PFixture[]) ?? []) }
    catch (e) { onDone((e as Error).message, false) }
    setLoading(false)
  }

  async function importIt(f: PFixture) {
    setWorking(f.id)
    try {
      const hasOdds = [odds.h, odds.d, odds.a, odds.over, odds.under, odds.yes, odds.no].some((v) => v.trim())
      if (hasOdds && !odds.bookmaker.trim()) throw new Error('Name the bookmaker the odds came from.')
      const r = await engine('import', undefined, { fd_match_id: f.id, submit: false })
      const matchId = r.match_id as string
      if (hasOdds) {
        const { error } = await supabase.rpc('admin_set_odds', { p_match: matchId, p_bookmaker: odds.bookmaker, p_home: num(odds.h), p_draw: num(odds.d), p_away: num(odds.a), p_over: num(odds.over), p_under: num(odds.under), p_yes: num(odds.yes), p_no: num(odds.no) })
        if (error) throw new Error('Fixture imported, but odds were rejected: ' + error.message)
      }
      const { error: se } = await supabase.rpc('admin_submit_analysis', { p_match: matchId, p_markets: null, p_reanalyze: false })
      if (se && !/already/i.test(se.message)) throw new Error('Fixture imported, but the analysis could not be queued: ' + se.message)
      setOdds(emptyOdds); setOpen(null)
      onDone(`${f.home} v ${f.away} imported and queued.`, true)
      onQueued()
    } catch (e) { onDone((e as Error).message, false) }
    setWorking(null)
  }

  return (
    <div className={card}>
      <div className="flex items-center justify-between gap-2 mb-1">
        <p className="text-xs font-mono uppercase tracking-wide text-white/50">Fixtures from football-data.org</p>
        <button disabled={loading} onClick={load} className={`${btn} bg-signal-green text-navy-950`}>
          {loading ? <Loader2 size={13} className="animate-spin" /> : <Download size={13} />} {list ? 'Refresh' : 'Load next 3 days'}
        </button>
      </div>
      <p className="text-xs text-white/40 mb-3">Importing brings in the real teams, crests and competition, and lets the engine fetch verified form, standings and head-to-head. Pick the matches you want analysed.</p>
      {list && list.length === 0 && <p className="text-sm text-white/40">No upcoming matches in your covered competitions.</p>}
      <div className="space-y-2">
        {list?.map((f) => (
          <div key={f.id} className="rounded-lg bg-navy-950 px-3 py-2">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
              <span className="flex items-center gap-1.5 flex-1 min-w-0">
                {f.home_crest && <img src={f.home_crest} alt="" className="w-5 h-5 object-contain" />}
                <span className="font-semibold truncate">{f.home}</span><span className="text-white/30">v</span>
                {f.away_crest && <img src={f.away_crest} alt="" className="w-5 h-5 object-contain" />}
                <span className="font-semibold truncate">{f.away}</span>
              </span>
              <span className="text-xs text-white/40">{f.code} · {fmt(f.kickoff)}</span>
              <button onClick={() => setOpen(open === f.id ? null : f.id)} className={`${btn} bg-white/10`}>{open === f.id ? 'Close' : 'Select'}</button>
            </div>
            {open === f.id && (
              <div className="mt-3">
                <p className="text-xs text-white/50 mb-2">Odds (optional but needed for an edge; decimal, from a named bookmaker).</p>
                <div className="grid grid-cols-3 sm:grid-cols-7 gap-2">
                  <input placeholder="Bookmaker" value={odds.bookmaker} onChange={setO('bookmaker')} className={`${input} col-span-3 sm:col-span-7`} />
                  <input inputMode="decimal" placeholder="Home" value={odds.h} onChange={setO('h')} className={input} />
                  <input inputMode="decimal" placeholder="Draw" value={odds.d} onChange={setO('d')} className={input} />
                  <input inputMode="decimal" placeholder="Away" value={odds.a} onChange={setO('a')} className={input} />
                  <input inputMode="decimal" placeholder="Over 2.5" value={odds.over} onChange={setO('over')} className={input} />
                  <input inputMode="decimal" placeholder="Under 2.5" value={odds.under} onChange={setO('under')} className={input} />
                  <input inputMode="decimal" placeholder="BTTS yes" value={odds.yes} onChange={setO('yes')} className={input} />
                  <input inputMode="decimal" placeholder="BTTS no" value={odds.no} onChange={setO('no')} className={input} />
                </div>
                <button disabled={working === f.id} onClick={() => importIt(f)} className={`${btn} bg-signal-green text-navy-950 mt-3 !px-4 !py-2 text-sm`}>
                  {working === f.id ? <Loader2 size={14} className="animate-spin" /> : <Plus size={14} />} Import and analyse
                </button>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  )
}
