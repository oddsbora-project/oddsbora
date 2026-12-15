import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, BarChart3, BookOpenCheck, ChevronDown, Crown, Database, Eye, Gauge, Newspaper, Scale, ShieldCheck, Sparkles, Target, UserCheck, XCircle, CheckCircle2, Mail } from 'lucide-react'
import { supabase } from '@/lib/supabase'
import { useLiveTick } from '@/lib/live'

interface Perf { settled: number; won: number; published: number }

const STYLE = `
@keyframes ab-rise { from { opacity: 0; transform: translateY(18px); } to { opacity: 1; transform: none; } }
@keyframes ab-drift { 0%,100% { transform: translate(0,0); } 50% { transform: translate(20px,-14px); } }
.ab-rise { opacity: 0; }
.ab-in { animation: ab-rise .7s cubic-bezier(.22,1,.36,1) both; }
@media (prefers-reduced-motion: reduce) { .ab-in { animation: none; opacity: 1; } }
`

// fades a block in when it scrolls into view
function Reveal({ children, delay = 0, className = '' }: { children: React.ReactNode; delay?: number; className?: string }) {
  const ref = useRef<HTMLDivElement>(null)
  const [on, setOn] = useState(false)
  useEffect(() => {
    const el = ref.current; if (!el) return
    if (typeof IntersectionObserver === 'undefined') { setOn(true); return }
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setOn(true); io.disconnect() } }, { threshold: 0.12 })
    io.observe(el); return () => io.disconnect()
  }, [])
  return <div ref={ref} style={{ animationDelay: `${delay}ms` }} className={`ab-rise ${on ? 'ab-in' : ''} ${className}`}>{children}</div>
}

function useCount(target: number | null, ms = 1100) {
  const [v, setV] = useState(0)
  useEffect(() => {
    if (target == null) return
    let raf = 0; const t0 = performance.now()
    const tick = (n: number) => { const t = Math.min(1, (n - t0) / ms); setV(target * (1 - Math.pow(1 - t, 3))); if (t < 1) raf = requestAnimationFrame(tick) }
    raf = requestAnimationFrame(tick); return () => cancelAnimationFrame(raf)
  }, [target, ms])
  return v
}

const STEPS = [
  { i: <Database size={18} />, t: 'We gather verified match data', d: 'League positions, recent results, goals scored and conceded, home and away records and head-to-head history. The numbers are calculated by our own system, so they are facts, not guesses.' },
  { i: <Newspaper size={18} />, t: 'We read the team news', d: 'Recent headlines from public football news sources are checked for injuries, suspensions and line-up news. If nothing is reported, the report says so plainly.' },
  { i: <Sparkles size={18} />, t: 'The model estimates probabilities', d: 'An AI model reasons only over the data we hand it and estimates how likely each outcome is. It does not browse the web and it is told not to invent anything.' },
  { i: <Scale size={18} />, t: 'We compare it with the market', d: "Bookmaker odds contain a margin. We remove it to get the market's own probability, then measure the gap between the model and the market. That gap is the edge." },
  { i: <UserCheck size={18} />, t: 'A person reviews it before it goes live', d: 'Every analysis is checked and approved by an admin first. Weak research, odd numbers or hype wording are flagged and fixed, or the match is simply not published.' },
]

const TERMS = [
  { t: 'Model probability', d: 'How likely our model thinks an outcome is, as a percentage. 62% means the model expects it to happen roughly 6 times in 10 in similar situations.' },
  { t: 'Market probability', d: "What the bookmaker's odds imply once their margin is removed. It is the market's opinion of the same outcome." },
  { t: 'Edge', d: "The difference between the two, in percentage points. A positive edge means the model rates an outcome higher than the market does. It is a measure of disagreement, not a promise that the pick wins." },
  { t: 'Confidence', d: 'How much verified information backed the estimate: Low, Medium or High. With thin data, confidence is capped, however strong the numbers look.' },
  { t: 'Risk', d: 'How uncertain the match is, from Low to Very high. A high edge on a very risky match is a reason to be careful, not to be bold.' },
]

function Term({ t, d, open, onToggle }: { t: string; d: string; open: boolean; onToggle: () => void }) {
  return (
    <div className={`overflow-hidden rounded-2xl border bg-white transition-shadow ${open ? 'border-signal-green/40 shadow-md' : 'border-black/10'}`}>
      <button onClick={onToggle} aria-expanded={open} className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left">
        <span className="font-display font-bold text-navy-950">{t}</span>
        <ChevronDown size={18} className={`shrink-0 text-slate-400 transition-transform duration-300 ${open ? 'rotate-180 text-signal-green' : ''}`} />
      </button>
      <div className={`grid transition-all duration-300 ${open ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'}`}>
        <div className="overflow-hidden"><p className="px-4 pb-4 text-sm leading-relaxed text-slate-600">{d}</p></div>
      </div>
    </div>
  )
}

export default function About() {
  const [perf, setPerf] = useState<Perf | null>(null)
  const [open, setOpen] = useState<number | null>(0)
  const tick = useLiveTick(['predictions', 'matches'])
  useEffect(() => { supabase.rpc('performance_centre').then(({ data }) => { if (data) setPerf(data as Perf) }) }, [tick])
  const hit = perf && perf.settled > 0 ? (perf.won / perf.settled) * 100 : null
  const cPub = useCount(perf ? perf.published : null), cSet = useCount(perf ? perf.settled : null), cHit = useCount(hit)

  return (
    <div className="mx-auto max-w-3xl space-y-10 px-4 py-6 pb-12">
      <style>{STYLE}</style>

      {/* hero */}
      <section className="relative overflow-hidden rounded-3xl bg-navy-950 p-6 text-white shadow-xl sm:p-8">
        <div className="pointer-events-none absolute -right-12 -top-16 h-56 w-56 rounded-full bg-signal-green/25 blur-[70px]" style={{ animation: 'ab-drift 10s ease-in-out infinite' }} />
        <div className="pointer-events-none absolute -bottom-20 -left-12 h-52 w-52 rounded-full bg-sky-500/20 blur-[70px]" style={{ animation: 'ab-drift 13s ease-in-out infinite reverse' }} />
        <div className="relative">
          <p className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-[11px] font-bold uppercase tracking-[0.16em] text-signal-green"><Sparkles size={12} /> About OddsBora</p>
          <h1 className="mt-3 font-display text-3xl font-bold leading-tight sm:text-4xl">Football analysis that <span className="text-signal-green">shows its working.</span></h1>
          <p className="mt-3 text-[15px] leading-relaxed text-white/70">
            <b className="text-white">Odds</b> is the language of the market. <b className="text-white">Bora</b> is Swahili for “better”. OddsBora is a Kenyan sports intelligence platform that turns match data and market odds into clear probabilities, so you can see what the numbers say and how sure we are.
          </p>
          <div className="mt-5 flex flex-wrap gap-2.5">
            <Link to="/markets" className="inline-flex items-center gap-1.5 rounded-full bg-signal-green px-5 py-2.5 text-sm font-semibold text-navy-950 transition hover:opacity-90">See today's analysis <ArrowRight size={15} /></Link>
            <Link to="/performance" className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-white/15">View the track record</Link>
          </div>
        </div>
      </section>

      {/* live numbers */}
      <Reveal>
        <div className="grid grid-cols-3 gap-2.5">
          {[{ l: 'Analyses published', v: perf ? String(Math.round(cPub)) : '—', i: <BookOpenCheck size={14} /> }, { l: 'Results settled', v: perf ? String(Math.round(cSet)) : '—', i: <ShieldCheck size={14} /> }, { l: 'Hit rate so far', v: hit != null ? `${Math.round(cHit * 10) / 10}%` : '—', i: <Target size={14} /> }].map((s) => (
            <div key={s.l} className="rounded-2xl border border-black/10 bg-white p-3 text-center shadow-sm">
              <p className="flex items-center justify-center gap-1 text-[10px] font-semibold uppercase tracking-wide text-signal-green">{s.i}</p>
              <p className="mt-1 font-display text-2xl font-bold text-navy-950">{s.v}</p>
              <p className="text-[11px] leading-tight text-slate-500">{s.l}</p>
            </div>
          ))}
        </div>
        <p className="mt-2 text-center text-[11px] text-slate-400">Live figures from our own published record, losses included. Small samples are not proof of anything.</p>
      </Reveal>

      {/* is / is not */}
      <Reveal>
        <h2 className="mb-3 font-display text-xl font-bold text-navy-950">What we are, and what we are not</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="rounded-2xl border border-emerald-200 bg-emerald-50/60 p-4">
            <p className="mb-2 text-sm font-bold text-emerald-800">OddsBora is</p>
            <ul className="space-y-2 text-sm text-slate-700">
              {['An analytics platform that explains the probabilities behind a match', 'Honest about uncertainty: confidence and risk are always shown', 'Reviewed by people before anything is published', 'Transparent: every pick is settled and kept in the track record'].map((x) => <li key={x} className="flex gap-2"><CheckCircle2 size={16} className="mt-0.5 shrink-0 text-emerald-600" />{x}</li>)}
            </ul>
          </div>
          <div className="rounded-2xl border border-red-200 bg-red-50/60 p-4">
            <p className="mb-2 text-sm font-bold text-red-800">OddsBora is not</p>
            <ul className="space-y-2 text-sm text-slate-700">
              {['A bookmaker: we do not take bets or hold your money for betting', 'A source of guaranteed wins, “fixed” matches or sure tips', 'A way to make a living from betting', 'Aimed at anyone under 18'].map((x) => <li key={x} className="flex gap-2"><XCircle size={16} className="mt-0.5 shrink-0 text-red-500" />{x}</li>)}
            </ul>
          </div>
        </div>
      </Reveal>

      {/* how it works */}
      <section>
        <Reveal><h2 className="font-display text-xl font-bold text-navy-950">How an analysis is made</h2>
          <p className="mb-4 mt-1 text-sm text-slate-600">Five steps, every time. Tap through to see what happens at each one.</p></Reveal>
        <ol className="relative ml-4 space-y-3 border-l-2 border-signal-green/30 pl-6">
          {STEPS.map((s, i) => (
            <Reveal key={s.t} delay={i * 60}>
              <li className="relative">
                <span className="absolute -left-[41px] top-3 flex h-8 w-8 items-center justify-center rounded-full border-2 border-signal-green bg-white text-signal-green shadow-sm">{s.i}</span>
                <div className="rounded-2xl border border-black/10 bg-white p-4 shadow-sm">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-signal-green">Step {i + 1}</p>
                  <p className="font-display font-bold text-navy-950">{s.t}</p>
                  <p className="mt-1 text-sm leading-relaxed text-slate-600">{s.d}</p>
                </div>
              </li>
            </Reveal>
          ))}
        </ol>
      </section>

      {/* glossary */}
      <section>
        <Reveal><h2 className="font-display text-xl font-bold text-navy-950">Reading the numbers</h2>
          <p className="mb-3 mt-1 text-sm text-slate-600">Every card on Markets uses the same five ideas.</p></Reveal>
        <div className="space-y-2">
          {TERMS.map((t, i) => <Reveal key={t.t} delay={i * 40}><Term t={t.t} d={t.d} open={open === i} onToggle={() => setOpen(open === i ? null : i)} /></Reveal>)}
        </div>
        <Reveal>
          <div className="mt-3 flex items-start gap-3 rounded-2xl bg-slate-50 p-4 text-sm text-slate-600">
            <Gauge size={20} className="mt-0.5 shrink-0 text-sky-500" />
            <p><b className="text-navy-950">Example.</b> The model gives a team a 62% chance. The market's odds imply 56%. The edge is +6 points. That says we see it differently from the market. It does not say the team will win.</p>
          </div>
        </Reveal>
      </section>

      {/* principles */}
      <section>
        <Reveal><h2 className="mb-3 font-display text-xl font-bold text-navy-950">Our principles</h2></Reveal>
        <div className="grid gap-3 sm:grid-cols-2">
          {[
            { i: <Eye size={18} />, t: 'Nothing hidden', d: 'Wins and losses sit side by side in the track record. Published picks are not edited after they go live.' },
            { i: <ShieldCheck size={18} />, t: 'No hype, no pressure', d: 'No guarantees, no fake urgency, no countdown tricks and no made-up testimonials. Ever.' },
            { i: <UserCheck size={18} />, t: 'People in the loop', d: 'The model proposes and a person decides. If the research is thin, we publish less rather than more.' },
            { i: <BarChart3 size={18} />, t: 'Numbers you can check', d: 'Probabilities are percentages from 0 to 100. Edge is in percentage points. Settlement follows the real result.' },
          ].map((p, i) => (
            <Reveal key={p.t} delay={i * 60}>
              <div className="h-full rounded-2xl border border-black/10 bg-white p-4 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-signal-green/10 text-signal-green">{p.i}</span>
                <p className="mt-2 font-display font-bold text-navy-950">{p.t}</p>
                <p className="mt-1 text-sm leading-relaxed text-slate-600">{p.d}</p>
              </div>
            </Reveal>
          ))}
        </div>
      </section>

      {/* plans */}
      <section>
        <Reveal><h2 className="mb-3 font-display text-xl font-bold text-navy-950">Two ways to follow along</h2></Reveal>
        <div className="grid gap-3 sm:grid-cols-2">
          <Reveal>
            <div className="h-full rounded-2xl border border-black/10 bg-white p-4 shadow-sm">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-500">BORA OPEN</p>
              <p className="font-display text-2xl font-bold text-navy-950">Free</p>
              <ul className="mt-2 space-y-1.5 text-sm text-slate-600">
                <li className="flex gap-2"><CheckCircle2 size={15} className="mt-0.5 shrink-0 text-emerald-600" />Up to 3 matches a day</li>
                <li className="flex gap-2"><CheckCircle2 size={15} className="mt-0.5 shrink-0 text-emerald-600" />The full intelligence report for each one</li>
                <li className="flex gap-2"><CheckCircle2 size={15} className="mt-0.5 shrink-0 text-emerald-600" />The public track record</li>
              </ul>
            </div>
          </Reveal>
          <Reveal delay={80}>
            <div className="relative h-full overflow-hidden rounded-2xl bg-navy-950 p-4 text-white shadow-md">
              <div className="pointer-events-none absolute -right-8 -top-10 h-28 w-28 rounded-full bg-signal-green/30 blur-[40px]" />
              <p className="relative flex items-center gap-1 text-xs font-bold uppercase tracking-wider text-signal-green"><Crown size={13} /> BORA EDGE</p>
              <p className="relative font-display text-2xl font-bold">KSh 59 <span className="text-sm font-medium text-white/60">/ 7 days</span></p>
              <ul className="relative mt-2 space-y-1.5 text-sm text-white/75">
                <li className="flex gap-2"><CheckCircle2 size={15} className="mt-0.5 shrink-0 text-signal-green" />Up to 6 matches a day</li>
                <li className="flex gap-2"><CheckCircle2 size={15} className="mt-0.5 shrink-0 text-signal-green" />The members-only archive</li>
                <li className="flex gap-2"><CheckCircle2 size={15} className="mt-0.5 shrink-0 text-signal-green" />Everything in BORA OPEN</li>
              </ul>
              <Link to="/subscription" className="relative mt-3 inline-flex items-center gap-1.5 rounded-full bg-signal-green px-4 py-2 text-sm font-semibold text-navy-950">See BORA EDGE <ArrowRight size={14} /></Link>
            </div>
          </Reveal>
        </div>
      </section>

      {/* closing */}
      <Reveal>
        <section className="rounded-3xl border border-black/10 bg-gradient-to-br from-emerald-50 to-sky-50 p-5 text-center">
          <p className="font-display text-lg font-bold text-navy-950">Built in Kenya, for Kenyan football fans.</p>
          <p className="mx-auto mt-1 max-w-md text-sm text-slate-600">Questions, feedback or a correction? We read everything.</p>
          <a href="mailto:support@oddsbora.co.ke" className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-navy-950 px-5 py-2.5 text-sm font-semibold text-white"><Mail size={15} /> support@oddsbora.co.ke</a>
          <p className="mx-auto mt-4 max-w-md text-[11px] leading-relaxed text-slate-500">OddsBora is for information only and does not guarantee outcomes or profits. Past results do not predict future ones. 18+ only. <Link to="/responsible-use" className="font-semibold text-signal-green hover:underline">Please read our Responsible Use page.</Link></p>
        </section>
      </Reveal>
    </div>
  )
}
