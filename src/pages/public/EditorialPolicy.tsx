import { Link } from 'react-router-dom'

export default function EditorialPolicy() {
  return (
    <article className="mx-auto max-w-3xl px-4 py-8 md:py-12">
      <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-emerald-700">Newsroom standards</p>
      <h1 className="mt-1 font-display text-3xl font-extrabold text-navy-950 md:text-4xl">Editorial policy, corrections and AI use</h1>
      <p className="mt-3 text-base leading-relaxed text-slate-600">The OddsBora newsroom, operated by S-Sports Ventures Capital, publishes football and sports news. This page sets out how stories are made and how we deal with mistakes.</p>

      <section className="mt-8">
        <h2 className="font-display text-xl font-bold text-navy-950">Sourcing and attribution</h2>
        <p className="mt-2 text-sm leading-relaxed text-slate-600">Every story lists the sources it relies on. We separate confirmed facts from reports and rumours, and we do not invent quotes, statistics or events.</p>
      </section>
      <section className="mt-8">
        <h2 className="font-display text-xl font-bold text-navy-950">How AI is used</h2>
        <p className="mt-2 text-sm leading-relaxed text-slate-600">AI tools help gather and structure information and draft text. A story is checked against its sources and reviewed by an editor before it appears on the site. AI assistance does not replace editorial responsibility: OddsBora is accountable for what it publishes.</p>
      </section>
      <section className="mt-8">
        <h2 className="font-display text-xl font-bold text-navy-950">Corrections</h2>
        <p className="mt-2 text-sm leading-relaxed text-slate-600">If we get something wrong we correct it promptly. When a published story is materially changed it shows an updated date, and the original publication date is kept. If a story is withdrawn it is removed from the site completely, including search and related stories. To report an error, email us with the story link and the problem.</p>
      </section>
      <section className="mt-8">
        <h2 className="font-display text-xl font-bold text-navy-950">Independence and betting content</h2>
        <p className="mt-2 text-sm leading-relaxed text-slate-600">News stories are written to inform, not to push readers toward bets. Match analysis is published separately in Markets, with the limits explained in our methodology.</p>
      </section>
      <p className="mt-10 border-t border-black/10 pt-4 text-xs text-slate-500">
        Last reviewed 21 December 2026. Questions or corrections: <a href="mailto:support@oddsbora.co.ke" className="font-semibold text-emerald-700 hover:underline">support@oddsbora.co.ke</a>.
        See also <Link to="/about" className="underline">About</Link>, <Link to="/responsible-use" className="underline">Responsible use</Link>.
      </p>
    </article>
  )
}
