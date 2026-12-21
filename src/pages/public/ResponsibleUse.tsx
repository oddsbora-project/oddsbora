import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { AlertTriangle, Ban, CalendarClock, Check, ChevronDown, Clock, ExternalLink, HeartHandshake, LifeBuoy, PiggyBank, Phone, ShieldCheck, Sparkles, Trash2, UserX, Wallet } from 'lucide-react'

const STYLE = `
@keyframes ru-rise { from { opacity: 0; transform: translateY(18px); } to { opacity: 1; transform: none; } }
@keyframes ru-drift { 0%,100% { transform: translate(0,0); } 50% { transform: translate(18px,-12px); } }
@keyframes ru-pulse { 0%,100% { box-shadow: 0 0 0 0 rgba(34,197,94,.45); } 50% { box-shadow: 0 0 0 10px rgba(34,197,94,0); } }
.ru-rise { opacity: 0; }
.ru-in { animation: ru-rise .7s cubic-bezier(.22,1,.36,1) both; }
@media (prefers-reduced-motion: reduce) { .ru-in { animation: none; opacity: 1; } }
`

function Reveal({ children, delay = 0, className = '' }: { children: React.ReactNode; delay?: number; className?: string }) {
  const ref = useRef<HTMLDivElement>(null)
  const [on, setOn] = useState(false)
  useEffect(() => {
    const el = ref.current; if (!el) return
    if (typeof IntersectionObserver === 'undefined') { setOn(true); return }
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setOn(true); io.disconnect() } }, { threshold: 0.12 })
    io.observe(el); return () => io.disconnect()
  }, [])
  return <div ref={ref} style={{ animationDelay: `${delay}ms` }} className={`ru-rise ${on ? 'ru-in' : ''} ${className}`}>{children}</div>
}

const PROMISES = [
  { i: <UserX size={18} />, t: '18 and over only', d: 'OddsBora is for adults. If you are under 18, please do not use the site or create an account.' },
  { i: <ShieldCheck size={18} />, t: 'No guarantees, ever', d: 'We never promise wins or profit. Model and past performance do not guarantee future results.' },
  { i: <Ban size={18} />, t: 'No pressure tactics', d: 'No fake testimonials, invented winning records, false urgency or countdown timers to push you into paying.' },
  { i: <Wallet size={18} />, t: 'Not a bookmaker', d: 'We do not take bets or handle betting money. We publish analysis for information only.' },
  { i: <Clock size={18} />, t: 'Short passes, no lock-in', d: 'Paid plans are short passes, never long contracts, so you are never tied into a long commitment.' },
  { i: <Trash2 size={18} />, t: 'Leave whenever you like', d: 'You can delete your account at any time from your profile. No questions, no hoops.' },
]

const HABITS = [
  { i: <PiggyBank size={18} />, t: 'Decide your limit first', d: 'Choose an amount you can afford to lose completely, before you look at any match. Treat it as the price of entertainment, and stop when it is gone.' },
  { i: <CalendarClock size={18} />, t: 'Set time limits too', d: 'Betting should not crowd out work, sleep, family or friends. Pick a time window and leave when it closes.' },
  { i: <Ban size={18} />, t: 'Never chase losses', d: 'Trying to win back a loss with a bigger stake is how small losses become big ones. After a bad day, step away.' },
  { i: <Wallet size={18} />, t: 'Never bet borrowed money', d: 'Rent, school fees, loans and savings are never betting money. If you have to borrow to play, stop.' },
  { i: <Sparkles size={18} />, t: 'Read edge as opinion, not promise', d: 'A positive edge means our model disagrees with the market. It does not mean a win is likely, and even good estimates lose often.' },
  { i: <HeartHandshake size={18} />, t: 'Talk to someone', d: 'If gambling feels stressful, talk to a friend, a family member or one of the services below. You do not have to carry it alone.' },
]

const SIGNS = [
  'Spending more money or time than you meant to',
  'Betting to win back money you lost',
  'Borrowing, selling things or hiding bets from people close to you',
  'Feeling anxious, irritable or low when you are not betting',
  'Skipping work, studies or family time to bet',
  'Thinking about betting most of the day',
]

const CHECK = [
  'In the last 3 months, have you bet more than you planned to?',
  'Have you tried to win back money you lost by betting again?',
  'Have you borrowed money or sold something to bet?',
  'Has betting caused arguments, stress or problems at work or home?',
  'Have you tried to cut down or stop and found it hard?',
]

function SelfCheck() {
  const [ans, setAns] = useState<(boolean | null)[]>(CHECK.map(() => null))
  const done = ans.every((a) => a !== null)
  const yes = ans.filter(Boolean).length
  const set = (i: number, v: boolean) => setAns((p) => p.map((x, j) => (j === i ? v : x)))
  return (
    <div className="rounded-3xl border border-black/10 bg-white p-4 shadow-sm sm:p-5">
      <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-signal-green"><Sparkles size={13} /> Private self-check</p>
      <p className="mt-1 text-sm text-slate-600">Five quick questions, just for you. Your answers stay on your device and are never sent or stored.</p>
      <ol className="mt-3 space-y-2.5">
        {CHECK.map((q, i) => (
          <li key={q} className="rounded-2xl bg-slate-50 p-3">
            <p className="text-sm font-medium text-navy-950"><span className="mr-1.5 text-slate-400">{i + 1}.</span>{q}</p>
            <div className="mt-2 flex gap-2">
              {([['Yes', true], ['No', false]] as const).map(([l, v]) => (
                <button key={l} onClick={() => set(i, v)} aria-pressed={ans[i] === v}
                  className={`flex-1 rounded-xl border py-2 text-sm font-semibold transition active:scale-95 ${ans[i] === v ? (v ? 'border-amber-400 bg-amber-100 text-amber-800' : 'border-emerald-400 bg-emerald-100 text-emerald-800') : 'border-black/10 bg-white text-slate-600 hover:bg-slate-100'}`}>{l}</button>
              ))}
            </div>
          </li>
        ))}
      </ol>
      {done && (
        <div className={`mt-3 rounded-2xl border p-4 text-sm ${yes === 0 ? 'border-emerald-200 bg-emerald-50 text-emerald-900' : yes <= 2 ? 'border-amber-200 bg-amber-50 text-amber-900' : 'border-red-200 bg-red-50 text-red-900'}`} style={{ animation: 'ru-rise .5s ease both' }}>
          <p className="font-display font-bold">{yes === 0 ? 'No warning signs from these answers.' : yes <= 2 ? 'A few of these sound familiar.' : 'Several of these sound familiar.'}</p>
          <p className="mt-1 leading-relaxed">{yes === 0 ? 'Keep your limits in place and keep checking in with yourself from time to time.' : yes <= 2 ? 'That is a good moment to set a clear budget and a time limit, take a break, and talk to someone you trust.' : 'Please consider taking a break from betting and talking to someone today. Free, confidential support is listed below. Reaching out is a strong thing to do.'}</p>
          <button onClick={() => setAns(CHECK.map(() => null))} className="mt-2 text-xs font-semibold underline">Start again</button>
          <p className="mt-2 text-[11px] opacity-70">This is not a medical or diagnostic test. It only helps you notice patterns.</p>
        </div>
      )}
    </div>
  )
}

function Faq({ q, a }: { q: string; a: string }) {
  const [open, setOpen] = useState(false)
  return (
    <div className={`overflow-hidden rounded-2xl border bg-white ${open ? 'border-signal-green/40 shadow-md' : 'border-black/10'}`}>
      <button onClick={() => setOpen(!open)} aria-expanded={open} className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left">
        <span className="font-display text-sm font-bold text-navy-950">{q}</span>
        <ChevronDown size={18} className={`shrink-0 text-slate-400 transition-transform duration-300 ${open ? 'rotate-180 text-signal-green' : ''}`} />
      </button>
      <div className={`grid transition-all duration-300 ${open ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'}`}>
        <div className="overflow-hidden"><p className="px-4 pb-4 text-sm leading-relaxed text-slate-600">{a}</p></div>
      </div>
    </div>
  )
}

export default function ResponsibleUse() {
  return (
    <div className="mx-auto max-w-3xl space-y-10 px-4 py-6 pb-12">
      <style>{STYLE}</style>

      <section className="relative overflow-hidden rounded-3xl bg-navy-950 p-6 text-white shadow-xl sm:p-8">
        <div className="pointer-events-none absolute -right-12 -top-16 h-56 w-56 rounded-full bg-signal-green/25 blur-[70px]" style={{ animation: 'ru-drift 10s ease-in-out infinite' }} />
        <div className="pointer-events-none absolute -bottom-20 -left-12 h-52 w-52 rounded-full bg-sky-500/20 blur-[70px]" style={{ animation: 'ru-drift 13s ease-in-out infinite reverse' }} />
        <div className="relative">
          <span className="inline-flex h-12 w-12 items-center justify-center rounded-2xl border-2 border-signal-green font-display text-lg font-bold text-signal-green" style={{ animation: 'ru-pulse 2.6s ease-in-out infinite' }}>18+</span>
          <h1 className="mt-3 font-display text-3xl font-bold leading-tight sm:text-4xl">Enjoy the game. <span className="text-signal-green">Stay in control.</span></h1>
          <p className="mt-3 text-[15px] leading-relaxed text-white/70">Football is better when it stays fun. We build OddsBora to inform, not to push. This page sets out what we promise, how to keep betting in check, and where to find help if it is getting on top of you.</p>
        </div>
      </section>

      <section>
        <Reveal><h2 className="font-display text-xl font-bold text-navy-950">Our promises to you</h2></Reveal>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          {PROMISES.map((p, i) => (
            <Reveal key={p.t} delay={(i % 2) * 70}>
              <div className="flex h-full gap-3 rounded-2xl border border-black/10 bg-white p-4 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-signal-green/10 text-signal-green">{p.i}</span>
                <div><p className="font-display font-bold text-navy-950">{p.t}</p><p className="mt-0.5 text-sm leading-relaxed text-slate-600">{p.d}</p></div>
              </div>
            </Reveal>
          ))}
        </div>
      </section>

      <section>
        <Reveal><h2 className="font-display text-xl font-bold text-navy-950">Six habits that keep it healthy</h2></Reveal>
        <ol className="mt-3 space-y-2.5">
          {HABITS.map((h, i) => (
            <Reveal key={h.t} delay={i * 40}>
              <li className="flex gap-3 rounded-2xl border border-black/10 bg-white p-4">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-navy-950 font-display text-sm font-bold text-signal-green">{i + 1}</span>
                <div><p className="flex items-center gap-1.5 font-display font-bold text-navy-950"><span className="text-signal-green">{h.i}</span>{h.t}</p><p className="mt-0.5 text-sm leading-relaxed text-slate-600">{h.d}</p></div>
              </li>
            </Reveal>
          ))}
        </ol>
      </section>

      <Reveal>
        <section className="rounded-3xl border border-amber-200 bg-amber-50/70 p-4 sm:p-5">
          <p className="flex items-center gap-1.5 font-display font-bold text-amber-900"><AlertTriangle size={18} /> Warning signs to watch for</p>
          <ul className="mt-2 grid gap-1.5 sm:grid-cols-2">
            {SIGNS.map((s) => <li key={s} className="flex gap-2 text-sm text-amber-950"><Check size={15} className="mt-0.5 shrink-0 text-amber-600" />{s}</li>)}
          </ul>
        </section>
      </Reveal>

      <Reveal><SelfCheck /></Reveal>

      <section>
        <Reveal><h2 className="font-display text-xl font-bold text-navy-950">Where to get help in Kenya</h2>
          <p className="mb-3 mt-1 text-sm text-slate-600">Support is free to ask for and confidential. Opening hours can change, so check before you call.</p></Reveal>
        <div className="grid gap-3 sm:grid-cols-2">
          <Reveal>
            <a href="tel:1190" className="flex h-full items-start gap-3 rounded-2xl border border-black/10 bg-white p-4 shadow-sm transition hover:border-signal-green/40 hover:shadow-md">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-sky-50 text-sky-600"><Phone size={18} /></span>
              <div><p className="font-display font-bold text-navy-950">one2one 1190 hotline</p><p className="font-mono text-lg font-bold text-navy-950">1190</p><p className="text-xs text-slate-500">Call or SMS. Tap to dial.</p></div>
            </a>
          </Reveal>
          <Reveal delay={70}>
            <a href="tel:+254722178177" className="flex h-full items-start gap-3 rounded-2xl border border-black/10 bg-white p-4 shadow-sm transition hover:border-signal-green/40 hover:shadow-md">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600"><LifeBuoy size={18} /></span>
              <div><p className="font-display font-bold text-navy-950">Befrienders Kenya</p><p className="font-mono text-lg font-bold text-navy-950">+254 722 178 177</p><p className="text-xs text-slate-500">Emotional support by call, SMS or WhatsApp. Weekdays, 9am to 5pm.</p></div>
            </a>
          </Reveal>
        </div>
        <Reveal>
          <a href="https://findahelpline.com/countries/ke/topics/gambling" target="_blank" rel="noopener noreferrer" className="mt-3 inline-flex items-center gap-1.5 text-sm font-semibold text-signal-green hover:underline">More Kenyan gambling support services <ExternalLink size={13} /></a>
          <p className="mt-2 rounded-2xl bg-red-50 p-3 text-xs leading-relaxed text-red-800">If you or someone near you is in immediate danger or thinking of self-harm, call <b>999</b> or <b>112</b> now.</p>
        </Reveal>
      </section>

      <section>
        <Reveal><h2 className="mb-3 font-display text-xl font-bold text-navy-950">Common questions</h2></Reveal>
        <div className="space-y-2">
          {[
            ['Can OddsBora make me money?', 'We cannot promise that, and nobody honestly can. Our analysis estimates probabilities, and even a well-judged estimate loses often. Never treat betting as income.'],
            ['What does a positive edge mean?', "It means our model rates an outcome higher than the bookmaker's odds imply. It is a difference of opinion, not a prediction that the pick will win."],
            ['Why do you show your losses?', 'Because a record with the losses removed is not a record. The track record shows every settled pick so you can judge us fairly.'],
            ['How do I close my account?', 'Open your profile and choose Delete account. You can do it at any time.'],
            ['Can I take a break without deleting my account?', 'Yes. Simply log out and stay away for as long as you need. BORA EDGE passes last 7 days and then end.'],
          ].map(([q, a]) => <Reveal key={q}><Faq q={q} a={a} /></Reveal>)}
        </div>
      </section>

      <Reveal>
        <section className="rounded-3xl border border-black/10 bg-gradient-to-br from-emerald-50 to-sky-50 p-5 text-center">
          <p className="font-display text-lg font-bold text-navy-950">Play smart. Stop when it stops being fun.</p>
          <div className="mt-3 flex flex-wrap justify-center gap-2.5">
            <Link to="/about" className="rounded-full bg-navy-950 px-5 py-2.5 text-sm font-semibold text-white">About OddsBora</Link>
            <Link to="/terms-of-service" className="rounded-full border border-black/10 bg-white px-5 py-2.5 text-sm font-semibold text-navy-950">Terms of Service</Link>
          </div>
          <p className="mx-auto mt-4 max-w-md text-[11px] leading-relaxed text-slate-500">OddsBora is an analytics platform, not a bookmaker, and is for information only. Gambling involves risk and can be addictive. 18+ only.</p>
        </section>
      </Reveal>
    </div>
  )
}
