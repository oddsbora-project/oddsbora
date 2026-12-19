import { useState } from 'react'
import { Download, Loader2, RefreshCw, Wifi } from 'lucide-react'
import { bGhost, bGreen, callFn, fmtTime, inp } from './ui'

interface Src { provider: string; id: string }
export interface Fx {
  kickoff: string; competition: string; country: string | null; home: string; away: string; home_crest: string | null; away_crest: string | null
  sources: Src[]; conflicts: string[]; fields: Record<string, string>
}
const Crest = ({ u }: { u: string | null }) => u ? <img src={u} alt="" loading="lazy" className="h-5 w-5 object-contain" /> : <span className="h-5 w-5 rounded bg-slate-100" />

/** Source B: the Football API. Imports go through the same registry and duplicate checks as every other source. */
export default function ApiFixtures({ onDone }: { onDone: (m: string, ok: boolean) => void }) {
  const [list, setList] = useState<Fx[] | null>(null)
  const [loading, setLoading] = useState(false)
  const [working, setWorking] = useState<string | null>(null)
  const [days, setDays] = useState(2)
  const [team, setTeam] = useState('')
  const [comp, setComp] = useState('')
  const [note, setNote] = useState<string | null>(null)
  const [probe, setProbe] = useState<string | null>(null)

  async function load() {
    setLoading(true); setNote(null)
    try {
      const r = await callFn<{ fixtures: Fx[]; errors: Record<string, string> }>('fixture-sources', { action: 'list', source: 'football-api', days, team_name: team, competition: comp })
      setList(r.fixtures)
      if (r.errors?.football_api) setNote(r.errors.football_api)
    } catch (e) { setNote((e as Error).message); setList([]) }
    setLoading(false)
  }
  async function test() {
    setProbe('Testing…')
    try {
      const r = await callFn<{ football_api?: { online: boolean; usable: boolean; plan?: string; requests_today?: number; requests_limit?: number; note?: string; error?: string } }>('fixture-sources', { action: 'probe' })
      const a = r.football_api
      setProbe(!a ? 'No answer.' : a.online ? `Connected${a.plan ? ` (${a.plan} plan` + (a.requests_limit ? `, ${a.requests_today ?? 0}/${a.requests_limit} requests today)` : ')') : ''}. ${a.usable ? 'Returning usable fixtures.' : 'Connected but no usable fixtures: ' + (a.note ?? 'unknown reason')}` : `Not connected: ${a.error}`)
    } catch (e) { setProbe((e as Error).message) }
  }
  async function add(f: Fx) {
    const k = f.sources[0].id; setWorking(k)
    try {
      const r = await callFn<{ existed: boolean; submit_error?: string }>('fixture-sources', { action: 'import', fixture: f, submit: true })
      onDone(r.existed ? 'That match was already on the desk. It was not duplicated.' : r.submit_error ? `Match added, but analysis could not be queued: ${r.submit_error}` : 'Match added and queued for analysis.', !r.submit_error)
      setList((l) => l?.filter((x) => x.sources[0].id !== k) ?? l)
    } catch (e) { onDone((e as Error).message, false) }
    setWorking(null)
  }

  return (
    <div className="space-y-3">
      <p className="text-xs text-slate-500">Upcoming matches from the Football API. The free plan allows only a small number of requests a day, so results are kept for 30 minutes.</p>
      <div className="flex flex-wrap items-end gap-2">
        <div><label className="text-[11px] font-semibold text-slate-500">Days ahead</label><select value={days} onChange={(e) => setDays(Number(e.target.value))} className={`${inp} !w-auto`}>{[1, 2, 3].map((d) => <option key={d} value={d}>{d}</option>)}</select></div>
        <div className="min-w-[120px] flex-1"><label className="text-[11px] font-semibold text-slate-500">Team</label><input value={team} onChange={(e) => setTeam(e.target.value)} placeholder="e.g. Arsenal" className={inp} /></div>
        <div className="min-w-[120px] flex-1"><label className="text-[11px] font-semibold text-slate-500">Competition</label><input value={comp} onChange={(e) => setComp(e.target.value)} placeholder="e.g. Cup" className={inp} /></div>
        <button disabled={loading} onClick={load} className={bGreen}>{loading ? <Loader2 size={13} className="animate-spin" /> : <RefreshCw size={13} />} Load matches</button>
        <button onClick={test} className={bGhost}><Wifi size={13} /> Test connection</button>
      </div>
      {probe && <p className="rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-700">{probe}</p>}
      {note && <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">{note}. Football-data.org and manual entry still work.</p>}
      {list && list.length === 0 && !note && <p className="text-sm text-slate-400">No upcoming matches matched.</p>}
      <div className="space-y-2">
        {list?.map((f) => (
          <div key={f.sources[0].id} className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm">
            <Crest u={f.home_crest} /><span className="font-medium">{f.home}</span><span className="text-slate-300">v</span><Crest u={f.away_crest} /><span className="font-medium">{f.away}</span>
            <span className="text-xs text-slate-400">{f.competition} · {fmtTime(f.kickoff)}</span>
            <button disabled={working === f.sources[0].id} onClick={() => add(f)} className={`${bGreen} ml-auto`}>{working === f.sources[0].id ? <Loader2 size={12} className="animate-spin" /> : <Download size={12} />} Add and analyse</button>
          </div>
        ))}
      </div>
    </div>
  )
}
