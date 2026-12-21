import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, Database, Cpu, Percent, Scale, ShieldAlert, Target, Sparkles } from 'lucide-react'

/** True once the element has scrolled into view (and stays true), so each step animates in once. */
function useInView<T extends HTMLElement>() {
  const ref = useRef<T>(null)
  const [seen, setSeen] = useState(false)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    if (typeof IntersectionObserver === 'undefined') { setSeen(true); return }
    const io = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) { setSeen(true); io.disconnect() }
    }, { threshold: 0.2 })
    io.observe(el)
    return () => io.disconnect()
  }, [])
  return [ref, seen] as const
}

/** A horizontal bar that fills to `pct` when it comes into view. */
function Bar({ label, pct, tone, show, delay = 0 }: { label: string; pct: number; tone: string; show: boolean; delay?: number }) {
  return (
    <div>
      <div className="mb-1 flex items-center justify-between text-xs font-semibold text-slate-600">
        <span>{label}</span><span className="tabular-nums text-navy-950">{pct}%</span>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-slate-100">
        <div className={`hiw-bar h-full rounded-full ${tone}`} style={{ width: show ? `${pct}%` : '0%', transitionDelay: `${delay}ms` }} />
      </div>
    </div>
  )
}

const Chip = ({ children }: { children: ReactNode }) => (
  <span className="rounded-full border border-black/10 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-600">{children}</span>
)

interface Step { n: number; title: string; kicker: string; desc: string; icon: ReactNode; tint: string; visual: (show: boolean) => ReactNode }

const STEPS: Step[] = [
  {
    n: 1, title: 'Data', kicker: 'Facts first', icon: <Database size={20} />, tint: 'from-sky-500 to-cyan-400',
    desc: 'Every analysis starts with verified match data: recent form, league standings, goals scored and conceded, head-to-head history and team news. Nothing is invented. If the data is too thin, we say so.',
    visual: () => (
      <div className="flex flex-wrap gap-1.5">{['Recent form', 'Standings', 'Goals for and against', 'Head-to-head', 'Team news'].map((c) => <Chip key={c}>{c}</Chip>)}</div>
    ),
  },
  {
    n: 2, title: 'Model', kicker: 'Research and reasoning', icon: <Cpu size={20} />, tint: 'from-violet-500 to-fuchsia-400',
    desc: 'AI researches the match and a probability model turns the facts into numbers. Each market is rated on its own: match result, double chance, both teams to score, and total goals over or under 1.5 and 2.5.',
    visual: () => (
      <div className="flex flex-wrap gap-1.5">{['Match result', 'Double chance', 'GG / NG', 'Over/Under 1.5', 'Over/Under 2.5'].map((c) => <Chip key={c}>{c}</Chip>)}</div>
    ),
  },
  {
    n: 3, title: 'Probability', kicker: 'The model\'s view', icon: <Percent size={20} />, tint: 'from-emerald-500 to-green-400',
    desc: 'The model gives each outcome a probability that adds up sensibly. Analysis never depends on bookmaker odds, so it still works when odds are not available.',
    visual: (show) => (
      <div className="space-y-2.5">
        <p className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Example</p>
        <Bar label="Home win" pct={46} tone="bg-signal-green" show={show} />
        <Bar label="Draw" pct={27} tone="bg-slate-400" show={show} delay={120} />
        <Bar label="Away win" pct={27} tone="bg-sky-500" show={show} delay={240} />
      </div>
    ),
  },
  {
    n: 4, title: 'Market comparison', kicker: 'Model against market', icon: <Scale size={20} />, tint: 'from-amber-500 to-yellow-400',
    desc: 'When odds are available, we remove the bookmaker\'s margin to find the probability the market is really implying, then measure the gap. That gap is the edge. When odds are missing we show N/A, and never make them up.',
    visual: (show) => (
      <div className="space-y-2.5">
        <p className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Example</p>
        <Bar label="Model" pct={46} tone="bg-signal-green" show={show} />
        <Bar label="Market" pct={41} tone="bg-amber-400" show={show} delay={160} />
        <p className="text-xs font-semibold text-slate-600">Edge: <span className="text-signal-green">+5 points</span></p>
      </div>
    ),
  },
  {
    n: 5, title: 'Risk', kicker: 'How sure are we?', icon: <ShieldAlert size={20} />, tint: 'from-rose-500 to-orange-400',
    desc: 'A separate risk check looks at data quality, how volatile the matchup is, and how much we do not know. Every analysis shows a confidence level and a risk level beside the numbers, never hidden.',
    visual: (show) => (
      <div className="space-y-2.5">
        <p className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Example</p>
        <Bar label="Data quality" pct={78} tone="bg-signal-green" show={show} />
        <Bar label="Volatility" pct={45} tone="bg-amber-400" show={show} delay={120} />
        <Bar label="Uncertainty" pct={38} tone="bg-rose-400" show={show} delay={240} />
      </div>
    ),
  },
  {
    n: 6, title: 'Review and decision', kicker: 'People, then you', icon: <Target size={20} />, tint: 'from-navy-950 to-slate-600',
    desc: 'Our team reviews each analysis before it is published and may adjust the final pick before kickoff, marked as Editor\'s pick. Once the match starts the pick is locked, settled against the real result and added to the public record. You see the full picture and decide for yourself.',
    visual: () => (
      <div className="flex flex-wrap gap-1.5">{['Reviewed before publishing', 'Editor\'s pick marked', 'Locked at kickoff', 'Settled in the record'].map((c) => <Chip key={c}>{c}</Chip>)}</div>
    ),
  },
]

function StepRow({ s, last }: { s: Step; last: boolean }) {
  const [ref, seen] = useInView<HTMLDivElement>()
  return (
    <div ref={ref} className="relative flex gap-4 pb-8 last:pb-0 sm:gap-5">
      {/* rail: the node and the line down to the next step, which draws itself in */}
      <div className="relative flex w-11 shrink-0 flex-col items-center">
        <div className={`hiw-node z-10 flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br ${s.tint} text-white shadow-md ${seen ? 'hiw-in' : ''}`}>{s.icon}</div>
        {!last && (
          <div className="mt-1 w-px flex-1 overflow-hidden bg-slate-200">
            <div className="hiw-line w-full bg-gradient-to-b from-signal-green to-sky-400" style={{ height: seen ? '100%' : '0%' }} />
          </div>
        )}
      </div>

      <div className={`hiw-card min-w-0 flex-1 rounded-2xl border border-black/10 bg-white p-4 shadow-sm sm:p-5 ${seen ? 'hiw-in' : ''}`}>
        <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-signal-green">Step {s.n} · {s.kicker}</p>
        <h2 className="mt-0.5 font-display text-xl font-extrabold text-navy-950">{s.title}</h2>
        <p className="mt-1.5 text-sm leading-relaxed text-slate-600">{s.desc}</p>
        <div className="mt-3 rounded-xl bg-slate-50 p-3">{s.visual(seen)}</div>
      </div>
    </div>
  )
}

export default function HowItWorks() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-8 md:py-12">
      <style>{`
        .hiw-bar { transition: width 900ms cubic-bezier(.22,1,.36,1); }
        .hiw-line { transition: height 900ms ease-out; }
        .hiw-node, .hiw-card { opacity: 0; transform: translateY(14px); transition: opacity 500ms ease-out, transform 500ms ease-out; }
        .hiw-node.hiw-in, .hiw-card.hiw-in { opacity: 1; transform: none; }
        .hiw-pulse { animation: hiw-pulse 2.6s ease-in-out infinite; }
        @keyframes hiw-pulse { 0%,100% { transform: scale(1); opacity: .9 } 50% { transform: scale(1.5); opacity: .25 } }
        @media (prefers-reduced-motion: reduce) {
          .hiw-bar, .hiw-line, .hiw-node, .hiw-card { transition: none; opacity: 1; transform: none; }
          .hiw-pulse { animation: none; }
        }
      `}</style>

      <header className="relative overflow-hidden rounded-3xl bg-navy-950 p-6 text-white shadow-lg sm:p-8">
        <div className="pointer-events-none absolute -right-16 -top-16 h-52 w-52 rounded-full bg-signal-green/25 blur-[70px]" />
        <div className="pointer-events-none absolute -bottom-20 -left-10 h-48 w-48 rounded-full bg-sky-500/20 blur-[70px]" />
        <p className="relative inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-[11px] font-bold uppercase tracking-[0.16em] text-signal-green">
          <Sparkles size={12} /> How OddsBora works
        </p>
        <h1 className="relative mt-3 font-display text-3xl font-extrabold leading-tight sm:text-4xl">From raw data to a clear decision</h1>
        <p className="relative mt-2 max-w-xl text-sm leading-relaxed text-white/70 sm:text-base">
          Six steps turn match facts into probabilities you can read, test and question. Here is what happens behind every analysis.
        </p>
        <div className="relative mt-4 flex flex-wrap items-center gap-1.5 text-[11px] font-semibold text-white/80">
          {STEPS.map((s, i) => (
            <span key={s.n} className="flex items-center gap-1.5">
              <span className="rounded-full border border-white/15 bg-white/5 px-2.5 py-1">{s.title.split(' ')[0]}</span>
              {i < STEPS.length - 1 && <span className="text-white/30">→</span>}
            </span>
          ))}
        </div>
      </header>

      <div className="mt-8">
        {STEPS.map((s, i) => <StepRow key={s.n} s={s} last={i === STEPS.length - 1} />)}
      </div>

      <section className="mt-10 rounded-3xl border border-black/10 bg-gradient-to-br from-emerald-50 to-sky-50 p-5 text-center sm:p-7">
        <span className="relative mx-auto flex h-3 w-3 items-center justify-center"><span className="hiw-pulse absolute h-3 w-3 rounded-full bg-signal-green" /><span className="h-2 w-2 rounded-full bg-signal-green" /></span>
        <h2 className="mt-3 font-display text-xl font-extrabold text-navy-950">See it on a real match</h2>
        <p className="mx-auto mt-1 max-w-md text-sm text-slate-600">Open today's analysis, or read the full methodology for how results are counted and what no prediction can promise.</p>
        <div className="mt-4 flex flex-col justify-center gap-2.5 sm:flex-row">
          <Link to="/markets" className="inline-flex items-center justify-center gap-1.5 rounded-full bg-signal-green px-5 py-2.5 text-sm font-semibold text-navy-950">See today's analysis <ArrowRight size={15} /></Link>
          <Link to="/methodology" className="inline-flex items-center justify-center rounded-full border border-black/10 bg-white px-5 py-2.5 text-sm font-semibold text-navy-950">Read the methodology</Link>
        </div>
        <p className="mx-auto mt-4 max-w-md text-[11px] leading-relaxed text-slate-500">OddsBora is for information only and does not guarantee outcomes or profits. 18+ only. Please play responsibly.</p>
      </section>
    </div>
  )
}
