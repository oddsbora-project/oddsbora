import { Suspense, lazy } from 'react'
import { useSeason } from '@/lib/season'

// Small seasonal pieces. Everything here renders nothing when the season is off, expired or
// disabled, and the heavier decorations are loaded only when they are actually shown.
const Lights = lazy(() => import('@/components/festive/FestiveLights'))
const Banner = lazy(() => import('@/components/festive/FestiveBanner'))

export function FestiveLights() {
  const { lights } = useSeason()
  if (!lights) return null
  return <Suspense fallback={null}><Lights /></Suspense>
}

export function FestiveBannerSlot() {
  const { greeting } = useSeason()
  if (!greeting) return null
  return <Suspense fallback={null}><Banner /></Suspense>
}

// A tiny gold star for headings.
export function FestiveAccent({ className = '' }: { className?: string }) {
  const { active } = useSeason()
  if (!active) return null
  return (
    <svg width="12" height="12" viewBox="0 0 24 24" aria-hidden="true" className={`inline-block align-[-1px] ${className}`}>
      <path d="M12 2.2l2.9 6.3 6.9.8-5.1 4.7 1.4 6.8L12 17.3 5.9 20.8l1.4-6.8L2.2 9.3l6.9-.8z" fill="#e0b13c" />
    </svg>
  )
}

// One quiet line for a few empty states.
export function FestiveNote({ className = '' }: { className?: string }) {
  const { greeting, theme } = useSeason()
  if (!greeting || !theme) return null
  return <p className={`mt-2 text-xs font-medium text-amber-700 ${className}`}><FestiveAccent className="mr-1" />{theme.emptyNote}</p>
}

// Loading state: a gently pulsing star and a short message. Shows immediately, adds no delay.
export function AppLoading() {
  const { active, theme } = useSeason()
  if (!active || !theme) {
    return <div className="min-h-[50vh] flex items-center justify-center text-navy-950/40 font-mono text-sm">Loading OddsBora…</div>
  }
  return (
    <div role="status" className="min-h-[50vh] flex flex-col items-center justify-center gap-3 text-navy-950/50 font-mono text-sm">
      <svg width="30" height="30" viewBox="0 0 24 24" aria-hidden="true" className="fx-loader-star fx-anim">
        <path d="M12 2.2l2.9 6.3 6.9.8-5.1 4.7 1.4 6.8L12 17.3 5.9 20.8l1.4-6.8L2.2 9.3l6.9-.8z" fill="#e0b13c" />
      </svg>
      <span>{theme.loading}</span>
    </div>
  )
}

// Visitor control: pause the decorative animation (lights glow, sparkles). Hidden when nothing is animating.
export function MotionToggle({ tone = 'light', className = '' }: { tone?: 'light' | 'dark'; className?: string }) {
  const { active, motionOff, setMotionOff } = useSeason()
  if (!active) return null
  const cls = tone === 'dark' ? 'text-white/55 hover:text-white' : 'text-slate-500 hover:text-navy-950'
  return (
    <button type="button" aria-pressed={motionOff} onClick={() => setMotionOff(!motionOff)}
      className={`text-[11px] font-medium underline-offset-2 hover:underline ${cls} ${className}`}>
      {motionOff ? 'Resume festive animation' : 'Pause festive animation'}
    </button>
  )
}
