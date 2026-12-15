import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Activity, TrendingUp, ShieldCheck, AlertTriangle, ArrowRight, Clock } from 'lucide-react'
import { supabase } from '@/lib/supabase'
import { useLiveTick } from '@/lib/live'

interface Signal {
  report_id: string
  home: string; away: string; home_logo: string | null; away_logo: string | null
  league: string | null; league_logo: string | null
  kickoff_at: string; status: string; home_score: number | null; away_score: number | null
  selection: string | null; model_prob: number | null; market_prob: number | null; edge: number | null
  confidence: 'HIGH' | 'MEDIUM' | 'LOW'; risk: string; published_at: string
  result: 'PENDING' | 'WON' | 'LOST' | 'VOID' | null
}

const SLIDE_MS = 6000
const RISK: Record<string, string> = { LOW: 'Low', MODERATE: 'Moderate', HIGH: 'High', VERY_HIGH: 'Very high', INSUFFICIENT_DATA: 'Unclear' }
const TZ = 'Africa/Nairobi'

const kickoffLabel = (iso: string) => {
  const d = new Date(iso)
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(new Date())
  const day = new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(d)
  const time = d.toLocaleTimeString('en-KE', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: TZ })
  if (day === today) return `Today ${time}`
  return `${d.toLocaleDateString('en-KE', { day: 'numeric', month: 'short', timeZone: TZ })} ${time}`
}
// Estimated clock from kick-off (the data feed has no match minute); half-time assumed ~15 minutes.
function liveClock(iso: string, now: number) {
  const e = Math.floor((now - new Date(iso).getTime()) / 60000)
  if (e <= 45) return `1st half ${Math.max(1, e)}'`
  if (e <= 47) return "1st half 45+'"
  if (e <= 62) return 'Half-time'
  const m = e - 15
  return m > 90 ? "2nd half 90+'" : `2nd half ${m}'`
}

function useCount(target: number, ms = 700) {
  const [v, setV] = useState(0)
  useEffect(() => {
    let raf = 0; const t0 = performance.now()
    const tick = (n: number) => { const t = Math.min(1, (n - t0) / ms); setV(target * (1 - Math.pow(1 - t, 3))); if (t < 1) raf = requestAnimationFrame(tick) }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [target, ms])
  return v
}

function Crest({ src, name }: { src: string | null; name: string }) {
  const [bad, setBad] = useState(false)
  const initials = name.split(/\s+/).map((w) => w[0]).join('').slice(0, 3).toUpperCase()
  if (src && !bad) return <img src={src} alt="" loading="lazy" onError={() => setBad(true)} className="h-12 w-12 object-contain drop-shadow-[0_2px_8px_rgba(0,0,0,.4)] sm:h-14 sm:w-14" />
  return <span className="flex h-12 w-12 items-center justify-center rounded-full border border-white/15 bg-white/10 font-display text-sm font-bold sm:h-14 sm:w-14">{initials}</span>
}

const RING_O = 2 * Math.PI * 52, RING_I = 2 * Math.PI * 38

function Slide({ s, now }: { s: Signal; now: number }) {
  const model = s.model_prob ?? 0, market = s.market_prob ?? 0, edge = s.edge ?? 0
  const hasNums = s.model_prob != null && s.market_prob != null && s.edge != null
  const mShown = useCount(model), kShown = useCount(market), eShown = useCount(edge)
  const [armed, setArmed] = useState(false)
  useEffect(() => { const t = setTimeout(() => setArmed(true), 60); return () => clearTimeout(t) }, [])
  const live = s.status === 'LIVE'
  const showScore = (live || s.status === 'FINISHED') && s.home_score != null && s.away_score != null
  const pos = edge >= 0
  const confTone = s.confidence === 'HIGH' ? 'text-emerald-300' : s.confidence === 'MEDIUM' ? 'text-amber-300' : 'text-white/70'
  const riskTone = s.risk === 'HIGH' || s.risk === 'VERY_HIGH' ? 'text-rose-300' : 'text-amber-300'

  return (
    <div className="w-full shrink-0 px-5 pb-1 sm:px-7">
      <div className="mb-3 flex items-center justify-between gap-2">
        <span className="flex min-w-0 items-center gap-1.5 font-display text-[10px] font-semibold uppercase tracking-[0.16em] text-white/45">
          {s.league_logo && <img src={s.league_logo} alt="" className="h-4 w-4 object-contain" />}<span className="truncate">{s.league}</span>
        </span>
        {live ? (
          <span className="flex items-center gap-1.5 rounded-full border border-red-400/30 bg-red-500/15 px-2.5 py-1 font-display text-[10px] font-bold uppercase tracking-wider text-red-300">
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-red-400" />Live {liveClock(s.kickoff_at, now)}
          </span>
        ) : s.status === 'FINISHED' ? (
          <span className="rounded-full bg-white/10 px-2.5 py-1 font-display text-[10px] font-bold uppercase tracking-wider text-white/70">Completed</span>
        ) : (
          <span className="flex items-center gap-1 font-display text-[11px] font-medium text-white/60"><Clock size={11} />{kickoffLabel(s.kickoff_at)} EAT</span>
        )}
      </div>

      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
        <div className="flex min-w-0 flex-col items-center gap-1.5 text-center"><Crest src={s.home_logo} name={s.home} /><span className="line-clamp-2 font-display text-sm font-semibold leading-tight">{s.home}</span></div>
        <div className="px-1 text-center font-display">
          {showScore ? <span className={`text-3xl font-bold tabular-nums ${live ? 'text-white' : 'text-white/85'}`}>{s.home_score}<span className="mx-1 text-white/30">:</span>{s.away_score}</span> : <span className="text-sm font-medium text-white/35">vs</span>}
        </div>
        <div className="flex min-w-0 flex-col items-center gap-1.5 text-center"><Crest src={s.away_logo} name={s.away} /><span className="line-clamp-2 font-display text-sm font-semibold leading-tight">{s.away}</span></div>
      </div>

      {s.selection && (
        <div className="mt-4 flex items-center justify-center gap-2">
          <span className="rounded-full border border-signal-green/30 bg-signal-green/10 px-3 py-1 font-display text-sm font-semibold text-signal-green">{s.selection}</span>
          {(s.result === 'WON' || s.result === 'LOST') && (
            <span className={`rounded-full px-2.5 py-1 font-display text-[10px] font-bold uppercase tracking-wider ${s.result === 'WON' ? 'bg-emerald-400/20 text-emerald-300' : 'bg-rose-500/20 text-rose-300'}`}>{s.result === 'WON' ? 'Won' : 'Lost'}</span>
          )}
        </div>
      )}

      {hasNums && (
        <div className="mt-4 flex items-center gap-4 sm:gap-8">
          <div className="relative h-28 w-28 shrink-0 sm:h-32 sm:w-32">
            <svg viewBox="0 0 120 120" className="h-full w-full">
              <defs>
                <linearGradient id={`m-${s.report_id}`} x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor="#4ade80" /><stop offset="100%" stopColor="#16a34a" /></linearGradient>
                <linearGradient id={`k-${s.report_id}`} x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor="#7dd3fc" /><stop offset="100%" stopColor="#0ea5e9" /></linearGradient>
              </defs>
              <circle cx="60" cy="60" r="52" fill="none" stroke="rgba(255,255,255,.07)" strokeWidth="9" />
              <circle cx="60" cy="60" r="38" fill="none" stroke="rgba(255,255,255,.07)" strokeWidth="9" />
              <circle cx="60" cy="60" r="52" fill="none" stroke={`url(#m-${s.report_id})`} strokeWidth="9" strokeLinecap="round" strokeDasharray={RING_O} strokeDashoffset={armed ? RING_O * (1 - model / 100) : RING_O} transform="rotate(-90 60 60)" style={{ transition: 'stroke-dashoffset 1.2s cubic-bezier(.22,1,.36,1)' }} />
              <circle cx="60" cy="60" r="38" fill="none" stroke={`url(#k-${s.report_id})`} strokeWidth="9" strokeLinecap="round" strokeDasharray={RING_I} strokeDashoffset={armed ? RING_I * (1 - market / 100) : RING_I} transform="rotate(-90 60 60)" style={{ transition: 'stroke-dashoffset 1.4s cubic-bezier(.22,1,.36,1) .1s' }} />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className={`font-display text-2xl font-bold tabular-nums leading-none ${pos ? 'text-signal-green' : 'text-red-400'}`}>{pos ? '+' : ''}{(Math.round(eShown * 10) / 10).toFixed(1)}</span>
              <span className="mt-1 font-display text-[9px] font-semibold uppercase tracking-[0.18em] text-white/45">pts edge</span>
            </div>
          </div>
          <div className="min-w-0 flex-1 space-y-3">
            <div className="flex items-baseline justify-between gap-2"><span className="flex items-center gap-2 font-display text-xs text-white/60"><span className="h-2 w-2 rounded-full bg-signal-green" />Model</span><span className="font-display text-2xl font-bold tabular-nums text-signal-green sm:text-3xl">{(Math.round(mShown * 10) / 10).toFixed(1)}%</span></div>
            <div className="flex items-baseline justify-between gap-2"><span className="flex items-center gap-2 font-display text-xs text-white/60"><span className="h-2 w-2 rounded-full bg-sky-400" />Market</span><span className="font-display text-2xl font-bold tabular-nums text-sky-300 sm:text-3xl">{(Math.round(kShown * 10) / 10).toFixed(1)}%</span></div>
          </div>
        </div>
      )}

      <div className="mt-4 grid grid-cols-3 gap-2">
        <Tile icon={<TrendingUp size={12} />} label="Edge" tone={pos ? 'text-signal-green' : 'text-red-400'} value={hasNums ? `${pos ? '+' : ''}${edge} pts` : '—'} />
        <Tile icon={<ShieldCheck size={12} />} label="Confidence" tone={confTone} value={s.confidence.charAt(0) + s.confidence.slice(1).toLowerCase()} />
        <Tile icon={<AlertTriangle size={12} />} label="Risk" tone={riskTone} value={RISK[s.risk] ?? s.risk} />
      </div>
    </div>
  )
}

export default function LiveIntelligencePreview() {
  const [items, setItems] = useState<Signal[]>([])
  const [loaded, setLoaded] = useState(false)
  const [idx, setIdx] = useState(0)
  const [paused, setPaused] = useState(false)
  const [now, setNow] = useState(() => Date.now())
  const touch = useRef<number | null>(null)

  const tick = useLiveTick(['matches', 'analysis_reports', 'predictions'])
  // Reads stored numbers only. Nothing here runs the AI, so page views cost nothing.
  useEffect(() => {
    let cancelled = false
    async function load() {
      if (document.hidden) return
      const { data } = await supabase.rpc('public_signal_feed', { p_limit: 10 })
      if (cancelled) return
      const rank = (x: Signal) => (x.status === 'LIVE' ? 0 : x.status === 'SCHEDULED' ? 1 : 2)
      const list = Array.isArray(data) ? [...(data as Signal[])] : []
      list.sort((a, b) => rank(a) - rank(b) || (rank(a) === 1 ? a.kickoff_at.localeCompare(b.kickoff_at) : b.published_at.localeCompare(a.published_at)))
      setItems(list)
      setLoaded(true)
    }
    load()
    const id = setInterval(load, 60_000)
    return () => { cancelled = true; clearInterval(id) }
  }, [tick])
  useEffect(() => { const id = setInterval(() => setNow(Date.now()), 30_000); return () => clearInterval(id) }, [])

  const n = items.length
  const go = useCallback((i: number) => setIdx(n ? ((i % n) + n) % n : 0), [n])
  useEffect(() => {
    if (n < 2 || paused) return
    const id = setTimeout(() => go(idx + 1), SLIDE_MS)
    return () => clearTimeout(id)
  }, [idx, n, paused, go])
  useEffect(() => { if (idx >= n && n > 0) setIdx(0) }, [n, idx])

  const liveCount = items.filter((x) => x.status === 'LIVE').length
  const upcoming = items.filter((x) => x.status === 'SCHEDULED').length

  return (
    <section className="mx-auto max-w-4xl px-4 py-6">
      <style>{`
        @keyframes ob-scan { 0% { transform: translateX(-100%); } 100% { transform: translateX(300%); } }
        @keyframes ob-drift { 0%,100% { transform: translate(0,0) scale(1); } 50% { transform: translate(14px,-10px) scale(1.12); } }
        @keyframes ob-bar { from { transform: scaleX(0); } to { transform: scaleX(1); } }
        @keyframes ob-eq { 0%,100% { transform: scaleY(.35); } 50% { transform: scaleY(1); } }
        @media (prefers-reduced-motion: reduce) { .ob-feed *, .ob-feed { animation-duration: .01ms !important; animation-iteration-count: 1 !important; transition-duration: .01ms !important; } }
      `}</style>
      <div className="ob-feed relative overflow-hidden rounded-3xl border border-white/10 bg-navy-950 text-white shadow-xl">
        <div className="pointer-events-none absolute -top-20 -left-16 h-56 w-56 rounded-full bg-signal-green/20 blur-[70px]" style={{ animation: 'ob-drift 9s ease-in-out infinite' }} />
        <div className="pointer-events-none absolute -bottom-24 -right-16 h-56 w-56 rounded-full bg-sky-500/20 blur-[70px]" style={{ animation: 'ob-drift 11s ease-in-out infinite reverse' }} />
        <div className="pointer-events-none absolute inset-x-0 top-0 h-px overflow-hidden"><div className="h-px w-1/3 bg-gradient-to-r from-transparent via-emerald-400 to-transparent" style={{ animation: 'ob-scan 4.5s linear infinite' }} /></div>

        <div className="relative z-10 py-5 sm:py-7">
          <div className="mb-5 flex items-center justify-between gap-3 px-5 sm:px-7">
            <div className="flex min-w-0 items-center gap-2.5">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-signal-green/30 bg-signal-green/15"><Activity className="text-signal-green" size={18} /></div>
              <div className="min-w-0">
                <h2 className="truncate font-display text-base font-bold tracking-tight sm:text-lg">Live Intelligence</h2>
                <p className="font-display text-[11px] font-medium text-white/40">{n ? [liveCount ? `${liveCount} live` : '', upcoming ? `${upcoming} upcoming` : '', n - liveCount - upcoming ? `${n - liveCount - upcoming} completed` : ''].filter(Boolean).join(' · ') : 'Fresh analyses land here'}</p>
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-2 rounded-full border border-signal-green/25 bg-signal-green/10 px-3 py-1.5">
              <span className="flex h-3 items-end gap-[2px]" aria-hidden>
                {[0, 0.2, 0.4, 0.1].map((d, i) => <span key={i} className="h-3 w-[2px] origin-bottom rounded-full bg-signal-green" style={{ animation: `ob-eq 1s ease-in-out ${d}s infinite` }} />)}
              </span>
              <span className="font-display text-[10px] font-bold uppercase tracking-[0.18em] text-signal-green">{liveCount ? 'In play' : upcoming ? 'Tracking' : 'Recent'}</span>
            </div>
          </div>

          {n > 0 ? (
            <div onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}
              onTouchStart={(e) => { touch.current = e.touches[0].clientX; setPaused(true) }}
              onTouchEnd={(e) => { const s = touch.current; touch.current = null; setPaused(false); if (s != null) { const dx = e.changedTouches[0].clientX - s; if (Math.abs(dx) > 40) go(idx + (dx < 0 ? 1 : -1)) } }}>
              <div className="overflow-hidden">
                <div className="flex transition-transform duration-700 ease-[cubic-bezier(.22,1,.36,1)]" style={{ transform: `translateX(-${idx * 100}%)` }}>
                  {items.map((s, i) => <div key={s.report_id} className="w-full shrink-0" aria-hidden={i !== idx}>{Math.abs(i - idx) <= 1 || n <= 3 ? <Slide s={s} now={now} key={i === idx ? 'on' : 'off'} /> : <div className="h-64" />}</div>)}
                </div>
              </div>
              {n > 1 && (
                <div className="mt-4 flex items-center justify-center gap-1.5 px-5">
                  {items.map((s, i) => (
                    <button key={s.report_id} onClick={() => go(i)} aria-label={`Show analysis ${i + 1}`} className={`relative h-1.5 overflow-hidden rounded-full bg-white/15 transition-all duration-500 ${i === idx ? 'w-8' : 'w-1.5'}`}>
                      {i === idx && <span key={idx + (paused ? 'p' : '')} className="absolute inset-0 origin-left rounded-full bg-signal-green" style={{ animation: paused ? undefined : `ob-bar ${SLIDE_MS}ms linear forwards`, transform: paused ? 'scaleX(1)' : undefined }} />}
                    </button>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <div className="mx-5 rounded-xl border border-white/10 bg-white/[0.04] px-4 py-3 sm:mx-7">
              <p className="font-display text-sm font-semibold">{loaded ? 'No public analysis right now' : 'Loading'}</p>
              <p className="mt-0.5 text-xs text-white/50">We publish only when the research supports it. New analyses appear here as soon as they are approved.</p>
            </div>
          )}

          <div className="mt-5 flex items-center justify-end px-5 sm:px-7">
            <Link to="/markets" className="inline-flex items-center gap-1 font-display text-xs font-semibold text-signal-green hover:underline">See all in Markets <ArrowRight size={13} /></Link>
          </div>
          <p className="mx-auto mt-3 max-w-lg px-5 text-center font-display text-[11px] leading-relaxed text-white/35">
            An edge is the gap between the model's probability and the market's, not a guarantee of outcome. Live clock is estimated and scores may be delayed. 18+ only.
          </p>
        </div>
      </div>
    </section>
  )
}

function Tile({ icon, label, tone, value }: { icon: React.ReactNode; label: string; tone: string; value: string }) {
  return (
    <div className="rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2.5">
      <div className="mb-1 flex items-center gap-1.5 text-white/45">{icon}<span className="font-display text-[10px] font-semibold uppercase tracking-[0.14em]">{label}</span></div>
      <p className={`font-display text-base font-bold ${tone}`}>{value}</p>
    </div>
  )
}
