import { useState, useEffect, useRef } from 'react'
import { Activity, TrendingUp, ShieldCheck, AlertTriangle } from 'lucide-react'

interface FeedData {
  modelProb: number
  marketProb: number
  edge: number
  confidence: 'High' | 'Moderate'
  risk: 'High' | 'Moderate'
}

// Smoothly counts from the previous value to the new one, so numbers
// glide instead of snapping when the preview refreshes.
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
      const eased = 1 - Math.pow(1 - t, 3)
      const v = from + (target - from) * eased
      fromRef.current = v
      setValue(v)
      if (t < 1) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [target, duration])

  return value
}

// Builds the SVG path for the small "edge trend" line and its filled area.
function buildSparkline(values: number[], width: number, height: number) {
  const min = Math.min(...values)
  const max = Math.max(...values)
  const range = max - min || 1
  const pad = height * 0.12
  const points = values.map((v, i) => {
    const x = (i / (values.length - 1)) * width
    const y = height - pad - ((v - min) / range) * (height - pad * 2)
    return [x, y] as const
  })
  const line = points.map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${x.toFixed(1)} ${y.toFixed(1)}`).join(' ')
  const area = `${line} L${width} ${height} L0 ${height} Z`
  const last = points[points.length - 1]
  return { line, area, last }
}

const RING_OUTER_R = 52
const RING_INNER_R = 38
const RING_OUTER_C = 2 * Math.PI * RING_OUTER_R
const RING_INNER_C = 2 * Math.PI * RING_INNER_R

export default function LiveIntelligencePreview() {
  const [data, setData] = useState<FeedData>({
    modelProb: 62,
    marketProb: 54,
    edge: 8,
    confidence: 'High',
    risk: 'Moderate',
  })
  const [history, setHistory] = useState<number[]>([2, 3, 3, 5, 4, 6, 5, 4, 5, 6, 7, 8])
  const [isUpdating, setIsUpdating] = useState(false)
  const [secondsAgo, setSecondsAgo] = useState(0)

  // Simulated refresh: nudges the numbers every few seconds to show how a signal moves.
  useEffect(() => {
    let inner: ReturnType<typeof setTimeout> | undefined
    const interval = setInterval(() => {
      setIsUpdating(true)
      inner = setTimeout(() => {
        setData((prev) => {
          const newModel = Math.min(95, Math.max(5, prev.modelProb + (Math.random() * 4 - 2)))
          const newMarket = Math.min(95, Math.max(5, prev.marketProb + (Math.random() * 4 - 2)))
          const newEdge = Math.round(newModel - newMarket)
          return {
            modelProb: Math.round(newModel),
            marketProb: Math.round(newMarket),
            edge: newEdge,
            confidence: newModel > 65 ? 'High' : 'Moderate',
            risk: Math.abs(newEdge) > 10 ? 'Moderate' : 'High',
          }
        })
        setSecondsAgo(0)
        setIsUpdating(false)
      }, 500)
    }, 4500)

    return () => {
      clearInterval(interval)
      if (inner) clearTimeout(inner)
    }
  }, [])

  // Record each new edge value for the trend line (kept out of the state updater so it runs once).
  const firstEdge = useRef(true)
  useEffect(() => {
    if (firstEdge.current) {
      firstEdge.current = false
      return
    }
    setHistory((h) => [...h.slice(-11), data.edge])
  }, [data])

  // "Updated Ns ago" clock
  useEffect(() => {
    const tick = setInterval(() => setSecondsAgo((s) => s + 1), 1000)
    return () => clearInterval(tick)
  }, [])

  const modelShown = useAnimatedNumber(data.modelProb)
  const marketShown = useAnimatedNumber(data.marketProb)
  const edgeShown = useAnimatedNumber(data.edge)

  const spark = buildSparkline(history, 160, 40)
  const edgePositive = data.edge >= 0

  const confidenceTone = data.confidence === 'High' ? 'text-emerald-300' : 'text-amber-300'
  const riskTone = data.risk === 'High' ? 'text-rose-300' : 'text-amber-300'

  return (
    <section className="max-w-4xl mx-auto px-4 py-6">
      <style>{`
        @keyframes ob-feed-scan {
          0% { transform: translateX(-100%); }
          100% { transform: translateX(300%); }
        }
        @keyframes ob-feed-drift {
          0%, 100% { transform: translate(0, 0) scale(1); }
          50% { transform: translate(14px, -10px) scale(1.12); }
        }
        @media (prefers-reduced-motion: reduce) {
          .ob-feed * { animation-duration: 0.01ms !important; animation-iteration-count: 1 !important; transition-duration: 0.01ms !important; }
        }
      `}</style>

      <div className="ob-feed relative overflow-hidden rounded-3xl border border-white/10 bg-navy-950 text-white shadow-xl">
        {/* Ambient glows */}
        <div
          className="pointer-events-none absolute -top-20 -left-16 h-56 w-56 rounded-full bg-signal-green/20 blur-[70px]"
          style={{ animation: 'ob-feed-drift 9s ease-in-out infinite' }}
        />
        <div
          className="pointer-events-none absolute -bottom-24 -right-16 h-56 w-56 rounded-full bg-sky-500/20 blur-[70px]"
          style={{ animation: 'ob-feed-drift 11s ease-in-out infinite reverse' }}
        />

        {/* Scan line */}
        <div className="pointer-events-none absolute inset-x-0 top-0 h-px overflow-hidden">
          <div
            className="h-px w-1/3 bg-gradient-to-r from-transparent via-emerald-400 to-transparent"
            style={{ animation: 'ob-feed-scan 4.5s linear infinite' }}
          />
        </div>

        <div className="relative z-10 p-5 sm:p-7">
          {/* Header */}
          <div className="mb-5 flex items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-2.5">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-signal-green/30 bg-signal-green/15">
                <Activity className="text-signal-green" size={18} />
              </div>
              <div className="min-w-0">
                <h2 className="truncate font-display text-base font-bold tracking-tight sm:text-lg">
                  Live Intelligence Feed
                </h2>
                <p className="font-display text-[11px] font-medium text-white/40">
                  {secondsAgo === 0 ? 'Updated just now' : `Updated ${secondsAgo}s ago`}
                </p>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-2 rounded-full border border-white/10 bg-white/5 px-2.5 py-1.5">
              <span className="relative flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-signal-green opacity-75" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-signal-green" />
              </span>
              <span className="font-display text-[10px] font-semibold uppercase tracking-[0.16em] text-signal-green">
                Live preview
              </span>
            </div>
          </div>

          {/* Gauge + readouts */}
          <div className="flex items-center gap-4 sm:gap-8">
            {/* Dual ring: outer = model, inner = market */}
            <div className="relative h-28 w-28 shrink-0 sm:h-36 sm:w-36">
              <svg viewBox="0 0 120 120" className="h-full w-full">
                <defs>
                  <linearGradient id="ob-ring-model" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stopColor="#4ade80" />
                    <stop offset="100%" stopColor="#16a34a" />
                  </linearGradient>
                  <linearGradient id="ob-ring-market" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stopColor="#7dd3fc" />
                    <stop offset="100%" stopColor="#0ea5e9" />
                  </linearGradient>
                </defs>
                <circle cx="60" cy="60" r={RING_OUTER_R} fill="none" stroke="rgba(255,255,255,0.07)" strokeWidth="9" />
                <circle cx="60" cy="60" r={RING_INNER_R} fill="none" stroke="rgba(255,255,255,0.07)" strokeWidth="9" />
                <circle
                  cx="60"
                  cy="60"
                  r={RING_OUTER_R}
                  fill="none"
                  stroke="url(#ob-ring-model)"
                  strokeWidth="9"
                  strokeLinecap="round"
                  strokeDasharray={RING_OUTER_C}
                  strokeDashoffset={RING_OUTER_C * (1 - data.modelProb / 100)}
                  transform="rotate(-90 60 60)"
                  style={{ transition: 'stroke-dashoffset 1s cubic-bezier(0.22, 1, 0.36, 1)' }}
                />
                <circle
                  cx="60"
                  cy="60"
                  r={RING_INNER_R}
                  fill="none"
                  stroke="url(#ob-ring-market)"
                  strokeWidth="9"
                  strokeLinecap="round"
                  strokeDasharray={RING_INNER_C}
                  strokeDashoffset={RING_INNER_C * (1 - data.marketProb / 100)}
                  transform="rotate(-90 60 60)"
                  style={{ transition: 'stroke-dashoffset 1s cubic-bezier(0.22, 1, 0.36, 1)' }}
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span
                  className={`font-display text-2xl font-bold tabular-nums leading-none sm:text-3xl ${
                    edgePositive ? 'text-signal-green' : 'text-red-400'
                  }`}
                >
                  {edgePositive ? '+' : ''}
                  {Math.round(edgeShown)}
                </span>
                <span className="mt-1 font-display text-[9px] font-semibold uppercase tracking-[0.18em] text-white/45">
                  pts edge
                </span>
              </div>
            </div>

            {/* Legend + trend */}
            <div className="min-w-0 flex-1 space-y-3">
              <div className="flex items-baseline justify-between gap-2">
                <span className="flex items-center gap-2 font-display text-xs font-medium text-white/60">
                  <span className="h-2 w-2 rounded-full bg-signal-green" />
                  Model
                </span>
                <span
                  className={`font-display text-2xl font-bold tabular-nums transition-opacity duration-300 sm:text-3xl ${
                    isUpdating ? 'opacity-50' : 'opacity-100'
                  } text-signal-green`}
                >
                  {Math.round(modelShown)}%
                </span>
              </div>
              <div className="flex items-baseline justify-between gap-2">
                <span className="flex items-center gap-2 font-display text-xs font-medium text-white/60">
                  <span className="h-2 w-2 rounded-full bg-sky-400" />
                  Market-implied
                </span>
                <span
                  className={`font-display text-2xl font-bold tabular-nums transition-opacity duration-300 sm:text-3xl ${
                    isUpdating ? 'opacity-50' : 'opacity-100'
                  } text-sky-300`}
                >
                  {Math.round(marketShown)}%
                </span>
              </div>

              {/* Edge trend sparkline */}
              <div className="border-t border-white/10 pt-2.5">
                <p className="mb-1 font-display text-[10px] font-semibold uppercase tracking-[0.16em] text-white/40">
                  Edge trend
                </p>
                <svg viewBox="0 0 160 40" preserveAspectRatio="none" className="h-8 w-full overflow-visible">
                  <defs>
                    <linearGradient id="ob-spark-fill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#22c55e" stopOpacity="0.35" />
                      <stop offset="100%" stopColor="#22c55e" stopOpacity="0" />
                    </linearGradient>
                  </defs>
                  <path d={spark.area} fill="url(#ob-spark-fill)" />
                  <path
                    d={spark.line}
                    fill="none"
                    stroke="#4ade80"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  <circle cx={spark.last[0]} cy={spark.last[1]} r="2.6" fill="#4ade80" />
                </svg>
              </div>
            </div>
          </div>

          {/* Compact stat tiles */}
          <div className="mt-5 grid grid-cols-3 gap-2 sm:gap-3">
            <div className="rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2.5 transition-colors hover:bg-white/[0.08]">
              <div className="mb-1 flex items-center gap-1.5 text-white/45">
                <TrendingUp size={12} />
                <span className="font-display text-[10px] font-semibold uppercase tracking-[0.14em]">Edge</span>
              </div>
              <p
                className={`font-display text-base font-bold tabular-nums sm:text-lg ${
                  edgePositive ? 'text-signal-green' : 'text-red-400'
                }`}
              >
                {edgePositive ? '+' : ''}
                {data.edge} pts
              </p>
            </div>

            <div className="rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2.5 transition-colors hover:bg-white/[0.08]">
              <div className="mb-1 flex items-center gap-1.5 text-white/45">
                <ShieldCheck size={12} />
                <span className="font-display text-[10px] font-semibold uppercase tracking-[0.14em]">Confidence</span>
              </div>
              <p className={`font-display text-base font-bold sm:text-lg ${confidenceTone}`}>{data.confidence}</p>
            </div>

            <div className="rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2.5 transition-colors hover:bg-white/[0.08]">
              <div className="mb-1 flex items-center gap-1.5 text-white/45">
                <AlertTriangle size={12} />
                <span className="font-display text-[10px] font-semibold uppercase tracking-[0.14em]">Risk</span>
              </div>
              <p className={`font-display text-base font-bold sm:text-lg ${riskTone}`}>{data.risk}</p>
            </div>
          </div>

          <p className="mx-auto mt-4 max-w-lg text-center font-display text-[11px] leading-relaxed text-white/35">
            Illustrative preview: figures are simulated to show how a signal reads, not a live prediction. An
            estimated edge is a model-vs-market difference, not a guarantee of outcome.
          </p>
        </div>
      </div>
    </section>
  )
}
