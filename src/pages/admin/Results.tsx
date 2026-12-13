import { useCallback, useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'

interface Row {
  id: string; kickoff_at: string; status: string
  home: { name: string }; away: { name: string }; league: { name: string } | null
}

const fmt = (iso: string) => new Date(iso).toLocaleString('en-KE', { timeZone: 'Africa/Nairobi', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hour12: false })

export default function AdminResults() {
  const [rows, setRows] = useState<Row[] | null>(null)
  const [scores, setScores] = useState<Record<string, { h: string; a: string }>>({})
  const [msg, setMsg] = useState<string | null>(null)
  const [busy, setBusy] = useState<string | null>(null)

  const load = useCallback(async () => {
    // Matches with a published pick still awaiting its result, already past kickoff.
    const { data: preds } = await supabase.from('predictions').select('match_id').eq('settlement_result', 'PENDING').not('report_id', 'is', null)
    const ids = [...new Set((preds ?? []).map((p: { match_id: string }) => p.match_id))]
    if (!ids.length) { setRows([]); return }
    const { data } = await supabase
      .from('matches')
      .select('id, kickoff_at, status, home:teams!matches_home_team_id_fkey(name), away:teams!matches_away_team_id_fkey(name), league:leagues(name)')
      .in('id', ids).order('kickoff_at')
    setRows((data ?? []) as unknown as Row[])
  }, [])
  useEffect(() => { load() }, [load])

  async function syncFromProvider() {
    setBusy('sync'); setMsg(null)
    const { data, error } = await supabase.functions.invoke('analysis-engine', { body: { action: 'sync_results' } })
    setBusy(null)
    if (error) {
      let detail = error.message
      try { const b = await (error as unknown as { context: Response }).context.json(); if (b?.error) detail = b.error } catch { /* keep default */ }
      setMsg(detail); return
    }
    const r = data as { checked: number; settled: number; waiting: number }
    setMsg(r.checked === 0 ? 'No imported matches are ready to check yet.' : `Checked ${r.checked}: ${r.settled} settled, ${r.waiting} still waiting for a final result.`)
    load()
  }

  async function settle(id: string, status: 'FINISHED' | 'POSTPONED' | 'CANCELLED') {
    const s = scores[id]
    if (status === 'FINISHED' && (!s || s.h === '' || s.a === '')) { setMsg('Enter both final scores first.'); return }
    if (!window.confirm(status === 'FINISHED' ? `Settle with final score ${s.h}-${s.a}? This cannot be undone.` : `Mark this match ${status.toLowerCase()} and void its picks?`)) return
    setBusy(id); setMsg(null)
    const { data, error } = await supabase.rpc('admin_settle_match', { p_match: id, p_status: status, p_home: status === 'FINISHED' ? Number(s.h) : null, p_away: status === 'FINISHED' ? Number(s.a) : null })
    setBusy(null)
    if (error) { setMsg(error.message); return }
    const r = data as { settled: number; unsupported: number }
    setMsg(`Settled ${r.settled} pick${r.settled === 1 ? '' : 's'}.${r.unsupported ? ` ${r.unsupported} could not be settled automatically (unsupported market).` : ''}`)
    load()
  }

  return (
    <div className="max-w-3xl">
      <h1 className="text-xl font-bold text-white mb-1">Results</h1>
      <p className="text-white/50 text-sm mb-3">Matches imported from football-data.org can be settled automatically once they finish. For any other match, enter the verified final score yourself. Settled picks feed the public Track record.</p>
      <button disabled={busy === 'sync'} onClick={syncFromProvider} className="mb-4 rounded-lg bg-signal-green text-navy-950 font-semibold text-sm px-4 py-2 disabled:opacity-50">
        {busy === 'sync' ? 'Checking…' : 'Check results automatically'}
      </button>
      {msg && <p className="mb-4 rounded-xl bg-navy-900 border border-navy-700 p-3 text-sm text-white/80">{msg}</p>}
      {rows === null && <p className="text-white/40 text-sm">Loading…</p>}
      {rows?.length === 0 && <p className="text-white/50 text-sm rounded-xl bg-navy-900 border border-navy-700 p-4">Nothing is waiting for a result.</p>}
      <div className="space-y-3">
        {rows?.map((m) => {
          const s = scores[m.id] ?? { h: '', a: '' }
          const upcoming = new Date(m.kickoff_at).getTime() > Date.now()
          return (
            <div key={m.id} className="rounded-xl bg-navy-900 border border-navy-700 p-4">
              <p className="text-[11px] text-white/40 font-mono uppercase">{m.league?.name} · {fmt(m.kickoff_at)} EAT{upcoming ? ' · not started' : ''}</p>
              <p className="text-white font-semibold my-2">{m.home.name} <span className="text-white/40 font-normal">v</span> {m.away.name}</p>
              <div className="flex flex-wrap items-center gap-2">
                <input inputMode="numeric" type="number" min={0} value={s.h} onChange={(e) => setScores({ ...scores, [m.id]: { ...s, h: e.target.value } })} aria-label="Home score" className="w-16 rounded-lg bg-navy-950 border border-navy-700 text-white text-center py-2" />
                <span className="text-white/40">-</span>
                <input inputMode="numeric" type="number" min={0} value={s.a} onChange={(e) => setScores({ ...scores, [m.id]: { ...s, a: e.target.value } })} aria-label="Away score" className="w-16 rounded-lg bg-navy-950 border border-navy-700 text-white text-center py-2" />
                <button disabled={busy === m.id || upcoming} onClick={() => settle(m.id, 'FINISHED')} className="rounded-lg bg-signal-green text-navy-950 font-semibold text-sm px-4 py-2 disabled:opacity-40">Settle</button>
                <button disabled={busy === m.id} onClick={() => settle(m.id, 'POSTPONED')} className="rounded-lg border border-navy-700 text-white/70 text-xs px-3 py-2">Postponed</button>
                <button disabled={busy === m.id} onClick={() => settle(m.id, 'CANCELLED')} className="rounded-lg border border-navy-700 text-white/70 text-xs px-3 py-2">Cancelled</button>
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
