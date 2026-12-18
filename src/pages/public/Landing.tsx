import { useState, useEffect, useRef, type ReactNode, type CSSProperties, type PointerEvent } from 'react'
import { Link } from 'react-router-dom'
import { TrendingUp, Scale, ShieldCheck, BrainCircuit, ArrowRight, Sparkles } from 'lucide-react'
import HeroCarousel from '@/components/HeroCarousel'
import LiveIntelligencePreview from '@/components/LiveIntelligencePreview'
import { SocialRow, FollowCard } from '@/components/SocialLinks'

type Visual = 'probability' | 'compare' | 'signals' | 'history'

interface Feature {
  icon: typeof BrainCircuit
  title: string
  desc: string
  tag: string
  accent: string // rgb triplet used for glow, spotlight and border
  iconBg: string
  iconText: string
  barClass: string
  visual: Visual
}

const FEATURES: Feature[] = [
  {
    icon: BrainCircuit,
    title: 'Model probability',
    desc: 'A transparent probability estimate built from structured historical and form data.',
    tag: 'Probability',
    accent: '34, 197, 94',
    iconBg: 'bg-signal-green/10 border-signal-green/25',
    iconText: 'text-signal-green',
    barClass: 'from-emerald-400 to-emerald-600',
    visual: 'probability',
  },
  {
    icon: Scale,
    title: 'Model vs market',
    desc: 'See where the model and the market disagree, and by how much.',
    tag: 'Edge',
    accent: '14, 165, 233',
    iconBg: 'bg-sky-500/10 border-sky-500/25',
    iconText: 'text-sky-500',
    barClass: 'from-sky-400 to-sky-600',
    visual: 'compare',
  },
  {
    icon: ShieldCheck,
    title: 'Confidence & risk',
    desc: 'Two separate signals: how sure the model is, and how uncertain the situation is.',
    tag: 'Signals',
    accent: '234, 179, 8',
    iconBg: 'bg-signal-yellow/10 border-signal-yellow/25',
    iconText: 'text-signal-yellow',
    barClass: 'from-amber-300 to-amber-500',
    visual: 'signals',
  },
  {
    icon: TrendingUp,
    title: 'Historical performance',
    desc: 'Full prediction history, wins and losses included. Nothing hidden.',
    tag: 'Track record',
    accent: '139, 92, 246',
    iconBg: 'bg-violet-500/10 border-violet-500/25',
    iconText: 'text-violet-500',
    barClass: 'from-violet-400 to-violet-600',
    visual: 'history',
  },
]

/* ---------- Small reusable pieces ---------- */

// Fades and lifts its children into view the first time they scroll on screen.
function Reveal({ children, delay = 0, className = '' }: { children: ReactNode; delay?: number; className?: string }) {
  const ref = useRef<HTMLDivElement>(null)
  const [shown, setShown] = useState(false)

  useEffect(() => {
    const el = ref.current
    if (!el) return
    if (typeof IntersectionObserver === 'undefined') {
      setShown(true)
      return
    }
    const obs = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setShown(true)
          obs.disconnect()
        }
      },
      { threshold: 0.15, rootMargin: '0px 0px -40px 0px' },
    )
    obs.observe(el)
    return () => obs.disconnect()
  }, [])

  return (
    <div
      ref={ref}
      className={`ob-reveal ${shown ? 'ob-reveal-in' : ''} ${className}`}
      style={{ transitionDelay: `${delay}ms` }}
    >
      {children}
    </div>
  )
}

// Display-font gradient eyebrow, matching the "AI Sports Intelligence" tagline.
function Eyebrow({ children, pill = false }: { children: ReactNode; pill?: boolean }) {
  const text = (
    <span className="bg-gradient-to-r from-emerald-600 via-teal-500 to-sky-600 bg-clip-text font-display text-xs font-semibold uppercase tracking-[0.2em] text-transparent sm:text-[13px]">
      {children}
    </span>
  )
  if (!pill) return text
  return (
    <span className="relative mb-5 inline-flex items-center gap-2 overflow-hidden rounded-full border border-emerald-500/25 bg-gradient-to-r from-emerald-500/10 to-sky-500/10 px-4 py-1.5">
      <Sparkles size={13} className="text-emerald-600" />
      {text}
      <span className="ob-shine pointer-events-none absolute inset-y-0 -left-full w-1/2 bg-gradient-to-r from-transparent via-white/70 to-transparent" />
    </span>
  )
}

function CardVisual({ type, accent, barClass, active }: { type: Visual; accent: string; barClass: string; active: boolean }) {
  const track = 'h-1.5 w-full overflow-hidden rounded-full bg-slate-100'
  const fill = `h-full rounded-full bg-gradient-to-r ${barClass} transition-all duration-[1400ms] ease-out`

  if (type === 'probability') {
    return (
      <div className="space-y-2">
        <div className="flex items-baseline justify-between">
          <span className="font-display text-[11px] font-medium text-slate-400">Win probability</span>
          <span className="font-display text-sm font-bold tabular-nums text-signal-green">62%</span>
        </div>
        <div className={track}>
          <div className={fill} style={{ width: active ? '62%' : '0%' }} />
        </div>
      </div>
    )
  }

  if (type === 'compare') {
    return (
      <div className="space-y-2">
        <div className="flex items-center gap-2">
          <span className="w-12 font-display text-[11px] font-medium text-slate-400">Model</span>
          <div className={track}>
            <div className={fill} style={{ width: active ? '62%' : '0%' }} />
          </div>
        </div>
        <div className="flex items-center gap-2">
          <span className="w-12 font-display text-[11px] font-medium text-slate-400">Market</span>
          <div className={track}>
            <div
              className="h-full rounded-full bg-slate-300 transition-all duration-[1400ms] ease-out"
              style={{ width: active ? '54%' : '0%', transitionDelay: '150ms' }}
            />
          </div>
        </div>
      </div>
    )
  }

  if (type === 'signals') {
    const chip = (label: string, value: string, tone: string) => (
      <div className="flex-1 rounded-lg border border-black/5 bg-slate-50 px-2.5 py-1.5">
        <p className="font-display text-[10px] font-medium text-slate-400">{label}</p>
        <p className={`font-display text-xs font-bold ${tone}`}>{value}</p>
      </div>
    )
    return (
      <div className="flex gap-2">
        {chip('Confidence', 'High', 'text-emerald-600')}
        {chip('Risk', 'Moderate', 'text-amber-600')}
      </div>
    )
  }

  // history: tiny bar chart
  const bars = [40, 62, 48, 74, 58, 82, 70]
  return (
    <div className="flex h-9 items-end gap-1.5">
      {bars.map((h, i) => (
        <div
          key={i}
          className={`flex-1 rounded-t bg-gradient-to-t ${barClass} transition-all duration-700 ease-out`}
          style={{
            height: active ? `${h}%` : '12%',
            opacity: active ? 1 : 0.45,
            transitionDelay: `${i * 70}ms`,
            boxShadow: active && i === bars.length - 1 ? `0 0 12px rgba(${accent}, 0.5)` : 'none',
          }}
        />
      ))}
    </div>
  )
}

export default function Landing() {
  const [activeIndex, setActiveIndex] = useState(0)
  const [isHovered, setIsHovered] = useState(false)

  useEffect(() => {
    if (isHovered) return
    const interval = setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % FEATURES.length)
    }, 3500)
    return () => clearInterval(interval)
  }, [isHovered])

  // Spotlight follows the pointer inside a card.
  const handlePointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect()
    e.currentTarget.style.setProperty('--mx', `${e.clientX - rect.left}px`)
    e.currentTarget.style.setProperty('--my', `${e.clientY - rect.top}px`)
  }

  return (
    <div className="bg-white text-navy-950">
      <style>{`
        .ob-reveal { opacity: 0; transform: translateY(22px); transition: opacity .8s cubic-bezier(.22,1,.36,1), transform .8s cubic-bezier(.22,1,.36,1); }
        .ob-reveal-in { opacity: 1; transform: translateY(0); }
        @keyframes ob-shine-sweep { 0% { transform: translateX(0); } 60%, 100% { transform: translateX(400%); } }
        .ob-shine { animation: ob-shine-sweep 4.5s ease-in-out infinite; }
        @keyframes ob-gradient-flow { 0% { background-position: 0% 50%; } 100% { background-position: 200% 50%; } }
        .ob-flow-text { background-size: 200% auto; animation: ob-gradient-flow 6s linear infinite; }
        @keyframes ob-orb { 0%, 100% { transform: translate(0,0) scale(1); } 50% { transform: translate(18px,-14px) scale(1.1); } }
        .ob-orb { animation: ob-orb 10s ease-in-out infinite; }
        .ob-card-spot { background: radial-gradient(260px circle at var(--mx, 50%) var(--my, 0%), rgba(var(--accent), 0.14), transparent 70%); }
        @media (prefers-reduced-motion: reduce) {
          .ob-reveal { opacity: 1; transform: none; transition: none; }
          .ob-shine, .ob-flow-text, .ob-orb { animation: none; }
        }
      `}</style>

      {/* Intro text */}
      <section className="relative overflow-hidden bg-white px-4 pb-4 pt-10 text-navy-950">
        <div className="ob-orb pointer-events-none absolute -top-24 left-1/2 h-64 w-64 -translate-x-[120%] rounded-full bg-emerald-300/25 blur-[80px]" />
        <div className="ob-orb pointer-events-none absolute -top-20 left-1/2 h-64 w-64 translate-x-[20%] rounded-full bg-sky-300/25 blur-[80px]" style={{ animationDelay: '-4s' }} />
        <div className="relative mx-auto max-w-3xl text-center">
          <Reveal>
            <h1 className="mb-4 font-display text-3xl font-extrabold leading-tight text-navy-950 sm:text-5xl">
              Clearer Insights.
              <br />
              <span className="ob-flow-text bg-gradient-to-r from-emerald-500 via-sky-500 to-emerald-500 bg-clip-text text-transparent">
                One Match At A Time.
              </span>
            </h1>
          </Reveal>
          <Reveal delay={120}>
            <p className="mx-auto max-w-2xl text-sm leading-relaxed text-slate-600 sm:text-base">
              OddsBora is an AI-powered sports intelligence platform delivering transparent probability models,
              honest risk assessment, and model-vs-market analysis across the sports Kenya follows most. Built on
              real data, driven by integrity, designed for clearer decisions, never guaranteed outcomes.
            </p>
          </Reveal>
        </div>
      </section>

      {/* Logo & brand vision */}
      <section className="mx-auto max-w-4xl px-4 pb-12 pt-10">
        <div className="flex flex-col items-center text-center">
          <Reveal className="w-full">
            <div className="group relative mx-auto mb-8 w-full max-w-2xl overflow-hidden rounded-3xl border border-black/10 bg-navy-950 shadow-2xl">
              <img
                src="/oddsbora-logo.png"
                alt="OddsBora 3D Logo"
                className="h-auto w-full object-cover transition-transform duration-700 group-hover:scale-[1.03]"
              />
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent" />
            </div>
          </Reveal>

          <Reveal delay={100}>
            <Eyebrow pill>The OddsBora Vision</Eyebrow>
          </Reveal>
          <Reveal delay={180}>
            <h2 className="mb-4 font-display text-3xl font-bold leading-tight text-navy-950 md:text-5xl">
              AI-Powered Sports Intelligence
            </h2>
          </Reveal>
          <Reveal delay={240}>
            <p className="mb-4 font-display text-lg font-semibold">
              <span className="bg-gradient-to-r from-emerald-600 to-sky-600 bg-clip-text text-transparent">
                Read the odds. Know the risk.
              </span>
            </p>
            <p className="mx-auto max-w-2xl text-sm leading-relaxed text-slate-500 sm:text-base">
              OddsBora combines cutting-edge AI with deep sports data to deliver transparent probabilities, honest
              risk assessments, and clear insights. We strip away the noise to give you the purest probability
              signals based on real-world performance.
            </p>
          </Reveal>
        </div>
      </section>

      <section className="mx-auto max-w-5xl px-4 pb-2">
        <HeroCarousel />
      </section>

      {/* CTA */}
      <section className="mx-auto max-w-5xl px-4 pb-10 pt-12 text-center">
        <Reveal>
          <div className="mb-3">
            <Eyebrow>AI-Powered Sports Intelligence</Eyebrow>
          </div>
          <h2 className="mb-4 font-display text-4xl font-extrabold tracking-tight md:text-6xl">OddsBora</h2>
          <p className="mb-2 font-display text-xl font-semibold text-slate-700">Read the odds. Know the risk.</p>
          <p className="mx-auto mb-8 max-w-xl text-slate-500">
            Turn sports data and market information into clearer probabilities, signals, and risk-aware decisions.
          </p>
          <div className="flex flex-col justify-center gap-3 sm:flex-row">
            <Link
              to="/register"
              className="btn-primary group inline-flex items-center justify-center gap-2 transition-transform duration-300 hover:-translate-y-0.5"
            >
              Explore Intelligence
              <ArrowRight size={16} className="transition-transform duration-300 group-hover:translate-x-1" />
            </Link>
            <Link
              to="/how-it-works"
              className="rounded-lg border border-black/15 px-4 py-2.5 font-medium text-navy-950 transition duration-300 hover:-translate-y-0.5 hover:border-emerald-500/40 hover:bg-emerald-50"
            >
              See How It Works
            </Link>
          </div>
          <SocialRow size={34} label="Follow us" className="mt-6 justify-center" />
        </Reveal>
      </section>

      <LiveIntelligencePreview />

      {/* Feature cards */}
      <section className="mx-auto max-w-5xl px-4 py-16">
        <Reveal>
          <div className="mb-10 text-center">
            <div className="mb-3">
              <Eyebrow>Our principles</Eyebrow>
            </div>
            <h2 className="mb-3 font-display text-2xl font-bold text-navy-950 md:text-4xl">Built for analytical clarity</h2>
            <p className="mx-auto max-w-md text-sm text-slate-500">
              Four principles, applied to every signal OddsBora publishes.
            </p>
          </div>
        </Reveal>

        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {FEATURES.map(({ icon: Icon, title, desc, tag, accent, iconBg, iconText, barClass, visual }, i) => {
            const isActive = i === activeIndex
            return (
              <Reveal key={title} delay={i * 110} className="h-full">
                <div
                  onPointerMove={handlePointerMove}
                  onMouseEnter={() => {
                    setActiveIndex(i)
                    setIsHovered(true)
                  }}
                  onMouseLeave={() => setIsHovered(false)}
                  onClick={() => setActiveIndex(i)}
                  style={{ '--accent': accent } as CSSProperties}
                  className={`group relative flex h-full flex-col overflow-hidden rounded-2xl border bg-white p-6 transition-all duration-700 ease-[cubic-bezier(0.25,1,0.5,1)] ${
                    isActive
                      ? '-translate-y-2 border-black/10 shadow-[0_28px_50px_-18px_rgba(15,23,42,0.22)]'
                      : 'translate-y-0 border-black/5 shadow-sm hover:shadow-md'
                  }`}
                >
                  {/* Cursor spotlight */}
                  <div className="ob-card-spot pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-500 group-hover:opacity-100" />
                  {/* Active wash */}
                  <div
                    className={`pointer-events-none absolute inset-0 transition-opacity duration-700 ${isActive ? 'opacity-100' : 'opacity-0'}`}
                    style={{ background: `linear-gradient(160deg, rgba(${accent}, 0.10), transparent 55%)` }}
                  />
                  {/* Top accent line that draws across */}
                  <div
                    className={`absolute left-0 top-0 h-[3px] bg-gradient-to-r ${barClass} transition-all duration-700 ease-out ${isActive ? 'w-full' : 'w-0'}`}
                  />

                  <div className="relative z-10 mb-5 flex items-start justify-between">
                    <div
                      className={`relative flex h-12 w-12 items-center justify-center rounded-xl border transition-all duration-700 ease-[cubic-bezier(0.34,1.56,0.64,1)] ${iconBg} ${
                        isActive ? 'scale-110 -rotate-6' : 'scale-100 rotate-0'
                      }`}
                    >
                      {isActive && (
                        <span
                          className="absolute inset-0 animate-ping rounded-xl opacity-30"
                          style={{ background: `rgba(${accent}, 0.5)` }}
                        />
                      )}
                      <Icon className={`relative ${iconText}`} size={22} strokeWidth={2.4} />
                    </div>
                    <span className="font-display text-xs font-bold tabular-nums text-slate-300">
                      {String(i + 1).padStart(2, '0')}
                    </span>
                  </div>

                  <p className={`relative z-10 mb-1 font-display text-[10px] font-semibold uppercase tracking-[0.18em] ${iconText}`}>
                    {tag}
                  </p>
                  <h3 className="relative z-10 mb-2 font-display text-lg font-bold tracking-tight text-navy-950">{title}</h3>
                  <p
                    className={`relative z-10 mb-5 text-sm leading-relaxed transition-colors duration-500 ${
                      isActive ? 'text-slate-600' : 'text-slate-500'
                    }`}
                  >
                    {desc}
                  </p>

                  <div className="relative z-10 mt-auto border-t border-black/5 pt-4">
                    <CardVisual type={visual} accent={accent} barClass={barClass} active={isActive} />
                  </div>
                </div>
              </Reveal>
            )
          })}
        </div>
      </section>

      {/* Closing quote */}
      <section className="mx-auto max-w-3xl px-4 py-12">
        <Reveal>
          <div className="glass-panel-light relative overflow-hidden p-8 text-center">
            <div className="ob-orb pointer-events-none absolute -right-10 -top-10 h-40 w-40 rounded-full bg-emerald-300/25 blur-[50px]" />
            <div className="ob-orb pointer-events-none absolute -bottom-10 -left-10 h-40 w-40 rounded-full bg-sky-300/25 blur-[50px]" style={{ animationDelay: '-5s' }} />
            <p className="relative mb-3 font-display text-xl font-semibold italic md:text-2xl">
              <span className="bg-gradient-to-r from-emerald-600 to-sky-600 bg-clip-text text-transparent">
                "See what the model sees before you make a decision."
              </span>
            </p>
            <div className="relative mx-auto my-4 w-16 border-t border-black/10" />
            <p className="relative text-sm text-slate-400">
              OddsBora does not guarantee wins or profits. It is an analytics tool, not a bookmaker.
            </p>
          </div>
        </Reveal>
      </section>

      <section className="mx-auto max-w-xl px-4 pb-12">
        <FollowCard title="Join the OddsBora community" sub="Free daily picks, match results and updates. Follow us on your favourite platform." />
      </section>
    </div>
  )
}
