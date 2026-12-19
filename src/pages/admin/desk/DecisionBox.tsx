import { MARKET_NAME } from './ui'

interface Cand { market: string; sel: string; label: string; model: number; prob: number; edge: number | null; ev: number | null; odds: number | null }
interface Rej { market: string; sel: string; label: string; prob: number; reason: string }
interface Selection {
  rule?: string; strategy?: string; status?: 'SELECTED' | 'NO_BET' | 'INVALID'; min_prob?: number; calibration?: string
  chosen?: { market: string; sel: string } | null; reasoning?: string; checks?: string[]; problems?: string[]; candidates?: Cand[]; rejected?: Rej[]
}

/** The decision engine's record: what was selected, why, and why the alternatives were not. Older reports have none. */
export default function DecisionBox({ markets, confidence }: { markets: unknown; confidence: string }) {
  const s = (markets as { selection?: Selection } | null)?.selection
  if (!s || s.rule !== 'v3') return null
  const top = s.chosen ? s.candidates?.find((c) => c.market === s.chosen!.market && c.sel === s.chosen!.sel) : null
  return (
    <div className={`mt-3 rounded-xl border px-3 py-2.5 text-xs ${s.status === 'SELECTED' ? 'border-emerald-200 bg-emerald-50/60' : 'border-amber-200 bg-amber-50'}`}>
      <p className="text-[11px] font-bold uppercase tracking-wide text-slate-500">Decision engine · {s.strategy === 'value' ? 'best value' : 'highest probability'}</p>
      {s.status === 'SELECTED' && top ? (
        <div className="mt-1 space-y-0.5 text-slate-700">
          <p>Market: <b>{MARKET_NAME[top.market] ?? top.market}</b> · Outcome: <b className="text-emerald-700">{top.label}</b></p>
          <p>Estimated probability <b>{top.prob}%</b> · confidence <b>{confidence.toLowerCase()}</b>{top.odds != null ? ` · odds ${top.odds}` : ''}{top.edge != null ? ` · edge ${top.edge} pts` : ''}{top.ev != null ? ` · expected value ${top.ev}%` : ''}</p>
        </div>
      ) : <p className="mt-1 font-semibold text-amber-800">{s.status === 'NO_BET' ? 'NO BET' : 'No recommendation'}</p>}
      {s.reasoning && <p className="mt-1 text-slate-600">{s.reasoning}</p>}
      {!!s.rejected?.length && (
        <details className="mt-1.5"><summary className="cursor-pointer font-semibold text-slate-600">Alternatives and why they were not chosen ({s.rejected.length})</summary>
          <ul className="mt-1 space-y-0.5 text-slate-600">{s.rejected.slice(0, 12).map((r, i) => <li key={i}>{r.label} <span className="text-slate-400">({r.prob}%)</span>: {r.reason}</li>)}</ul></details>
      )}
      {!!s.problems?.length && <ul className="mt-1.5 space-y-0.5 text-amber-800">{s.problems.map((p, i) => <li key={i}>{p}</li>)}</ul>}
    </div>
  )
}
