import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'
import { supabase } from '@/lib/supabase'

interface Perf { settled: number; won: number; lost: number; best_win_streak: number; current_streak: { type: string; len: number } | null }

const MIN_STREAK = 3

/**
 * Winning streak banner. Everything shown comes from the settled track record (performance_centre):
 * from three wins in a row it becomes a fire banner, otherwise it shows the plain record. It never invents a number.
 */
export default function WinningStreak({ compact = false }: { compact?: boolean }) {
  const [p, setP] = useState<Perf | null>(null)
  useEffect(() => {
    let live = true
    supabase.rpc('performance_centre').then(({ data }) => { if (live && data) setP(data as Perf) })
    return () => { live = false }
  }, [])
  if (!p || p.settled < 1) return null

  const run = p.current_streak?.type === 'WON' ? p.current_streak.len : 0
  const hot = run >= MIN_STREAK
  const dots = Math.min(run, 10)
  const rate = Math.round((p.won / p.settled) * 100)

  return (
    <Link to="/performance" className="group block">
      <style>{`
        @keyframes ws-flick { 0%,100% { transform: translateY(0) scale(1) rotate(-3deg) } 25% { transform: translateY(-3px) scale(1.08) rotate(2deg) } 50% { transform: translateY(0) scale(.97) rotate(-2deg) } 75% { transform: translateY(-2px) scale(1.06) rotate(3deg) } }
        @keyframes ws-glow { 0%,100% { opacity: .55 } 50% { opacity: .95 } }
        @keyframes ws-pop { 0% { transform: scale(.4); opacity: 0 } 70% { transform: scale(1.15) } 100% { transform: scale(1); opacity: 1 } }
        @media (prefers-reduced-motion: reduce) { .ws-anim { animation: none !important } }
      `}</style>
      <div className={`relative overflow-hidden rounded-3xl text-white shadow-lg ${hot ? 'bg-gradient-to-br from-navy-950 via-[#0c2236] to-[#2a1408]' : 'bg-navy-950'} ${compact ? 'p-4' : 'p-5 sm:p-7'}`}>
        {hot && <div className="ws-anim pointer-events-none absolute -bottom-16 left-1/2 h-40 w-72 -translate-x-1/2 rounded-full bg-orange-500/40 blur-[70px]" style={{ animation: 'ws-glow 2.4s ease-in-out infinite' }} />}
        <div className="pointer-events-none absolute -top-14 -right-10 h-40 w-40 rounded-full bg-signal-green/25 blur-[60px]" />
        <div className="relative flex items-center gap-4">
          {hot && <span className={`ws-anim select-none ${compact ? 'text-4xl' : 'text-5xl sm:text-6xl'}`} style={{ animation: 'ws-flick 1.3s ease-in-out infinite' }} aria-hidden>🔥</span>}
          <div className="min-w-0 flex-1">
            <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-amber-300/90">{hot ? 'Winning streak' : 'Verified track record'}</p>
            {hot ? (
              <p className={`font-display font-extrabold leading-tight ${compact ? 'text-xl' : 'text-2xl sm:text-4xl'}`}>
                <span className="bg-gradient-to-r from-orange-400 via-amber-300 to-yellow-200 bg-clip-text text-transparent">{run} wins in a row</span> 🔥
              </p>
            ) : (
              <p className={`font-display font-extrabold leading-tight ${compact ? 'text-xl' : 'text-2xl sm:text-3xl'}`}>{p.won} of {p.settled} settled picks won</p>
            )}
            <p className={`mt-1 text-white/70 ${compact ? 'text-xs' : 'text-sm'}`}>
              {hot ? `${p.won} of ${p.settled} settled picks won · ${rate}% hit rate. ` : `${rate}% hit rate. `}Every pick is published before kickoff and settled against the real result.
            </p>
            {hot && (
              <div className="mt-3 flex flex-wrap items-center gap-1.5" aria-label={`${run} wins in a row`}>
                {Array.from({ length: dots }).map((_, i) => (
                  <span key={i} className="ws-anim inline-flex h-6 w-6 items-center justify-center rounded-full bg-emerald-500 text-[11px] font-extrabold text-white shadow-[0_0_10px_rgba(34,197,94,.6)]" style={{ animation: `ws-pop .45s ${i * 70}ms backwards cubic-bezier(.2,.9,.3,1.2)` }}>W</span>
                ))}
                {run > dots && <span className="text-xs font-semibold text-white/70">+{run - dots}</span>}
              </div>
            )}
          </div>
          <span className="hidden shrink-0 items-center gap-1 rounded-full bg-white/10 px-3 py-1.5 text-xs font-semibold text-white transition group-hover:bg-white/20 sm:inline-flex">See the proof <ArrowRight size={13} /></span>
        </div>
        <p className="relative mt-3 text-[10px] text-white/45">Based on {p.settled} settled {p.settled === 1 ? 'pick' : 'picks'}{p.settled < 20 ? ', a small sample' : ''}. Past results do not guarantee future ones. 18+.</p>
      </div>
    </Link>
  )
}
