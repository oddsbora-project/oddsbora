import { useCallback, useEffect, useMemo, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { Search, Loader2, Crown, History } from 'lucide-react'

interface Row {
  user_id: string; email: string; full_name: string | null
  tier: 'BORA_OPEN' | 'BORA_EDGE'; membership_id: string | null
  status: 'active' | 'suspended' | 'revoked' | null
  starts_at: string | null; expires_at: string | null
}
interface Ev { id: string; event: string; created_at: string; metadata: Record<string, unknown> | null }

const fmt = (iso: string) => new Date(iso).toLocaleString('en-KE', { timeZone: 'Africa/Nairobi', day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })
const inp = 'rounded-lg bg-navy-950 border border-navy-700 px-3 py-1.5 text-sm text-white placeholder:text-white/30 focus:outline-none focus:border-signal-green'
const btn = 'inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-semibold disabled:opacity-50'

export default function Members() {
  const [rows, setRows] = useState<Row[]>([])
  const [q, setQ] = useState('')
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState<string | null>(null)
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const [open, setOpen] = useState<string | null>(null)
  const [events, setEvents] = useState<Ev[]>([])
  const [days, setDays] = useState<Record<string, string>>({})

  const load = useCallback(async () => {
    const { data, error } = await supabase.rpc('admin_membership_overview')
    if (error) setMsg({ ok: false, text: error.message }); else setRows((data as Row[]) ?? [])
    setLoading(false)
  }, [])
  useEffect(() => { load() }, [load])

  const shown = useMemo(() => {
    const s = q.trim().toLowerCase()
    return rows.filter((r) => !s || r.email.toLowerCase().includes(s) || (r.full_name ?? '').toLowerCase().includes(s))
  }, [rows, q])

  async function act(key: string, fn: string, args: Record<string, unknown>, okText: string) {
    setBusy(key); setMsg(null)
    const { error } = await supabase.rpc(fn, args)
    setBusy(null)
    if (error) setMsg({ ok: false, text: error.message }); else { setMsg({ ok: true, text: okText }); load() }
  }

  async function toggleHistory(userId: string) {
    if (open === userId) { setOpen(null); return }
    setOpen(userId); setEvents([])
    const { data } = await supabase.from('membership_events').select('id, event, created_at, metadata').eq('user_id', userId).order('created_at', { ascending: false }).limit(15)
    setEvents((data as Ev[]) ?? [])
  }

  const dayVal = (id: string) => Number(days[id]) || 7

  return (
    <div className="max-w-4xl mx-auto text-white space-y-5">
      <div>
        <h1 className="text-xl font-bold">Memberships</h1>
        <p className="text-sm text-white/50 mt-1">Grant, extend, suspend or revoke paid access (treated as MZITO). Expired access returns to the free RADA plan on its own. Paid customers appear on the Subscriptions page. Every change is logged.</p>
      </div>

      <div className="relative">
        <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-white/30" />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Filter by email or name" className={`${inp} w-full pl-9`} />
      </div>

      {msg && <div className={`rounded-lg px-3 py-2 text-sm ${msg.ok ? 'bg-signal-green/10 text-signal-green' : 'bg-red-500/10 text-red-300'}`}>{msg.text}</div>}

      {loading ? <Loader2 className="animate-spin text-white/40" /> : (
        <div className="space-y-2">
          {shown.map((r) => {
            const isEdge = r.tier === 'BORA_EDGE'
            const d = dayVal(r.user_id)
            return (
              <div key={r.user_id} className="rounded-xl border border-navy-700 bg-navy-900 p-4">
                <div className="flex flex-wrap items-center gap-3">
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold text-sm truncate">{r.full_name || 'No name'}</p>
                    <p className="text-xs text-white/50 truncate">{r.email}</p>
                  </div>
                  <span className={`inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-full ${isEdge ? 'bg-signal-green/15 text-signal-green' : 'bg-white/10 text-white/60'}`}>
                    {isEdge && <Crown size={12} />} {isEdge ? 'PAID ACCESS' : 'RADA (free)'}
                  </span>
                </div>

                {r.membership_id && (
                  <p className="text-xs text-white/50 mt-2">
                    Latest paid membership: <span className={r.status === 'active' ? 'text-white/80' : 'text-signal-yellow'}>{r.status}</span>
                    {r.expires_at && <> · {isEdge ? 'expires' : 'expired'} {fmt(r.expires_at)}</>}
                  </p>
                )}

                <div className="flex flex-wrap items-center gap-2 mt-3">
                  <input value={days[r.user_id] ?? ''} onChange={(e) => setDays((s) => ({ ...s, [r.user_id]: e.target.value.replace(/\D/g, '') }))} inputMode="numeric" placeholder="7" className={`${inp} w-16 text-center`} />
                  <span className="text-xs text-white/40">days</span>
                  <button disabled={!!busy} onClick={() => act('g' + r.user_id, 'admin_grant_membership', { p_user: r.user_id, p_tier: 'BORA_EDGE', p_days: d, p_starts: null, p_note: null }, `Granted ${d} days of paid access.`)} className={`${btn} bg-signal-green text-navy-950`}>
                    {busy === 'g' + r.user_id && <Loader2 size={12} className="animate-spin" />} Grant
                  </button>
                  {r.membership_id && (
                    <>
                      <button disabled={!!busy} onClick={() => act('e' + r.user_id, 'admin_extend_membership', { p_membership: r.membership_id, p_days: d }, `Extended by ${d} days.`)} className={`${btn} bg-white/10`}>Extend</button>
                      {r.status === 'active' && (
                        <button disabled={!!busy} onClick={() => act('s' + r.user_id, 'admin_set_membership_status', { p_membership: r.membership_id, p_status: 'suspended', p_note: null }, 'Suspended.')} className={`${btn} bg-signal-yellow/15 text-signal-yellow`}>Suspend</button>
                      )}
                      {r.status === 'suspended' && (
                        <button disabled={!!busy} onClick={() => act('a' + r.user_id, 'admin_set_membership_status', { p_membership: r.membership_id, p_status: 'active', p_note: null }, 'Reinstated.')} className={`${btn} bg-white/10`}>Reinstate</button>
                      )}
                      {r.status !== 'revoked' && (
                        <button disabled={!!busy} onClick={() => { if (window.confirm(`Revoke paid access for ${r.email}?`)) act('r' + r.user_id, 'admin_set_membership_status', { p_membership: r.membership_id, p_status: 'revoked', p_note: null }, 'Revoked.') }} className={`${btn} bg-red-500/15 text-red-300`}>Revoke</button>
                      )}
                    </>
                  )}
                  <button onClick={() => toggleHistory(r.user_id)} className={`${btn} ml-auto bg-navy-950 border border-navy-700`}><History size={12} /> History</button>
                </div>

                {open === r.user_id && (
                  <div className="mt-3 border-t border-navy-700 pt-3 space-y-1">
                    {events.length === 0 && <p className="text-xs text-white/40">No membership history.</p>}
                    {events.map((e) => (
                      <p key={e.id} className="text-xs text-white/60"><span className="text-white/90 font-semibold">{e.event}</span> · {fmt(e.created_at)}{typeof e.metadata?.days === 'number' ? ` · ${e.metadata.days} days` : ''}</p>
                    ))}
                  </div>
                )}
              </div>
            )
          })}
          {shown.length === 0 && <p className="text-sm text-white/40">No users match.</p>}
        </div>
      )}
    </div>
  )
}
