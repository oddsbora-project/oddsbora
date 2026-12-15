import { useCallback, useEffect, useMemo, useState } from 'react'
import { Pencil, Search, X } from 'lucide-react'
import { supabase } from '@/lib/supabase'
import { useLiveTick } from '@/lib/live'

interface MatchRow {
  id: string; kickoff_at: string; status: string; home_score: number | null; away_score: number | null
  home: { name: string }; away: { name: string }; league: { name: string } | null
}
interface Pick { match_id: string; selection: string | null; market: string; settlement_result: string }

const fmt = (iso: string) => new Date(iso).toLocaleString('en-KE', { timeZone: 'Africa/Nairobi', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hour12: false })

const RESULT_STYLE: Record<string, string> = {
  WON: 'bg-green-500/15 text-green-600 border-green-500/30',
  LOST: 'bg-red-500/15 text-red-600 border-red-500/30',
  VOID: 'bg-slate-500/15 text-slate-500 border-slate-500/30',
  PENDING: 'bg-amber-500/15 text-amber-600 border-amber-500/30',
}
const STATUS_LABEL: Record<string, string> = { FINISHED: 'Finished', SCHEDULED: 'Not played', LIVE: 'Live', POSTPONED: 'Postponed', CANCELLED: 'Cancelled' }

async function errText(error: unknown): Promise<string> {
  const e = error as { message?: string; context?: Response }
  try { const b = await e.context?.json(); if (b?.error) return b.error } catch { /* keep default */ }
  return e.message ?? 'Something went wrong'
}

export default function AdminResults() {
  const [tab, setTab] = useState<'waiting' | 'corrections'>('waiting')
  const [rows, setRows] = useState<MatchRow[] | null>(null)
  const [picks, setPicks] = useState<Pick[]>([])
  const [scores, setScores] = useState<Record<string, { h: string; a: string }>>({})
  const [msg, setMsg] = useState<string | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const [q, setQ] = useState('')
  const [editing, setEditing] = useState<string | null>(null)
  const [form, setForm] = useState<{ status: string; h: string; a: string; reason: string }>({ status: 'FINISHED', h: '', a: '', reason: '' })
  const tick = useLiveTick(['matches', 'predictions'])

  const load = useCallback(async () => {
    const { data: pk } = await supabase.from('predictions').select('match_id, selection, market, settlement_result').not('report_id', 'is', null)
    const all = (pk ?? []) as Pick[]
    setPicks(all)
    const ids = [...new Set(all.map((p) => p.match_id))]
    if (!ids.length) { setRows([]); return }
    const { data } = await supabase
      .from('matches')
      .select('id, kickoff_at, status, home_score, away_score, home:teams!matches_home_team_id_fkey(name), away:teams!matches_away_team_id_fkey(name), league:leagues(name)')
      .in('id', ids).order('kickoff_at', { ascending: false })
    setRows((data ?? []) as unknown as MatchRow[])
  }, [])
  useEffect(() => { load() }, [load, tick])

  const picksOf = useMemo(() => {
    const m: Record<string, Pick[]> = {}
    for (const p of picks) (m[p.match_id] ??= []).push(p)
    return m
  }, [picks])

  const waiting = useMemo(
    () => (rows ?? []).filter((r) => (picksOf[r.id] ?? []).some((p) => p.settlement_result === 'PENDING')).sort((a, b) => a.kickoff_at.localeCompare(b.kickoff_at)),
    [rows, picksOf],
  )
  const corrections = useMemo(() => {
    const t = q.trim().toLowerCase()
    return (rows ?? []).filter((r) => !t || `${r.home.name} ${r.away.name} ${r.league?.name ?? ''}`.toLowerCase().includes(t))
  }, [rows, q])

  async function syncFromProvider() {
    setBusy('sync'); setMsg(null)
    const { data, error } = await supabase.functions.invoke('analysis-engine', { body: { action: 'sync_results' } })
    setBusy(null)
    if (error) { setMsg(await errText(error)); return }
    const r = data as { checked: number; settled: number; waiting: number }
    setMsg(r.checked === 0 ? 'No imported matches are ready to check yet.' : `Checked ${r.checked}: ${r.settled} settled, ${r.waiting} still waiting for a final result.`)
    load()
  }

  async function settle(id: string, status: 'FINISHED' | 'POSTPONED' | 'CANCELLED') {
    const s = scores[id]
    if (status === 'FINISHED' && (!s || s.h === '' || s.a === '')) { setMsg('Enter both final scores first.'); return }
    if (!window.confirm(status === 'FINISHED' ? `Settle with final score ${s.h}-${s.a}? You can still correct it later from the Corrections tab.` : `Mark this match ${status.toLowerCase()} and void its picks?`)) return
    setBusy(id); setMsg(null)
    const { data, error } = await supabase.rpc('admin_settle_match', { p_match: id, p_status: status, p_home: status === 'FINISHED' ? Number(s.h) : null, p_away: status === 'FINISHED' ? Number(s.a) : null })
    setBusy(null)
    if (error) { setMsg(error.message); return }
    const r = data as { settled: number; unsupported: number }
    setMsg(`Settled ${r.settled} pick${r.settled === 1 ? '' : 's'}.${r.unsupported ? ` ${r.unsupported} could not be settled automatically (unsupported market).` : ''}`)
    load()
  }

  function openEditor(m: MatchRow) {
    setEditing(m.id); setMsg(null)
    setForm({ status: m.status === 'LIVE' ? 'FINISHED' : m.status, h: m.home_score?.toString() ?? '', a: m.away_score?.toString() ?? '', reason: '' })
  }

  async function saveCorrection(m: MatchRow) {
    if (form.status === 'FINISHED' && (form.h === '' || form.a === '')) { setMsg('Enter both final scores.'); return }
    if (form.reason.trim().length < 3) { setMsg('Add a short reason, for example "typo in score". It is kept in the audit log.'); return }
    const what = form.status === 'FINISHED' ? `${m.home.name} ${form.h}-${form.a} ${m.away.name}` : `${STATUS_LABEL[form.status].toLowerCase()}`
    if (!window.confirm(`Change this result to ${what}? Every pick on this match is re-graded and the Track record updates straight away.`)) return
    setBusy(m.id); setMsg(null)
    const { data, error } = await supabase.rpc('admin_correct_result', {
      p_match: m.id, p_status: form.status,
      p_home: form.status === 'FINISHED' ? Number(form.h) : null, p_away: form.status === 'FINISHED' ? Number(form.a) : null,
      p_reason: form.reason.trim(),
    })
    setBusy(null)
    if (error) { setMsg(error.message); return }
    const r = data as { changed: number; unchanged: number; unsupported: number }
    setMsg(`Result corrected. ${r.changed} pick${r.changed === 1 ? '' : 's'} changed, ${r.unchanged} stayed the same.${r.unsupported ? ` ${r.unsupported} could not be graded automatically.` : ''}`)
    setEditing(null); load()
  }

  const input = 'w-16 rounded-lg bg-navy-950 border border-navy-700 text-white text-center py-2'

  return (
    <div className="max-w-3xl">
      <h1 className="text-xl font-bold text-white mb-1">Results</h1>
      <p className="text-white/50 text-sm mb-3">Enter or correct the verified final score. Picks are graded automatically and the public Track record updates straight away.</p>

      <div className="flex gap-2 mb-4">
        {([['waiting', `Waiting (${waiting.length})`], ['corrections', 'Corrections']] as const).map(([k, l]) => (
          <button key={k} onClick={() => { setTab(k); setMsg(null) }} className={`rounded-full px-4 py-2 text-sm font-semibold border ${tab === k ? 'bg-signal-green text-navy-950 border-signal-green' : 'border-navy-700 text-white/70'}`}>{l}</button>
        ))}
      </div>

      {msg && <p className="mb-4 rounded-xl bg-navy-900 border border-navy-700 p-3 text-sm text-white/80">{msg}</p>}
      {rows === null && <p className="text-white/40 text-sm">Loading…</p>}

      {tab === 'waiting' && rows !== null && (
        <>
          <button disabled={busy === 'sync'} onClick={syncFromProvider} className="mb-4 rounded-lg bg-signal-green text-navy-950 font-semibold text-sm px-4 py-2 disabled:opacity-50">
            {busy === 'sync' ? 'Checking…' : 'Check results automatically'}
          </button>
          {waiting.length === 0 && <p className="text-white/50 text-sm rounded-xl bg-navy-900 border border-navy-700 p-4">Nothing is waiting for a result.</p>}
          <div className="space-y-3">
            {waiting.map((m) => {
              const s = scores[m.id] ?? { h: '', a: '' }
              const upcoming = new Date(m.kickoff_at).getTime() > Date.now()
              return (
                <div key={m.id} className="rounded-xl bg-navy-900 border border-navy-700 p-4">
                  <p className="text-[11px] text-white/40 font-mono uppercase">{m.league?.name} · {fmt(m.kickoff_at)} EAT{upcoming ? ' · not started' : ''}</p>
                  <p className="text-white font-semibold my-2">{m.home.name} <span className="text-white/40 font-normal">v</span> {m.away.name}</p>
                  <div className="flex flex-wrap items-center gap-2">
                    <input inputMode="numeric" type="number" min={0} value={s.h} onChange={(e) => setScores({ ...scores, [m.id]: { ...s, h: e.target.value } })} aria-label="Home score" className={input} />
                    <span className="text-white/40">-</span>
                    <input inputMode="numeric" type="number" min={0} value={s.a} onChange={(e) => setScores({ ...scores, [m.id]: { ...s, a: e.target.value } })} aria-label="Away score" className={input} />
                    <button disabled={busy === m.id || upcoming} onClick={() => settle(m.id, 'FINISHED')} className="rounded-lg bg-signal-green text-navy-950 font-semibold text-sm px-4 py-2 disabled:opacity-40">Settle</button>
                    <button disabled={busy === m.id} onClick={() => settle(m.id, 'POSTPONED')} className="rounded-lg border border-navy-700 text-white/70 text-xs px-3 py-2">Postponed</button>
                    <button disabled={busy === m.id} onClick={() => settle(m.id, 'CANCELLED')} className="rounded-lg border border-navy-700 text-white/70 text-xs px-3 py-2">Cancelled</button>
                  </div>
                  {upcoming && <p className="text-[11px] text-white/40 mt-2">Not started yet. If a result was entered early by mistake, use the Corrections tab.</p>}
                </div>
              )
            })}
          </div>
        </>
      )}

      {tab === 'corrections' && rows !== null && (
        <>
          <div className="relative mb-4">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-white/40" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search a team or league" className="w-full rounded-xl bg-navy-900 border border-navy-700 text-white pl-9 pr-3 py-2.5 text-sm" />
          </div>
          {corrections.length === 0 && <p className="text-white/50 text-sm rounded-xl bg-navy-900 border border-navy-700 p-4">No published matches found.</p>}
          <div className="space-y-3">
            {corrections.map((m) => {
              const open = editing === m.id
              const mp = picksOf[m.id] ?? []
              return (
                <div key={m.id} className="rounded-xl bg-navy-900 border border-navy-700 p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-[11px] text-white/40 font-mono uppercase">{m.league?.name} · {fmt(m.kickoff_at)} EAT</p>
                      <p className="text-white font-semibold mt-1">{m.home.name} <span className="text-white/40 font-normal">v</span> {m.away.name}</p>
                      <p className="text-sm text-white/60 mt-0.5">
                        {STATUS_LABEL[m.status] ?? m.status}{m.status === 'FINISHED' && m.home_score != null ? ` · ${m.home_score}-${m.away_score}` : m.status === 'LIVE' && m.home_score != null ? ` · ${m.home_score}-${m.away_score} (live)` : ''}
                      </p>
                    </div>
                    <button onClick={() => (open ? setEditing(null) : openEditor(m))} className="shrink-0 inline-flex items-center gap-1.5 rounded-lg border border-navy-700 text-white/80 text-xs px-3 py-2">
                      {open ? <><X className="w-3.5 h-3.5" /> Close</> : <><Pencil className="w-3.5 h-3.5" /> Edit result</>}
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-1.5 mt-3">
                    {mp.map((p, i) => (
                      <span key={i} className={`text-[11px] rounded-full border px-2.5 py-1 ${RESULT_STYLE[p.settlement_result] ?? RESULT_STYLE.PENDING}`}>{p.selection ?? p.market} · {p.settlement_result.toLowerCase()}</span>
                    ))}
                  </div>
                  {open && (
                    <div className="mt-4 pt-4 border-t border-navy-700 space-y-3">
                      <label className="block text-xs text-white/50">Result
                        <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })} className="mt-1 w-full rounded-lg bg-navy-950 border border-navy-700 text-white py-2.5 px-3 text-sm">
                          <option value="FINISHED">Finished (enter the final score)</option>
                          <option value="POSTPONED">Postponed (void the picks)</option>
                          <option value="CANCELLED">Cancelled (void the picks)</option>
                          <option value="SCHEDULED">Re-open: not played yet (picks back to pending)</option>
                        </select>
                      </label>
                      {form.status === 'FINISHED' && (
                        <div className="flex items-center gap-2">
                          <input inputMode="numeric" type="number" min={0} value={form.h} onChange={(e) => setForm({ ...form, h: e.target.value })} aria-label="Home score" className={input} />
                          <span className="text-white/40">-</span>
                          <input inputMode="numeric" type="number" min={0} value={form.a} onChange={(e) => setForm({ ...form, a: e.target.value })} aria-label="Away score" className={input} />
                          <span className="text-xs text-white/40 ml-1">{m.home.name} - {m.away.name}</span>
                        </div>
                      )}
                      <label className="block text-xs text-white/50">Reason (kept in the audit log)
                        <input value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} placeholder="e.g. wrong score typed" maxLength={200} className="mt-1 w-full rounded-lg bg-navy-950 border border-navy-700 text-white py-2.5 px-3 text-sm" />
                      </label>
                      <div className="flex items-center gap-3">
                        <button disabled={busy === m.id} onClick={() => saveCorrection(m)} className="rounded-lg bg-signal-green text-navy-950 font-semibold text-sm px-4 py-2 disabled:opacity-50">{busy === m.id ? 'Saving…' : 'Save correction'}</button>
                        <button onClick={() => setEditing(null)} className="text-xs text-white/50">Cancel</button>
                      </div>
                      {form.status === 'SCHEDULED' && <p className="text-[11px] text-white/40">If this match came from the automatic feed and has already kicked off, the next automatic check may settle it again from the verified score.</p>}
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        </>
      )}
    </div>
  )
}
