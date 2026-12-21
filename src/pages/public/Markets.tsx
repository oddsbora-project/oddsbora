import { useAuth } from '@/lib/auth-context'
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '@/lib/supabase'
import { useLiveTick } from '@/lib/live'
import {
  Calendar as CalendarIcon, AlertCircle, Clock,
  ChevronDown, Sparkles, ArrowRight, Lock, ShieldCheck,
} from 'lucide-react'
import { useRole } from '@/lib/useRole'
import { USAGE_EVENT, durationLabel, useMySubscription, usePlans } from '@/lib/subscription'
import { SocialRow } from '@/components/SocialLinks'
import { getCookieConsent, DATE_PREF_STORAGE_KEY } from '@/components/CookieConsentBanner'

const TZ = 'Africa/Nairobi'
const DAY_MS = 86_400_000
const dayKey = (d: Date) => new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(d) // YYYY-MM-DD
const keyToDate = (k: string) => new Date(`${k}T12:00:00+03:00`)
const shiftKey = (k: string, n: number) => dayKey(new Date(keyToDate(k).getTime() + n * DAY_MS))
const dayStart = (k: string) => new Date(`${k}T00:00:00+03:00`).toISOString()
const TODAY = dayKey(new Date())
const PUBLISH_END = shiftKey(TODAY, 2) // rolling 3-day publishing window

function initialDay(): string {
  if (getCookieConsent()?.functional !== true) return TODAY
  try { return localStorage.getItem(DATE_PREF_STORAGE_KEY) || TODAY } catch { return TODAY }
}

type Sections = Partial<Record<string, { text?: string; items?: string[] } | null>>
interface Team { name: string; logo_url: string | null }
interface Report {
  id: string
  visibility: 'PUBLIC' | 'MEMBERS_ONLY'
  prob_home: number; prob_draw: number; prob_away: number
  featured_selection: string | null
  featured_model_prob: number | null
  featured_market_prob: number | null
  featured_odds: number | null
  pick_source?: 'ai' | 'admin'
  edge: number | null
  confidence: 'HIGH' | 'MEDIUM' | 'LOW'
  risk: string
  summary: string
  editorial_summary: string | null
  researched_at: string | null
  published_at: string
  markets: { probabilities?: Record<string, Record<string, number>> } | null
  match: {
    id: string; kickoff_at: string; status: string; home_score: number | null; away_score: number | null
    home: Team; away: Team; league: { name: string; country: string | null; logo_url: string | null } | null
  }
}
interface Details { extended: { deep_dive?: { title: string; body: string }[] } | null; reasoning: string | null; supporting_stats: { key_factors?: string[]; research_notes?: string | null; sections?: Sections } | null; uncertainties: string[] | null }
type TeamForm = { results: string[]; latest: string | null }
type Form = { home: TeamForm; away: TeamForm }
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
// Last five results come from the research stored with each analysis. They are stored oldest first, so they are reversed here:
// the first square is always the most recent match.
function parseForm(items: string[] | undefined, home: string, away: string): Form | null {
  if (!items?.length) return null
  const pick = (name: string, idx: number): TeamForm => {
    const line = items.find((x) => x.toLowerCase().startsWith(name.toLowerCase() + ':')) ?? items[idx] ?? ''
    const m = line.match(/last 5 \(oldest to newest\)\s+((?:[WDL]\s?){1,5})/i)
    const results = m ? m[1].trim().split(/\s+/).map((x) => x.toUpperCase()).reverse() : []
    const l = line.match(/Latest:\s*(\d{4})-(\d{2})-(\d{2})\s+([^;]+)/)
    return { results, latest: l ? `${Number(l[3])} ${MON[Number(l[2]) - 1]}: ${l[4].trim()}` : null }
  }
  const f = { home: pick(home, 0), away: pick(away, 1) }
  return f.home.results.length || f.away.results.length ? f : null
}
// Keeps wording clean: no raw field names and no provider, bookmaker or model names.
const clean = (t: string) => t
  .replace(/\bbtts_yes\b/gi, 'both teams to score').replace(/\bbtts_no\b/gi, 'not both teams to score')
  .replace(/\bover_2_5\b/gi, 'over 2.5 goals').replace(/\bunder_2_5\b/gi, 'under 2.5 goals')
  .replace(/\s*\(?(football-data\.org|gemini[\w .-]*|betika)\)?/gi, '')

const FORM_STYLE: Record<string, string> = { W: 'bg-emerald-500 text-[#fff]', L: 'bg-red-500 text-[#fff]', D: 'bg-slate-300 text-slate-700' }
const FORM_WORD: Record<string, string> = { W: 'Win', D: 'Draw', L: 'Loss' }
function FormPanel({ form, home, away }: { form: Form; home: string; away: string }) {
  return (
    <div className="mt-3 rounded-xl border border-black/5 bg-slate-50/70 px-3 py-2.5">
      <div className="flex items-center justify-between gap-2">
        <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Recent form · last 5</p>
        <p className="flex items-center gap-2 text-[10px] text-slate-500">
          {(['W', 'D', 'L'] as const).map((k) => <span key={k} className="inline-flex items-center gap-1"><span className={`inline-block w-2.5 h-2.5 rounded-[3px] ${FORM_STYLE[k].split(' ')[0]}`} />{FORM_WORD[k]}</span>)}
        </p>
      </div>
      <div className="mt-2 space-y-2">
        {([[home, form.home], [away, form.away]] as [string, TeamForm][]).map(([name, f], ti) => f.results.length > 0 && (
          <div key={ti}>
            <div className="flex items-center gap-3">
              <span className="w-[84px] shrink-0 truncate text-xs font-semibold text-navy-950">{name}</span>
              <span className="flex items-center gap-1.5" aria-label={'Latest first: ' + f.results.map((x) => FORM_WORD[x] ?? x).join(', ')}>
                {f.results.map((x, i) => (
                  <span key={i} title={FORM_WORD[x] ?? x} style={{ animationDelay: `${i * 50}ms` }}
                    className={`mk-pop w-[22px] h-[22px] rounded-md text-[11px] font-bold leading-none flex items-center justify-center ${FORM_STYLE[x] ?? 'bg-slate-200 text-slate-600'} ${i === 0 ? 'ring-2 ring-offset-1 ring-navy-950' : 'opacity-90'}`}>{x}</span>
                ))}
              </span>
            </div>
            {f.latest && <p className="mt-1 pl-[96px] text-[10px] text-slate-500 truncate"><b className="text-navy-950">Latest</b> · {f.latest}</p>}
          </div>
        ))}
      </div>
      <p className="mt-2 text-[10px] text-slate-400">Read left to right: the first square (outlined) is the most recent match, then older ones.</p>
    </div>
  )
}
interface Perf { settled: number; won: number; lost: number; voided: number; published: number; roi_stakes: number; roi_profit: number | null; current_streak: { type: string; len: number } | null; recent?: { result: string }[] }

const CONF: Record<string, string> = { HIGH: 'bg-emerald-50 text-emerald-700', MEDIUM: 'bg-amber-50 text-amber-700', LOW: 'bg-slate-100 text-slate-600' }
const RISK: Record<string, string> = { LOW: 'Low', MODERATE: 'Moderate', HIGH: 'High', VERY_HIGH: 'Very high', INSUFFICIENT_DATA: 'Insufficient data' }
const SECTION_LABELS: [string, string][] = [
  ['form', 'Recent form'], ['h2h', 'Head-to-head'], ['standings', 'League standings'], ['home_away', 'Home and away performance'],
  ['goals', 'Goals statistics'], ['xg', 'Expected goals (xG)'], ['btts', 'Both teams to score'], ['overs', 'Over 1.5 and Over 2.5'],
  ['injuries', 'Injuries and suspensions'], ['lineups', 'Expected or confirmed lineups'], ['tactics', 'Tactical considerations'],
]
const fmtTime = (iso: string) => new Date(iso).toLocaleTimeString('en-KE', { hour: '2-digit', minute: '2-digit', timeZone: TZ, hour12: false })
const sign = (n: number) => (n > 0 ? `+${n}` : `${n}`)

const STYLE = `
@keyframes mk-rise { from { opacity: 0; transform: translateY(14px) scale(.985); } to { opacity: 1; transform: none; } }
@keyframes mk-sheen { 0% { background-position: -200% 0; } 100% { background-position: 200% 0; } }
@keyframes mk-live { 0%,100% { box-shadow: 0 0 0 0 rgba(239,68,68,.35); } 50% { box-shadow: 0 0 0 6px rgba(239,68,68,0); } }
@keyframes mk-pop { 0% { transform: scale(.6); opacity: 0; } 60% { transform: scale(1.12); } 100% { transform: scale(1); opacity: 1; } }
@keyframes mk-flick { 0%,100% { transform: translateY(0) scale(1) rotate(-3deg); } 25% { transform: translateY(-2px) scale(1.1) rotate(2deg); } 50% { transform: translateY(0) scale(.96) rotate(-2deg); } 75% { transform: translateY(-1px) scale(1.06) rotate(3deg); } }
@keyframes mk-glow { 0%,100% { box-shadow: 0 0 0 0 rgba(34,197,94,0), 0 0 8px 0 rgba(34,197,94,.22); } 50% { box-shadow: 0 0 0 3px rgba(34,197,94,.12), 0 0 18px 3px rgba(34,197,94,.42); } }
@keyframes mk-enter { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: none; } }
@keyframes mk-breathe { 0%,100% { opacity: .45; } 50% { opacity: .9; } }
.mk-rise { animation: mk-rise .55s cubic-bezier(.22,1,.36,1) both; }
.mk-enter { animation: mk-enter .6s cubic-bezier(.22,1,.36,1) both; }
.mk-glow { animation: mk-glow 3.4s ease-in-out infinite; }
.mk-live-card { animation: mk-live 2.4s ease-in-out infinite; }
.mk-pop { animation: mk-pop .45s cubic-bezier(.22,1,.36,1) both; }
.mk-sheen { background: linear-gradient(100deg, transparent 30%, rgba(34,197,94,.14) 50%, transparent 70%); background-size: 200% 100%; animation: mk-sheen 3.2s linear infinite; }
@media (prefers-reduced-motion: reduce) { .mk-rise, .mk-live-card, .mk-pop, .mk-sheen, .mk-glow, .mk-enter { animation: none !important; } }
`

// Clock estimated from kick-off (the free data feed has no match minute). Half-time is assumed to be about 15 minutes.
function liveClock(kickoffIso: string, nowMs: number): string {
  const e = Math.floor((nowMs - new Date(kickoffIso).getTime()) / 60000)
  if (e < 1) return "1st half 1'"
  if (e <= 45) return `1st half ${e}'`
  if (e <= 47) return "1st half 45+'"
  if (e <= 62) return 'Half-time'
  const m = e - 15
  return m > 90 ? "2nd half 90+'" : `2nd half ${m}'`
}
function useNow(active: boolean, every = 30_000) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    if (!active) return
    const id = setInterval(() => setNow(Date.now()), every)
    return () => clearInterval(id)
  }, [active, every])
  return now
}
function useCountUp(target: number | null, ms = 900) {
  const [v, setV] = useState(0)
  useEffect(() => {
    if (target == null) return
    let raf = 0; const t0 = performance.now()
    const tick = (n: number) => { const t = Math.min(1, (n - t0) / ms); setV(target * (1 - Math.pow(1 - t, 3))); if (t < 1) raf = requestAnimationFrame(tick) }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [target, ms])
  return v
}

function Crest({ team, size = 28 }: { team: Team; size?: number }) {
  const [broken, setBroken] = useState(false)
  const initials = team.name.split(/\s+/).map((w) => w[0]).join('').slice(0, 3).toUpperCase()
  if (team.logo_url && !broken) {
    return <img src={team.logo_url} alt="" width={size} height={size} loading="lazy" onError={() => setBroken(true)} className="object-contain shrink-0" style={{ width: size, height: size }} />
  }
  return (
    <span className="shrink-0 rounded-full bg-navy-950 text-white font-bold flex items-center justify-center" style={{ width: size, height: size, fontSize: size * 0.36 }}>
      {initials}
    </span>
  )
}

function StatusChip({ r, result }: { r: Report; result?: string }) {
  const m = r.match
  const now = useNow(m.status === 'LIVE')
  const clock = liveClock(m.kickoff_at, now)
  if (m.status === 'LIVE' && (result === 'WON' || result === 'LOST')) {
    const won = result === 'WON'
    return (
      <span className="inline-flex items-center gap-1.5">
        <span className={`mk-pop text-[10px] font-bold uppercase px-2 py-0.5 rounded-full ${won ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-700'}`}>{won ? 'Won' : 'Lost'}</span>
        <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-red-50 text-red-600"><span className="w-1.5 h-1.5 rounded-full bg-red-500 animate-pulse" /><span className="tabular-nums">{clock}</span></span>
      </span>
    )
  }
  if (result === 'WON') return <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700">Won</span>
  if (result === 'LOST') return <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-red-100 text-red-700">Lost</span>
  if (result === 'VOID') return <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-slate-100 text-slate-600">Void</span>
  if (m.status === 'LIVE') return <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-red-50 text-red-600"><span className="w-1.5 h-1.5 rounded-full bg-red-500 animate-pulse" />Live <span className="tabular-nums">{clock}</span></span>
  if (m.status === 'POSTPONED' || m.status === 'CANCELLED') return <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-amber-50 text-amber-700">{m.status.toLowerCase()}</span>
  if (m.status === 'FINISHED') return <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-slate-100 text-slate-600">Completed</span>
  return null
}

function Metric({ label, value, tone = 'text-navy-950' }: { label: string; value: string; tone?: string }) {
  return (
    <div className="min-w-0">
      <p className="text-[10px] uppercase tracking-wide text-slate-400">{label}</p>
      <p className={`text-base font-bold leading-tight ${tone}`}>{value}</p>
    </div>
  )
}

function AllowanceBar() {
  const { sub } = useMySubscription()
  if (!sub || sub.unlimited || sub.daily_limit == null) return null
  return (
    <div className="flex items-center justify-between gap-2 rounded-xl border border-black/5 bg-white px-3 py-2 text-xs text-slate-500">
      <span><b className="text-navy-950">{sub.plan_name}</b> · full analyses today</span>
      <span className="font-semibold text-navy-950">{sub.used_today} of {sub.daily_limit} used</span>
    </div>
  )
}

function ReportCard({ r, result, index, isAdmin, form }: { r: Report; result?: string; index: number; isAdmin: boolean; form?: Form | null }) {
  const [open, setOpen] = useState(false)
  const [details, setDetails] = useState<Details | null>(null)
  const [loading, setLoading] = useState(false)
  const [lock, setLock] = useState<{ reason: string; used?: number; limit?: number } | null>(null)
  const m = r.match
  const finished = (m.status === 'FINISHED' || m.status === 'LIVE') && m.home_score != null && m.away_score != null

  async function toggle() {
    const next = !open
    setOpen(next)
    if (next && !details && !loading) {
      setLoading(true); setLock(null)
      // the server counts this analysis against today's allowance (once per report) and unlocks its details
      const u = await supabase.rpc('unlock_analysis', { p_report: r.id })
      const ur = u.data as { ok: boolean; reason?: string; used?: number; limit?: number } | null
      if (u.error || !ur?.ok) {
        setLock({ reason: u.error ? 'signin' : (ur?.reason ?? 'not_available'), used: ur?.used, limit: ur?.limit })
        setLoading(false); return
      }
      window.dispatchEvent(new Event(USAGE_EVENT))
      const d = await supabase.from('analysis_report_details').select('reasoning, supporting_stats, uncertainties, extended').eq('report_id', r.id).maybeSingle()
      setDetails((d.data as Details) ?? null)
      setLoading(false)
    }
  }

  const sections = details?.supporting_stats?.sections
  return (
    <article style={{ animationDelay: `${Math.min(index, 8) * 70}ms` }}
      className={`mk-rise rounded-2xl bg-white border shadow-sm overflow-hidden transition-shadow hover:shadow-md ${m.status === 'LIVE' ? 'border-red-200 mk-live-card' : 'border-black/10'}`}>
      <div className="px-4 pt-3 pb-3">
        <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500">
          <span className="flex items-center gap-1.5 min-w-0">
            {m.league?.logo_url && <img src={m.league.logo_url} alt="" className="w-4 h-4 object-contain" loading="lazy" />}
            <span className="font-mono uppercase tracking-wide truncate">{m.league?.name}{m.league?.country ? ` · ${m.league.country}` : ''}</span>
          </span>
          <span className="flex items-center gap-2 shrink-0">
            <StatusChip r={r} result={result} />
            <span className="flex items-center gap-1"><Clock size={11} />{fmtTime(m.kickoff_at)} EAT</span>
          </span>
        </div>

        <div className="mt-2.5 space-y-1.5">
          {[{ t: m.home, s: m.home_score }, { t: m.away, s: m.away_score }].map(({ t, s }, i) => (
            <div key={i} className="flex items-center gap-2.5">
              <Crest team={t} />
              <span className="font-semibold text-navy-950 flex-1 truncate">{t.name}</span>
              {finished && <span className={`font-bold tabular-nums ${m.status === 'LIVE' ? 'text-red-600 text-xl' : 'text-navy-950 text-lg'}`}>{s}</span>}
            </div>
          ))}
        </div>

        {form && <FormPanel form={form} home={m.home.name} away={m.away.name} />}

        <div className={`mt-3 rounded-xl border px-3 py-2.5 transition-colors ${result === 'WON' ? 'bg-emerald-50 border-emerald-200' : result === 'LOST' ? 'bg-red-50 border-red-200' : 'bg-slate-50 border-black/5'}`}>
          <div className="flex items-center justify-between gap-2 mb-2">
            <p className="text-sm font-semibold text-signal-green truncate">{r.featured_selection ?? 'No featured selection'}</p>
            <span className="flex items-center gap-1.5 shrink-0">
              {r.pick_source === 'admin' && <span className="text-[9px] font-bold uppercase tracking-wide bg-amber-100 text-amber-800 px-2 py-0.5 rounded-full">Editor's pick</span>}
              {isAdmin && <span className="text-[9px] font-bold uppercase tracking-wide bg-violet-100 text-violet-700 px-2 py-0.5 rounded-full">Admin view</span>}
              {r.visibility === 'MEMBERS_ONLY' ? <span className="text-[9px] font-bold uppercase tracking-wide bg-navy-950 text-signal-green px-2 py-0.5 rounded-full">Premium</span> : isAdmin && <span className="text-[9px] font-bold uppercase tracking-wide bg-slate-100 text-slate-600 px-2 py-0.5 rounded-full">Public</span>}
            </span>
          </div>
          {r.featured_selection ? (
            <div className="grid grid-cols-4 gap-2">
              <Metric label="Model" value={r.featured_model_prob != null ? `${r.featured_model_prob}%` : '—'} tone="text-signal-green" />
              <Metric label="Market" value={r.featured_market_prob != null ? `${r.featured_market_prob}%` : 'N/A'} />
              <Metric label="Edge" value={r.edge != null ? `${sign(r.edge)} pts` : 'N/A'} tone={r.edge != null && r.edge > 0 ? 'text-emerald-600' : 'text-slate-500'} />
              <Metric label="Odds" value={r.featured_odds != null ? String(r.featured_odds) : 'N/A'} />
            </div>
          ) : (
            <p className="text-xs text-slate-500">No pick has been published for this match.</p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2 mt-2.5 text-xs">
          <span className={`font-semibold px-2.5 py-0.5 rounded-full ${CONF[r.confidence]}`}>{r.confidence.toLowerCase()} confidence</span>
          <span className="text-slate-500">Risk: {RISK[r.risk] ?? r.risk}</span>
          <span className="ml-auto text-slate-400 text-[11px]">Published {new Date(r.published_at).toLocaleDateString('en-KE', { day: 'numeric', month: 'short', timeZone: TZ })} {fmtTime(r.published_at)}</span>
        </div>
      </div>

      <button onClick={toggle} aria-expanded={open}
        className="w-full flex items-center justify-between px-4 py-2.5 text-sm font-semibold text-navy-950 bg-black/[0.03] hover:bg-black/5 transition-colors border-t border-black/5">
        <span>Full intelligence report</span>
        <ChevronDown size={16} className={`transition-transform duration-300 ${open ? 'rotate-180' : ''}`} />
      </button>

      <div className={`grid transition-all duration-300 ease-out ${open ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'}`}>
        <div className="overflow-hidden">
          <div className="px-4 py-4 border-t border-black/5 text-sm space-y-4">
            <p className="text-slate-600 leading-relaxed">{clean(r.editorial_summary || r.summary)}</p>

            <div>
              <div className="flex h-2.5 rounded-full overflow-hidden bg-black/5">
                <div className="bg-signal-green" style={{ width: `${r.prob_home}%` }} />
                <div className="bg-slate-300" style={{ width: `${r.prob_draw}%` }} />
                <div className="bg-sky-400" style={{ width: `${r.prob_away}%` }} />
              </div>
              <div className="flex justify-between text-xs text-slate-500 mt-1.5 gap-2">
                <span className="truncate">{m.home.name} {r.prob_home}%</span><span>Draw {r.prob_draw}%</span><span className="truncate text-right">{m.away.name} {r.prob_away}%</span>
              </div>
            </div>

            {lock ? (
              <div className="rounded-xl border border-black/10 bg-navy-950 p-4 text-white">
                <p className="flex items-center gap-1.5 font-display font-bold"><Lock size={15} className="text-signal-green" />
                  {lock.reason === 'signin' ? 'Sign in to open the full report' : lock.reason === 'limit_reached' ? "You've used today's analyses" : 'Not available on your plan'}</p>
                <p className="mt-1 text-xs text-white/65">
                  {lock.reason === 'signin' ? 'A free RADA account gives you full analyses every day.'
                    : lock.reason === 'limit_reached' ? `Your plan includes ${lock.limit} full analyses a day (${lock.used} used). It resets at midnight EAT. Reports you already opened stay open.`
                    : 'Upgrade to see members-only analyses.'}
                </p>
                <Link to={lock.reason === 'signin' ? '/login' : '/subscription'} className="mt-3 inline-block rounded-full bg-signal-green px-4 py-2 text-xs font-bold text-navy-950">
                  {lock.reason === 'signin' ? 'Sign in' : 'See plans'}
                </Link>
              </div>
            ) : loading ? (
              <div className="h-16 rounded-xl bg-black/5 animate-pulse" />
            ) : (
              <>
                {r.markets?.probabilities && (
                  <div className="rounded-xl border border-black/5 bg-slate-50 p-3">
                    <p className="text-xs font-semibold text-navy-950 mb-2">Model view across markets</p>
                    <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-xs text-slate-600">
                      {([['MATCH_WINNER', 'home', `${m.home.name} win`], ['MATCH_WINNER', 'draw', 'Draw'], ['MATCH_WINNER', 'away', `${m.away.name} win`], ['DOUBLE_CHANCE', 'x1', `${m.home.name} or draw`], ['DOUBLE_CHANCE', 'x2', `${m.away.name} or draw`], ['BTTS', 'yes', 'Both teams to score'], ['OVER_UNDER_1_5', 'over', 'Over 1.5 goals'], ['OVER_UNDER_2_5', 'over', 'Over 2.5 goals']] as const).map(([mk, k, l]) => {
                        const v = r.markets?.probabilities?.[mk]?.[k]
                        return v == null ? null : <div key={mk + k} className="flex justify-between gap-2"><span className="truncate">{l}</span><b className="text-navy-950 tabular-nums">{v}%</b></div>
                      })}
                    </div>
                    <p className="mt-2 text-[11px] text-slate-400">For context only. Just the featured pick above is published and tracked.</p>
                  </div>
                )}
                {!!details?.extended?.deep_dive?.length ? (
                  <div>
                    <p className="font-display font-bold text-navy-950 mb-2 flex items-center gap-1.5"><Sparkles size={14} className="text-signal-green" /> Deep analysis</p>
                    <ol className="relative border-l-2 border-signal-green/30 ml-2 space-y-4">
                      {details.extended.deep_dive.map((d, i) => (
                        <li key={i} className="mk-rise pl-4 relative" style={{ animationDelay: `${i * 60}ms` }}>
                          <span className="absolute -left-[9px] top-0.5 w-4 h-4 rounded-full bg-white border-2 border-signal-green text-[8px] font-bold text-signal-green flex items-center justify-center">{i + 1}</span>
                          <p className="font-semibold text-navy-950 text-[13px]">{d.title}</p>
                          <p className="text-slate-600 leading-relaxed mt-0.5">{clean(d.body)}</p>
                        </li>
                      ))}
                    </ol>
                  </div>
                ) : details?.reasoning && <p className="text-slate-600 leading-relaxed whitespace-pre-line">{clean(details.reasoning)}</p>}
                {!!details?.extended?.deep_dive?.length && details?.reasoning && (
                  <div className="rounded-xl bg-slate-50 border border-black/5 p-3"><p className="text-xs font-semibold text-navy-950 mb-1">How the numbers were reached</p><p className="text-xs text-slate-600 leading-relaxed whitespace-pre-line">{clean(details.reasoning)}</p></div>
                )}
                {!!details?.supporting_stats?.key_factors?.length && (
                  <div><p className="font-semibold text-navy-950 mb-1">Key supporting factors</p>
                    <ul className="list-disc pl-5 text-slate-600 space-y-1">{details.supporting_stats.key_factors.map((f, i) => <li key={i}>{clean(f)}</li>)}</ul></div>
                )}
                {!!details?.uncertainties?.length && (
                  <div><p className="font-semibold text-navy-950 mb-1">What could invalidate this prediction</p>
                    <ul className="list-disc pl-5 text-slate-600 space-y-1">{details.uncertainties.map((f, i) => <li key={i}>{clean(f)}</li>)}</ul></div>
                )}
                <div>
                  <p className="font-semibold text-navy-950 mb-2">Match data</p>
                  <div className="grid sm:grid-cols-2 gap-2">
                    {SECTION_LABELS.map(([k, label]) => {
                      const s = sections?.[k]
                      const has = !!(s && (s.text || s.items?.length))
                      return (
                        <div key={k} className="rounded-xl border border-black/5 bg-slate-50 p-3">
                          <p className="text-xs font-semibold text-navy-950">{label}</p>
                          {has ? (
                            <>
                              {s?.text && <p className="text-xs text-slate-600 mt-1 leading-relaxed">{s.text}</p>}
                              {s?.items && <ul className="list-disc pl-4 text-xs text-slate-600 mt-1 space-y-0.5">{s.items.map((x, i) => <li key={i}>{clean(x)}</li>)}</ul>}
                            </>
                          ) : <p className="text-xs text-slate-400 mt-1">Not available for this analysis.</p>}
                        </div>
                      )
                    })}
                  </div>
                </div>
                {r.researched_at && <p className="text-xs text-slate-400">Research verified {new Date(r.researched_at).toLocaleString('en-KE', { timeZone: TZ })} EAT</p>}
              </>
            )}
          </div>
        </div>
      </div>
    </article>
  )
}

export default function Markets() {
  const [day, setDay] = useState<string>(initialDay)
  const [reports, setReports] = useState<Record<string, Report>>({})
  const [results, setResults] = useState<Record<string, string>>({})
  const [loadedFor, setLoadedFor] = useState<string | null>(null)
  const [perf, setPerf] = useState<Perf | null>(null)
  const [forms, setForms] = useState<Record<string, Form | null>>({})
  const [error, setError] = useState<string | null>(null)
  const stripRef = useRef<HTMLDivElement>(null)
  const { isAdmin } = useRole()
  const { user } = useAuth()
  const tick = useLiveTick(['analysis_reports', 'matches', 'predictions'])

  // Fetch the selected day plus three days either side, so the date strip can show where analyses exist.
  const loadAround = useCallback(async (k: string) => {
    const from = dayStart(shiftKey(k, -3)); const to = dayStart(shiftKey(k, 4))
    const rep = await supabase
      .from('analysis_reports')
      .select(`id, visibility, prob_home, prob_draw, prob_away, featured_selection, featured_model_prob, featured_market_prob,
        featured_odds, pick_source, edge, confidence, risk, summary, editorial_summary, researched_at, published_at, markets,
        match:matches!inner(id, kickoff_at, status, home_score, away_score,
          home:teams!matches_home_team_id_fkey(name, logo_url), away:teams!matches_away_team_id_fkey(name, logo_url),
          league:leagues(name, country, logo_url))`)
      .eq('is_current', true).not('published_at', 'is', null)
      .gte('match.kickoff_at', from).lt('match.kickoff_at', to)
    if (rep.error) { setError(rep.error.message); setLoadedFor(k); return }
    setError(null)
    const rows = (rep.data ?? []) as unknown as Report[]
    setReports((prev) => {
      // matches inside the loaded window are replaced, so anything deleted or taken down in the admin area disappears here too
      const n: Record<string, Report> = {}
      const f0 = new Date(from).getTime(), t0 = new Date(to).getTime()
      Object.values(prev).forEach((x) => { const t = new Date(x.match.kickoff_at).getTime(); if (t < f0 || t >= t0) n[x.id] = x })
      rows.forEach((x) => { n[x.id] = x })
      return n
    })
    if (rows.length) {
      const pr = await supabase.from('predictions').select('report_id, settlement_result').in('report_id', rows.map((x) => x.id))
      setResults((prev) => { const n = { ...prev }; (pr.data ?? []).forEach((p: { report_id: string; settlement_result: string }) => { if (p.settlement_result !== 'PENDING') n[p.report_id] = p.settlement_result }); return n })
    }
    if (rows.length) {
      const fr = await supabase.rpc('report_forms', { p_ids: rows.map((x) => x.id) })
      const byId = new Map(rows.map((x) => [x.id, x]))
      setForms((prev) => {
        const n = { ...prev }
        ;((fr.data ?? []) as unknown as { report_id: string; form: { items?: string[] } | null }[]).forEach((d) => {
          const rp = byId.get(d.report_id); if (rp) n[d.report_id] = parseForm(d.form?.items, rp.match.home.name, rp.match.away.name)
        })
        return n
      })
    }
    setLoadedFor(k)
  }, [])

  useEffect(() => { loadAround(day) }, [day, loadAround, tick])
  // Live centre: refresh about every 60s while a match in view is live or should be in play.
  const liveNow = useMemo(() => Object.values(reports).some((r) => {
    const t = new Date(r.match.kickoff_at).getTime()
    return r.match.status === 'LIVE' || (r.match.status === 'SCHEDULED' && t < Date.now() && Date.now() - t < 3 * 3600_000)
  }), [reports])
  useEffect(() => {
    if (!liveNow) return
    const id = setInterval(() => { if (!document.hidden) loadAround(day) }, 60_000)
    return () => clearInterval(id)
  }, [liveNow, day, loadAround])
  useEffect(() => {
    supabase.rpc('performance_centre').then(({ data }) => { if (data) setPerf(data as Perf) })
  }, [])
  useEffect(() => { stripRef.current?.querySelector('[data-active="true"]')?.scrollIntoView({ inline: 'center', block: 'nearest' }) }, [day])

  const all = useMemo(() => Object.values(reports), [reports])
  const byDay = useMemo(() => {
    const m: Record<string, Report[]> = {}
    all.forEach((r) => { (m[dayKey(new Date(r.match.kickoff_at))] ||= []).push(r) })
    Object.values(m).forEach((a) => a.sort((x, y) => x.match.kickoff_at.localeCompare(y.match.kickoff_at)))
    return m
  }, [all])

  const dayReports = byDay[day] ?? []
  const isLoading = loadedFor !== day
  const { sub } = useMySubscription()
  // The upgrade banner is hidden for admins and MZITO members. SHIKA members are only offered the plan above theirs.
  const isTop = isAdmin || sub?.status === 'admin' || (sub?.status === 'active' && sub.plan === 'mzito')
  const paidPlans = usePlans().filter((p) => p.price_kes > 0 && !(sub?.status === 'active' && sub.plan === 'shika' && p.slug === 'shika'))
  const isArchive = day < TODAY
  const strip = useMemo(() => Array.from({ length: 9 }, (_, i) => shiftKey(day < TODAY || day > PUBLISH_END ? day : TODAY, i - 3)), [day])

  const pickDay = (k: string) => {
    if (!k) return
    setDay(k)
    if (getCookieConsent()?.functional === true) { try { localStorage.setItem(DATE_PREF_STORAGE_KEY, k) } catch { /* storage unavailable */ } }
  }


  const hitN = perf && perf.settled > 0 ? (perf.won / perf.settled) * 100 : null
  const roiN = perf && perf.roi_stakes > 0 && perf.roi_profit != null ? (perf.roi_profit / perf.roi_stakes) * 100 : null
  const cSet = useCountUp(perf ? perf.settled : null), cHit = useCountUp(hitN), cRoi = useCountUp(roiN)
  // Three or more wins in a row switches the fire badge on; the number is always the real settled streak.
  const run = perf?.current_streak?.type === 'WON' ? perf.current_streak.len : 0
  const hot = run >= 3
  // Last ten settled results, oldest to newest. Losses are shown with the wins.
  const formDots = useMemo(() => (perf?.recent ?? []).slice(0, 10).map((x) => x.result).reverse(), [perf])

  return (
    <div className="max-w-3xl mx-auto px-4 py-6 fade-up">
      <style>{STYLE}</style>
      {/* Intelligence centre: title, verified record and proof in one premium card */}
      <Link to="/performance" className="group mb-5 block mk-enter">
        <div className="rounded-[22px] bg-gradient-to-br from-emerald-400/60 via-white/10 to-sky-400/40 p-px shadow-[0_10px_30px_-12px_rgba(7,24,43,.55)]">
          <div className="relative overflow-hidden rounded-[21px] bg-gradient-to-b from-[#0a2036] to-[#06121f] px-4 pb-3 pt-3.5 text-white">
            <div className="pointer-events-none absolute -right-10 -top-14 h-36 w-36 rounded-full bg-signal-green/20 blur-[56px]" />
            {hot && <div className="pointer-events-none absolute -bottom-14 left-4 h-24 w-44 rounded-full bg-orange-500/25 blur-[48px]" style={{ animation: 'mk-breathe 3.6s ease-in-out infinite' }} />}

            <div className="relative flex items-center justify-between gap-2">
              <p className="inline-flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.2em] text-emerald-300"><Sparkles size={11} /> Intelligence centre</p>
              <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/30 bg-emerald-400/10 px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider text-emerald-300"><ShieldCheck size={10} /> Verified record</span>
            </div>
            <h1 className="relative mt-1.5 font-display text-[16px] font-bold leading-tight tracking-tight text-white sm:text-xl" style={{ textWrap: 'balance' } as CSSProperties}>Clearer insights. One match at a time.</h1>

            <div className="relative mt-3 flex items-stretch gap-1.5">
              {hot && (
                <div className="flex shrink-0 items-center gap-1.5 rounded-xl border border-orange-400/40 bg-gradient-to-br from-orange-500/25 to-amber-300/10 px-2.5 py-1.5">
                  <span className="inline-block text-[22px] leading-none" style={{ animation: 'mk-flick 1.6s ease-in-out infinite' }} aria-hidden>🔥</span>
                  <div className="leading-none">
                    <p className="bg-gradient-to-r from-orange-200 to-amber-200 bg-clip-text text-[20px] font-extrabold tabular-nums text-transparent">{run}</p>
                    <p className="mt-0.5 text-[8px] font-bold uppercase tracking-[0.12em] text-amber-200/90">in a row</p>
                  </div>
                </div>
              )}
              <div className="grid min-w-0 flex-1 grid-cols-3 gap-1.5">
                {[
                  { l: 'Hit rate', v: hitN != null ? `${Math.round(cHit * 10) / 10}%` : '—', t: 'text-emerald-300' },
                  { l: 'Settled', v: perf ? `${Math.round(cSet)}` : '—', t: 'text-sky-200' },
                  { l: 'ROI', v: roiN != null ? `${sign(Math.round(cRoi * 10) / 10)}%` : '—', t: 'text-violet-200' },
                ].map((x) => (
                  <div key={x.l} className="rounded-xl border border-white/[.06] bg-white/[.05] px-2 py-1.5">
                    <p className="text-[8px] font-semibold uppercase tracking-[0.14em] text-white/45">{x.l}</p>
                    <p className={`whitespace-nowrap text-[15px] font-bold leading-tight tabular-nums ${x.t}`}>{x.v}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="relative mt-3 flex items-center justify-between gap-2 border-t border-white/[.07] pt-2.5">
              <div className="flex min-w-0 items-center gap-1" aria-label="Recent results, oldest to newest">
                {formDots.map((r, i) => (
                  <span key={i} title={r} className={`h-[18px] w-[18px] rounded-md text-center text-[9px] font-extrabold leading-[18px] ${r === 'WON' ? 'bg-emerald-500/90 text-white' : r === 'LOST' ? 'bg-red-500/90 text-white' : 'bg-white/15 text-white/70'}`}>{r === 'WON' ? 'W' : r === 'LOST' ? 'L' : 'V'}</span>
                ))}
                {formDots.length === 0 && <span className="text-[10px] text-white/40">Results appear once picks settle.</span>}
              </div>
              <span className="inline-flex shrink-0 items-center gap-1 text-[11px] font-semibold text-emerald-300 transition group-hover:gap-1.5">Track record <ArrowRight size={12} /></span>
            </div>
            <p className="relative mt-1.5 text-[9px] leading-snug text-white/35">
              {perf && perf.settled > 0 ? `${perf.settled} settled of ${perf.published} published${perf.settled < 20 ? ', a small sample' : ''}. Every pick is published before kickoff and settled against the real result. Past results do not guarantee future ones.` : 'Nothing is estimated. Results appear once published matches are settled.'}
            </p>
          </div>
        </div>
      </Link>

      {/* Match calendar: published days glow, settled days rest */}
      <div className="mb-1">
        <div className="mb-1 flex items-center justify-between">
          <h2 className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.16em] text-navy-950"><CalendarIcon size={13} className="text-signal-green" /> Match calendar</h2>
          <label className="relative inline-flex cursor-pointer items-center gap-1 rounded-full border border-black/10 bg-white px-2.5 py-1 text-[11px] font-semibold text-navy-950 shadow-sm transition active:scale-95">
            Pick a date
            <input type="date" value={day} max={PUBLISH_END} onChange={(e) => pickDay(e.target.value)} className="absolute inset-0 w-full cursor-pointer opacity-0" aria-label="Pick a date" />
          </label>
        </div>
        <div ref={stripRef} className="-mx-4 flex snap-x gap-2 overflow-x-auto px-4 py-2.5 [scrollbar-width:none] [mask-image:linear-gradient(90deg,transparent,#000_5%,#000_95%,transparent)]">
          {strip.map((k) => {
            const active = k === day
            const list = byDay[k] ?? []
            const live = list.some((x) => x.match.status === 'LIVE')
            const settled = list.length > 0 && list.every((x) => results[x.id])
            const open = list.length > 0 && !settled
            const future = k > PUBLISH_END
            const today = k === TODAY
            const cls = active
              ? 'border-navy-950 bg-gradient-to-b from-[#0d2940] to-navy-950 text-white shadow-lg -translate-y-0.5'
              : open ? 'mk-glow border-emerald-400/70 bg-gradient-to-b from-emerald-50 to-white text-navy-950'
              : list.length ? 'border-black/[.07] bg-slate-50 text-slate-500'
              : 'border-black/[.06] bg-white text-slate-400'
            return (
              <button key={k} data-active={active} onClick={() => pickDay(k)} disabled={future && !list.length} aria-label={`${keyToDate(k).toLocaleDateString('en-KE', { weekday: 'long', day: 'numeric', month: 'long', timeZone: TZ })}${list.length ? `, ${list.length} ${list.length === 1 ? 'analysis' : 'analyses'}` : ''}`}
                className={`w-[58px] shrink-0 snap-center rounded-2xl border px-1 pb-1.5 pt-2 text-center transition-all duration-300 ease-out active:scale-95 disabled:opacity-40 ${cls}`}>
                <span className={`block text-[9px] font-bold uppercase leading-none tracking-wider ${active ? 'text-emerald-300' : today ? 'text-signal-green' : 'text-slate-400'}`}>{today ? 'Today' : keyToDate(k).toLocaleDateString('en-KE', { weekday: 'short', timeZone: TZ })}</span>
                <span className="mt-1 block text-[19px] font-bold leading-none tabular-nums">{keyToDate(k).toLocaleDateString('en-KE', { day: 'numeric', timeZone: TZ })}</span>
                <span className="mt-0.5 block text-[9px] leading-none opacity-60">{keyToDate(k).toLocaleDateString('en-KE', { month: 'short', timeZone: TZ })}</span>
                <span className="mt-1.5 flex h-[15px] items-center justify-center">
                  {live ? <span className="inline-flex items-center gap-1 rounded-full bg-red-500/90 px-1.5 py-px text-[8px] font-bold leading-none text-white"><i className="h-1 w-1 animate-pulse rounded-full bg-white" />LIVE</span>
                    : list.length > 0 ? <span className={`rounded-full px-1.5 py-px text-[9px] font-bold leading-[13px] tabular-nums ${active ? 'bg-white/15 text-white' : open ? 'bg-signal-green text-white' : 'bg-slate-200 text-slate-500'}`}>{list.length} {list.length === 1 ? 'pick' : 'picks'}</span>
                    : <span className="h-1 w-1 rounded-full bg-slate-200" />}
                </span>
              </button>
            )
          })}
        </div>
        <p className="mt-0.5 flex items-center justify-center gap-4 text-[10px] text-slate-400">
          <span className="inline-flex items-center gap-1"><i className="h-1.5 w-1.5 rounded-full bg-signal-green" />Published</span>
          <span className="inline-flex items-center gap-1"><i className="h-1.5 w-1.5 rounded-full bg-slate-300" />Settled</span>
          <span className="inline-flex items-center gap-1"><i className="h-1.5 w-1.5 rounded-full bg-red-500" />Live</span>
        </p>
      </div>

      {error && (
        <div className="flex items-center gap-3 p-4 mb-4 rounded-2xl bg-red-50 border border-red-200 text-red-700 text-sm">
          <AlertCircle size={18} className="shrink-0" /> Couldn't load analyses right now. Please try again shortly.
        </div>
      )}

      <div className="mb-3 mt-5 flex items-end justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-signal-green">{isArchive ? 'Archive' : 'Match intelligence'}</p>
          <h2 className="font-display text-xl font-bold leading-tight tracking-tight text-navy-950">{keyToDate(day).toLocaleDateString('en-KE', { weekday: 'long', day: 'numeric', month: 'long', timeZone: TZ })}</h2>
        </div>
        {!isLoading && <span className="shrink-0 whitespace-nowrap rounded-full border border-black/10 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-500 shadow-sm">{dayReports.length} {dayReports.length === 1 ? 'analysis' : 'analyses'}</span>}
      </div>

      {isLoading ? (
        <div className="space-y-3">{[0, 1].map((i) => <div key={i} className="h-44 rounded-2xl bg-black/5 animate-pulse" />)}</div>
      ) : dayReports.length === 0 ? (
        <div className="text-center py-12 bg-white rounded-2xl border border-black/5 shadow-sm">
          <CalendarIcon size={36} className="mx-auto text-slate-300 mb-3" />
          <h3 className="font-bold text-navy-950">{day > PUBLISH_END ? 'Not published yet' : 'No analyses for this day'}</h3>
          <p className="text-slate-500 text-sm max-w-sm mx-auto mt-1">
            {day > PUBLISH_END ? 'We publish today and the next two days.' : isArchive ? 'Nothing was published for this date.' : 'We publish only when the research supports it, so some days have few or none.'}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          <AllowanceBar />
          {dayReports.map((r, i) => <ReportCard key={r.id} r={r} isAdmin={isAdmin} index={i} result={results[r.id]} form={forms[r.id]} />)}
        </div>
      )}

      {/* Plans are only shown after sign-in, never to visitors browsing the markets. */}
      {!!user && !isTop && !isLoading && (
        <div className="mt-5 rounded-2xl bg-navy-950 text-white p-4 flex flex-col sm:flex-row sm:items-center gap-3">
          <div className="flex-1">
            <p className="font-display font-bold">
              {paidPlans.map((p, i) => <span key={p.slug}>{i > 0 && ' · '}<span className="text-signal-green">{p.name}</span> KSh {p.price_kes} / {durationLabel(p.duration_hours)}</span>)}
            </p>
            <p className="text-white/60 text-xs mt-1">
              {paidPlans.length ? `Open more full analyses each day (up to ${Math.max(...paidPlans.map((p) => p.daily_analysis_limit))}) and the members-only archive.` : 'Open more full analyses each day and the members-only archive.'} RADA is free and always on.
            </p>
          </div>
          <Link to="/subscription" className="text-center text-sm font-semibold bg-signal-green text-navy-950 px-5 py-2 rounded-full">See plans</Link>
        </div>
      )}

      <SocialRow size={34} label="Follow us" className="mt-8 justify-center" />

      <div className="mt-4 rounded-2xl bg-black/[0.03] border border-black/5 p-4">
        <h3 className="font-display font-bold text-navy-950 text-sm mb-1">How these are made</h3>
        <p className="text-slate-600 text-xs leading-relaxed">
          Each analysis starts with verified match data (form, standings, goals, head-to-head) and recent team news. The model turns it into probabilities, and we remove the bookmaker's margin from the odds to get the market's own probability. The edge is the gap, in percentage points. Every analysis is reviewed before publication, and published picks are not edited once they go live. <strong className="text-navy-950">Nothing here is guaranteed.</strong>
        </p>
      </div>
      <p className="text-[11px] text-slate-400 text-center mt-5">
        OddsBora is an analytics platform, not a bookmaker. For information only. Gambling involves risk. 18+ only. Please play responsibly.
      </p>
    </div>
  )
}
