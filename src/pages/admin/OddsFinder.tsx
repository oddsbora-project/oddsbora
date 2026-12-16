import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Download, Gauge, Search, Star } from 'lucide-react'
import { supabase } from '@/lib/supabase'

interface Upcoming { id: string; kickoff_at: string; home: { name: string }; away: { name: string }; league: { name: string } | null }
interface PFixture { id: number; kickoff: string; competition: string; code: string; home: string; away: string; home_crest: string | null; away_crest: string | null }
interface Row {
  key: string; title: string; updated?: string
  h2h: { home: number; draw: number; away: number } | null
  totals: { over: number; under: number } | null
  btts: { yes: number; no: number } | null
  dc: { x1: number; x2: number; x12: number } | null
}
interface Choice { id: string; home: string; away: string; kickoff: string }
interface Found { matched: boolean; reason?: string; event?: { id: string; home: string; away: string }; rows?: Row[]; choices: Choice[]; cached?: boolean; extra_note?: string | null; pick?: string | null }
interface Status { configured: boolean; credits: { remaining: number; used: number | null; at: string } | null }

const fmt = (iso: string) => new Date(iso).toLocaleString('en-KE', { timeZone: 'Africa/Nairobi', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hour12: false })
const num = (n: number | undefined | null) => (n == null ? '–' : n.toFixed(2))

async function errText(error: unknown): Promise<string> {
  const e = error as { message?: string; context?: Response }
  try { const b = await e.context?.json(); if (b?.error) return b.error } catch { /* keep default */ }
  return e.message ?? 'Something went wrong'
}

export default function OddsFinder() {
  const [source, setSource] = useState<'feed' | 'desk'>('feed')
  const [days, setDays] = useState(3)
  const [feed, setFeed] = useState<PFixture[] | null>(null)
  const [feedBusy, setFeedBusy] = useState(false)
  const [q, setQ] = useState('')
  const [fdId, setFdId] = useState<number | null>(null)
  const [desk, setDesk] = useState<Upcoming[] | null>(null)
  const [matchId, setMatchId] = useState('')
  const [regions, setRegions] = useState<'eu' | 'uk' | 'eu,uk'>('eu')
  const [status, setStatus] = useState<Status | null>(null)
  const [found, setFound] = useState<Found | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const started = useRef(false)

  const loadStatus = useCallback(async () => {
    const { data } = await supabase.functions.invoke('odds-finder', { body: { action: 'status' } })
    if (data) setStatus(data as Status)
  }, [])

  const loadFeed = useCallback(async (d: number) => {
    setFeedBusy(true); setMsg(null)
    const { data, error } = await supabase.functions.invoke('analysis-engine', { body: { action: 'fixtures', days: d } })
    setFeedBusy(false)
    if (error) { setMsg({ ok: false, text: await errText(error) }); setFeed([]); return }
    setFeed(((data as { fixtures?: PFixture[] }).fixtures ?? []))
  }, [])

  useEffect(() => {
    loadStatus()
    supabase.from('matches')
      .select('id, kickoff_at, home:teams!matches_home_team_id_fkey(name), away:teams!matches_away_team_id_fkey(name), league:leagues(name)')
      .eq('status', 'SCHEDULED').gt('kickoff_at', new Date().toISOString()).neq('desk_state', 'trashed').order('kickoff_at').limit(100)
      .then(({ data }) => setDesk((data ?? []) as unknown as Upcoming[]))
    if (!started.current) { started.current = true; loadFeed(3) }
  }, [loadStatus, loadFeed])

  const fixture = useMemo(() => feed?.find((f) => f.id === fdId) ?? null, [feed, fdId])
  const deskMatch = useMemo(() => desk?.find((m) => m.id === matchId) ?? null, [desk, matchId])
  const filtered = useMemo(() => {
    const t = q.trim().toLowerCase()
    return (feed ?? []).filter((f) => !t || `${f.home} ${f.away} ${f.competition}`.toLowerCase().includes(t))
  }, [feed, q])
  const hasTarget = source === 'feed' ? !!fixture : !!deskMatch
  const targetName = source === 'feed' ? (fixture ? `${fixture.home} v ${fixture.away}` : '') : (deskMatch ? `${deskMatch.home.name} v ${deskMatch.away.name}` : '')

  function targetBody(): Record<string, unknown> {
    return source === 'feed' && fixture
      ? { fixture: { home: fixture.home, away: fixture.away, competition: fixture.competition, kickoff: fixture.kickoff } }
      : { match_id: matchId }
  }

  async function search(action: 'find' | 'extras', eventId?: string) {
    if (!hasTarget) { setMsg({ ok: false, text: 'Pick a match first.' }); return }
    setBusy(action); setMsg(null)
    const { data, error } = await supabase.functions.invoke('odds-finder', { body: { action, regions, event_id: eventId ?? found?.event?.id, ...targetBody() } })
    setBusy(null)
    if (error) { setMsg({ ok: false, text: await errText(error) }); return }
    const f = data as Found
    setFound(f)
    if (!f.matched) setMsg({ ok: false, text: (f.reason ?? 'No odds found for this fixture.') + (f.choices?.length ? ' If it is listed below under a different name, choose it (no extra credits are used).' : '') })
    else if (f.extra_note) setMsg({ ok: false, text: f.extra_note })
    else if (!f.rows?.length) setMsg({ ok: false, text: 'The feed has this match but no bookmaker prices yet.' })
    loadStatus()
  }

  async function matchIdFor(): Promise<string> {
    if (source === 'desk') return matchId
    if (!fixture) throw new Error('Pick a match first.')
    const { data, error } = await supabase.functions.invoke('analysis-engine', { body: { action: 'import', fd_match_id: fixture.id, submit: false } })
    if (error) throw new Error(await errText(error))
    return (data as { match_id: string }).match_id
  }

  async function use(r: Row, analyse: boolean) {
    if (!r.h2h) { setMsg({ ok: false, text: 'This bookmaker has no match-result odds, which the analysis needs. Pick another row.' }); return }
    setBusy(r.key + (analyse ? 'a' : 's')); setMsg(null)
    try {
      const id = await matchIdFor()
      const { error } = await supabase.rpc('admin_set_odds', {
        p_match: id, p_bookmaker: r.title,
        p_home: r.h2h.home, p_draw: r.h2h.draw, p_away: r.h2h.away,
        p_over: r.totals?.over ?? null, p_under: r.totals?.under ?? null,
        p_yes: r.btts?.yes ?? null, p_no: r.btts?.no ?? null,
        p_dc_1x: r.dc?.x1 ?? null, p_dc_x2: r.dc?.x2 ?? null, p_dc_12: r.dc?.x12 ?? null,
      })
      if (error) throw new Error(error.message)
      if (!analyse) { setMsg({ ok: true, text: `Saved ${r.title} odds for ${targetName}. Run the analysis from the Analysis Desk when you are ready.` }); return }
      const { error: e2 } = await supabase.rpc('admin_submit_analysis', { p_match: id, p_markets: null, p_reanalyze: false })
      if (e2) setMsg({ ok: false, text: /already/i.test(e2.message) ? 'Odds saved. This match already has an analysis, so open it in the Analysis Desk and choose re-run.' : 'Odds saved, but the analysis could not be queued: ' + e2.message })
      else setMsg({ ok: true, text: `Odds saved and ${targetName} is queued for analysis. Follow it in the Analysis Desk.` })
    } catch (e) { setMsg({ ok: false, text: (e as Error).message }) }
    setBusy(null)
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
  const tab = (k: 'feed' | 'desk', l: string) => (
    <button onClick={() => { setSource(k); setFound(null); setMsg(null) }} className={`flex-1 rounded-lg px-3 py-2 text-sm font-semibold ${source === k ? 'bg-signal-green text-navy-950' : 'text-white/60'}`}>{l}</button>
  )

  return (
    <div className="max-w-4xl">
      <h1 className="text-xl font-bold text-white mb-1">Odds finder</h1>
      <p className="text-white/50 text-sm mb-4">Pick a fixture, see bookmaker prices side by side, then use them to run a new analysis without leaving the platform. Prices are for admins only and are never shown to readers.</p>

      <div className="rounded-xl bg-navy-900 border border-navy-700 p-3 mb-4 flex flex-wrap items-center gap-3 text-sm">
        <Gauge className="w-4 h-4 text-signal-green" />
        {status === null ? <span className="text-white/50">Checking the odds feed…</span>
          : !status.configured ? <span className="text-amber-500">The odds feed key has not been added yet (Supabase secret ODDS_API_KEY).</span>
          : <span className="text-white/80">Odds feed connected{status.credits ? ` · ${status.credits.remaining} credits left this month` : ' · credits show after your first lookup'}</span>}
      </div>

      <div className="rounded-xl bg-navy-900 border border-navy-700 p-4 space-y-3">
        <div className="flex gap-1 rounded-xl bg-navy-950 p-1">{tab('feed', 'Upcoming fixtures')}{tab('desk', 'Already on my desk')}</div>

        {source === 'feed' ? (
          <>
            <div className="flex flex-wrap items-center gap-2">
              <select value={days} onChange={(e) => { const d = Number(e.target.value); setDays(d); setFdId(null); setFound(null); loadFeed(d) }} className="rounded-lg bg-navy-950 border border-navy-700 text-white py-2 px-3 text-sm">
                <option value={1}>Today</option><option value={3}>Next 3 days</option><option value={7}>Next 7 days</option>
              </select>
              <button disabled={feedBusy} onClick={() => loadFeed(days)} className="inline-flex items-center gap-1.5 rounded-lg border border-navy-700 text-white/80 text-xs px-3 py-2 disabled:opacity-50"><Download className="w-3.5 h-3.5" /> {feedBusy ? 'Loading…' : 'Refresh'}</button>
              <div className="relative flex-1 min-w-[160px]">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-white/40" />
                <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search a team or league" className="w-full rounded-lg bg-navy-950 border border-navy-700 text-white pl-9 pr-3 py-2 text-sm" />
              </div>
            </div>
            {feed === null && <p className="text-white/40 text-sm">Loading fixtures…</p>}
            {feed && filtered.length === 0 && <p className="text-white/50 text-sm">No fixtures found{q ? ' for that search' : ' in your covered competitions'}.</p>}
            <div className="space-y-2 max-h-[340px] overflow-y-auto pr-1">
              {filtered.map((f) => (
                <button key={f.id} onClick={() => { setFdId(f.id); setFound(null); setMsg(null) }} className={`w-full text-left rounded-xl border px-3 py-2.5 ${fdId === f.id ? 'border-signal-green bg-signal-green/10' : 'border-navy-700'}`}>
                  <span className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-sm text-white font-semibold">
                    {f.home_crest && <img src={f.home_crest} alt="" className="h-5 w-5 object-contain" />}{f.home}<span className="text-white/30 font-normal">v</span>
                    {f.away_crest && <img src={f.away_crest} alt="" className="h-5 w-5 object-contain" />}{f.away}
                  </span>
                  <span className="block text-[11px] text-white/40 mt-0.5">{f.competition} · {fmt(f.kickoff)} EAT</span>
                </button>
              ))}
            </div>
          </>
        ) : (
          <label className="block text-xs text-white/50">Match
            <select value={matchId} onChange={(e) => { setMatchId(e.target.value); setFound(null); setMsg(null) }} className="mt-1 w-full rounded-lg bg-navy-950 border border-navy-700 text-white py-2.5 px-3 text-sm">
              <option value="">{desk === null ? 'Loading…' : desk.length ? 'Choose a match' : 'No upcoming matches on your desk'}</option>
              {(desk ?? []).map((m) => <option key={m.id} value={m.id}>{m.home.name} v {m.away.name} · {m.league?.name} · {fmt(m.kickoff_at)}</option>)}
            </select>
          </label>
        )}

        <div>
          <p className="text-xs text-white/50 mb-1">Bookmaker regions <span className="text-white/35">(each region costs one credit per lookup)</span></p>
          <div className="flex gap-2">
            {([['eu', 'Europe'], ['uk', 'UK'], ['eu,uk', 'Both']] as const).map(([k, l]) => (
              <button key={k} onClick={() => setRegions(k)} className={`rounded-full px-4 py-1.5 text-xs font-semibold border ${regions === k ? 'bg-signal-green text-navy-950 border-signal-green' : 'border-navy-700 text-white/70'}`}>{l}</button>
            ))}
          </div>
        </div>
        <button disabled={!hasTarget || busy !== null || status?.configured === false} onClick={() => search('find')} className="inline-flex items-center gap-2 rounded-lg bg-signal-green text-navy-950 font-semibold text-sm px-4 py-2.5 disabled:opacity-40">
          <Search className="w-4 h-4" /> {busy === 'find' ? 'Searching…' : hasTarget ? `Find odds for ${targetName}` : 'Find odds'}
        </button>
      </div>

      {msg && <p className={`mt-4 rounded-xl border p-3 text-sm ${msg.ok ? 'bg-green-500/10 border-green-500/30 text-green-600' : 'bg-navy-900 border-navy-700 text-white/80'}`}>{msg.text}</p>}

      {found && !found.matched && found.choices.length > 0 && (
        <div className="mt-4 rounded-xl bg-navy-900 border border-navy-700 p-4">
          <p className="text-white font-semibold text-sm mb-2">Is it one of these?</p>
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
          <p className="text-[11px] text-white/40 mb-3 flex items-center gap-1"><Star className="w-3 h-3 text-signal-green" /> Green = best price on offer. Decimal odds.{source === 'feed' ? ' The match is added to your desk only when you tap Use odds.' : ''}</p>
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
                    <td className="px-2 py-2 text-white font-medium whitespace-nowrap">{r.title}{found.pick === r.key && <span className="ml-1.5 text-[10px] text-signal-green font-semibold">REFERENCE</span>}</td>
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
