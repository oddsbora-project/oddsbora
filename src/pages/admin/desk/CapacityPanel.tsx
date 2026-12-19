import { useCallback, useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { CalendarDays } from 'lucide-react'
import { Capacity, dayLabel, hd, panel } from './ui'

export function useCapacity(tick: number) {
  const [rows, setRows] = useState<Capacity[] | null>(null)
  const [err, setErr] = useState<string | null>(null)
  const load = useCallback(async () => {
    const { data, error } = await supabase.rpc('publish_capacity', { p_from: null, p_days: 7 })
    if (error) setErr(error.message); else { setRows((data as Capacity[]) ?? []); setErr(null) }
  }, [])
  useEffect(() => { load() }, [load, tick])
  return { rows, err, reload: load }
}

/** Remaining publishing capacity for each match date. Published and scheduled analyses count together. The database enforces the limit. */
export default function CapacityPanel({ rows, err }: { rows: Capacity[] | null; err: string | null }) {
  return (
    <section className={panel}>
      <div className="mb-3 flex items-center gap-2"><CalendarDays size={14} className="text-slate-400" /><p className={hd}>Publishing capacity by match date</p></div>
      {err && <p className="text-xs text-red-600">{err}</p>}
      {!rows && !err && <p className="text-xs text-slate-400">Loading…</p>}
      {rows && (
        <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
          {rows.map((r) => {
            const full = r.remaining === 0
            return (
              <div key={r.day} className={`min-w-[118px] shrink-0 rounded-xl border px-3 py-2 ${full ? 'border-red-200 bg-red-50' : 'border-slate-200 bg-slate-50'}`}>
                <p className="text-[11px] font-semibold text-slate-500">{dayLabel(r.day)}</p>
                <p className="font-display text-lg font-bold tabular-nums text-slate-900">{r.used}<span className="text-sm font-semibold text-slate-400">/{r.cap}</span></p>
                <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-slate-200"><div className={`h-full rounded-full ${full ? 'bg-red-500' : 'bg-emerald-500'}`} style={{ width: `${Math.min(100, (r.used / Math.max(1, r.cap)) * 100)}%` }} /></div>
                <p className="mt-1 text-[10px] text-slate-500">{full ? 'Full' : `${r.remaining} left`}{r.scheduled ? ` · ${r.scheduled} scheduled` : ''}</p>
              </div>
            )
          })}
        </div>
      )}
      <p className="mt-2 text-[11px] text-slate-400">Counted by kickoff date (Nairobi time). Published and scheduled analyses share the same limit; taking one off the site frees its place.</p>
    </section>
  )
}
