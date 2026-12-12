import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'

interface Row { settlement_result: string; odds_at_publication: number | null }

export default function Performance() {
  const [rows, setRows] = useState<Row[] | null>(null)

  useEffect(() => {
    let active = true
    supabase.from('predictions').select('settlement_result, odds_at_publication').not('report_id', 'is', null)
      .then(({ data }) => { if (active) setRows((data as Row[]) ?? []) })
    return () => { active = false }
  }, [])

  const settled = (rows ?? []).filter((p) => p.settlement_result === 'WON' || p.settlement_result === 'LOST')
  const won = settled.filter((p) => p.settlement_result === 'WON').length
  const pending = (rows ?? []).filter((p) => p.settlement_result === 'PENDING').length
  const hitRate = settled.length > 0 ? Math.round((won / settled.length) * 100) : null

  // Flat 1-unit stake on every settled pick with a recorded price; picks without odds are left out.
  const priced = settled.filter((p) => p.odds_at_publication && p.odds_at_publication > 1)
  const profit = priced.reduce((s, p) => s + (p.settlement_result === 'WON' ? (p.odds_at_publication as number) - 1 : -1), 0)
  const roi = priced.length > 0 ? Math.round((profit / priced.length) * 1000) / 10 : null

  const stat = (label: string, value: string) => (
    <div className="rounded-2xl border border-black/10 bg-white p-4 shadow-sm">
      <p className="text-navy-950/50 text-xs mb-1">{label}</p>
      <p className="text-2xl font-bold text-navy-950">{value}</p>
    </div>
  )

  return (
    <div className="max-w-4xl mx-auto px-4 py-8">
      <h1 className="text-2xl font-bold text-navy-950 mb-1">Track record</h1>
      <p className="text-navy-950/60 text-sm mb-6">
        Every published pick, settled against the real result. Losses are shown with the wins. Nothing is hidden or estimated.
      </p>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6">
        {stat('Published picks', rows ? String(rows.length) : '—')}
        {stat('Settled', rows ? String(settled.length) : '—')}
        {stat('Hit rate', hitRate !== null ? `${hitRate}%` : '—')}
        {stat('Flat-stake ROI', roi !== null ? `${roi > 0 ? '+' : ''}${roi}%` : '—')}
      </div>

      {rows === null && <p className="text-navy-950/50 text-sm">Loading…</p>}
      {rows && rows.length === 0 && (
        <p className="rounded-2xl border border-black/10 bg-slate-50 p-4 text-sm text-navy-950/60">
          No picks have been published yet. Hit rate and ROI appear here once published picks are settled.
        </p>
      )}
      {rows && rows.length > 0 && settled.length === 0 && (
        <p className="rounded-2xl border border-black/10 bg-slate-50 p-4 text-sm text-navy-950/60">
          {pending} pick{pending === 1 ? ' is' : 's are'} awaiting results. Statistics appear once matches are settled.
        </p>
      )}
      {settled.length > 0 && settled.length < 20 && (
        <p className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-800">
          Small sample ({settled.length} settled). Treat these figures as low-confidence until more results accumulate.
        </p>
      )}
      <p className="mt-6 text-xs text-navy-950/40">
        Predictions are analytical estimates, not guarantees. 18+ only. Bet responsibly.
      </p>
    </div>
  )
}
