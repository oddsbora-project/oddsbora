import { useSeason } from '@/lib/season'
import { MotionToggle } from '@/components/Festive'

// Fixed positions so the sparkles are stable between renders (no random layout shift).
const SPARKS = [
  { l: 6, t: 62, s: 5, d: 0 }, { l: 14, t: 30, s: 4, d: 2.4 }, { l: 23, t: 70, s: 6, d: 5.1 }, { l: 33, t: 24, s: 4, d: 1.2 },
  { l: 44, t: 66, s: 5, d: 3.6 }, { l: 55, t: 20, s: 4, d: 6.3 }, { l: 63, t: 72, s: 6, d: 0.8 }, { l: 72, t: 34, s: 4, d: 4.4 },
  { l: 80, t: 64, s: 5, d: 2.0 }, { l: 88, t: 26, s: 6, d: 5.8 }, { l: 94, t: 58, s: 4, d: 3.0 }, { l: 50, t: 46, s: 3, d: 7.2 },
]

// Compact seasonal greeting for the homepage. It sits above the normal hero and does not replace it.
export default function FestiveBanner() {
  const { theme, particles, lights } = useSeason()
  if (!theme) return null
  return (
    <section aria-label="Seasonal greeting" className="mx-auto max-w-3xl px-4 pt-4">
      <div className="fx-banner px-4 py-3 sm:px-6 sm:py-4">
        {particles && SPARKS.map((p, i) => (
          <span key={i} aria-hidden="true" className="fx-spark fx-anim" style={{ left: `${p.l}%`, top: `${p.t}%`, width: p.s, height: p.s, animationDelay: `${p.d}s` }} />
        ))}
        <div className="relative flex items-center gap-3">
          <svg width="26" height="26" viewBox="0 0 24 24" aria-hidden="true" className="shrink-0">
            <path d="M12 2.2l2.9 6.3 6.9.8-5.1 4.7 1.4 6.8L12 17.3 5.9 20.8l1.4-6.8L2.2 9.3l6.9-.8z" fill="#e0b13c" />
          </svg>
          <div className="min-w-0 flex-1">
            <p className="font-display text-[15px] font-extrabold leading-tight sm:text-lg">{theme.title}</p>
            <p className="mt-0.5 text-[11.5px] leading-snug text-white/70 sm:text-sm">{theme.subtitle}</p>
          </div>
          <svg width="30" height="44" viewBox="0 0 30 44" aria-hidden="true" className="fx-orn fx-anim hidden shrink-0 sm:block">
            <line x1="15" y1="0" x2="15" y2="12" stroke="#e0b13c" strokeWidth="1.2" />
            <rect x="12" y="10" width="6" height="4" rx="1" fill="#e0b13c" />
            <circle cx="15" cy="28" r="13" fill="#c4493c" />
            <circle cx="10.5" cy="23.5" r="3.2" fill="#fff" opacity="0.28" />
          </svg>
        </div>
        {(particles || lights) && <div className="relative mt-1 flex justify-end"><MotionToggle tone="dark" /></div>}
      </div>
    </section>
  )
}
