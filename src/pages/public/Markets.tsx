import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '@/lib/supabase'
import {
  TrendingUp, Target, ShieldCheck, BarChart3, Calendar as CalendarIcon, AlertCircle, Clock,
  ChevronDown, Lock, ExternalLink, Sparkles,
} from 'lucide-react'
import { getCookieConsent, DATE_PREF_STORAGE_KEY } from '@/components/CookieConsentBanner'

const TZ = 'Africa/Nairobi'
const dayKey = (d: Date) => new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(d) // YYYY-MM-DD

// Rolling 3-day window, Nairobi calendar days (today, tomorrow, day after)
const DAYS = [0, 1, 2].map((i) => new Date(Date.now() + i * 86_400_000))
const DAY_KEYS = DAYS.map(dayKey)

function initialDay(): string {
  if (getCookieConsent()?.functional !== true) return DAY_KEYS[0]
  try {
    const saved = localStorage.getItem(DATE_PREF_STORAGE_KEY)
    return saved && DAY_KEYS.includes(saved) ? saved : DAY_KEYS[0]
  } catch { return DAY_KEYS[0] }
}

interface Report {
  id: string
  visibility: 'PUBLIC' | 'MEMBERS_ONLY'
  predicted_outcome: string
  prob_home: number; prob_draw: number; prob_away: number
  featured_market: string | null
  featured_selection: string | null
  featured_model_prob: number | null
  featured_market_prob: number | null
  featured_odds: number | null
  edge: number | null
  confidence: 'HIGH' | 'MEDIUM' | 'LOW'
  risk: string
  summary: string
  editorial_summary: string | null
  researched_at: string | null
  published_at: string
  match: {
    kickoff_at: string
    home: { name: string }
    away: { name: string }
    league: { name: string }
  }
}
interface Details { reasoning: string | null; supporting_stats: { key_factors?: string[] } | null; uncertainties: string[] | null }
interface Source { id: string; kind: string; title: string | null; url: string | null }
interface Perf { published: number; settled: number; won: number; roi: number | null }

const CONF: Record<string, string> = { HIGH: 'bg-emerald-50 text-emerald-700', MEDIUM: 'bg-amber-50 text-amber-700', LOW: 'bg-slate-100 text-slate-600' }
const RISK: Record<string, string> = { LOW: 'Low', MODERATE: 'Moderate', HIGH: 'High', VERY_HIGH: 'Very high', INSUFFICIENT_DATA: 'Insufficient data' }
const fmtTime = (iso: string) => new Date(iso).toLocaleTimeString('en-KE', { hour: '2-digit', minute: '2-digit', timeZone: TZ })
const sign = (n: number) => (n > 0 ? `+${n}` : `${n}`)

function ReportCard({ r, isEdge }: { r: Report; isEdge: boolean }) {
  const [open, setOpen] = useState(false)
  const [details, setDetails] = useState<Details | null>(null)
  const [sources, setSources] = useState<Source[]>([])
  const [loading, setLoading] = useState(false)

  async function toggle() {
    const next = !open
    setOpen(next)
    if (next && isEdge && !details && !loading) {
      setLoading(true)
      const [d, s] = await Promise.all([
        supabase.from('analysis_report_details').select('reasoning, supporting_stats, uncertainties').eq('report_id', r.id).maybeSingle(),
        supabase.from('research_sources').select('id, kind, title, url').eq('report_id', r.id),
      ])
      setDetails((d.data as Details) ?? null)
      setSources((s.data as Source[]) ?? [])
      setLoading(false)
    }
  }

  const edge = r.edge
  return (
    <div className="rounded-2xl bg-white border border-black/5 shadow-sm overflow-hidden">
      <div className="p-5">
        <div className="flex items-start justify-between gap-3 mb-1">
          <div className="min-w-0">
            <p className="text-xs font-mono uppercase tracking-wider text-slate-400 mb-1">{r.match.league?.name}</p>
            <p className="font-bold text-navy-950 text-lg leading-snug">
              {r.match.home.name} <span className="text-slate-400 font-normal text-sm">vs</span> {r.match.away.name}
            </p>
          </div>
          <div className="text-right shrink-0">
            <p className="flex items-center gap-1 text-xs text-slate-500 justify-end"><Clock size={12} /> {fmtTime(r.match.kickoff_at)}</p>
            {r.visibility === 'MEMBERS_ONLY' && (
              <span className="inline-block mt-1 text-[10px] font-semibold uppercase tracking-wide bg-navy-950 text-signal-green px-2 py-0.5 rounded-full">BORA EDGE</span>
            )}
          </div>
        </div>

        {r.featured_selection && (
          <p className="text-signal-green font-semibold text-sm mt-2">{r.featured_selection}</p>
        )}
        <p className="text-slate-600 text-sm leading-relaxed mt-2">{r.editorial_summary || r.summary}</p>

        <div className="flex flex-wrap items-center gap-x-6 gap-y-3 mt-4">
          {r.featured_model_prob != null && (
            <div><p className="text-xs text-slate-400">Model</p><p className="text-xl font-bold text-signal-green">{r.featured_model_prob}%</p></div>
          )}
          {r.featured_market_prob != null && (
            <div><p className="text-xs text-slate-400">Market</p><p className="text-xl font-bold text-navy-950">{r.featured_market_prob}%</p></div>
          )}
          {edge != null && (
            <div><p className="text-xs text-slate-400">Edge</p><p className={`text-xl font-bold ${edge > 0 ? 'text-emerald-600' : 'text-slate-500'}`}>{sign(edge)} pts</p></div>
          )}
          {r.featured_odds != null && (
            <div><p className="text-xs text-slate-400">Odds</p><p className="text-xl font-bold text-navy-950">{r.featured_odds}</p></div>
          )}
          <div className="ml-auto flex items-center gap-2">
            <span className={`text-xs font-semibold px-2.5 py-1 rounded-full ${CONF[r.confidence]}`}>{r.confidence.toLowerCase()} confidence</span>
            <span className="text-xs text-slate-500">Risk: {RISK[r.risk] ?? r.risk}</span>
          </div>
        </div>
        {r.featured_selection == null && (
          <p className="text-xs text-slate-400 mt-3">No odds were available for this match, so no edge is shown.</p>
        )}
      </div>

      <button onClick={toggle} className="w-full flex items-center justify-between px-5 py-3 text-sm font-semibold text-navy-950 bg-black/[0.03] hover:bg-black/5 transition-colors">
        <span>Full report</span>
        <ChevronDown size={16} className={`transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>

      {open && (
        <div className="px-5 py-5 border-t border-black/5 text-sm">
          <div className="mb-4">
            <div className="flex h-2.5 rounded-full overflow-hidden bg-black/5">
              <div className="bg-signal-green" style={{ width: `${r.prob_home}%` }} />
              <div className="bg-slate-300" style={{ width: `${r.prob_draw}%` }} />
              <div className="bg-sky-400" style={{ width: `${r.prob_away}%` }} />
            </div>
            <div className="flex justify-between text-xs text-slate-500 mt-1.5">
              <span>{r.match.home.name} {r.prob_home}%</span><span>Draw {r.prob_draw}%</span><span>{r.match.away.name} {r.prob_away}%</span>
            </div>
          </div>

          {!isEdge ? (
            <div className="rounded-xl bg-navy-950 text-white p-4 flex items-start gap-3">
              <Lock size={18} className="text-signal-green shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold">Full reasoning, key factors and sources are part of BORA EDGE.</p>
                <p className="text-white/60 text-xs mt-1">KSh 59 for 7 days. Every published match, up to 6 a day, plus the members-only archive.</p>
                <Link to="/subscription" className="inline-block mt-3 text-xs font-semibold bg-signal-green text-navy-950 px-4 py-2 rounded-full">See BORA EDGE</Link>
              </div>
            </div>
          ) : loading ? (
            <div className="h-16 rounded-xl bg-black/5 animate-pulse" />
          ) : (
            <div className="space-y-4">
              {details?.reasoning && <p className="text-slate-600 leading-relaxed">{details.reasoning}</p>}
              {!!details?.supporting_stats?.key_factors?.length && (
                <div>
                  <p className="font-semibold text-navy-950 mb-1">Key factors</p>
                  <ul className="list-disc pl-5 text-slate-600 space-y-1">{details.supporting_stats.key_factors.map((f, i) => <li key={i}>{f}</li>)}</ul>
                </div>
              )}
              {!!details?.uncertainties?.length && (
                <div>
                  <p className="font-semibold text-navy-950 mb-1">What could make this wrong</p>
                  <ul className="list-disc pl-5 text-slate-600 space-y-1">{details.uncertainties.map((f, i) => <li key={i}>{f}</li>)}</ul>
                </div>
              )}
              {sources.length > 0 && (
                <div>
                  <p className="font-semibold text-navy-950 mb-1">Sources</p>
                  <ul className="space-y-1">
                    {sources.map((s) => (
                      <li key={s.id} className="text-slate-600">
                        {s.url ? (
                          <a href={s.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-signal-green hover:underline">
                            {s.title || s.url} <ExternalLink size={12} />
                          </a>
                        ) : (<span>{s.title}</span>)}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              {r.researched_at && <p className="text-xs text-slate-400">Researched {new Date(r.researched_at).toLocaleString('en-KE', { timeZone: TZ })} (EAT)</p>}
            </div>
          )}
        </div>
      )}
    </div>
  )
}

export default function Markets() {
  const [day, setDay] = useState<string>(initialDay)
  const [reports, setReports] = useState<Report[] | null>(null)
  const [tier, setTier] = useState<'BORA_OPEN' | 'BORA_EDGE'>('BORA_OPEN')
  const [perf, setPerf] = useState<Perf | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    async function load() {
      const from = new Date(Date.now() - 86_400_000).toISOString()
      const to = new Date(Date.now() + 4 * 86_400_000).toISOString()
      const [rep, t, pr] = await Promise.all([
        supabase
          .from('analysis_reports')
          .select(`id, visibility, predicted_outcome, prob_home, prob_draw, prob_away, featured_market, featured_selection,
            featured_model_prob, featured_market_prob, featured_odds, edge, confidence, risk, summary, editorial_summary,
            researched_at, published_at,
            match:matches!inner(kickoff_at, home:teams!matches_home_team_id_fkey(name), away:teams!matches_away_team_id_fkey(name), league:leagues(name))`)
          .eq('is_current', true)
          .not('published_at', 'is', null)
          .gte('match.kickoff_at', from)
          .lte('match.kickoff_at', to),
        supabase.rpc('user_tier'),
        supabase.from('predictions').select('settlement_result, odds_at_publication').not('report_id', 'is', null),
      ])
      if (cancelled) return
      if (rep.error) { setError(rep.error.message); setReports([]) } else {
        const rows = ((rep.data ?? []) as unknown as Report[]).sort((a, b) => a.match.kickoff_at.localeCompare(b.match.kickoff_at))
        setReports(rows)
      }
      if (t.data === 'BORA_EDGE') setTier('BORA_EDGE')

      const preds = (pr.data ?? []) as { settlement_result: string; odds_at_publication: number | null }[]
      const settled = preds.filter((p) => p.settlement_result === 'WON' || p.settlement_result === 'LOST')
      const won = settled.filter((p) => p.settlement_result === 'WON')
      const roi = settled.length
        ? Math.round(((won.reduce((a, p) => a + Number(p.odds_at_publication ?? 0), 0) - settled.length) / settled.length) * 1000) / 10
        : null
      setPerf({ published: preds.length, settled: settled.length, won: won.length, roi })
    }
    load()
    return () => { cancelled = true }
  }, [])

  const dayReports = useMemo(
    () => (reports ?? []).filter((r) => dayKey(new Date(r.match.kickoff_at)) === day),
    [reports, day],
  )
  const isLoading = reports === null
  const isEdge = tier === 'BORA_EDGE'
  const hasMemberOnly = dayReports.some((r) => r.visibility === 'MEMBERS_ONLY')

  const pickDay = (k: string) => {
    setDay(k)
    if (getCookieConsent()?.functional === true) { try { localStorage.setItem(DATE_PREF_STORAGE_KEY, k) } catch { /* storage unavailable */ } }
  }

  return (
    <div className="max-w-5xl mx-auto px-4 py-10 fade-up">
      <div className="mb-8 text-center sm:text-left">
        <p className="inline-flex items-center gap-1.5 text-xs font-display font-semibold uppercase tracking-[0.18em] bg-gradient-to-r from-emerald-600 to-sky-600 bg-clip-text text-transparent mb-2">
          <Sparkles size={14} className="text-emerald-600" /> Markets
        </p>
        <h1 className="text-4xl md:text-5xl font-display font-bold text-navy-950 mb-3">Today and the next two days</h1>
        <p className="text-slate-600 max-w-2xl mx-auto sm:mx-0 text-lg">
          Researched match analysis with the model's probability set against the market's. Each one is reviewed before it goes live.
        </p>
      </div>

      <div className="mb-8">
        <h2 className="text-sm font-bold text-navy-950 uppercase tracking-wider flex items-center gap-2 mb-3">
          <CalendarIcon size={16} className="text-signal-green" /> Select day
        </h2>
        <div className="grid grid-cols-3 gap-2">
          {DAYS.map((d, i) => {
            const k = DAY_KEYS[i]
            const active = k === day
            const count = (reports ?? []).filter((r) => dayKey(new Date(r.match.kickoff_at)) === k).length
            return (
              <button key={k} onClick={() => pickDay(k)}
                className={`rounded-2xl border py-3 transition-all ${active ? 'bg-navy-950 text-white border-navy-950 shadow-md' : 'bg-white text-slate-500 border-black/10 hover:border-signal-green/50'}`}>
                <span className={`block text-xs uppercase font-semibold ${active ? 'text-signal-green' : 'text-slate-400'}`}>
                  {i === 0 ? 'Today' : i === 1 ? 'Tomorrow' : d.toLocaleDateString('en-KE', { weekday: 'short', timeZone: TZ })}
                </span>
                <span className="block text-xl font-bold">{d.toLocaleDateString('en-KE', { day: 'numeric', month: 'short', timeZone: TZ })}</span>
                <span className="block text-[11px] opacity-70">{isLoading ? '…' : `${count} ${count === 1 ? 'analysis' : 'analyses'}`}</span>
              </button>
            )
          })}
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-3">
        <Stat icon={<Target size={16} />} tone="text-sky-500" label="Analyses published" value={perf ? String(perf.published) : '—'} />
        <Stat icon={<ShieldCheck size={16} />} tone="text-signal-yellow" label="Settled results" value={perf ? String(perf.settled) : '—'} />
        <Stat icon={<TrendingUp size={16} />} tone="text-signal-green" label="Hit rate" value={perf && perf.settled ? `${Math.round((perf.won / perf.settled) * 1000) / 10}%` : '—'} />
        <Stat icon={<BarChart3 size={16} />} tone="text-violet-500" label="ROI (flat stake)" value={perf?.roi != null ? `${sign(perf.roi)}%` : '—'} />
      </div>
      <p className="text-xs text-slate-400 mb-10">
        {perf && perf.settled > 0
          ? 'Counted from settled published analyses only, one unit staked at the published odds each. Void results are excluded. Past results do not predict future ones.'
          : 'Results appear here once published matches have finished and been settled. Nothing is estimated in the meantime.'}
      </p>

      {error && (
        <div className="flex items-center gap-3 p-4 mb-6 rounded-2xl bg-red-50 border border-red-200 text-red-700 text-sm">
          <AlertCircle size={18} className="shrink-0" /> Couldn't load analyses right now. Please try again shortly.
        </div>
      )}

      {isLoading ? (
        <div className="space-y-4">{[0, 1].map((i) => <div key={i} className="h-40 rounded-2xl bg-black/5 animate-pulse" />)}</div>
      ) : dayReports.length === 0 ? (
        <div className="text-center py-16 bg-white rounded-2xl border border-black/5 shadow-sm">
          <CalendarIcon size={40} className="mx-auto text-slate-300 mb-4" />
          <h3 className="text-lg font-bold text-navy-950">No analyses for this day yet</h3>
          <p className="text-slate-500 text-sm max-w-sm mx-auto mt-1">We publish only when the research supports it, so some days have few or none. Check back later.</p>
        </div>
      ) : (
        <div className="space-y-4">
          {dayReports.map((r) => <ReportCard key={r.id} r={r} isEdge={isEdge} />)}
        </div>
      )}

      {!isEdge && !isLoading && (
        <div className="mt-6 rounded-2xl bg-navy-950 text-white p-5 flex flex-col sm:flex-row sm:items-center gap-4">
          <div className="flex-1">
            <p className="font-display font-bold text-lg"><span className="text-signal-green">BORA EDGE</span> · KSh 59 / 7 days</p>
            <p className="text-white/60 text-sm mt-1">
              {hasMemberOnly ? "Some of today's analyses are for members. " : ''}All published matches, up to 6 a day, with full reports, sources and the members-only archive. BORA OPEN stays free with up to 3 a day.
            </p>
          </div>
          <Link to="/subscription" className="text-center text-sm font-semibold bg-signal-green text-navy-950 px-5 py-2.5 rounded-full">Get BORA EDGE</Link>
        </div>
      )}

      <div className="mt-10 rounded-2xl bg-black/[0.03] border border-black/5 p-5">
        <h3 className="font-display font-bold text-navy-950 mb-1">How these are made</h3>
        <p className="text-slate-600 text-sm leading-relaxed">
          Each analysis starts with research from cited web sources. The model turns it into probabilities, and we remove the bookmaker's margin from the odds to get the market's own probability. The edge is the gap, in percentage points. Every analysis is reviewed before publication. <strong className="text-navy-950">Nothing here is guaranteed.</strong>
        </p>
      </div>
      <p className="text-xs text-slate-400 text-center mt-6">
        OddsBora is an analytics platform, not a bookmaker. For information only. Gambling involves risk. 18+ only. Please play responsibly.
      </p>
    </div>
  )
}

function Stat({ icon, tone, label, value }: { icon: React.ReactNode; tone: string; label: string; value: string }) {
  return (
    <div className="glass-panel-light p-4 rounded-2xl">
      <div className={`flex items-center gap-2 ${tone} mb-1`}>{icon}<span className="text-[11px] font-mono uppercase tracking-wider">{label}</span></div>
      <p className="text-2xl font-bold text-navy-950">{value}</p>
    </div>
  )
}
