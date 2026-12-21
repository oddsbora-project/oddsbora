import { Link } from 'react-router-dom'

export default function Methodology() {
  return (
    <article className="mx-auto max-w-3xl px-4 py-8 md:py-12">
      <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-emerald-700">How we work</p>
      <h1 className="mt-1 font-display text-3xl font-extrabold text-navy-950 md:text-4xl">How OddsBora analyses football matches</h1>
      <p className="mt-3 text-base leading-relaxed text-slate-600">OddsBora, which is owned and operated by S-Sports Ventures Capital, publishes researched match analysis. This page explains in plain terms what the numbers mean, how results are counted and what no prediction can promise.</p>

      <section className="mt-8">
        <h2 className="font-display text-xl font-bold text-navy-950">How a match is researched</h2>
        <p className="mt-2 text-sm leading-relaxed text-slate-600">Each analysis starts with verified match data: recent form, league standings, goals scored and conceded, head-to-head history and relevant team news. Every analysis is reviewed by our team before it is published. If the data for a match is too thin, we say so instead of publishing a confident-looking prediction.</p>
      </section>
      <section className="mt-8">
        <h2 className="font-display text-xl font-bold text-navy-950">Markets we cover</h2>
        <p className="mt-2 text-sm leading-relaxed text-slate-600">Each analysis rates match result (home, draw, away), double chance, both teams to score (GG / NG), and total goals over or under 1.5 and 2.5. Every market is rated on its own, and a pick is only published for a market that can be settled from the final score.</p>
      </section>
      <section className="mt-8">
        <h2 className="font-display text-xl font-bold text-navy-950">Model probability and market probability</h2>
        <p className="mt-2 text-sm leading-relaxed text-slate-600">The model turns that data into a probability for each outcome. Bookmaker odds also contain a margin. We remove that margin to estimate the probability the market itself is implying. These are two different numbers, and showing both is the point of the product. The analysis itself never depends on odds: when bookmaker odds are not available we show N/A and do not invent them. The pick is then based on the model probability and the match data, without an edge figure.</p>
      </section>
      <section className="mt-8">
        <h2 className="font-display text-xl font-bold text-navy-950">What "edge" means</h2>
        <p className="mt-2 text-sm leading-relaxed text-slate-600">Edge is the gap between the model probability and the market probability, in percentage points. A positive edge means the model rates an outcome as more likely than the market does. It is a measure of disagreement, not a promise that the outcome will happen.</p>
      </section>
      <section className="mt-8">
        <h2 className="font-display text-xl font-bold text-navy-950">How results are counted</h2>
        <p className="mt-2 text-sm leading-relaxed text-slate-600">The AI proposes a pick and our editors may adjust the final pick before the match starts. Adjusted picks are marked as Editor's pick, and the original AI pick is kept on record. Once a match kicks off the pick is locked and cannot be changed. After a match finishes, each pick is settled as won, lost or void against the final result. Our track record is calculated only from settled picks, and we show the sample size next to every percentage because small samples are unreliable.</p>
      </section>
      <section className="mt-8">
        <h2 className="font-display text-xl font-bold text-navy-950">Limits</h2>
        <p className="mt-2 text-sm leading-relaxed text-slate-600">Football is uncertain. Even a well-calibrated model is wrong often, and past performance does not guarantee future results. Nothing on OddsBora is a guarantee, financial advice or an invitation to bet more than you can afford to lose. OddsBora is for adults aged 18 and over.</p>
      </section>
      <p className="mt-10 border-t border-black/10 pt-4 text-xs text-slate-500">
        Last reviewed 21 December 2026. Questions or corrections: <a href="mailto:support@oddsbora.co.ke" className="font-semibold text-emerald-700 hover:underline">support@oddsbora.co.ke</a>.
        See also <Link to="/about" className="underline">About</Link>, <Link to="/responsible-use" className="underline">Responsible use</Link>.
      </p>
    </article>
  )
}
