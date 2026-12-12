import { useCallback, useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { Search, ShieldCheck, ShieldOff, Crown, Loader2 } from 'lucide-react'

interface Row { id: string; email: string; full_name: string | null; role: 'user' | 'admin'; is_super_admin: boolean; created_at: string }

export default function Team() {
  const [rows, setRows] = useState<Row[]>([])
  const [q, setQ] = useState('')
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState<string | null>(null)
  const [err, setErr] = useState<string | null>(null)
  const [denied, setDenied] = useState(false)

  const load = useCallback(async (search: string) => {
    setLoading(true)
    const { data, error } = await supabase.rpc('super_list_users', { p_search: search || null })
    if (error) { if (error.message.toLowerCase().includes('super admin')) setDenied(true); else setErr(error.message) }
    else setRows((data as Row[]) ?? [])
    setLoading(false)
  }, [])

  useEffect(() => { load('') }, [load])

  async function toggle(r: Row) {
    const make = r.role !== 'admin'
    if (!window.confirm(make ? `Make ${r.email} an admin?` : `Remove admin access from ${r.email}?`)) return
    setBusy(r.id); setErr(null)
    const { error } = await supabase.rpc('super_set_admin', { p_user: r.id, p_make_admin: make })
    setBusy(null)
    if (error) setErr(error.message); else load(q)
  }

  if (denied) return <p className="text-sm text-white/60">Only the super admin can manage the admin team.</p>

  const admins = rows.filter((r) => r.role === 'admin')
  return (
    <div className="max-w-3xl mx-auto text-white space-y-5">
      <div>
        <h1 className="text-xl font-bold">Admin team</h1>
        <p className="text-sm text-white/50 mt-1">Appoint or remove admins. Admins can run the Analysis Desk, manage memberships and view audit logs. Only you can change this list.</p>
      </div>

      <form onSubmit={(e) => { e.preventDefault(); load(q) }} className="flex gap-2">
        <div className="relative flex-1">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-white/30" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by email or name" className="w-full rounded-lg bg-navy-900 border border-navy-700 pl-9 pr-3 py-2 text-sm placeholder:text-white/30 focus:outline-none focus:border-signal-green" />
        </div>
        <button className="rounded-lg bg-signal-green text-navy-950 text-sm font-semibold px-4">Search</button>
      </form>

      {err && <div className="rounded-lg bg-red-500/10 text-red-300 text-sm px-3 py-2">{err}</div>}

      <p className="text-xs font-mono uppercase tracking-wide text-white/50">{admins.length} admin{admins.length === 1 ? '' : 's'} in this list</p>
      {loading ? <Loader2 className="animate-spin text-white/40" /> : (
        <div className="space-y-2">
          {rows.map((r) => (
            <div key={r.id} className="flex items-center gap-3 rounded-xl border border-navy-700 bg-navy-900 px-4 py-3">
              <div className="min-w-0 flex-1">
                <p className="font-semibold text-sm truncate">{r.full_name || 'No name'}</p>
                <p className="text-xs text-white/50 truncate">{r.email}</p>
              </div>
              {r.is_super_admin ? (
                <span className="inline-flex items-center gap-1 text-xs font-semibold bg-signal-yellow/15 text-signal-yellow px-2.5 py-1 rounded-full"><Crown size={12} /> Super admin</span>
              ) : r.role === 'admin' ? (
                <>
                  <span className="text-xs bg-signal-green/15 text-signal-green px-2.5 py-1 rounded-full">Admin</span>
                  <button disabled={busy === r.id} onClick={() => toggle(r)} className="inline-flex items-center gap-1 text-xs font-semibold bg-red-500/15 text-red-300 px-3 py-1.5 rounded-lg disabled:opacity-50"><ShieldOff size={13} /> Revoke</button>
                </>
              ) : (
                <button disabled={busy === r.id} onClick={() => toggle(r)} className="inline-flex items-center gap-1 text-xs font-semibold bg-white/10 px-3 py-1.5 rounded-lg disabled:opacity-50"><ShieldCheck size={13} /> Make admin</button>
              )}
            </div>
          ))}
          {rows.length === 0 && <p className="text-sm text-white/40">No users found.</p>}
        </div>
      )}
    </div>
  )
}
