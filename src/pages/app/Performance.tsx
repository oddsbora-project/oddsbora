import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '@/lib/supabase'
import { useLiveTick } from '@/lib/live'

interface Centre {
  settled: number; won: number; lost: number; voided: number; published: number
  roi_stakes: number; roi_profit: number | null
  best_win_streak: number; best_loss_streak: number
  current_streak: { type: 'WON' | 'LOST'; len: number } | null
  by_league: { league: string; n: number; won: number }[]
  by_market: { market: string; n: number; won: number }[]
  recent: { fixture: string; selection: string | null; odds: number | null; result: string; home_score: number | null; away_score: number | null; kickoff_at: string }[]
  series: { rn: number; cum: number }[]
}

const MARKET: Record<string, string> = { MATCH_WINNER: 'Match winner', OVER_UNDER_1_5: 'Over/Under 1.5', OVER_UNDER_2_5: 'Over/Under 2.5', BTTS: 'Both teams to score', DOUBLE_CHANCE: 'Double chance', DRAW_NO_BET: 'Draw no bet' }
const pct = (w: number, n: number) => (n > 0 ? `${Math.round((w / n) * 1000) / 10}%` : '—')

function Stat({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="rounded-2xl border border-black/10 bg-white p-3.5 shadow-sm">
      <p className="text-slate-500 text-[11px] uppercase tracking-wide mb-1">{label}</p>
      <p className="text-2xl font-bold text-navy-950 leading-none">{value}</p>
      {sub && <p className="text-[11px] text-slate-400 mt-1">{sub}</p>}
    </div>
  )
}

function Chart({ series }: { series: { rn: number; cum: number }[] }) {
  if (series.length < 2) return <p className="text-sm text-slate-500">The graph appears once at least two picks are settled.</p>
  const W = 320, H = 110, P = 8
  const ys = [0, ...series.map((s) => s.cum)]
  const min = Math.min(...ys), max = Math.max(...ys), span = max - min || 1
  const pts = [{ rn: 0, cum: 0 }, ...series].map((s, i, a) => [P + (i / (a.length - 1)) * (W - 2 * P), H - P - ((s.cum - min) / span) * (H - 2 * P)])
  const zeroY = H - P - ((0 - min) / span) * (H - 2 * P)
  const d = pts.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ')
  const last = series[series.length - 1].cum
  return (
    <div>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-32" role="img" aria-label="Cumulative profit in units">
        <line x1={P} x2={W - P} y1={zeroY} y2={zeroY} stroke="#cbd5e1" strokeDasharray="3 3" />
        <path d={d} fill="none" stroke="#16a34a" strokeWidth="2" strokeLinejoin="round" />
      </svg>
      <p className="text-xs text-slate-500">Cumulative result, one unit staked per settled pick: <strong className={last >= 0 ? 'text-emerald-600' : 'text-red-600'}>{last >= 0 ? '+' : ''}{last} units</strong></p>
    </div>
  )
}

function Table({ title, rows }: { title: string; rows: { name: string; n: number; won: number }[] }) {
  return (
    <div className="rounded-2xl border border-black/10 bg-white p-4 shadow-sm">
      <h3 className="font-display font-bold text-navy-950 text-sm mb-2">{title}</h3>
      {rows.length === 0 ? <p className="text-sm text-slate-500">No settled picks yet.</p> : (
        <div className="space-y-1.5">
          {rows.map((r) => (
            <div key={r.name} className="flex items-center justify-between text-sm gap-3">
              <span className="text-slate-700 truncate">{r.name}</span>
              <span className="text-slate-500 shrink-0"><strong className="text-navy-950">{pct(r.won, r.n)}</strong> · {r.won}/{r.n}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

export default function Performance() {
  const [c, setC] = useState<Centre | null>(null)
  const [err, setErr] = useState(false)

  const tick = useLiveTick(['predictions', 'matches', 'analysis_reports'])
  useEffect(() => {
    let active = true
    supabase.rpc('performance_centre').then(({ data, error }) => { if (!active) return; if (error) setErr(true); else { setErr(false); setC(data as Centre) } })
    return () => { active = false }
  }, [tick])

  const roi = c && c.roi_stakes > 0 && c.roi_profit != null ? Math.round((c.roi_profit / c.roi_stakes) * 1000) / 10 : null
  const form = c ? [...c.recent].filter((r) => r.result !== 'VOID').slice(0, 10).reverse() : []

  return (
    <div className="max-w-3xl mx-auto px-4 py-6">
      <h1 className="text-2xl font-display font-bold text-navy-950 mb-1">Track record</h1>
      <p className="text-slate-600 text-sm mb-5">
        Every published pick, settled against the real result. Only verified, settled picks are counted. Losses are shown with the wins.
      </p>

      {err && <p className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">Couldn't load the track record right now.</p>}
      {!c && !err && <div className="h-40 rounded-2xl bg-black/5 animate-pulse" />}

      {c && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <Stat label="Settled picks" value={String(c.settled)} sub={`${c.published} published`} />
            <Stat label="Hit rate" value={pct(c.won, c.settled)} sub={`${c.won} won of ${c.settled}`} />
            <Stat label="Flat-stake ROI" value={roi !== null ? `${roi > 0 ? '+' : ''}${roi}%` : '—'} sub={`${c.roi_stakes} priced picks`} />
            <Stat label="Won / Lost / Void" value={`${c.won} / ${c.lost} / ${c.voided}`} />
          </div>

          <div className="grid grid-cols-3 gap-3">
            <Stat label="Current streak" value={c.current_streak ? `${c.current_streak.len} ${c.current_streak.type === 'WON' ? 'W' : 'L'}` : '—'} />
            <Stat label="Best winning run" value={String(c.best_win_streak)} />
            <Stat label="Worst losing run" value={String(c.best_loss_streak)} />
          </div>

          {form.length > 0 && (
            <div className="rounded-2xl border border-black/10 bg-white p-4 shadow-sm">
              <h3 className="font-display font-bold text-navy-950 text-sm mb-2">Recent form (oldest to newest)</h3>
              <div className="flex gap-1.5">
                {form.map((r, i) => (
                  <span key={i} title={r.fixture} className={`w-7 h-7 rounded-full text-xs font-bold flex items-center justify-center text-white ${r.result === 'WON' ? 'bg-emerald-500' : 'bg-red-500'}`}>
                    {r.result === 'WON' ? 'W' : 'L'}
                  </span>
                ))}
              </div>
            </div>
          )}

          <div className="rounded-2xl border border-black/10 bg-white p-4 shadow-sm">
            <h3 className="font-display font-bold text-navy-950 text-sm mb-2">Performance over time</h3>
            <Chart series={c.series} />
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <Table title="By league" rows={c.by_league.map((x) => ({ name: x.league, n: x.n, won: x.won }))} />
            <Table title="By market" rows={c.by_market.map((x) => ({ name: MARKET[x.market] ?? x.market, n: x.n, won: x.won }))} />
          </div>

          <div className="rounded-2xl border border-black/10 bg-white p-4 shadow-sm">
            <h3 className="font-display font-bold text-navy-950 text-sm mb-2">Recent results</h3>
            {c.recent.length === 0 ? <p className="text-sm text-slate-500">Nothing settled yet. Results appear here once published matches have finished.</p> : (
              <div className="divide-y divide-black/5">
                {c.recent.map((r, i) => (
                  <div key={i} className="py-2 flex items-center gap-3 text-sm">
                    <span className={`w-6 h-6 rounded-full text-[11px] font-bold flex items-center justify-center text-white shrink-0 ${r.result === 'WON' ? 'bg-emerald-500' : r.result === 'LOST' ? 'bg-red-500' : 'bg-slate-400'}`}>{r.result === 'WON' ? 'W' : r.result === 'LOST' ? 'L' : 'V'}</span>
                    <div className="min-w-0 flex-1">
                      <p className="text-navy-950 truncate">{r.fixture}{r.home_score != null ? ` (${r.home_score}-${r.away_score})` : ''}</p>
                      <p className="text-xs text-slate-500 truncate">{r.selection}{r.odds ? ` @ ${r.odds}` : ''}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {c.settled > 0 && c.settled < 20 && (
            <p className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-800">
              Small sample ({c.settled} settled). Treat these figures as low-confidence until more results accumulate.
            </p>
          )}
          <div className="text-xs text-slate-400 space-y-1">
            <p><strong>Method.</strong> One unit is staked on every settled pick at the odds recorded when it was published. A win returns (odds − 1) units, a loss costs 1 unit. Voided picks (postponed or cancelled matches) are counted separately and excluded from hit rate and ROI. Unsettled picks are never counted.</p>
            <p>Past results do not predict future ones. Predictions are estimates, not guarantees. 18+ only. <Link to="/responsible-use" className="underline">Responsible use</Link></p>
          </div>
        </div>
      )}
    </div>
  )
}
