import { useCallback, useEffect, useMemo, useState } from 'react'
import { Gauge, Search, Star } from 'lucide-react'
import { supabase } from '@/lib/supabase'

interface Upcoming { id: string; kickoff_at: string; home: { name: string }; away: { name: string }; league: { name: string } | null }
interface Row {
  key: string; title: string; updated?: string
  h2h: { home: number; draw: number; away: number } | null
  totals: { over: number; under: number } | null
  btts: { yes: number; no: number } | null
  dc: { x1: number; x2: number; x12: number } | null
}
interface Choice { id: string; home: string; away: string; kickoff: string }
interface Found { matched: boolean; event?: { id: string; home: string; away: string }; rows?: Row[]; choices: Choice[]; cached?: boolean; extra_note?: string | null }
interface Status { configured: boolean; credits: { remaining: number; used: number | null; at: string } | null }

const fmt = (iso: string) => new Date(iso).toLocaleString('en-KE', { timeZone: 'Africa/Nairobi', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hour12: false })

async function errText(error: unknown): Promise<string> {
  const e = error as { message?: string; context?: Response }
  try { const b = await e.context?.json(); if (b?.error) return b.error } catch { /* keep default */ }
  return e.message ?? 'Something went wrong'
}

const num = (n: number | undefined | null) => (n == null ? '–' : n.toFixed(2))

export default function OddsFinder() {
  const [matches, setMatches] = useState<Upcoming[] | null>(null)
  const [matchId, setMatchId] = useState('')
  const [regions, setRegions] = useState<'eu' | 'uk' | 'eu,uk'>('eu')
  const [status, setStatus] = useState<Status | null>(null)
  const [found, setFound] = useState<Found | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)

  const loadStatus = useCallback(async () => {
    const { data } = await supabase.functions.invoke('odds-finder', { body: { action: 'status' } })
    if (data) setStatus(data as Status)
  }, [])

  useEffect(() => {
    loadStatus()
    supabase.from('matches')
      .select('id, kickoff_at, home:teams!matches_home_team_id_fkey(name), away:teams!matches_away_team_id_fkey(name), league:leagues(name)')
      .eq('status', 'SCHEDULED').gt('kickoff_at', new Date().toISOString()).neq('desk_state', 'trashed').order('kickoff_at').limit(100)
      .then(({ data }) => setMatches((data ?? []) as unknown as Upcoming[]))
  }, [loadStatus])

  const match = useMemo(() => matches?.find((m) => m.id === matchId) ?? null, [matches, matchId])

  async function search(action: 'find' | 'extras', eventId?: string) {
    if (!matchId) { setMsg({ ok: false, text: 'Pick a match first.' }); return }
    setBusy(action); setMsg(null)
    const { data, error } = await supabase.functions.invoke('odds-finder', { body: { action, match_id: matchId, regions, event_id: eventId ?? found?.event?.id } })
    setBusy(null)
    if (error) { setMsg({ ok: false, text: await errText(error) }); return }
    const f = data as Found
    setFound(f)
    if (!f.matched) setMsg({ ok: false, text: 'I could not match this fixture automatically. Choose the right one from the list below (no extra credits are used).' })
    else if (f.extra_note) setMsg({ ok: false, text: f.extra_note })
    else if (!f.rows?.length) setMsg({ ok: false, text: 'The feed has this match but no bookmaker prices yet.' })
    loadStatus()
  }

  async function use(r: Row, analyse: boolean) {
    if (!match) return
    if (!r.h2h) { setMsg({ ok: false, text: 'This bookmaker has no match-result odds, which the analysis needs. Pick another row.' }); return }
    setBusy(r.key + (analyse ? 'a' : 's')); setMsg(null)
    const { error } = await supabase.rpc('admin_set_odds', {
      p_match: match.id, p_bookmaker: r.title,
      p_home: r.h2h.home, p_draw: r.h2h.draw, p_away: r.h2h.away,
      p_over: r.totals?.over ?? null, p_under: r.totals?.under ?? null,
      p_yes: r.btts?.yes ?? null, p_no: r.btts?.no ?? null,
      p_dc_1x: r.dc?.x1 ?? null, p_dc_x2: r.dc?.x2 ?? null, p_dc_12: r.dc?.x12 ?? null,
    })
    if (error) { setBusy(null); setMsg({ ok: false, text: error.message }); return }
    if (!analyse) { setBusy(null); setMsg({ ok: true, text: `Saved ${r.title} odds for ${match.home.name} v ${match.away.name}. You can now run the analysis from the Analysis Desk.` }); return }
    const { error: e2 } = await supabase.rpc('admin_submit_analysis', { p_match: match.id, p_markets: null, p_reanalyze: false })
    setBusy(null)
    if (e2) setMsg({ ok: false, text: /already/i.test(e2.message) ? 'Odds saved. This match already has an analysis, so open it in the Analysis Desk and choose re-analyse.' : 'Odds saved, but the analysis could not be queued: ' + e2.message })
    else setMsg({ ok: true, text: 'Odds saved and the analysis is queued. Follow it in the Analysis Desk.' })
  }

  const best = useMemo(() => {
    const rows = found?.rows ?? []
    const mx = (f: (r: Row) => number | undefined) => Math.max(0, ...rows.map((r) => f(r) ?? 0))
    return {
      home: mx((r) => r.h2h?.home), draw: mx((r) => r.h2h?.draw), away: mx((r) => r.h2h?.away),
      over: mx((r) => r.totals?.over), under: mx((r) => r.totals?.under),
      yes: mx((r) => r.btts?.yes), no: mx((r) => r.btts?.no),
      x1: mx((r) => r.dc?.x1), x2: mx((r) => r.dc?.x2), x12: mx((r) => r.dc?.x12),
    }
  }, [found])
  const cell = (v: number | undefined | null, b: number) => (
    <td className={`px-2 py-2 text-center font-mono text-sm ${v != null && v === b ? 'text-signal-green font-bold' : 'text-white/80'}`}>{num(v)}</td>
  )
  const hasExtras = (found?.rows ?? []).some((r) => r.btts || r.dc)

  return (
    <div className="max-w-4xl">
      <h1 className="text-xl font-bold text-white mb-1">Odds finder</h1>
      <p className="text-white/50 text-sm mb-4">Look up bookmaker prices for an upcoming match without leaving the platform, then use them to run a new analysis. Prices are for admins only and are never shown to readers.</p>

      <div className="rounded-xl bg-navy-900 border border-navy-700 p-3 mb-4 flex flex-wrap items-center gap-3 text-sm">
        <Gauge className="w-4 h-4 text-signal-green" />
        {status === null ? <span className="text-white/50">Checking the odds feed…</span>
          : !status.configured ? <span className="text-amber-500">The odds feed key has not been added yet (Supabase secret ODDS_API_KEY).</span>
          : <span className="text-white/80">Odds feed connected{status.credits ? ` · ${status.credits.remaining} credits left this month` : ' · credits show after your first lookup'}</span>}
      </div>

      <div className="rounded-xl bg-navy-900 border border-navy-700 p-4 space-y-3">
        <label className="block text-xs text-white/50">Match
          <select value={matchId} onChange={(e) => { setMatchId(e.target.value); setFound(null); setMsg(null) }} className="mt-1 w-full rounded-lg bg-navy-950 border border-navy-700 text-white py-2.5 px-3 text-sm">
            <option value="">{matches === null ? 'Loading…' : matches.length ? 'Choose an upcoming match' : 'No upcoming matches'}</option>
            {(matches ?? []).map((m) => <option key={m.id} value={m.id}>{m.home.name} v {m.away.name} · {m.league?.name} · {fmt(m.kickoff_at)}</option>)}
          </select>
        </label>
        <div>
          <p className="text-xs text-white/50 mb-1">Bookmaker regions <span className="text-white/35">(each region costs one credit per lookup)</span></p>
          <div className="flex gap-2">
            {([['eu', 'Europe'], ['uk', 'UK'], ['eu,uk', 'Both']] as const).map(([k, l]) => (
              <button key={k} onClick={() => setRegions(k)} className={`rounded-full px-4 py-1.5 text-xs font-semibold border ${regions === k ? 'bg-signal-green text-navy-950 border-signal-green' : 'border-navy-700 text-white/70'}`}>{l}</button>
            ))}
          </div>
        </div>
        <button disabled={!matchId || busy !== null || status?.configured === false} onClick={() => search('find')} className="inline-flex items-center gap-2 rounded-lg bg-signal-green text-navy-950 font-semibold text-sm px-4 py-2.5 disabled:opacity-40">
          <Search className="w-4 h-4" /> {busy === 'find' ? 'Searching…' : 'Find odds'}
        </button>
      </div>

      {msg && <p className={`mt-4 rounded-xl border p-3 text-sm ${msg.ok ? 'bg-green-500/10 border-green-500/30 text-green-600' : 'bg-navy-900 border-navy-700 text-white/80'}`}>{msg.text}</p>}

      {found && !found.matched && found.choices.length > 0 && (
        <div className="mt-4 rounded-xl bg-navy-900 border border-navy-700 p-4">
          <p className="text-white font-semibold text-sm mb-2">Which fixture is it?</p>
          <div className="space-y-2">
            {found.choices.map((c) => (
              <button key={c.id} onClick={() => search('find', c.id)} className="w-full text-left rounded-lg border border-navy-700 px-3 py-2.5 text-sm text-white/80">
                {c.home} v {c.away} <span className="text-white/40">· {fmt(c.kickoff)}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {found?.matched && found.rows && found.rows.length > 0 && (
        <div className="mt-4 rounded-xl bg-navy-900 border border-navy-700 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
            <p className="text-white font-semibold">{found.event?.home} v {found.event?.away}</p>
            <span className="text-[11px] text-white/40">{found.cached ? 'Saved lookup, no credits used' : 'Fresh lookup'}</span>
          </div>
          <p className="text-[11px] text-white/40 mb-3 flex items-center gap-1"><Star className="w-3 h-3 text-signal-green" /> Green = best price on offer. Decimal odds.</p>
          <div className="overflow-x-auto -mx-1">
            <table className="w-full text-xs min-w-[640px]">
              <thead>
                <tr className="text-white/40 uppercase tracking-wide">
                  <th className="text-left px-2 py-1.5 font-medium">Bookmaker</th>
                  <th className="px-2 font-medium">1</th><th className="px-2 font-medium">X</th><th className="px-2 font-medium">2</th>
                  <th className="px-2 font-medium">O 2.5</th><th className="px-2 font-medium">U 2.5</th>
                  {hasExtras && <><th className="px-2 font-medium">GG</th><th className="px-2 font-medium">NG</th><th className="px-2 font-medium">1X</th><th className="px-2 font-medium">X2</th><th className="px-2 font-medium">12</th></>}
                  <th />
                </tr>
              </thead>
              <tbody>
                {found.rows.map((r) => (
                  <tr key={r.key} className="border-t border-navy-700">
                    <td className="px-2 py-2 text-white font-medium whitespace-nowrap">{r.title}</td>
                    {cell(r.h2h?.home, best.home)}{cell(r.h2h?.draw, best.draw)}{cell(r.h2h?.away, best.away)}
                    {cell(r.totals?.over, best.over)}{cell(r.totals?.under, best.under)}
                    {hasExtras && <>{cell(r.btts?.yes, best.yes)}{cell(r.btts?.no, best.no)}{cell(r.dc?.x1, best.x1)}{cell(r.dc?.x2, best.x2)}{cell(r.dc?.x12, best.x12)}</>}
                    <td className="px-2 py-2 whitespace-nowrap text-right">
                      <button disabled={busy !== null} onClick={() => use(r, false)} className="rounded-lg border border-navy-700 text-white/80 text-[11px] px-2.5 py-1.5 mr-1.5 disabled:opacity-40">{busy === r.key + 's' ? 'Saving…' : 'Use odds'}</button>
                      <button disabled={busy !== null} onClick={() => use(r, true)} className="rounded-lg bg-signal-green text-navy-950 font-semibold text-[11px] px-2.5 py-1.5 disabled:opacity-40">{busy === r.key + 'a' ? 'Working…' : 'Use & analyse'}</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {!hasExtras && (
            <div className="mt-4 pt-3 border-t border-navy-700">
              <button disabled={busy !== null} onClick={() => search('extras')} className="rounded-lg border border-navy-700 text-white/80 text-xs px-3 py-2 disabled:opacity-40">{busy === 'extras' ? 'Fetching…' : 'Also get GG/NG and double chance'}</button>
              <p className="text-[11px] text-white/40 mt-1.5">Uses extra credits for this match only and is not available for every bookmaker.</p>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
