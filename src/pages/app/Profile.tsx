import { useCallback, useEffect, useRef, useState, FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { Camera, Check, Copy, Crown, Gift, Lock, LogOut, Share2, ShieldCheck, Sparkles, Trash2, Users, TrendingUp, Radio, Wallet, ArrowRight } from 'lucide-react'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/lib/auth-context'
import { useRole } from '@/lib/useRole'
import { useLiveTick, useOnlineCount } from '@/lib/live'

interface Account {
  id: string; email: string | null; full_name: string | null; nickname: string | null; phone: string | null; avatar_url: string | null
  account_number: string; referral_code: string; role: string; is_super_admin: boolean; joined: string; tier: 'BORA_OPEN' | 'BORA_EDGE'
  membership: { starts_at: string; expires_at: string; days_left: number; total_days: number; edge_matches: number } | null
  history: { tier: string; status: string; starts_at: string; expires_at: string; source: string }[]
  referrals: number
}
interface Offer { id: string; title: string; body: string | null; code: string | null; ends_at: string | null }
interface Stats {
  users_total: number; users_24h: number; users_7d: number; users_30d: number; admins: number; edge_active: number; edge_ever: number
  paid_passes: number; granted_passes: number; expiring_3d: number; referrals: number; published_today: number
  signups: { day: string; n: number }[]; recent_users: { account_number: string; name: string | null; created_at: string }[]
}

const PRICE = 59
const dt = (iso: string) => new Date(iso).toLocaleDateString('en-KE', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Africa/Nairobi' })
const card = 'rounded-2xl border border-black/10 bg-white p-4 shadow-sm'
const input = 'w-full rounded-xl border border-black/10 bg-white px-3 py-2.5 text-sm text-navy-950 outline-none transition focus:border-signal-green focus:ring-2 focus:ring-signal-green/20'
const locked = 'w-full rounded-xl border border-black/5 bg-slate-50 px-3 py-2.5 text-sm text-slate-500 flex items-center justify-between gap-2'

async function squareImage(file: File, size = 320): Promise<Blob> {
  const bmp = await createImageBitmap(file)
  const s = Math.min(bmp.width, bmp.height)
  const c = document.createElement('canvas'); c.width = size; c.height = size
  c.getContext('2d')!.drawImage(bmp, (bmp.width - s) / 2, (bmp.height - s) / 2, s, s, 0, 0, size, size)
  return await new Promise((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error('Could not process the image'))), 'image/jpeg', 0.85))
}

function Avatar({ a, size = 84 }: { a: Account; size?: number }) {
  const label = (a.nickname || a.full_name || '?').trim()[0]?.toUpperCase() ?? '?'
  return a.avatar_url
    ? <img src={a.avatar_url} alt="" width={size} height={size} className="rounded-full object-cover ring-4 ring-white/20" style={{ width: size, height: size }} />
    : <span className="flex items-center justify-center rounded-full bg-gradient-to-br from-signal-green to-sky-500 font-display font-bold text-navy-950 ring-4 ring-white/20" style={{ width: size, height: size, fontSize: size * 0.4 }}>{label}</span>
}

function Copyable({ text, label }: { text: string; label: string }) {
  const [done, setDone] = useState(false)
  return (
    <button type="button" aria-label={label} onClick={async () => { try { await navigator.clipboard.writeText(text); setDone(true); setTimeout(() => setDone(false), 1500) } catch { /* clipboard unavailable */ } }}
      className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-white/10 text-white/80 transition hover:bg-white/20">
      {done ? <Check size={14} className="text-signal-green" /> : <Copy size={14} />}
    </button>
  )
}

function AdminPulse({ isSuper }: { isSuper: boolean }) {
  const [s, setS] = useState<Stats | null>(null)
  const [err, setErr] = useState(false)
  const online = useOnlineCount()
  const tick = useLiveTick(['memberships'])
  useEffect(() => {
    let on = true
    const load = () => supabase.rpc('admin_account_stats').then(({ data, error }) => { if (!on) return; if (error) setErr(true); else { setErr(false); setS(data as Stats) } })
    load(); const id = setInterval(load, 30_000)
    return () => { on = false; clearInterval(id) }
  }, [tick])
  const max = Math.max(1, ...(s?.signups.map((x) => x.n) ?? [1]))
  const revenue = (s?.paid_passes ?? 0) * PRICE
  const tiles = s ? [
    { i: <Users size={14} />, l: 'Total users', v: String(s.users_total), n: `+${s.users_24h} today · +${s.users_7d} this week` },
    { i: <Crown size={14} />, l: 'BORA EDGE active', v: String(s.edge_active), n: `${s.expiring_3d} expiring in 3 days` },
    { i: <Wallet size={14} />, l: 'Revenue', v: `KSh ${revenue.toLocaleString('en-KE')}`, n: s.paid_passes ? `${s.paid_passes} paid ${s.paid_passes === 1 ? 'pass' : 'passes'}` : 'Payments are not live yet' },
    { i: <Gift size={14} />, l: 'Referrals', v: String(s.referrals), n: `${s.granted_passes} passes granted by admins` },
  ] : []
  return (
    <section className="rounded-3xl bg-navy-950 p-4 text-white shadow-lg">
      <div className="flex items-center justify-between gap-2">
        <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.16em] text-signal-green"><ShieldCheck size={14} /> Platform pulse</p>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-2.5 py-1 text-xs font-semibold"><span className="relative flex h-2 w-2"><span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-signal-green opacity-60" /><span className="relative inline-flex h-2 w-2 rounded-full bg-signal-green" /></span><Radio size={12} /> {online} online now</span>
      </div>
      {err && <p className="mt-3 rounded-xl bg-red-500/15 p-3 text-sm text-red-200">Couldn't load the platform figures.</p>}
      {!s && !err && <div className="mt-3 h-28 animate-pulse rounded-2xl bg-white/5" />}
      {s && (
        <>
          <div className="mt-3 grid grid-cols-2 gap-2">
            {tiles.map((t) => (
              <div key={t.l} className="rounded-2xl border border-white/10 bg-white/5 p-3">
                <p className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wide text-white/50">{t.i}{t.l}</p>
                <p className="mt-1 font-display text-xl font-bold">{t.v}</p>
                <p className="mt-0.5 text-[11px] text-white/50">{t.n}</p>
              </div>
            ))}
          </div>
          <div className="mt-3 rounded-2xl border border-white/10 bg-white/5 p-3">
            <p className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wide text-white/50"><TrendingUp size={13} /> New sign-ups, last 14 days</p>
            <div className="mt-2 flex h-16 items-end gap-1">
              {s.signups.map((x) => <div key={x.day} title={`${x.day}: ${x.n}`} className="flex-1 rounded-t bg-signal-green/80" style={{ height: `${Math.max(6, (x.n / max) * 100)}%`, opacity: x.n ? 1 : 0.25 }} />)}
            </div>
            <p className="mt-1.5 text-[11px] text-white/50">{s.users_30d} joined in the last 30 days · {s.published_today} analyses on the site today</p>
          </div>
          {s.recent_users.length > 0 && (
            <div className="mt-3 rounded-2xl border border-white/10 bg-white/5 p-3">
              <p className="text-[10px] font-semibold uppercase tracking-wide text-white/50">Newest members</p>
              <ul className="mt-1.5 divide-y divide-white/5 text-sm">
                {s.recent_users.map((u) => <li key={u.account_number} className="flex items-center justify-between gap-2 py-1.5"><span className="truncate">{u.name ?? 'Member'}</span><span className="shrink-0 font-mono text-[11px] text-white/40">{u.account_number}</span></li>)}
              </ul>
            </div>
          )}
        </>
      )}
      <div className="mt-3 flex flex-wrap gap-2">
        <Link to="/admin" className="inline-flex items-center gap-1.5 rounded-xl bg-signal-green px-3.5 py-2 text-sm font-semibold text-navy-950">Admin dashboard <ArrowRight size={14} /></Link>
        <Link to="/admin/members" className="inline-flex items-center rounded-xl bg-white/10 px-3.5 py-2 text-sm font-semibold text-white">Members</Link>
        {isSuper && <Link to="/admin/team" className="inline-flex items-center rounded-xl bg-white/10 px-3.5 py-2 text-sm font-semibold text-white">Admin team</Link>}
      </div>
    </section>
  )
}

export default function Profile() {
  const { user, signOut } = useAuth()
  const { isAdmin, isSuper } = useRole()
  const [a, setA] = useState<Account | null>(null)
  const [offers, setOffers] = useState<Offer[]>([])
  const [nick, setNick] = useState('')
  const [phone, setPhone] = useState('')
  const [saving, setSaving] = useState(false)
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null)
  const [up, setUp] = useState(false)
  const file = useRef<HTMLInputElement>(null)
  const tick = useLiveTick(['memberships'])

  const load = useCallback(async () => {
    const { data } = await supabase.rpc('my_account')
    if (data) { const x = data as Account; setA(x); setNick((p) => p || x.nickname || ''); setPhone((p) => p || x.phone || '') }
  }, [])
  useEffect(() => { if (user) load() }, [user, load, tick])
  useEffect(() => {
    supabase.from('site_offers').select('id, title, body, code, ends_at').order('created_at', { ascending: false }).limit(5).then(({ data }) => setOffers((data as Offer[]) ?? []))
  }, [])
  // a referral link (?ref=CODE) is remembered when someone lands, and applied once they have an account
  useEffect(() => {
    if (!user) return
    let code: string | null = null
    try { code = localStorage.getItem('oddsbora-ref') } catch { /* storage unavailable */ }
    if (!code) return
    supabase.rpc('apply_referral', { p_code: code }).then(() => { try { localStorage.removeItem('oddsbora-ref') } catch { /* storage unavailable */ } })
  }, [user])

  function normPhone(v: string): string | null {
    const t = v.replace(/[\s()-]/g, '')
    if (!t) return null
    const p = t.startsWith('0') ? '+254' + t.slice(1) : t.startsWith('254') ? '+' + t : t
    return /^\+?[0-9]{9,15}$/.test(p) ? p : 'invalid'
  }

  async function save(e: FormEvent) {
    e.preventDefault(); if (!user) return
    const n = nick.trim(); if (n && (n.length < 2 || n.length > 24)) { setMsg({ ok: false, t: 'A nickname is 2 to 24 characters.' }); return }
    const p = normPhone(phone); if (p === 'invalid') { setMsg({ ok: false, t: 'Enter a valid phone number, e.g. 0712 345 678.' }); return }
    setSaving(true); setMsg(null)
    const { error } = await supabase.from('profiles').update({ nickname: n || null, phone: p }).eq('id', user.id)
    setSaving(false)
    if (error) setMsg({ ok: false, t: error.message }); else { setMsg({ ok: true, t: 'Profile saved.' }); setPhone(p ?? ''); load() }
  }

  async function pickAvatar(f: File | undefined) {
    if (!f || !user) return
    if (!/^image\/(jpeg|png|webp)$/.test(f.type)) { setMsg({ ok: false, t: 'Choose a JPG, PNG or WebP image.' }); return }
    setUp(true); setMsg(null)
    try {
      const blob = await squareImage(f)
      const path = `${user.id}/avatar.jpg`
      const u = await supabase.storage.from('avatars').upload(path, blob, { upsert: true, contentType: 'image/jpeg', cacheControl: '3600' })
      if (u.error) throw u.error
      const url = supabase.storage.from('avatars').getPublicUrl(path).data.publicUrl + '?v=' + Date.now()
      const r = await supabase.from('profiles').update({ avatar_url: url }).eq('id', user.id)
      if (r.error) throw r.error
      setMsg({ ok: true, t: 'Profile picture updated.' }); load()
    } catch (e) { setMsg({ ok: false, t: (e as Error).message || 'Upload failed' }) }
    setUp(false); if (file.current) file.current.value = ''
  }

  if (!a) return <div className="mx-auto max-w-md space-y-3 px-4 py-6"><div className="h-40 animate-pulse rounded-3xl bg-black/5" /><div className="h-56 animate-pulse rounded-2xl bg-black/5" /></div>

  const link = `https://oddsbora.co.ke/register?ref=${a.referral_code}`
  const shareText = `Join me on OddsBora for researched football analysis. ${link}`
  const m = a.membership
  const pct = m ? Math.max(0, Math.min(100, (m.days_left / m.total_days) * 100)) : 0

  return (
    <div className="mx-auto max-w-md space-y-4 px-4 py-6">
      {/* identity */}
      <section className="relative overflow-hidden rounded-3xl bg-navy-950 p-5 text-white shadow-lg">
        <div className="pointer-events-none absolute -right-10 -top-12 h-40 w-40 rounded-full bg-signal-green/25 blur-[50px]" />
        <div className="relative flex items-center gap-4">
          <div className="relative shrink-0">
            <Avatar a={a} />
            <button type="button" onClick={() => file.current?.click()} disabled={up} aria-label="Change profile picture"
              className="absolute -bottom-1 -right-1 flex h-8 w-8 items-center justify-center rounded-full bg-signal-green text-navy-950 shadow-lg transition active:scale-95 disabled:opacity-60">
              {up ? <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-navy-950 border-t-transparent" /> : <Camera size={15} />}
            </button>
            <input ref={file} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={(e) => pickAvatar(e.target.files?.[0])} />
          </div>
          <div className="min-w-0">
            <p className="truncate font-display text-xl font-bold">{a.nickname || a.full_name || 'Member'}</p>
            {a.nickname && a.full_name && <p className="truncate text-xs text-white/60">{a.full_name}</p>}
            <span className={`mt-1.5 inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide ${a.tier === 'BORA_EDGE' ? 'bg-signal-green text-navy-950' : 'bg-white/10 text-white/80'}`}>{a.tier === 'BORA_EDGE' ? <><Crown size={11} /> Bora Edge</> : 'Bora Open'}</span>
          </div>
        </div>
        <div className="relative mt-4 flex items-center justify-between gap-2 rounded-2xl border border-white/10 bg-white/5 px-3.5 py-2.5">
          <div className="min-w-0">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-white/50">Account number</p>
            <p className="font-mono text-base font-bold tracking-wider">{a.account_number}</p>
          </div>
          <Copyable text={a.account_number} label="Copy account number" />
        </div>
        <p className="relative mt-2 text-[11px] text-white/45">Quote this number when you contact support or make a payment. Member since {dt(a.joined)}.</p>
      </section>

      {msg && <p className={`rounded-xl border px-3 py-2 text-sm ${msg.ok ? 'border-emerald-200 bg-emerald-50 text-emerald-700' : 'border-red-200 bg-red-50 text-red-700'}`}>{msg.t}</p>}

      {isAdmin && <AdminPulse isSuper={isSuper} />}

      {/* subscription */}
      <section className={card}>
        <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-500"><Crown size={14} className="text-signal-green" /> Subscription</p>
        {m ? (
          <>
            <div className="mt-2 flex items-end justify-between gap-2">
              <p className="font-display text-2xl font-bold text-navy-950">{m.days_left} <span className="text-base font-semibold text-slate-500">{m.days_left === 1 ? 'day' : 'days'} left</span></p>
              <p className="text-xs text-slate-500">Ends {dt(m.expires_at)}</p>
            </div>
            <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-black/5"><div className="h-full rounded-full bg-gradient-to-r from-signal-green to-sky-400 transition-all duration-700" style={{ width: `${pct}%` }} /></div>
            <div className="mt-3 grid grid-cols-2 gap-2 text-center">
              <div className="rounded-xl bg-slate-50 p-2.5"><p className="text-lg font-bold text-navy-950">{m.edge_matches}</p><p className="text-[11px] text-slate-500">analyses available this pass</p></div>
              <div className="rounded-xl bg-slate-50 p-2.5"><p className="text-lg font-bold text-navy-950">6</p><p className="text-[11px] text-slate-500">matches a day included</p></div>
            </div>
            {m.days_left <= 2 && <Link to="/subscription" className="mt-3 block rounded-xl bg-signal-green py-2.5 text-center text-sm font-semibold text-navy-950">Renew BORA EDGE</Link>}
          </>
        ) : (
          <>
            <p className="mt-2 text-sm text-slate-600">You're on <b className="text-navy-950">BORA OPEN</b>: free, with up to 3 matches a day and full reports. <b className="text-navy-950">BORA EDGE</b> adds up to 6 matches a day and the members-only archive.</p>
            <Link to="/subscription" className="mt-3 flex items-center justify-center gap-1.5 rounded-xl bg-navy-950 py-2.5 text-sm font-semibold text-white">Get BORA EDGE · KSh {PRICE} / 7 days <ArrowRight size={14} /></Link>
          </>
        )}
        {a.history.length > 0 && (
          <div className="mt-4 border-t border-black/5 pt-3">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">Pass history</p>
            <ul className="mt-1 divide-y divide-black/5 text-sm">
              {a.history.map((h, i) => (
                <li key={i} className="flex items-center justify-between gap-2 py-1.5">
                  <span className="text-slate-700">{dt(h.starts_at)} – {dt(h.expires_at)}</span>
                  <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${h.status === 'active' ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'}`}>{h.status}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>

      {/* offers */}
      <section className={card}>
        <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-500"><Sparkles size={14} className="text-amber-500" /> Offers and giveaways</p>
        {offers.length === 0 ? <p className="mt-2 text-sm text-slate-500">No offers right now. They will appear here when we run one.</p> : (
          <ul className="mt-2 space-y-2">
            {offers.map((o) => (
              <li key={o.id} className="rounded-xl border border-amber-200 bg-amber-50 p-3">
                <p className="text-sm font-semibold text-navy-950">{o.title}</p>
                {o.body && <p className="mt-0.5 text-xs text-slate-600">{o.body}</p>}
                <p className="mt-1 text-[11px] text-slate-500">{o.code && <>Code <b className="font-mono text-navy-950">{o.code}</b> · </>}{o.ends_at ? `Ends ${dt(o.ends_at)}` : 'Limited time'}</p>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* referral */}
      <section className={card}>
        <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-500"><Gift size={14} className="text-signal-green" /> Refer a friend</p>
        <p className="mt-2 text-sm text-slate-600">Share your link. When a friend signs up with it, they are counted as your referral.</p>
        <div className="mt-2 flex items-center gap-2 rounded-xl border border-black/10 bg-slate-50 px-3 py-2">
          <span className="min-w-0 flex-1 truncate font-mono text-xs text-navy-950">oddsbora.co.ke/register?ref={a.referral_code}</span>
          <button type="button" onClick={async () => { try { await navigator.clipboard.writeText(link); setMsg({ ok: true, t: 'Referral link copied.' }) } catch { /* clipboard unavailable */ } }} className="shrink-0 text-slate-500 hover:text-navy-950" aria-label="Copy referral link"><Copy size={15} /></button>
        </div>
        <div className="mt-2 flex gap-2">
          <a href={`https://wa.me/?text=${encodeURIComponent(shareText)}`} target="_blank" rel="noopener noreferrer" className="flex-1 rounded-xl bg-emerald-500 py-2.5 text-center text-sm font-semibold text-[#fff]">Share on WhatsApp</a>
          {typeof navigator !== 'undefined' && 'share' in navigator && <button type="button" onClick={() => navigator.share({ title: 'OddsBora', text: 'Researched football analysis', url: link }).catch(() => undefined)} className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-black/10 px-4 text-sm font-semibold text-navy-950"><Share2 size={14} /> Share</button>}
        </div>
        <p className="mt-2 text-xs text-slate-500"><b className="text-navy-950">{a.referrals}</b> {a.referrals === 1 ? 'friend has' : 'friends have'} joined with your link.</p>
      </section>

      {/* details */}
      <form onSubmit={save} className={card + ' space-y-3'}>
        <p className="text-xs font-bold uppercase tracking-wider text-slate-500">Your details</p>
        <div><label className="mb-1 block text-xs font-semibold text-slate-500">Full name</label><div className={locked}><span className="truncate">{a.full_name ?? '—'}</span><Lock size={13} /></div><p className="mt-1 text-[11px] text-slate-400">Your registered name can't be changed.</p></div>
        <div><label htmlFor="nick" className="mb-1 block text-xs font-semibold text-slate-500">Nickname</label><input id="nick" value={nick} onChange={(e) => setNick(e.target.value)} maxLength={24} placeholder="How we show you around the site" className={input} /></div>
        <div><label className="mb-1 block text-xs font-semibold text-slate-500">Email</label><div className={locked}><span className="truncate">{a.email ?? user?.email}</span><Lock size={13} /></div><p className="mt-1 text-[11px] text-slate-400">Your email is your sign-in identity, so it stays fixed.</p></div>
        <div><label htmlFor="ph" className="mb-1 block text-xs font-semibold text-slate-500">Phone number</label><input id="ph" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="0712 345 678" className={input} /><p className="mt-1 text-[11px] text-slate-400">Used for payments and account help.</p></div>
        <button type="submit" disabled={saving} className="w-full rounded-xl bg-signal-green py-3 text-sm font-semibold text-navy-950 transition active:scale-[.99] disabled:opacity-50">{saving ? 'Saving…' : 'Save changes'}</button>
      </form>

      <button onClick={signOut} className="flex w-full items-center justify-center gap-2 rounded-xl bg-navy-950 py-3 text-sm font-semibold text-white"><LogOut size={15} /> Log out</button>
      <div className="pt-2 text-center">
        <Link to="/delete-account" className="inline-flex items-center gap-1.5 text-sm font-semibold text-red-600 transition-colors hover:text-red-700"><Trash2 size={14} /> Delete account</Link>
      </div>
    </div>
  )
}
