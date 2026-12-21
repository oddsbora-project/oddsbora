import { useCallback, useEffect, useMemo, useRef, useState, FormEvent } from 'react'
import { supabase } from '@/lib/supabase'
import {
  Loader2, Play, RefreshCw, X, Check, Send, EyeOff, RotateCcw, AlertTriangle, Plus, Download, Archive, Trash2, Undo2,
  ChevronDown, FileText, CheckCircle2, Radar, Sparkles, Database, Newspaper, Brain, ShieldCheck, Save, Eye, ArchiveRestore, Pencil,
} from 'lucide-react'
import CapacityPanel, { useCapacity } from './desk/CapacityPanel'
import BulkPublish from './desk/BulkPublish'
import DecisionBox from './desk/DecisionBox'
import Monitoring from './desk/Monitoring'
import ApiFixtures from './desk/ApiFixtures'
import TeamField from './desk/TeamField'
import CrestFixer from './desk/CrestFixer'
import PickEditor from './desk/PickEditor'

/* ───────────── types ───────────── */
type Vis = 'UNPUBLISHED' | 'PUBLIC' | 'MEMBERS_ONLY'
interface Team { name: string; logo_url: string | null }
interface MatchRef {
  id: string; kickoff_at: string; status: string; home_score: number | null; away_score: number | null
  desk_state: 'active' | 'archived' | 'trashed'; home: Team; away: Team; league: { name: string } | null
}
interface Job {
  id: string; match_id: string; status: string; stage: string | null; progress: Record<string, unknown> | null; attempts: number; max_attempts: number
  last_error: string | null; created_at: string; updated_at: string; is_reanalysis: boolean; match: MatchRef
}
interface Rep {
  id: string; match_id: string; version: number; is_current: boolean; review_status: string; review_flags: string[]
  visibility: Vis; plan_level?: string; published_at: string | null; predicted_outcome: string; prob_home: number; prob_draw: number; prob_away: number
  featured_selection: string | null; featured_model_prob: number | null; featured_market_prob: number | null; markets?: unknown
  featured_odds: number | null; edge: number | null; confidence: string; risk: string
  featured_market?: string | null; pick_source?: 'ai' | 'admin'; ai_featured_market?: string | null; ai_featured_sel?: string | null; ai_featured_selection?: string | null
  ai_featured_model_prob?: number | null; ai_featured_odds?: number | null; pick_note?: string | null
  summary: string; editorial_summary: string | null; model_version: string; prompt_version: string | null; match: MatchRef
}
interface Parked { id: string; kickoff_at: string; status: string; home_score: number | null; away_score: number | null; desk_state: string; desk_state_at: string | null; home: Team; away: Team; league: { name: string } | null
  analysis_reports: { id: string; visibility: Vis; published_at: string | null; featured_selection: string | null }[]; predictions: { settlement_result: string; report_id: string | null }[] }
interface Usage { model_calls_24h: number; model_limit: number; rate_limited_24h: number; errors_24h: number }
interface Prov { provider: string; status: string; last_error: string | null }
interface Detail { reasoning: string | null; uncertainties: string[] | null; supporting_stats: { key_factors?: string[] } | null; extended: { deep_dive?: { title: string; body: string }[] } | null }
const clean = (t: string) => t.replace(/\bbtts_yes\b/gi, 'both teams to score').replace(/\bbtts_no\b/gi, 'not both teams to score').replace(/\bover_2_5\b/gi, 'over 2.5 goals').replace(/\bunder_2_5\b/gi, 'under 2.5 goals').replace(/\s*\(?(football-data\.org|gemini[\w .-]*|betika)\)?/gi, '')
interface Log { id: string; provider: string; endpoint: string | null; status: string; tokens_in: number | null; tokens_out: number | null; created_at: string }

const MATCH_SEL = 'match:matches!inner(id, kickoff_at, status, home_score, away_score, desk_state, home:teams!matches_home_team_id_fkey(name, logo_url), away:teams!matches_away_team_id_fkey(name, logo_url), league:leagues(name))'
const fmt = (iso: string) => new Date(iso).toLocaleString('en-KE', { timeZone: 'Africa/Nairobi', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hour12: false })
const nairobiToIso = (local: string) => new Date(local + ':00+03:00').toISOString()
const num = (v: string) => (v.trim() === '' ? null : Number(v))
const DONE = ['FINISHED', 'CANCELLED', 'POSTPONED']

const inp = 'w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 transition focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20'
const panel = 'rounded-2xl border border-slate-200 bg-white p-4 shadow-sm md:p-5'
const b = 'inline-flex items-center justify-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition active:scale-95 disabled:opacity-50'
const bGhost = `${b} border border-slate-200 bg-white text-slate-700 hover:bg-slate-50`
const bGreen = `${b} bg-emerald-600 text-[#fff] hover:bg-emerald-700`
const bDark = `${b} bg-slate-900 text-[#fff] hover:bg-slate-800`
const bRed = `${b} border border-red-200 bg-red-50 text-red-700 hover:bg-red-100`
const h = 'text-[11px] font-bold uppercase tracking-[0.14em] text-slate-500'

const STAGES: { key: string; label: string; icon: React.ReactNode }[] = [
  { key: 'validating', label: 'Checking the fixture', icon: <ShieldCheck size={14} /> },
  { key: 'researching', label: 'Gathering stats and team news', icon: <Database size={14} /> },
  { key: 'fetching_odds', label: 'Reading the odds', icon: <Newspaper size={14} /> },
  { key: 'analysing', label: 'The model is writing the analysis', icon: <Brain size={14} /> },
  { key: 'validating_output', label: 'Validating the output', icon: <ShieldCheck size={14} /> },
  { key: 'saving', label: 'Saving the report', icon: <Save size={14} /> },
]

const STYLE = `
@keyframes dk-rise { from { opacity:0; transform:translateY(10px); } to { opacity:1; transform:none; } }
@keyframes dk-ring { 0% { box-shadow:0 0 0 0 rgba(16,185,129,.45); } 100% { box-shadow:0 0 0 10px rgba(16,185,129,0); } }
@keyframes dk-flow { 0% { background-position:0 0; } 100% { background-position:28px 0; } }
@keyframes dk-type { 0%,100% { opacity:.25; } 50% { opacity:1; } }
.dk-rise { animation: dk-rise .4s cubic-bezier(.22,1,.36,1) both; }
.dk-ring { animation: dk-ring 1.6s ease-out infinite; }
.dk-flow { background-image: repeating-linear-gradient(135deg, rgba(255,255,255,.35) 0 8px, transparent 8px 16px); background-size:28px 28px; animation: dk-flow .8s linear infinite; }
.dk-dot { animation: dk-type 1.1s ease-in-out infinite; }
@media (prefers-reduced-motion: reduce) { .dk-rise,.dk-ring,.dk-flow,.dk-dot { animation:none !important; } }
`

/* ───────────── small pieces ───────────── */
function Crest({ t, s = 22 }: { t: Team; s?: number }) {
  const [bad, setBad] = useState(false)
  if (t.logo_url && !bad) return <img src={t.logo_url} alt="" width={s} height={s} onError={() => setBad(true)} className="shrink-0 object-contain" style={{ width: s, height: s }} />
  return <span className="flex shrink-0 items-center justify-center rounded-full bg-slate-900 text-[9px] font-bold text-[#fff]" style={{ width: s, height: s }}>{t.name.slice(0, 2).toUpperCase()}</span>
}
function Fixture({ m, score }: { m: MatchRef; score?: boolean }) {
  return (
    <span className="flex min-w-0 flex-1 flex-wrap items-center gap-x-2 gap-y-0.5">
      <Crest t={m.home} /><span className="truncate font-semibold text-slate-900">{m.home.name}</span>
      {score && m.home_score != null && m.away_score != null ? <span className="rounded-md bg-slate-100 px-1.5 py-0.5 text-xs font-bold tabular-nums text-slate-800">{m.home_score}-{m.away_score}</span> : <span className="text-slate-300">v</span>}
      <Crest t={m.away} /><span className="truncate font-semibold text-slate-900">{m.away.name}</span>
    </span>
  )
}
const Pill = ({ children, tone }: { children: React.ReactNode; tone: 'green' | 'amber' | 'red' | 'slate' | 'violet' | 'sky' }) => {
  const c = { green: 'bg-emerald-50 text-emerald-700', amber: 'bg-amber-50 text-amber-700', red: 'bg-red-50 text-red-700', slate: 'bg-slate-100 text-slate-600', violet: 'bg-violet-50 text-violet-700', sky: 'bg-sky-50 text-sky-700' }[tone]
  return <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${c}`}>{children}</span>
}
const visPill = (v: Vis, lvl?: string) => v === 'PUBLIC' ? <Pill tone="green">RADA</Pill> : v === 'MEMBERS_ONLY' ? <Pill tone="violet">{lvl === 'mzito' ? 'MZITO' : 'SHIKA'}</Pill> : <Pill tone="slate">Hidden</Pill>
const resultPill = (r?: string) => r === 'WON' ? <Pill tone="green">Won</Pill> : r === 'LOST' ? <Pill tone="red">Lost</Pill> : r === 'VOID' ? <Pill tone="slate">Void</Pill> : null

function liveLabel(m: MatchRef, now: number) {
  if (m.status === 'LIVE') {
    const e = Math.floor((now - new Date(m.kickoff_at).getTime()) / 60000)
    const t = e <= 45 ? `1st half ${Math.max(1, e)}'` : e <= 62 ? 'Half-time' : `2nd half ${Math.min(90, e - 15)}'`
    return <Pill tone="red">Live · {t}</Pill>
  }
  if (m.status === 'FINISHED') return <Pill tone="slate">Completed</Pill>
  if (m.status === 'CANCELLED' || m.status === 'POSTPONED') return <Pill tone="amber">{m.status.toLowerCase()}</Pill>
  return <Pill tone="sky">Upcoming</Pill>
}

/* ───────────── odds fields (1X2, Over/Under 2.5, GG/NG, Double chance) ───────────── */
const emptyOdds = { bookmaker: '', h: '', d: '', a: '', over15: '', under15: '', over: '', under: '', yes: '', no: '', x1: '', x2: '', x12: '' }
type OddsState = typeof emptyOdds
function OddsFields({ v, set }: { v: OddsState; set: (k: keyof OddsState) => (e: { target: { value: string } }) => void }) {
  const f = (k: keyof OddsState, ph: string) => <input inputMode="decimal" placeholder={ph} value={v[k]} onChange={set(k)} className={inp} />
  return (
    <div className="space-y-3">
      <input placeholder="Bookmaker the odds came from" value={v.bookmaker} onChange={set('bookmaker')} className={inp} />
      <div><p className="mb-1 text-[11px] font-semibold text-slate-500">Match result (1X2)</p><div className="grid grid-cols-3 gap-2">{f('h', 'Home')}{f('d', 'Draw')}{f('a', 'Away')}</div></div>
      <div><p className="mb-1 text-[11px] font-semibold text-slate-500">Goals (all optional)</p><div className="grid grid-cols-2 gap-2">{f('over15', 'Over 1.5')}{f('under15', 'Under 1.5')}{f('over', 'Over 2.5')}{f('under', 'Under 2.5')}</div></div>
      <div><p className="mb-1 text-[11px] font-semibold text-slate-500">Both teams to score</p><div className="grid grid-cols-2 gap-2">{f('yes', 'GG (yes)')}{f('no', 'NG (no)')}</div></div>
      <div><p className="mb-1 text-[11px] font-semibold text-slate-500">Double chance</p><div className="grid grid-cols-3 gap-2">{f('x1', '1X')}{f('x2', 'X2')}{f('x12', '12')}</div></div>
    </div>
  )
}
const hasOdds = (o: OddsState) => [o.h, o.d, o.a, o.over15, o.under15, o.over, o.under, o.yes, o.no, o.x1, o.x2, o.x12].some((x) => x.trim())
async function saveOdds(matchId: string, o: OddsState) {
  if (!hasOdds(o)) return
  if (!o.bookmaker.trim()) throw new Error('Name the bookmaker the odds came from.')
  const { error } = await supabase.rpc('admin_set_odds', {
    p_match: matchId, p_bookmaker: o.bookmaker, p_home: num(o.h), p_draw: num(o.d), p_away: num(o.a), p_over: num(o.over), p_under: num(o.under), p_over15: num(o.over15), p_under15: num(o.under15),
    p_yes: num(o.yes), p_no: num(o.no), p_dc_1x: num(o.x1), p_dc_x2: num(o.x2), p_dc_12: num(o.x12),
  })
  if (error) throw new Error('Odds were rejected: ' + error.message)
}

type Rpc = (label: string, fn: string, args: Record<string, unknown>, ok?: string) => Promise<boolean>

/* ───────────── main ───────────── */
export default function Desk() {
  const [jobs, setJobs] = useState<Job[]>([])
  const [reports, setReports] = useState<Rep[]>([])
  const [parked, setParked] = useState<Parked[]>([])
  const [unanalysed, setUnanalysed] = useState<{ id: string; kickoff_at: string; home: Team; away: Team; league: { name: string } | null }[]>([])
  const [results, setResults] = useState<Record<string, string>>({})
  const [usage, setUsage] = useState<Usage | null>(null)
  const [prov, setProv] = useState<Prov[]>([])
  const [beat, setBeat] = useState<string | null>(null)
  const [tab, setTab] = useState<'desk' | 'archive' | 'trash'>('desk')
  const [busy, setBusy] = useState<string | null>(null)
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const [running, setRunning] = useState(false)
  const [now, setNow] = useState(() => Date.now())
  const [showAdd, setShowAdd] = useState(false)
  const [picked, setPicked] = useState<Set<string>>(new Set())
  const [capTick, setCapTick] = useState(0)
  const cap = useCapacity(capTick)

  const load = useCallback(async () => {
    const [j, r, pk, ua, u, p, hb] = await Promise.all([
      supabase.from('analysis_jobs').select(`id, match_id, status, stage, progress, attempts, max_attempts, last_error, created_at, updated_at, is_reanalysis, ${MATCH_SEL}`).order('created_at', { ascending: false }).limit(40),
      supabase.from('analysis_reports').select(`id, match_id, version, is_current, review_status, review_flags, visibility, plan_level, markets, published_at, predicted_outcome, prob_home, prob_draw, prob_away, featured_market, featured_selection, featured_model_prob, featured_market_prob, featured_odds, edge, pick_source, ai_featured_market, ai_featured_sel, ai_featured_selection, ai_featured_model_prob, ai_featured_odds, pick_note, confidence, risk, summary, editorial_summary, model_version, prompt_version, ${MATCH_SEL}`).order('created_at', { ascending: false }).limit(150),
      supabase.from('matches').select('id, kickoff_at, status, home_score, away_score, desk_state, desk_state_at, home:teams!matches_home_team_id_fkey(name, logo_url), away:teams!matches_away_team_id_fkey(name, logo_url), league:leagues(name), analysis_reports(id, visibility, published_at, featured_selection), predictions(settlement_result, report_id)').neq('desk_state', 'active').order('desk_state_at', { ascending: false }).limit(150),
      supabase.from('matches').select('id, kickoff_at, home:teams!matches_home_team_id_fkey(name, logo_url), away:teams!matches_away_team_id_fkey(name, logo_url), league:leagues(name), analysis_reports(id), analysis_jobs(id)').eq('desk_state', 'active').eq('status', 'SCHEDULED').gt('kickoff_at', new Date().toISOString()).order('kickoff_at').limit(60),
      supabase.rpc('admin_engine_usage'),
      supabase.from('engine_status').select('provider, status, last_error'),
      supabase.from('app_settings').select('value').eq('key', 'scheduler_last_run').maybeSingle(),
    ])
    setJobs((j.data as unknown as Job[]) ?? [])
    const reps = (r.data as unknown as Rep[]) ?? []
    setReports(reps)
    setParked((pk.data as unknown as Parked[]) ?? [])
    setUnanalysed(((ua.data as unknown as { id: string; kickoff_at: string; home: Team; away: Team; league: { name: string } | null; analysis_reports: unknown[]; analysis_jobs: unknown[] }[]) ?? []).filter((m) => !m.analysis_reports.length && !m.analysis_jobs.length))
    setCapTick((t) => t + 1)
    setUsage((u.data as Usage) ?? null); setProv((p.data as Prov[]) ?? [])
    setBeat((hb.data?.value as { at?: string } | null)?.at ?? null)
    const ids = reps.filter((x) => x.published_at).map((x) => x.id)
    if (ids.length) {
      const pr = await supabase.from('predictions').select('report_id, settlement_result').in('report_id', ids)
      const m: Record<string, string> = {}; (pr.data ?? []).forEach((x: { report_id: string; settlement_result: string }) => { if (x.settlement_result !== 'PENDING') m[x.report_id] = x.settlement_result })
      setResults(m)
    }
  }, [])

  const activeJobs = useMemo(() => jobs.filter((j) => j.status === 'pending' || j.status === 'processing'), [jobs])
  useEffect(() => { load() }, [load])
  useEffect(() => { const id = setInterval(load, activeJobs.length ? 3000 : 20000); return () => clearInterval(id) }, [load, activeJobs.length])
  useEffect(() => { const id = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(id) }, [])

  const say = (ok: boolean, text: string) => { setMsg({ ok, text }); if (ok) setTimeout(() => setMsg((m) => (m && m.text === text ? null : m)), 4000) }

  async function engine(action: string, job_id?: string, extra: Record<string, unknown> = {}) {
    const { data, error } = await supabase.functions.invoke('analysis-engine', { body: { action, job_id, ...extra } })
    if (error) {
      let detail = error.message
      try { const bd = await (error as unknown as { context: Response }).context.json(); if (bd?.error) detail = bd.error } catch { /* keep default */ }
      throw new Error(detail)
    }
    return data as Record<string, unknown>
  }

  async function runQueue() {
    setRunning(true); setMsg(null)
    try {
      for (let i = 0; i < 6; i++) {
        const res = await engine('run')
        const batch = (res.jobs as { status: string; error?: string | null }[] | undefined) ?? []
        for (const j of batch) if (j.error && j.status !== 'completed') say(false, String(j.error))
        if (res.paused_until) { say(false, `The model is rate-limited. Analysis resumes automatically after ${new Date(String(res.paused_until)).toLocaleTimeString('en-KE', { timeZone: 'Africa/Nairobi', hour: '2-digit', minute: '2-digit' })}. Queued jobs are kept.`); break }
        if (res.idle || !batch.length) break
        load()
      }
    } catch (e) { say(false, (e as Error).message) }
    setRunning(false); load()
  }

  async function analyseSelected() {
    const ids = [...picked]; if (!ids.length) return
    setBusy('bulk-an'); setMsg(null)
    let ok = 0; const bad: string[] = []
    for (const id of ids) {
      const { error } = await supabase.rpc('admin_submit_analysis', { p_match: id, p_markets: null, p_reanalyze: false })
      if (error) bad.push(error.message); else ok++
    }
    setBusy(null); setPicked(new Set()); load()
    say(bad.length === 0, bad.length ? `${ok} queued, ${bad.length} refused: ${bad[0]}` : `${ok} queued. Up to five run at the same time, and the queue slows down by itself if the model hits its limit.`)
  }

  const rpc: Rpc = async (label, fn, args, ok = 'Done.') => {
    setBusy(label); setMsg(null)
    const { error } = await supabase.rpc(fn, args)
    setBusy(null)
    if (error) say(false, error.message); else { say(true, ok); load() }
    return !error
  }

  const review = reports.filter((r) => r.match.desk_state === 'active' && !r.published_at && r.is_current && ['completed', 'review_required', 'approved'].includes(r.review_status))
  const publishedActive = reports.filter((r) => r.match.desk_state === 'active' && r.published_at && r.is_current)
  const onSite = publishedActive.filter((r) => r.visibility !== 'UNPUBLISHED' && !DONE.includes(r.match.status))
  const completed = publishedActive.filter((r) => r.visibility !== 'UNPUBLISHED' && DONE.includes(r.match.status))
  const hidden = publishedActive.filter((r) => r.visibility === 'UNPUBLISHED')
  const archived = parked.filter((m) => m.desk_state === 'archived')
  const trashed = parked.filter((m) => m.desk_state === 'trashed')
  const beatAge = beat ? (now - new Date(beat).getTime()) / 1000 : null
  const healthy = beatAge != null && beatAge < 180
  const recentJobs = jobs.filter((j) => !activeJobs.includes(j)).slice(0, 8)

  return (
    <div className="space-y-6">
      <style>{STYLE}</style>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900">Analysis Desk</h1>
          <p className="flex items-center gap-2 text-sm text-slate-500">
            <span className="relative flex h-2.5 w-2.5"><span className={`absolute inline-flex h-full w-full rounded-full opacity-70 ${healthy ? 'animate-ping bg-emerald-400' : ''}`} /><span className={`relative inline-flex h-2.5 w-2.5 rounded-full ${healthy ? 'bg-emerald-500' : 'bg-amber-400'}`} /></span>
            {healthy ? `Auto-runner active · last tick ${Math.round(beatAge ?? 0)}s ago` : 'Auto-runner quiet. Use Run now.'}
          </p>
        </div>
        <div className="flex gap-2">
          <button onClick={() => setShowAdd((s) => !s)} className={bDark}><Plus size={14} /> Add a match</button>
          <button disabled={running} onClick={runQueue} className={bGreen}>{running ? <Loader2 size={13} className="animate-spin" /> : <Play size={13} />} Run now</button>
          <button onClick={load} className={bGhost} aria-label="Refresh"><RefreshCw size={13} /></button>
        </div>
      </div>

      {msg && <div className={`dk-rise flex items-start gap-2 rounded-xl border px-3 py-2.5 text-sm ${msg.ok ? 'border-emerald-200 bg-emerald-50 text-emerald-800' : 'border-red-200 bg-red-50 text-red-700'}`}>{msg.ok ? <CheckCircle2 size={16} className="mt-0.5 shrink-0" /> : <AlertTriangle size={16} className="mt-0.5 shrink-0" />}{msg.text}</div>}

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {[
          { l: 'Model calls (24h)', v: usage ? `${usage.model_calls_24h}/${usage.model_limit}` : '—' },
          { l: 'Rate-limited (24h)', v: usage ? String(usage.rate_limited_24h) : '—' },
          { l: 'Errors (24h)', v: usage ? String(usage.errors_24h) : '—' },
          { l: 'Services', v: prov.length ? `${prov.filter((p) => p.status === 'operational').length}/${prov.length} online` : '—' },
        ].map((t, i) => <div key={t.l} className="dk-rise rounded-2xl border border-slate-200 bg-white p-3 shadow-sm" style={{ animationDelay: `${i * 60}ms` }}><p className="text-[11px] font-medium text-slate-500">{t.l}</p><p className="font-display text-xl font-bold text-slate-900">{t.v}</p></div>)}
      </div>
      {prov.some((p) => p.status === 'degraded') && <div className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">A service reported a problem: {prov.filter((p) => p.status === 'degraded').map((p) => `${p.provider} (${p.last_error ?? 'degraded'})`).join('; ')}</div>}

      <CapacityPanel rows={cap.rows} err={cap.err} />
      <Monitoring tick={capTick} />

      {/* tabs */}
      <div className="flex gap-1 rounded-2xl bg-slate-100 p-1">
        {([['desk', 'Desk', publishedActive.length + review.length], ['archive', 'Archive', archived.length], ['trash', 'Trash', trashed.length]] as const).map(([k, l, n]) => (
          <button key={k} onClick={() => setTab(k)} className={`flex flex-1 items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-sm font-semibold transition-all ${tab === k ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}>
            {k === 'archive' ? <Archive size={14} /> : k === 'trash' ? <Trash2 size={14} /> : <Radar size={14} />}{l}<span className="rounded-full bg-slate-200/70 px-1.5 text-[10px] tabular-nums">{n}</span>
          </button>
        ))}
      </div>

      {tab === 'desk' && (
        <div className="space-y-6">
          {activeJobs.length > 0 && <Pipeline jobs={activeJobs} now={now} engine={engine} onChange={load} say={say} />}
          {showAdd && <AddMatch engine={engine} onDone={(m, ok) => { say(ok, m); load(); if (ok) setShowAdd(false) }} />}

          {unanalysed.length > 0 && (
            <section>
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2"><p className={h}>Imported, not analysed yet ({unanalysed.length})</p><div className="flex gap-2"><button onClick={() => setPicked(picked.size === unanalysed.length ? new Set() : new Set(unanalysed.map((x) => x.id)))} className={bGhost}>{picked.size === unanalysed.length ? 'Clear' : 'Select all'}</button><button disabled={!picked.size || !!busy} onClick={analyseSelected} className={bGreen}>{busy === 'bulk-an' ? <Loader2 size={12} className="animate-spin" /> : <Play size={12} />} Analyse selected ({picked.size})</button></div></div>
              <div className="space-y-2">
                {unanalysed.map((m) => (
                  <div key={m.id} className="dk-rise flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm shadow-sm">
                    <input type="checkbox" checked={picked.has(m.id)} onChange={() => setPicked((p) => { const n = new Set(p); if (n.has(m.id)) n.delete(m.id); else n.add(m.id); return n })} className="h-4 w-4 accent-emerald-600" aria-label="Select" />
                    <Fixture m={{ ...m, status: 'SCHEDULED', home_score: null, away_score: null, desk_state: 'active' }} />
                    <span className="text-xs text-slate-400">{fmt(m.kickoff_at)}</span>
                    <button disabled={!!busy} onClick={() => rpc('an' + m.id, 'admin_submit_analysis', { p_match: m.id, p_markets: null, p_reanalyze: false }, 'Queued. The auto-runner will pick it up within a minute.')} className={bGreen}><Sparkles size={12} /> Analyse</button>
                    <button disabled={!!busy} onClick={() => rpc('tr' + m.id, 'admin_set_desk_state', { p_match: m.id, p_state: 'trashed' }, 'Moved to the trash.')} className={bGhost}><Trash2 size={12} /></button>
                  </div>
                ))}
              </div>
            </section>
          )}

          <section>
            <p className={`${h} mb-2`}>Awaiting review ({review.length})</p>
            {review.length === 0 && <p className="rounded-xl border border-dashed border-slate-200 bg-white px-4 py-6 text-center text-sm text-slate-400">Nothing waiting for review.</p>}
            <div className="space-y-3">{review.map((r) => <ReviewCard key={r.id} r={r} busy={busy} rpc={rpc} />)}</div>
            <div className="mt-3"><BulkPublish reps={review.filter((r) => r.review_status === 'approved')} capacity={cap.rows} onDone={load} /></div>
          </section>

          <section>
            <p className={`${h} mb-2`}>On the site ({onSite.length})</p>
            {onSite.length === 0 && <p className="rounded-xl border border-dashed border-slate-200 bg-white px-4 py-6 text-center text-sm text-slate-400">Nothing published right now.</p>}
            <div className="space-y-2">{onSite.map((r) => <LiveRow key={r.id} r={r} result={results[r.id]} now={now} busy={busy} rpc={rpc} />)}</div>
          </section>

          {completed.length > 0 && (
            <section>
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <p className={h}>Completed ({completed.length})</p>
                <button disabled={!!busy} onClick={() => rpc('archall', 'admin_archive_completed', {}, 'Completed matches moved to the archive.')} className={bGhost}><Archive size={12} /> Archive all completed</button>
              </div>
              <div className="space-y-2">{completed.map((r) => <LiveRow key={r.id} r={r} result={results[r.id]} now={now} busy={busy} rpc={rpc} compact />)}</div>
            </section>
          )}

          {hidden.length > 0 && (
            <section>
              <p className={`${h} mb-2`}>Taken off the site ({hidden.length})</p>
              <div className="space-y-2">{hidden.map((r) => <LiveRow key={r.id} r={r} result={results[r.id]} now={now} busy={busy} rpc={rpc} compact />)}</div>
            </section>
          )}

          {recentJobs.length > 0 && <JobHistory jobs={recentJobs} engine={engine} onChange={load} say={say} />}
        </div>
      )}

      {tab === 'archive' && (
        <div className="space-y-2">
          <p className="text-sm text-slate-500">Archived matches stay in the track record and on the site as before. They are only tucked away from the Desk.</p>
          {archived.length === 0 && <p className="rounded-xl border border-dashed border-slate-200 bg-white px-4 py-10 text-center text-sm text-slate-400">The archive is empty.</p>}
          {archived.map((m) => <ParkedRow key={m.id} m={m} mode="archive" busy={busy} rpc={rpc} />)}
        </div>
      )}
      {tab === 'trash' && (
        <div className="space-y-2">
          <p className="text-sm text-slate-500">Trashed matches are hidden from the whole site. Restore them any time. Matches with a published pick stay here, because published picks are permanent in the track record.</p>
          {trashed.length === 0 && <p className="rounded-xl border border-dashed border-slate-200 bg-white px-4 py-10 text-center text-sm text-slate-400">The trash is empty.</p>}
          {trashed.map((m) => <ParkedRow key={m.id} m={m} mode="trash" busy={busy} rpc={rpc} />)}
        </div>
      )}
    </div>
  )
}

/* ───────────── live pipeline ───────────── */
function Pipeline({ jobs, now, engine, onChange, say }: { jobs: Job[]; now: number; engine: (a: string, id?: string) => Promise<Record<string, unknown>>; onChange: () => void; say: (ok: boolean, t: string) => void }) {
  return (
    <section className="space-y-3">
      <p className={h}>Analysis in progress ({jobs.length})</p>
      {jobs.map((j) => <PipelineCard key={j.id} j={j} now={now} engine={engine} onChange={onChange} say={say} />)}
    </section>
  )
}
function PipelineCard({ j, now, engine, onChange, say }: { j: Job; now: number; engine: (a: string, id?: string) => Promise<Record<string, unknown>>; onChange: () => void; say: (ok: boolean, t: string) => void }) {
  const [log, setLog] = useState<Log[]>([])
  const idx = j.status === 'processing' ? Math.max(0, STAGES.findIndex((s) => s.key === j.stage)) : -1
  useEffect(() => {
    let live = true
    const go = () => supabase.from('api_usage_log').select('id, provider, endpoint, status, tokens_in, tokens_out, created_at').eq('job_id', j.id).order('created_at', { ascending: false }).limit(8).then(({ data }) => { if (live) setLog((data as Log[]) ?? []) })
    go(); const t = setInterval(go, 3000); return () => { live = false; clearInterval(t) }
  }, [j.id])
  const pr = j.progress ?? {}
  const secs = Math.max(0, Math.round((now - new Date(j.created_at).getTime()) / 1000))
  const pct = idx < 0 ? 4 : Math.round(((idx + 0.5) / STAGES.length) * 100)
  return (
    <div className="dk-rise overflow-hidden rounded-2xl border border-emerald-200 bg-white shadow-sm">
      <div className="h-1 bg-emerald-100"><div className="dk-flow h-full bg-emerald-500 transition-all duration-700" style={{ width: `${pct}%` }} /></div>
      <div className="p-4">
        <div className="flex flex-wrap items-center gap-2 text-sm"><Fixture m={j.match} />{j.is_reanalysis && <Pill tone="amber">Re-analysis</Pill>}<span className="text-xs tabular-nums text-slate-400">{j.status === 'pending' ? `waiting ${secs}s` : `${secs}s`}</span>
          <button onClick={async () => { try { await engine('cancel', j.id); onChange() } catch (e) { say(false, (e as Error).message) } }} className={bGhost}><X size={12} /> Cancel</button></div>
        {j.status === 'pending' ? (
          <p className="mt-3 flex items-center gap-2 text-sm text-slate-600"><Loader2 size={14} className="animate-spin text-emerald-600" /> Queued. The auto-runner picks it up within a minute, or press <b>Run now</b>.</p>
        ) : (
          <div className="mt-4 grid gap-4 md:grid-cols-2">
            <ol className="space-y-2">
              {STAGES.map((s, i) => {
                const done = i < idx, cur = i === idx
                return (
                  <li key={s.key} className={`flex items-center gap-2.5 text-sm transition-colors ${done ? 'text-slate-400' : cur ? 'font-semibold text-slate-900' : 'text-slate-300'}`}>
                    <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full ${done ? 'bg-emerald-100 text-emerald-600' : cur ? 'dk-ring bg-emerald-600 text-[#fff]' : 'bg-slate-100 text-slate-300'}`}>{done ? <Check size={14} /> : s.icon}</span>
                    {s.label}{cur && <span className="ml-1 flex gap-0.5">{[0, 1, 2].map((d) => <span key={d} className="dk-dot h-1 w-1 rounded-full bg-emerald-600" style={{ animationDelay: `${d * 0.18}s` }} />)}</span>}
                  </li>
                )
              })}
            </ol>
            <div className="space-y-3">
              <div className="flex flex-wrap gap-1.5 text-[11px]">
                {pr.facts !== undefined && <Pill tone={pr.facts ? 'green' : 'amber'}>{pr.facts ? `Stats found: ${(pr.sections as string[] | undefined)?.length ?? 0} sections` : 'No verified stats'}</Pill>}
                {typeof pr.headlines === 'number' && <Pill tone={pr.headlines ? 'green' : 'slate'}>{pr.headlines} news headlines</Pill>}
                {Array.isArray(pr.odds_markets) && <Pill tone={(pr.odds_markets as string[]).length ? 'green' : 'slate'}>{(pr.odds_markets as string[]).length ? `Odds: ${(pr.odds_markets as string[]).length} markets` : 'Odds: N/A'}</Pill>}
                {typeof pr.model === 'string' && <Pill tone="violet">{pr.model}</Pill>}
              </div>
              <div className="rounded-xl bg-slate-50 p-3">
                <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">Live activity</p>
                {log.length === 0 ? <p className="text-xs text-slate-400">Waiting for the first call…</p> : (
                  <ul className="space-y-1 font-mono text-[11px] text-slate-600">
                    {log.map((l) => (
                      <li key={l.id} className="dk-rise flex items-center gap-1.5 truncate">
                        <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${l.status === 'ok' || l.status === 'cached' ? 'bg-emerald-500' : 'bg-red-500'}`} />
                        <span className="truncate">{l.provider === 'sports_data' ? 'football-data' : l.provider === 'gemini' ? 'gemini' : 'news'} · {l.endpoint}{l.tokens_in ? ` · ${l.tokens_in}→${l.tokens_out ?? '…'} tokens` : ''} · {l.status}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

function JobHistory({ jobs, engine, onChange, say }: { jobs: Job[]; engine: (a: string, id?: string) => Promise<Record<string, unknown>>; onChange: () => void; say: (ok: boolean, t: string) => void }) {
  const [open, setOpen] = useState(false)
  return (
    <section>
      <button onClick={() => setOpen((o) => !o)} className="mb-2 flex items-center gap-1.5 text-left"><p className={h}>Recent jobs ({jobs.length})</p><ChevronDown size={13} className={`text-slate-400 transition-transform ${open ? 'rotate-180' : ''}`} /></button>
      {open && <div className="space-y-1.5">{jobs.map((j) => (
        <div key={j.id} className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs">
          <Fixture m={j.match} /><span className="text-slate-400">{fmt(j.created_at)}</span>
          <Pill tone={j.status === 'completed' ? 'green' : j.status === 'failed' ? 'red' : 'slate'}>{j.status}</Pill>
          {j.status === 'failed' && <button onClick={async () => { try { await engine('retry', j.id); onChange() } catch (e) { say(false, (e as Error).message) } }} className={bGhost}><RotateCcw size={11} /> Retry</button>}
          {j.last_error && j.status !== 'completed' && <p className="basis-full text-red-600">{j.last_error}</p>}
        </div>))}</div>}
    </section>
  )
}

/* ───────────── analysis reader (full written analysis) ───────────── */
function Reader({ reportId }: { reportId: string }) {
  const [d, setD] = useState<Detail | null | undefined>(undefined)
  useEffect(() => {
    supabase.from('analysis_report_details').select('reasoning, uncertainties, supporting_stats, extended').eq('report_id', reportId).maybeSingle()
      .then((a) => setD((a.data as Detail) ?? null))
  }, [reportId])
  if (d === undefined) return <div className="h-24 animate-pulse rounded-xl bg-slate-100" />
  if (d === null) return <p className="text-sm text-slate-400">No written analysis was stored for this report.</p>
  const deep = d.extended?.deep_dive ?? []
  return (
    <div className="space-y-5 rounded-xl border border-slate-200 bg-slate-50/60 p-4 text-[15px] leading-relaxed text-slate-700 md:p-6">
      {deep.length > 0 ? (
        <div className="space-y-4">{deep.map((s, i) => (
          <div key={i} className="dk-rise" style={{ animationDelay: `${i * 50}ms` }}><p className="mb-1 flex items-center gap-2 font-display text-sm font-bold text-slate-900"><span className="flex h-5 w-5 items-center justify-center rounded-full bg-emerald-600 text-[10px] text-[#fff]">{i + 1}</span>{s.title}</p><p>{clean(s.body)}</p></div>
        ))}</div>
      ) : <p className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800">This report has no deep-dive sections (it was made before the deeper analysis). Re-analyse it to get the full written analysis.</p>}
      {d.reasoning && <div><p className="mb-1 text-sm font-bold text-slate-900">How the numbers were reached</p><p className="whitespace-pre-line">{clean(d.reasoning)}</p></div>}
      {!!d.supporting_stats?.key_factors?.length && <div><p className="mb-1 text-sm font-bold text-slate-900">Key factors</p><ul className="list-disc space-y-1 pl-5">{d.supporting_stats.key_factors.map((f, i) => <li key={i}>{f}</li>)}</ul></div>}
      {!!d.uncertainties?.length && <div><p className="mb-1 text-sm font-bold text-slate-900">What could make this wrong</p><ul className="list-disc space-y-1 pl-5">{d.uncertainties.map((f, i) => <li key={i}>{f}</li>)}</ul></div>}
    </div>
  )
}

/* ───────────── review card ───────────── */
function ReviewCard({ r, busy, rpc }: { r: Rep; busy: string | null; rpc: Rpc }) {
  const [note, setNote] = useState(r.editorial_summary ?? r.summary)
  const [vis, setVis] = useState<'rada' | 'shika' | 'mzito'>('rada')
  const [reason, setReason] = useState('')
  const [read, setRead] = useState(false)
  const approved = r.review_status === 'approved'
  return (
    <div className="dk-rise rounded-2xl border border-slate-200 bg-white p-4 shadow-sm md:p-5">
      <div className="flex flex-wrap items-center gap-2"><Fixture m={r.match} /><Pill tone={approved ? 'green' : r.review_status === 'review_required' ? 'amber' : 'slate'}>{approved ? 'approved' : r.review_status.replace('_', ' ')}</Pill></div>
      <p className="mt-0.5 text-xs text-slate-400">{r.match.league?.name} · {fmt(r.match.kickoff_at)} · version {r.version} · {r.prompt_version ?? ''}</p>
      {r.review_flags?.length > 0 && <ul className="mt-3 space-y-1">{r.review_flags.map((f, i) => <li key={i} className={`flex gap-2 rounded-lg px-2.5 py-1.5 text-xs ${f.startsWith('ODDS_NA') ? 'bg-slate-100 text-slate-600' : 'bg-amber-50 text-amber-800'}`}><AlertTriangle size={13} className="mt-0.5 shrink-0" />{f}</li>)}</ul>}
      <div className="mt-3 grid grid-cols-3 gap-2 text-center">
        {[['Home', r.prob_home], ['Draw', r.prob_draw], ['Away', r.prob_away]].map(([l, v]) => <div key={l as string} className="rounded-xl bg-slate-50 py-2"><p className="text-[11px] text-slate-400">{l}</p><p className="font-display text-lg font-bold text-slate-900">{v}%</p></div>)}
      </div>
      <PickEditor r={r} busy={busy} rpc={rpc} />
      {r.featured_selection && r.edge != null && <p className="mt-1 text-xs text-slate-500">Edge {r.edge} points against the bookmaker's {r.featured_market_prob}%.</p>}
      <p className="text-xs text-slate-400">Confidence {r.confidence.toLowerCase()} · risk {r.risk.toLowerCase().replace('_', ' ')}</p>
      <DecisionBox markets={r.markets} confidence={r.confidence} />

      <button onClick={() => setRead((x) => !x)} className={`${bGhost} mt-3`}><FileText size={13} /> {read ? 'Hide' : 'Read'} the full analysis <ChevronDown size={12} className={`transition-transform ${read ? 'rotate-180' : ''}`} /></button>
      {read && <div className="mt-3"><Reader reportId={r.id} /></div>}

      <label className="mt-4 block text-xs font-semibold text-slate-500">Public summary (edit if needed, then approve)</label>
      <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={3} disabled={approved} className={`${inp} mt-1`} />
      {!approved ? (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <button disabled={!!busy} onClick={() => rpc('ap' + r.id, 'admin_approve_report', { p_report: r.id, p_editorial: note }, 'Approved.')} className={bGreen}><Check size={13} /> Approve</button>
          <input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Reason to reject" className={`${inp} !w-auto min-w-[140px] flex-1`} />
          <button disabled={!!busy || !reason.trim()} onClick={() => rpc('rj' + r.id, 'admin_reject_report', { p_report: r.id, p_reason: reason }, 'Rejected.')} className={bRed}><X size={13} /> Reject</button>
          <button disabled={!!busy} onClick={() => rpc('re' + r.id, 'admin_submit_analysis', { p_match: r.match_id, p_markets: null, p_reanalyze: true }, 'Re-analysis queued.')} className={bGhost}><RefreshCw size={12} /> Re-run</button>
        </div>
      ) : (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <select value={vis} onChange={(e) => setVis(e.target.value as 'rada' | 'shika' | 'mzito')} className={`${inp} !w-auto`}>
            <option value="rada">RADA (free, max 2 a day)</option><option value="shika">SHIKA (paid members)</option><option value="mzito">MZITO (top plan only)</option>
          </select>
          <button disabled={!!busy || !r.featured_selection} title={r.featured_selection ? undefined : 'Choose a final pick first'} onClick={() => rpc('pb' + r.id, 'admin_publish_report', { p_report: r.id, p_visibility: vis === 'rada' ? 'PUBLIC' : 'MEMBERS_ONLY', p_publish_at: null, p_plan_level: vis }, 'Published.')} className={bGreen}><Send size={13} /> Publish now</button>
        </div>
      )}
    </div>
  )
}

/* ───────────── published row ───────────── */
function LiveRow({ r, result, now, busy, rpc, compact }: { r: Rep; result?: string; now: number; busy: string | null; rpc: Rpc; compact?: boolean }) {
  const [read, setRead] = useState(false)
  const [pe, setPe] = useState(false)
  const hiddenNow = r.visibility === 'UNPUBLISHED'
  return (
    <div className="dk-rise rounded-2xl border border-slate-200 bg-white p-3 shadow-sm md:p-4">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-sm">
        <Fixture m={r.match} score />
        {liveLabel(r.match, now)}{visPill(r.visibility, r.plan_level)}{resultPill(result)}
      </div>
      <p className="mt-1 text-xs text-slate-500">{r.match.league?.name} · {fmt(r.match.kickoff_at)}{r.featured_selection ? <> · pick <b className="text-slate-700">{r.featured_selection}</b></> : ''}</p>
      <div className="mt-2.5 flex flex-wrap gap-1.5">
        <button onClick={() => setRead((x) => !x)} className={bGhost}><Eye size={12} /> {read ? 'Close' : 'Read'}</button>
        {!DONE.includes(r.match.status) && <button onClick={() => setPe((x) => !x)} className={bGhost}><Pencil size={12} /> Pick</button>}
        {hiddenNow ? (
          <>
            <button disabled={!!busy} onClick={() => rpc('rp' + r.id, 'admin_republish_report', { p_report: r.id, p_visibility: 'PUBLIC', p_plan_level: 'rada' }, 'Republished to RADA.')} className={bGreen}><Send size={12} /> Republish (RADA)</button>
            <button disabled={!!busy} onClick={() => rpc('re2' + r.id, 'admin_republish_report', { p_report: r.id, p_visibility: 'MEMBERS_ONLY', p_plan_level: 'shika' }, 'Republished to SHIKA.')} className={bGhost}>SHIKA</button>
            <button disabled={!!busy} onClick={() => rpc('re3' + r.id, 'admin_republish_report', { p_report: r.id, p_visibility: 'MEMBERS_ONLY', p_plan_level: 'mzito' }, 'Republished to MZITO.')} className={bGhost}>MZITO</button>
          </>
        ) : (
          <>
            {(['rada', 'shika', 'mzito'] as const).filter((l) => l !== (r.visibility === 'PUBLIC' ? 'rada' : r.plan_level ?? 'shika')).map((l) => (
              <button key={l} disabled={!!busy} onClick={() => rpc('mv' + l + r.id, 'admin_republish_report', { p_report: r.id, p_visibility: l === 'rada' ? 'PUBLIC' : 'MEMBERS_ONLY', p_plan_level: l }, `Moved to ${l.toUpperCase()}.`)} className={bGhost}>Move to {l.toUpperCase()}</button>
            ))}
            <button disabled={!!busy} onClick={() => rpc('un' + r.id, 'admin_unpublish_report', { p_report: r.id }, 'Taken off the site.')} className={bGhost}><EyeOff size={12} /> Unpublish</button>
          </>
        )}
        {!compact && <button disabled={!!busy} onClick={() => rpc('ra' + r.id, 'admin_submit_analysis', { p_match: r.match_id, p_markets: null, p_reanalyze: true }, 'Re-analysis queued.')} className={bGhost}><RefreshCw size={12} /> Re-run</button>}
        <button disabled={!!busy} onClick={() => rpc('ar' + r.id, 'admin_set_desk_state', { p_match: r.match_id, p_state: 'archived' }, 'Archived.')} className={bGhost}><Archive size={12} /> Archive</button>
        <button disabled={!!busy} onClick={() => { if (window.confirm('Move this match to the trash? It is hidden from the whole site.')) rpc('tr' + r.id, 'admin_set_desk_state', { p_match: r.match_id, p_state: 'trashed' }, 'Moved to the trash.') }} className={bRed}><Trash2 size={12} /></button>
      </div>
      {pe && <PickEditor r={r} busy={busy} rpc={rpc} />}
      {read && <div className="mt-3"><Reader reportId={r.id} /></div>}
    </div>
  )
}

/* ───────────── archive and trash rows ───────────── */
function ParkedRow({ m, mode, busy, rpc }: { m: Parked; mode: 'archive' | 'trash'; busy: string | null; rpc: Rpc }) {
  const rep = m.analysis_reports.find((x) => x.published_at) ?? m.analysis_reports[0]
  const res = m.predictions.find((p) => p.settlement_result !== 'PENDING')?.settlement_result
  const published = m.analysis_reports.some((x) => x.published_at)
  return (
    <div className="dk-rise flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm shadow-sm">
      <Fixture m={{ ...m, desk_state: 'archived' }} score />
      <span className="text-xs text-slate-400">{fmt(m.kickoff_at)}</span>
      {rep?.featured_selection && <span className="text-xs text-slate-500">{rep.featured_selection}</span>}
      {resultPill(res)}
      <span className="ml-auto flex gap-1.5">
        <button disabled={!!busy} onClick={() => rpc('rs' + m.id, 'admin_set_desk_state', { p_match: m.id, p_state: 'active' }, mode === 'trash' ? 'Restored. Republish it from the Desk if you want it on the site.' : 'Restored to the Desk.')} className={bGhost}>{mode === 'trash' ? <Undo2 size={12} /> : <ArchiveRestore size={12} />} Restore</button>
        {mode === 'archive' && <button disabled={!!busy} onClick={() => { if (window.confirm('Move this match to the trash? It is hidden from the whole site.')) rpc('tr' + m.id, 'admin_set_desk_state', { p_match: m.id, p_state: 'trashed' }, 'Moved to the trash.') }} className={bRed}><Trash2 size={12} /></button>}
        {mode === 'trash' && <button disabled={!!busy} onClick={() => {
          const ok = published
            ? window.prompt('This match has a published pick. Deleting it removes the pick, its report and its place in the track record for good. A record of the deletion is kept in the audit log.\n\nType DELETE to confirm.') === 'DELETE'
            : window.confirm('Delete this match permanently? This cannot be undone.')
          if (ok) rpc('dl' + m.id, 'admin_delete_match', { p_match: m.id }, 'Deleted permanently. It is gone from the whole site.')
        }} className={bRed}><Trash2 size={12} /> Delete forever</button>}
      </span>
    </div>
  )
}

/* ───────────── add a match: manual form ───────────── */
function AddMatch({ engine, onDone }: { engine: (a: string, id?: string, e?: Record<string, unknown>) => Promise<Record<string, unknown>>; onDone: (m: string, ok: boolean) => void }) {
  const [mode, setMode] = useState<'provider' | 'api' | 'manual'>('provider')
  return (
    <div className={`${panel} dk-rise`}>
      <div className="mb-3 flex gap-1 rounded-xl bg-slate-100 p-1">
        {([['provider', 'Football-data.org'], ['api', 'Football API'], ['manual', 'Manual entry']] as const).map(([k, l]) => <button key={k} onClick={() => setMode(k)} className={`flex-1 rounded-lg px-2 py-1.5 text-sm font-semibold transition ${mode === k ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500'}`}>{l}</button>)}
      </div>
      {mode === 'provider' ? <ProviderFixtures engine={engine} onDone={onDone} /> : mode === 'api' ? <ApiFixtures onDone={onDone} /> : <ManualForm onDone={onDone} />}
      <div className="mt-3"><CrestFixer /></div>
    </div>
  )
}
function ManualForm({ onDone }: { onDone: (m: string, ok: boolean) => void }) {
  const [f, setF] = useState({ league: '', country: '', home: '', away: '', kickoff: '' })
  const [o, setO] = useState<OddsState>(emptyOdds)
  const [saving, setSaving] = useState(false)
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF((s) => ({ ...s, [k]: e.target.value }))
  const setOdd = (k: keyof OddsState) => (e: { target: { value: string } }) => setO((s) => ({ ...s, [k]: e.target.value }))
  async function submit(e: FormEvent) {
    e.preventDefault(); setSaving(true)
    try {
      if (hasOdds(o) && !o.bookmaker.trim()) throw new Error('Name the bookmaker the odds came from.')
      const { data: matchId, error } = await supabase.rpc('admin_create_fixture', { p_league: f.league, p_country: f.country, p_home: f.home, p_away: f.away, p_kickoff: nairobiToIso(f.kickoff) })
      if (error) throw new Error(error.message)
      await saveOdds(matchId as string, o)
      const { error: e3 } = await supabase.rpc('admin_submit_analysis', { p_match: matchId, p_markets: null, p_reanalyze: false })
      if (e3) throw new Error('Match saved, but the analysis could not be queued: ' + e3.message)
      setF({ ...f, home: '', away: '', kickoff: '' }); setO({ ...emptyOdds, bookmaker: o.bookmaker })
      onDone('Match added and queued for analysis.', true)
    } catch (err) { onDone((err as Error).message, false) }
    setSaving(false)
  }
  return (
    <form onSubmit={submit} className="space-y-3">
      <p className="text-xs text-slate-500">For matches outside the football-data.org list. They have no verified statistics, so their reports are flagged.</p>
      <div className="grid gap-2 sm:grid-cols-2">
        <input required placeholder="League (e.g. Premier League)" value={f.league} onChange={set('league')} className={inp} />
        <input placeholder="Country (optional)" value={f.country} onChange={set('country')} className={inp} />
        <TeamField placeholder="Home team" value={f.home} onChange={(v) => setF((x) => ({ ...x, home: v }))} country={f.country} />
        <TeamField placeholder="Away team" value={f.away} onChange={(v) => setF((x) => ({ ...x, away: v }))} country={f.country} />
        <div className="sm:col-span-2"><label className="text-xs font-semibold text-slate-500">Kickoff (Nairobi time)</label><input required type="datetime-local" value={f.kickoff} onChange={set('kickoff')} className={`${inp} mt-1`} /></div>
      </div>
      <p className="pt-1 text-xs font-semibold text-slate-500">Odds (optional but needed for an edge)</p>
      <OddsFields v={o} set={setOdd} />
      <button disabled={saving} className={`${bGreen} !px-4 !py-2 text-sm`}>{saving ? <Loader2 size={14} className="animate-spin" /> : <Plus size={14} />} Add and analyse</button>
    </form>
  )
}

/* ───────────── provider fixtures ───────────── */
interface PFixture { id: number; kickoff: string; competition: string; code: string; home: string; away: string; home_crest: string | null; away_crest: string | null }
function ProviderFixtures({ engine, onDone }: { engine: (a: string, id?: string, e?: Record<string, unknown>) => Promise<Record<string, unknown>>; onDone: (m: string, ok: boolean) => void }) {
  const [list, setList] = useState<PFixture[] | null>(null)
  const [loading, setLoading] = useState(false)
  const [open, setOpen] = useState<number | null>(null)
  const [odds, setOdds] = useState<OddsState>(emptyOdds)
  const [working, setWorking] = useState<number | null>(null)
  const [days, setDays] = useState(3)
  const [finding, setFinding] = useState<number | null>(null)
  const [extras, setExtras] = useState(false)
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null)
  const setO = (k: keyof OddsState) => (e: { target: { value: string } }) => setOdds((s) => ({ ...s, [k]: e.target.value }))
  const started = useRef(false)

  async function load() {
    setLoading(true)
    try { const r = await engine('fixtures', undefined, { days }); setList((r.fixtures as PFixture[]) ?? []) } catch (e) { onDone((e as Error).message, false) }
    setLoading(false)
  }
  useEffect(() => { if (!started.current) { started.current = true; load() } /* eslint-disable-next-line */ }, [])

  async function loadOdds(f: PFixture) {
    setFinding(f.id); setNote(null)
    try {
      const { data, error } = await supabase.functions.invoke('odds-finder', { body: { action: 'load', fixture: { home: f.home, away: f.away, competition: f.competition, kickoff: f.kickoff }, regions: 'eu', extras } })
      if (error) {
        let t = error.message
        try { const j = await (error as unknown as { context: Response }).context.json(); if (j?.error) t = j.error } catch { /* keep */ }
        throw new Error(t)
      }
      const r = data as { loaded?: boolean; reason?: string; extra_note?: string | null; bookmakers?: number; pick?: { title: string; h2h: { home: number; draw: number; away: number }; totals: { over: number; under: number } | null; btts: { yes: number; no: number } | null; dc: { x1: number; x2: number; x12: number } | null } }
      if (!r.loaded || !r.pick) { setNote({ ok: false, text: (r.reason ?? 'No odds were found for this match.') + ' You can still type the odds in below.' }); return }
      const p = r.pick; const t = (n?: number) => (n == null ? '' : String(n))
      setOdds({ bookmaker: p.title, over15: '', under15: '', h: t(p.h2h.home), d: t(p.h2h.draw), a: t(p.h2h.away), over: t(p.totals?.over), under: t(p.totals?.under), yes: t(p.btts?.yes), no: t(p.btts?.no), x1: t(p.dc?.x1), x2: t(p.dc?.x2), x12: t(p.dc?.x12) })
      const have = ['1X2', p.totals && 'over/under', p.btts && 'GG/NG', p.dc && 'double chance'].filter(Boolean).join(', ')
      setNote({ ok: true, text: `Loaded ${p.title} prices (${have}) from ${r.bookmakers} bookmakers. Check them, then import.${r.extra_note ? ' ' + r.extra_note : ''}` })
    } catch (e) { setNote({ ok: false, text: (e as Error).message + ' You can still type the odds in below.' }) }
    setFinding(null)
  }

  async function importIt(f: PFixture) {
    setWorking(f.id)
    try {
      if (hasOdds(odds) && !odds.bookmaker.trim()) throw new Error('Name the bookmaker the odds came from.')
      const r = await engine('import', undefined, { fd_match_id: f.id, submit: false })
      const matchId = r.match_id as string
      await saveOdds(matchId, odds)
      const { error } = await supabase.rpc('admin_submit_analysis', { p_match: matchId, p_markets: null, p_reanalyze: false })
      if (error && !/already/i.test(error.message)) throw new Error('Imported, but the analysis could not be queued: ' + error.message)
      setOdds(emptyOdds); setOpen(null)
      onDone(`${f.home} v ${f.away} imported and queued. Watch it work under “Analysis in progress”.`, true)
    } catch (e) { onDone((e as Error).message, false) }
    setWorking(null)
  }

  const body = (
    <>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-slate-500">Real teams, crests and competition, plus verified form, standings and head-to-head.</p>
        <div className="flex items-center gap-2">
          <select value={days} onChange={(e) => setDays(Number(e.target.value))} className={`${inp} !w-auto !py-1.5 text-xs`}><option value={1}>Today</option><option value={3}>Next 3 days</option><option value={7}>Next 7 days</option></select>
          <button disabled={loading} onClick={load} className={bGreen}>{loading ? <Loader2 size={13} className="animate-spin" /> : <Download size={13} />} {list ? 'Refresh' : 'Load'}</button>
        </div>
      </div>
      {list && list.length === 0 && <p className="py-4 text-center text-sm text-slate-400">No upcoming matches in your covered competitions.</p>}
      <div className="space-y-2">
        {list?.map((f) => (
          <div key={f.id} className="rounded-xl border border-slate-200 bg-slate-50/50 px-3 py-2">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
              <span className="flex min-w-0 flex-1 flex-wrap items-center gap-x-1.5 gap-y-0.5">
                {f.home_crest && <img src={f.home_crest} alt="" className="h-5 w-5 shrink-0 object-contain" />}<span className="font-semibold text-slate-900">{f.home}</span><span className="text-slate-300">v</span>
                {f.away_crest && <img src={f.away_crest} alt="" className="h-5 w-5 shrink-0 object-contain" />}<span className="font-semibold text-slate-900">{f.away}</span>
              </span>
              <span className="text-xs text-slate-400">{f.code} · {fmt(f.kickoff)}</span>
              <button onClick={() => { setNote(null); setOpen(open === f.id ? null : f.id) }} className={bGhost}>{open === f.id ? 'Close' : 'Select'}</button>
            </div>
            {open === f.id && (
              <div className="dk-rise mt-3 space-y-3">
                <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-3">
                  <div className="flex flex-wrap items-center gap-3">
                    <button disabled={finding === f.id} onClick={() => loadOdds(f)} className={bGreen}>{finding === f.id ? <Loader2 size={13} className="animate-spin" /> : <Download size={13} />} Load odds automatically</button>
                    <label className="flex items-center gap-1.5 text-[11px] text-slate-600"><input type="checkbox" checked={extras} onChange={(e) => setExtras(e.target.checked)} /> Also GG/NG and double chance (uses more credits)</label>
                  </div>
                  {note && <p className={`mt-2 text-xs ${note.ok ? 'text-emerald-700' : 'text-amber-700'}`}>{note.text}</p>}
                </div>
                <p className="text-xs font-semibold text-slate-500">Odds (loaded above, or type them in; decimal, from a named bookmaker)</p>
                <OddsFields v={odds} set={setO} />
                <button disabled={working === f.id} onClick={() => importIt(f)} className={`${bGreen} !px-4 !py-2 text-sm`}>{working === f.id ? <Loader2 size={14} className="animate-spin" /> : <Plus size={14} />} Import and analyse</button>
              </div>
            )}
          </div>
        ))}
      </div>
    </>
  )
  return body
}
