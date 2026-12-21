import { useMemo, useState } from 'react'
import { AlertTriangle, Check, Lock, Pencil, RotateCcw, ShieldCheck, Sparkles } from 'lucide-react'
import { MARKET_NAME, bGhost, bGreen, inp } from './ui'

/** Markets the results engine can settle. Anything else can never be a final pick. */
export const PICK_MARKETS = ['MATCH_WINNER', 'DOUBLE_CHANCE', 'BTTS', 'OVER_UNDER_1_5', 'OVER_UNDER_2_5'] as const
const SELS: Record<string, string[]> = {
  MATCH_WINNER: ['home', 'draw', 'away'], DOUBLE_CHANCE: ['x1', 'x2', '12'], BTTS: ['yes', 'no'], OVER_UNDER_1_5: ['over', 'under'], OVER_UNDER_2_5: ['over', 'under'],
}
/** Same wording the database uses, because the results engine settles by this text. */
export function pickLabel(mk: string, sel: string, home: string, away: string): string {
  switch (mk + ':' + sel) {
    case 'MATCH_WINNER:home': return `${home} to win`
    case 'MATCH_WINNER:away': return `${away} to win`
    case 'MATCH_WINNER:draw': return 'Draw'
    case 'DOUBLE_CHANCE:x1': return `${home} or draw`
    case 'DOUBLE_CHANCE:x2': return `${away} or draw`
    case 'DOUBLE_CHANCE:12': return `${home} or ${away}`
    case 'BTTS:yes': return 'Both teams to score'
    case 'BTTS:no': return 'Not both teams to score'
    case 'OVER_UNDER_1_5:over': return 'Over 1.5 goals'
    case 'OVER_UNDER_1_5:under': return 'Under 1.5 goals'
    case 'OVER_UNDER_2_5:over': return 'Over 2.5 goals'
    case 'OVER_UNDER_2_5:under': return 'Under 2.5 goals'
    default: return sel
  }
}

export interface PickReport {
  id: string; match_id: string; markets?: unknown; review_status: string; published_at: string | null
  featured_market?: string | null; featured_selection: string | null; featured_model_prob: number | null; featured_odds: number | null
  pick_source?: 'ai' | 'admin'; ai_featured_market?: string | null; ai_featured_sel?: string | null; ai_featured_selection?: string | null
  ai_featured_model_prob?: number | null; ai_featured_odds?: number | null; pick_note?: string | null
  match: { kickoff_at: string; status: string; home: { name: string }; away: { name: string } }
}
type Rpc = (label: string, fn: string, args: Record<string, unknown>, ok?: string) => Promise<boolean>
interface Opt { mk: string; sel: string; label: string; prob: number; odds: number | null }

const oddsText = (o: number | null | undefined) => (o != null ? String(o) : 'N/A')

/** The final-pick editor: the AI's pick stays on record, the administrator's choice is what gets published. */
export default function PickEditor({ r, busy, rpc }: { r: PickReport; busy: string | null; rpc: Rpc }) {
  const [open, setOpen] = useState(false)
  const [choice, setChoice] = useState<string | null>(null)
  const [note, setNote] = useState('')
  const home = r.match.home.name, away = r.match.away.name
  const m = r.markets as { probabilities?: Record<string, Record<string, number>>; odds?: Record<string, Record<string, number>> } | null
  const adjusted = r.pick_source === 'admin'
  const started = r.published_at != null && (r.match.status !== 'SCHEDULED' || new Date(r.match.kickoff_at).getTime() <= Date.now())
  const blocked = r.review_status === 'rejected' || r.review_status === 'superseded'

  const options = useMemo(() => {
    const out: Opt[] = []
    for (const mk of PICK_MARKETS) for (const sel of SELS[mk]) {
      const p = m?.probabilities?.[mk]?.[sel]
      if (typeof p === 'number') out.push({ mk, sel, label: pickLabel(mk, sel, home, away), prob: p, odds: m?.odds?.[mk]?.[sel] ?? null })
    }
    return out
  }, [m, home, away])
  const missing = PICK_MARKETS.filter((mk) => !options.some((o) => o.mk === mk))

  const current = r.featured_market && options.find((o) => o.label === r.featured_selection)
  const chosen = options.find((o) => o.mk + ':' + o.sel === choice) ?? null
  const aiProb = r.ai_featured_model_prob ?? null
  const warn: string[] = []
  if (chosen) {
    if (chosen.prob < 50) warn.push(`The model gives this outcome only ${chosen.prob}%. It is below even odds, so check that you want it published.`)
    if (aiProb != null && chosen.prob < aiProb - 10) warn.push(`The model rates this ${Math.round((aiProb - chosen.prob) * 10) / 10} points lower than its own pick. The written analysis was built around the AI pick, so read it and edit the public summary before you approve.`)
  }
  const save = async () => {
    if (!chosen) return
    const ok = await rpc('pk' + r.id, 'admin_set_final_pick', { p_report: r.id, p_market: chosen.mk, p_sel: chosen.sel, p_note: note.trim() || null }, 'Final pick saved.')
    if (ok) { setOpen(false); setChoice(null); setNote('') }
  }

  return (
    <div className="mt-3 rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-3 text-sm">
      <div className="flex flex-wrap items-center gap-2">
        <p className="text-[11px] font-bold uppercase tracking-wide text-slate-500">Final pick</p>
        {adjusted
          ? <span className="inline-flex items-center gap-1 rounded-full bg-violet-100 px-2 py-0.5 text-[10px] font-bold text-violet-700"><ShieldCheck size={11} /> Admin-adjusted</span>
          : <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-700"><Sparkles size={11} /> AI pick</span>}
        {r.published_at && <span className="rounded-full bg-slate-200 px-2 py-0.5 text-[10px] font-bold text-slate-600">Published</span>}
      </div>

      {r.featured_selection ? (
        <p className="mt-1.5 text-slate-800"><b className="text-emerald-700">{r.featured_selection}</b>
          <span className="text-slate-500"> · model {r.featured_model_prob != null ? `${r.featured_model_prob}%` : 'N/A'} · bookmaker odds {oddsText(r.featured_odds)}</span></p>
      ) : <p className="mt-1.5 font-semibold text-amber-800">No pick yet. Choose one below to publish this analysis.</p>}

      {adjusted && (
        <p className="mt-1 text-xs text-slate-500">AI's original pick: <b className="text-slate-700">{r.ai_featured_selection ?? 'none'}</b>
          {r.ai_featured_model_prob != null && ` · model ${r.ai_featured_model_prob}%`} · odds {oddsText(r.ai_featured_odds)}{r.pick_note ? ` · note: ${r.pick_note}` : ''}</p>
      )}
      {!adjusted && !r.ai_featured_selection && <p className="mt-1 text-xs text-slate-500">The AI did not make a pick for this match.</p>}

      {started ? (
        <p className="mt-2 flex items-center gap-1.5 text-xs text-slate-500"><Lock size={12} /> The match has started, so this published pick is locked in the track record.</p>
      ) : blocked ? null : (
        <div className="mt-2.5 flex flex-wrap gap-2">
          <button type="button" onClick={() => setOpen((x) => !x)} className={bGhost}><Pencil size={12} /> {open ? 'Close' : 'Change pick'}</button>
          {adjusted && r.ai_featured_market && (
            <button type="button" disabled={!!busy} onClick={() => { if (window.confirm('Go back to the AI\'s original pick?')) rpc('pr' + r.id, 'admin_set_final_pick', { p_report: r.id, p_note: null }, 'Restored to the AI pick.') }} className={bGhost}><RotateCcw size={12} /> Use AI pick</button>
          )}
        </div>
      )}

      {open && !started && (
        <div className="mt-3 space-y-2">
          {options.length === 0 && <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800">This analysis has no market probabilities to choose from. Re-run it.</p>}
          {PICK_MARKETS.filter((mk) => options.some((o) => o.mk === mk)).map((mk) => (
            <div key={mk}>
              <p className="mb-1 text-[11px] font-semibold text-slate-500">{MARKET_NAME[mk]}</p>
              <div className="grid gap-1.5 sm:grid-cols-3">
                {options.filter((o) => o.mk === mk).map((o) => {
                  const key = o.mk + ':' + o.sel, on = choice === key, isCur = current && current.mk === o.mk && current.sel === o.sel, isAi = r.ai_featured_market === o.mk && r.ai_featured_sel === o.sel
                  return (
                    <button key={key} type="button" onClick={() => setChoice(key)} aria-pressed={on}
                      className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left text-xs transition active:scale-[.98] ${on ? 'border-emerald-500 bg-emerald-50 ring-2 ring-emerald-500/20' : 'border-slate-200 bg-white hover:bg-slate-50'}`}>
                      <span className="min-w-0"><span className="block truncate font-semibold text-slate-800">{o.label}</span>
                        <span className="text-slate-400">{o.prob}% · odds {oddsText(o.odds)}</span></span>
                      <span className="flex shrink-0 flex-col items-end gap-0.5">
                        {isCur && <span className="rounded bg-slate-800 px-1.5 text-[9px] font-bold text-white">NOW</span>}
                        {isAi && <span className="rounded bg-emerald-100 px-1.5 text-[9px] font-bold text-emerald-700">AI</span>}
                      </span>
                    </button>
                  )
                })}
              </div>
            </div>
          ))}
          {missing.length > 0 && options.length > 0 && <p className="text-[11px] text-slate-400">Not in this analysis: {missing.map((x) => MARKET_NAME[x]).join(', ')}. Re-run the analysis to include them.</p>}
          {warn.map((w, i) => <p key={i} className="flex gap-2 rounded-lg bg-amber-50 px-2.5 py-1.5 text-xs text-amber-800"><AlertTriangle size={13} className="mt-0.5 shrink-0" />{w}</p>)}
          <input value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} placeholder="Why you changed it (optional, only you can see this)" className={inp} />
          <div className="flex flex-wrap gap-2">
            <button type="button" disabled={!chosen || !!busy} onClick={save} className={bGreen}><Check size={13} /> Save as final pick</button>
            <button type="button" onClick={() => { setOpen(false); setChoice(null) }} className={bGhost}>Cancel</button>
          </div>
          {r.published_at && <p className="text-[11px] text-slate-400">This story is already on the site. Saving updates the live pick and the track record entry straight away, and the change is logged.</p>}
        </div>
      )}
    </div>
  )
}
