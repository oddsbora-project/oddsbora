import { useCallback, useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { Loader2, Search } from 'lucide-react'
import { bGhost, bGreen, callFn, inp } from './ui'

interface Row { id: string; canonical_name: string; crest_status: string; crest_url: string | null }
interface Cand { provider: string; id: number; name: string; crest: string | null; country: string | null }

/** Teams whose crest is missing or unverified: search the providers again, pick a candidate, or paste a crest address. */
export default function CrestFixer() {
  const [rows, setRows] = useState<Row[]>([])
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState<string | null>(null)
  const [cands, setCands] = useState<Record<string, Cand[]>>({})
  const [url, setUrl] = useState<Record<string, string>>({})
  const [msg, setMsg] = useState<string | null>(null)
  const load = useCallback(async () => {
    const { data } = await supabase.from('team_registry').select('id, canonical_name, crest_status, crest_url').neq('crest_status', 'verified').order('canonical_name').limit(60)
    setRows((data as Row[]) ?? [])
  }, [])
  useEffect(() => { load() }, [load])
  if (rows.length === 0) return null

  async function find(r: Row) {
    setBusy(r.id); setMsg(null)
    try {
      const x = await callFn<{ status: string; candidates: Cand[]; notes?: string[] }>('fixture-sources', { action: 'resolve_team', name: r.canonical_name })
      if (x.status === 'resolved') { setMsg(`${r.canonical_name}: crest found.`); await load() }
      else { setCands((c) => ({ ...c, [r.id]: x.candidates })); setMsg(x.candidates.length ? null : `${r.canonical_name}: nothing found. ${(x.notes ?? []).join(' ')}`) }
    } catch (e) { setMsg((e as Error).message) }
    setBusy(null)
  }
  async function choose(r: Row, c: Cand) {
    setBusy(r.id)
    try { await callFn('fixture-sources', { action: 'confirm_team', name: r.canonical_name, candidate: c }); await load() } catch (e) { setMsg((e as Error).message) }
    setBusy(null)
  }
  async function save(r: Row) {
    setBusy(r.id); setMsg(null)
    try { await callFn('fixture-sources', { action: 'set_crest', registry_id: r.id, url: url[r.id] }); await load() } catch (e) { setMsg((e as Error).message) }
    setBusy(null)
  }

  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
      <button type="button" onClick={() => setOpen((o) => !o)} className="text-xs font-semibold text-slate-700">{rows.length} team{rows.length === 1 ? '' : 's'} without a verified crest {open ? '▲' : '▼'}</button>
      {open && (
        <div className="mt-2 space-y-2">
          {msg && <p className="text-xs text-slate-600">{msg}</p>}
          {rows.map((r) => (
            <div key={r.id} className="rounded-lg bg-white p-2 text-xs shadow-sm">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-semibold text-slate-800">{r.canonical_name}</span><span className="text-slate-400">{r.crest_status}</span>
                <button type="button" disabled={busy === r.id} onClick={() => find(r)} className={`${bGhost} ml-auto`}>{busy === r.id ? <Loader2 size={11} className="animate-spin" /> : <Search size={11} />} Find</button>
              </div>
              {(cands[r.id] ?? []).map((c) => (
                <button type="button" key={c.provider + c.id} onClick={() => choose(r, c)} className="mt-1 flex w-full items-center gap-2 rounded-md bg-slate-50 px-2 py-1 text-left hover:bg-slate-100">
                  {c.crest && <img src={c.crest} alt="" className="h-5 w-5 object-contain" />}<span className="font-medium">{c.name}</span><span className="text-slate-400">{c.country ?? ''} · {c.provider}</span>
                </button>
              ))}
              <div className="mt-1.5 flex gap-1.5"><input value={url[r.id] ?? ''} onChange={(e) => setUrl((u) => ({ ...u, [r.id]: e.target.value }))} placeholder="Or paste a crest image address (https://…)" className={inp} />
                <button type="button" disabled={busy === r.id || !/^https:\/\//.test(url[r.id] ?? '')} onClick={() => save(r)} className={bGreen}>Save</button></div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
