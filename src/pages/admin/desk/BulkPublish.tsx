import { useMemo, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { CalendarClock, Loader2, Send } from 'lucide-react'
import { Capacity, bGreen, dayKey, dayLabel, fmtTime, hd, inp, panel } from './ui'

export interface ApprovedRep {
  id: string; featured_selection: string | null
  match: { kickoff_at: string; home: { name: string }; away: { name: string }; league: { name: string } | null }
}
interface Result { report: string; ok: boolean; error?: string }

/** Publish or schedule several approved analyses in one go, across several match dates. Each item is checked by the database. */
export default function BulkPublish({ reps, capacity, onDone }: { reps: ApprovedRep[]; capacity: Capacity[] | null; onDone: () => void }) {
  const [sel, setSel] = useState<Set<string>>(new Set())
  const [level, setLevel] = useState<'rada' | 'shika' | 'mzito'>('shika')
  const [when, setWhen] = useState('')
  const [busy, setBusy] = useState(false)
  const [res, setRes] = useState<{ ok: number; failed: number; results: Result[] } | null>(null)
  const [err, setErr] = useState<string | null>(null)

  const sorted = useMemo(() => [...reps].sort((a, b) => a.match.kickoff_at.localeCompare(b.match.kickoff_at)), [reps])
  const chosenByDay = useMemo(() => {
    const m: Record<string, number> = {}
    sorted.filter((r) => sel.has(r.id)).forEach((r) => { const k = dayKey(r.match.kickoff_at); m[k] = (m[k] ?? 0) + 1 })
    return m
  }, [sorted, sel])
  const over = Object.entries(chosenByDay).filter(([k, n]) => { const c = capacity?.find((x) => x.day === k); return c ? n > c.remaining : false })

  if (reps.length === 0) return null
  const toggle = (id: string) => setSel((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n })

  async function go() {
    setBusy(true); setErr(null); setRes(null)
    const publishAt = when ? new Date(when + ':00+03:00').toISOString() : ''
    const { data, error } = await supabase.rpc('admin_bulk_publish', { p_items: sorted.filter((r) => sel.has(r.id)).map((r) => ({ report: r.id, plan_level: level, publish_at: publishAt })) })
    setBusy(false)
    if (error) { setErr(error.message); return }
    setRes(data as { ok: number; failed: number; results: Result[] })
    setSel(new Set()); onDone()
  }

  return (
    <section className={panel}>
      <div className="mb-2 flex items-center gap-2"><CalendarClock size={14} className="text-slate-400" /><p className={hd}>Publish or schedule in bulk ({reps.length} approved)</p></div>
      <div className="space-y-1.5">
        {sorted.map((r) => (
          <label key={r.id} className="flex cursor-pointer items-center gap-2 rounded-lg border border-slate-100 px-2.5 py-1.5 text-sm hover:bg-slate-50">
            <input type="checkbox" checked={sel.has(r.id)} onChange={() => toggle(r.id)} className="h-4 w-4 accent-emerald-600" />
            <span className="font-medium text-slate-800">{r.match.home.name} v {r.match.away.name}</span>
            <span className="ml-auto text-[11px] text-slate-400">{dayLabel(dayKey(r.match.kickoff_at))} · {fmtTime(r.match.kickoff_at)}</span>
          </label>
        ))}
      </div>
      <div className="mt-3 flex flex-wrap items-end gap-2">
        <div><label className="text-[11px] font-semibold text-slate-500">Package</label>
          <select value={level} onChange={(e) => setLevel(e.target.value as 'rada' | 'shika' | 'mzito')} className={`${inp} !w-auto`}>
            <option value="rada">RADA (free)</option><option value="shika">SHIKA</option><option value="mzito">MZITO</option>
          </select></div>
        <div><label className="text-[11px] font-semibold text-slate-500">Go live at (Nairobi, blank = now)</label>
          <input type="datetime-local" value={when} onChange={(e) => setWhen(e.target.value)} className={`${inp} !w-auto`} /></div>
        <button disabled={busy || sel.size === 0} onClick={go} className={bGreen}>{busy ? <Loader2 size={13} className="animate-spin" /> : <Send size={13} />} {when ? 'Schedule' : 'Publish'} {sel.size || ''}</button>
      </div>
      {over.length > 0 && <p className="mt-2 rounded-lg bg-amber-50 px-2.5 py-1.5 text-xs text-amber-800">More selected than fits on {over.map(([k, n]) => `${dayLabel(k)} (${n} chosen, ${capacity?.find((x) => x.day === k)?.remaining} left)`).join(', ')}. The extra ones will be refused.</p>}
      {err && <p className="mt-2 text-xs text-red-600">{err}</p>}
      {res && (
        <div className="mt-3 rounded-xl bg-slate-50 p-3 text-xs">
          <p className="font-semibold text-slate-800">{res.ok} done{res.failed ? `, ${res.failed} refused` : ''}</p>
          {res.results.filter((x) => !x.ok).map((x) => { const r = reps.find((y) => y.id === x.report); return <p key={x.report} className="mt-1 text-red-700">{r ? `${r.match.home.name} v ${r.match.away.name}: ` : ''}{x.error}</p> })}
        </div>
      )}
    </section>
  )
}
