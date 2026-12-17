import type { ReactNode } from 'react'
export const card = 'rounded-xl border border-slate-200 bg-white p-4'
export const inp = 'w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 outline-none focus:border-emerald-500'
export const btn = 'inline-flex items-center justify-center gap-1.5 rounded-lg px-4 py-2 text-sm font-bold transition disabled:opacity-50'
export const btnPrimary = `${btn} bg-emerald-600 text-white hover:bg-emerald-700`
export const btnGhost = `${btn} border border-slate-200 bg-white text-slate-700 hover:bg-slate-50`
export const btnDanger = `${btn} border border-red-200 bg-white text-red-600 hover:bg-red-50`
export const Field = ({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) => (
  <label className="block text-xs font-semibold text-slate-600">{label}<div className="mt-1">{children}</div>{hint && <span className="mt-1 block text-[11px] font-normal text-slate-400">{hint}</span>}</label>
)
export const Stat = ({ label, value, tone = '' }: { label: string; value: ReactNode; tone?: string }) => (
  <div className={card}><p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">{label}</p><p className={`mt-1 text-2xl font-extrabold text-slate-800 ${tone}`}>{value}</p></div>
)
export const Notice = ({ kind = 'info', children }: { kind?: 'info' | 'warn' | 'error' | 'ok'; children: ReactNode }) => {
  const c = { info: 'bg-slate-50 text-slate-700', warn: 'bg-amber-50 text-amber-800', error: 'bg-red-50 text-red-700', ok: 'bg-emerald-50 text-emerald-700' }[kind]
  return <p className={`rounded-lg px-3 py-2 text-xs ${c}`}>{children}</p>
}
/** Converts a datetime-local value (interpreted as Nairobi time) to ISO. */
export const eatToIso = (v: string) => new Date(v + ':00+03:00').toISOString()
