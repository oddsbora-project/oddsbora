import { supabase } from '@/lib/supabase'

export const inp = 'w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 transition focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20'
export const panel = 'rounded-2xl border border-slate-200 bg-white p-4 shadow-sm md:p-5'
const b = 'inline-flex items-center justify-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition active:scale-95 disabled:opacity-50'
export const bGhost = `${b} border border-slate-200 bg-white text-slate-700 hover:bg-slate-50`
export const bGreen = `${b} bg-emerald-600 text-[#fff] hover:bg-emerald-700`
export const bDark = `${b} bg-slate-900 text-[#fff] hover:bg-slate-800`
export const hd = 'text-[11px] font-bold uppercase tracking-[0.14em] text-slate-500'

export const MARKET_NAME: Record<string, string> = {
  MATCH_WINNER: 'Match result (1X2)', DOUBLE_CHANCE: 'Double chance', BTTS: 'Both teams to score', OVER_UNDER_1_5: 'Over / under 1.5 goals', OVER_UNDER_2_5: 'Over / under 2.5 goals', DRAW_NO_BET: 'Draw no bet',
}

const tz = 'Africa/Nairobi'
export const dayKey = (iso: string) => new Date(iso).toLocaleDateString('en-CA', { timeZone: tz })
export const dayLabel = (key: string) => new Date(key + 'T12:00:00+03:00').toLocaleDateString('en-KE', { timeZone: tz, weekday: 'short', day: 'numeric', month: 'short' })
export const fmtTime = (iso: string) => new Date(iso).toLocaleString('en-KE', { timeZone: tz, day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hour12: false })

/** Calls an Edge Function and turns its JSON error into a readable message. */
export async function callFn<T = Record<string, unknown>>(name: string, body: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.functions.invoke(name, { body })
  if (error) {
    let detail = error.message
    try { const bd = await (error as unknown as { context: Response }).context.json(); if (bd?.error) detail = bd.error } catch { /* keep default */ }
    throw new Error(detail)
  }
  return data as T
}

export interface Capacity { day: string; used: number; cap: number; remaining: number; public_used: number; public_cap: number; scheduled: number }
