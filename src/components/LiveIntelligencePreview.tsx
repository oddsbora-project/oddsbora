import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Activity, TrendingUp, ShieldCheck, AlertTriangle, ArrowRight } from 'lucide-react'
import { supabase } from '@/lib/supabase'

interface Status {
  providers: { provider: string; status: string; last_success_at: string | null }[]
  counts: { submitted: number; processing: number; completed: number; awaiting_approval: number; needs_review: number; failed: number; published: number }
  last_activity_at: string | null
}
interface Signal {
  home: string; away: string; league: string; kickoff_at: string
  selection: string | null; model_prob: number | null; market_prob: number | null; edge: number | null
  confidence: 'HIGH' | 'MEDIUM' | 'LOW'; risk: string; published_at: string
}

// Smoothly counts from the previous value to the new one.
function useAnimatedNumber(target: number, duration = 800) {
  const [value, setValue] = useState(target)
  const fromRef = useRef(target)
  useEffect(() => {
    const from = fromRef.current
    if (from === target) return
    let raf = 0
    const start = performance.now()
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / duration)
      const v = from + (target - from) * (1 - Math.pow(1 - t, 3))
      fromRef.current = v
      setValue(v)
      if (t < 1) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [target, duration])
  return value
}

const RING_OUTER_R = 52
const RING_INNER_R = 38
const RING_OUTER_C = 2 * Math.PI * RING_OUTER_R
const RING_INNER_C = 2 * Math.PI * RING_INNER_R
const RISK: Record<string, string> = { LOW: 'Low', MODERATE: 'Moderate', HIGH: 'High', VERY_HIGH: 'Very high', INSUFFICIENT_DATA: 'Unclear' }

const ago = (iso: string | null) => {
  if (!iso) return null
  const s = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 1000))
  if (s < 60) return 'just now'
  if (s < 3600) return `${Math.floor(s / 60)} min ago`
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`
  return `${Math.floor(s / 86400)} d ago`
}

export default function LiveIntelligencePreview() {
  const [status, setStatus] = useState<Status | null>(null)
  const [signal, setSignal] = useState<Signal | null>(null)
  const [loaded, setLoaded] = useState(false)

  // Reads stored numbers only. Nothing here runs the AI, so page views cost nothing.
  useEffect(() => {
    let cancelled = false
    async function load() {
      if (document.hidden) return
      const [s, g] = await Promise.all([supabase.rpc('engine_public_status'), supabase.rpc('latest_public_signal')])
      if (cancelled) return
      if (s.data) setStatus(s.data as Status)
      setSignal((g.data as Signal) ?? null)
      setLoaded(true)
    }
    load()
    const id = setInterval(load, 60_000)
    return () => { cancelled = true; clearInterval(id) }
  }, [])

  const hasSignal = !!signal && signal.model_prob != null && signal.market_prob != null && signal.edge != null
  const model = hasSignal ? signal!.model_prob! : 0
  const market = hasSignal ? signal!.market_prob! : 0
  const edge = hasSignal ? signal!.edge! : 0
  const modelShown = useAnimatedNumber(model)
  const marketShown = useAnimatedNumber(market)
  const edgeShown = useAnimatedNumber(edge)
  const edgePositive = edge >= 0

  const providers = status?.providers ?? []
  const anyOk = providers.some((p) => p.status === 'operational' || p.status === 'ok')
  const anyDown = providers.some((p) => p.status === 'degraded' || p.status === 'down')
  const live = anyOk && !anyDown
  const label = !loaded ? 'Connecting' : live ? 'Engine live' : anyDown ? 'Degraded' : 'Standby'
  const dotTone = live ? 'bg-signal-green' : anyDown ? 'bg-amber-400' : 'bg-white/40'
  const c = status?.counts
  const updated = ago(status?.last_activity_at ?? null)

  const confTone = signal?.confidence === 'HIGH' ? 'text-emerald-300' : signal?.confidence === 'MEDIUM' ? 'text-amber-300' : 'text-white/70'
  const riskTone = signal && (signal.risk === 'HIGH' || signal.risk === 'VERY_HIGH') ? 'text-rose-300' : 'text-amber-300'

  return (
    <section className="max-w-4xl mx-auto px-4 py-6">
      <style>{`
        @keyframes ob-feed-scan { 0% { transform: translateX(-100%); } 100% { transform: translateX(300%); } }
        @keyframes ob-feed-drift { 0%, 100% { transform: translate(0, 0) scale(1); } 50% { transform: translate(14px, -10px) scale(1.12); } }
        @media (prefers-reduced-motion: reduce) {
          .ob-feed * { animation-duration: 0.01ms !important; animation-iteration-count: 1 !important; transition-duration: 0.01ms !important; }
        }
      `}</style>

      <div className="ob-feed relative overflow-hidden rounded-3xl border border-white/10 bg-navy-950 text-white shadow-xl">
        <div className="pointer-events-none absolute -top-20 -left-16 h-56 w-56 rounded-full bg-signal-green/20 blur-[70px]" style={{ animation: 'ob-feed-drift 9s ease-in-out infinite' }} />
        <div className="pointer-events-none absolute -bottom-24 -right-16 h-56 w-56 rounded-full bg-sky-500/20 blur-[70px]" style={{ animation: 'ob-feed-drift 11s ease-in-out infinite reverse' }} />
        <div className="pointer-events-none absolute inset-x-0 top-0 h-px overflow-hidden">
          <div className="h-px w-1/3 bg-gradient-to-r from-transparent via-emerald-400 to-transparent" style={{ animation: 'ob-feed-scan 4.5s linear infinite' }} />
        </div>

        <div className="relative z-10 p-5 sm:p-7">
          {/* Header */}
          <div className="mb-5 flex items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-2.5">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-signal-green/30 bg-signal-green/15">
                <Activity className="text-signal-green" size={18} />
              </div>
              <div className="min-w-0">
                <h2 className="truncate font-display text-base font-bold tracking-tight sm:text-lg">Live Intelligence</h2>
                <p className="font-display text-[11px] font-medium text-white/40">{updated ? `Engine activity ${updated}` : 'Waiting for the first analysis'}</p>
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-2 rounded-full border border-white/10 bg-white/5 px-2.5 py-1.5">
              <span className="relative flex h-2 w-2">
                {live && <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-signal-green opacity-75" />}
                <span className={`relative inline-flex h-2 w-2 rounded-full ${dotTone}`} />
              </span>
              <span className="font-display text-[10px] font-semibold uppercase tracking-[0.16em] text-white/80">{label}</span>
            </div>
          </div>

          {/* Match line */}
          {hasSignal ? (
            <div className="mb-4">
              <p className="font-display text-[10px] font-semibold uppercase tracking-[0.16em] text-white/40">Latest public analysis · {signal!.league}</p>
              <p className="font-display text-lg font-bold">{signal!.home} <span className="text-white/40 text-sm font-medium">vs</span> {signal!.away}</p>
              {signal!.selection && <p className="text-sm font-semibold text-signal-green">{signal!.selection}</p>}
            </div>
          ) : (
            <div className="mb-4 rounded-xl border border-white/10 bg-white/[0.04] px-4 py-3">
              <p className="font-display text-sm font-semibold">{loaded ? 'No public analysis right now' : 'Loading'}</p>
              <p className="text-xs text-white/50 mt-0.5">We publish only when the research supports it. New analyses appear here as soon as they are approved.</p>
            </div>
          )}

          {/* Gauge + readouts */}
          <div className={`flex items-center gap-4 sm:gap-8 ${hasSignal ? '' : 'opacity-40'}`}>
            <div className="relative h-28 w-28 shrink-0 sm:h-36 sm:w-36">
              <svg viewBox="0 0 120 120" className="h-full w-full">
                <defs>
                  <linearGradient id="ob-ring-model" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor="#4ade80" /><stop offset="100%" stopColor="#16a34a" /></linearGradient>
                  <linearGradient id="ob-ring-market" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor="#7dd3fc" /><stop offset="100%" stopColor="#0ea5e9" /></linearGradient>
                </defs>
                <circle cx="60" cy="60" r={RING_OUTER_R} fill="none" stroke="rgba(255,255,255,0.07)" strokeWidth="9" />
                <circle cx="60" cy="60" r={RING_INNER_R} fill="none" stroke="rgba(255,255,255,0.07)" strokeWidth="9" />
                <circle cx="60" cy="60" r={RING_OUTER_R} fill="none" stroke="url(#ob-ring-model)" strokeWidth="9" strokeLinecap="round" strokeDasharray={RING_OUTER_C} strokeDashoffset={RING_OUTER_C * (1 - model / 100)} transform="rotate(-90 60 60)" style={{ transition: 'stroke-dashoffset 1s cubic-bezier(0.22, 1, 0.36, 1)' }} />
                <circle cx="60" cy="60" r={RING_INNER_R} fill="none" stroke="url(#ob-ring-market)" strokeWidth="9" strokeLinecap="round" strokeDasharray={RING_INNER_C} strokeDashoffset={RING_INNER_C * (1 - market / 100)} transform="rotate(-90 60 60)" style={{ transition: 'stroke-dashoffset 1s cubic-bezier(0.22, 1, 0.36, 1)' }} />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className={`font-display text-2xl font-bold tabular-nums leading-none sm:text-3xl ${!hasSignal ? 'text-white/50' : edgePositive ? 'text-signal-green' : 'text-red-400'}`}>
                  {hasSignal ? `${edgePositive ? '+' : ''}${Math.round(edgeShown * 10) / 10}` : '—'}
                </span>
                <span className="mt-1 font-display text-[9px] font-semibold uppercase tracking-[0.18em] text-white/45">pts edge</span>
              </div>
            </div>

            <div className="min-w-0 flex-1 space-y-3">
              <div className="flex items-baseline justify-between gap-2">
                <span className="flex items-center gap-2 font-display text-xs font-medium text-white/60"><span className="h-2 w-2 rounded-full bg-signal-green" />Model</span>
                <span className="font-display text-2xl font-bold tabular-nums text-signal-green sm:text-3xl">{hasSignal ? `${Math.round(modelShown * 10) / 10}%` : '—'}</span>
              </div>
              <div className="flex items-baseline justify-between gap-2">
                <span className="flex items-center gap-2 font-display text-xs font-medium text-white/60"><span className="h-2 w-2 rounded-full bg-sky-400" />Market-implied</span>
                <span className="font-display text-2xl font-bold tabular-nums text-sky-300 sm:text-3xl">{hasSignal ? `${Math.round(marketShown * 10) / 10}%` : '—'}</span>
              </div>
              {hasSignal && <p className="border-t border-white/10 pt-2.5 text-[11px] text-white/40">Published {ago(signal!.published_at)}</p>}
            </div>
          </div>

          {/* Confidence / risk */}
          {hasSignal && (
            <div className="mt-5 grid grid-cols-3 gap-2 sm:gap-3">
              <Tile icon={<TrendingUp size={12} />} label="Edge" tone={edgePositive ? 'text-signal-green' : 'text-red-400'} value={`${edgePositive ? '+' : ''}${edge} pts`} />
              <Tile icon={<ShieldCheck size={12} />} label="Confidence" tone={confTone} value={signal!.confidence.charAt(0) + signal!.confidence.slice(1).toLowerCase()} />
              <Tile icon={<AlertTriangle size={12} />} label="Risk" tone={riskTone} value={RISK[signal!.risk] ?? signal!.risk} />
            </div>
          )}

          {/* Engine pipeline: real counts */}
          <div className="mt-5 grid grid-cols-4 gap-2 sm:gap-3">
            <Count label="Submitted" value={c?.submitted} />
            <Count label="Analysing" value={c?.processing} />
            <Count label="In review" value={c?.awaiting_approval} />
            <Count label="Published" value={c?.published} />
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-2">
              {providers.map((p) => {
                const ok = p.status === 'operational' || p.status === 'ok'
                return (
                  <span key={p.provider} className={`rounded-full px-2.5 py-1 font-display text-[10px] font-semibold uppercase tracking-wide ${ok ? 'bg-signal-green/15 text-signal-green' : p.status === 'degraded' || p.status === 'down' ? 'bg-amber-400/15 text-amber-300' : 'bg-white/10 text-white/50'}`}>
                    {p.provider === 'search_grounding' ? 'Web research' : 'AI model'} · {ok ? 'online' : p.status === 'unconfigured' ? 'standby' : p.status}
                  </span>
                )
              })}
            </div>
            <Link to="/markets" className="inline-flex items-center gap-1 font-display text-xs font-semibold text-signal-green hover:underline">See Markets <ArrowRight size={13} /></Link>
          </div>

          <p className="mx-auto mt-4 max-w-lg text-center font-display text-[11px] leading-relaxed text-white/35">
            Live figures from our own engine. An edge is the gap between the model's probability and the market's, not a guarantee of outcome. 18+ only.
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
      <p className={`font-display text-base font-bold sm:text-lg ${tone}`}>{value}</p>
    </div>
  )
}

function Count({ label, value }: { label: string; value: number | undefined }) {
  return (
    <div className="rounded-xl border border-white/10 bg-white/[0.04] px-2 py-2 text-center">
      <p className="font-display text-lg font-bold tabular-nums">{value ?? '—'}</p>
      <p className="font-display text-[9px] font-semibold uppercase tracking-[0.12em] text-white/40">{label}</p>
    </div>
  )
}
