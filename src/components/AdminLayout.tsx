import { useEffect, useState } from 'react'
import { Link, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '@/lib/auth-context'
import { LayoutDashboard, CalendarClock, LineChart, Target, Users, ScrollText, Lightbulb, Radar, Crown, BadgeCheck, Flag, ArrowLeft, LogOut } from 'lucide-react'
import { supabase } from '@/lib/supabase'

const ADMIN_NAV = [
  { to: '/admin', label: 'Overview', icon: LayoutDashboard, exact: true },
  { to: '/admin/desk', label: 'Analysis Desk', icon: Radar },
  { to: '/admin/results', label: 'Results', icon: Flag },
  { to: '/admin/matches', label: 'Matches', icon: CalendarClock },
  { to: '/admin/tips', label: 'Tips', icon: Lightbulb },
  { to: '/admin/odds', label: 'Odds', icon: LineChart },
  { to: '/admin/predictions', label: 'Predictions', icon: Target },
  { to: '/admin/members', label: 'Memberships', icon: BadgeCheck },
  { to: '/admin/users', label: 'Users', icon: Users },
  { to: '/admin/audit', label: 'Audit Logs', icon: ScrollText },
]

// The admin area is light. Older admin pages were written for a dark theme, so the rules below
// re-colour their classes inside .admin-light without touching their code.
const LIGHT = `
.admin-light { background:#f6f8fb; color:#0f172a; }
.admin-light .text-white { color:#0f172a !important; }
.admin-light [class*="text-white/"] { color:#64748b !important; }
.admin-light .bg-navy-950 { background:#f1f5f9 !important; }
.admin-light .bg-navy-900, .admin-light .bg-navy-800, .admin-light .card { background:#ffffff !important; }
.admin-light .bg-navy-700 { background:#f1f5f9 !important; }
.admin-light .border-navy-700, .admin-light .border-navy-600 { border-color:#e2e8f0 !important; }
.admin-light .card { border-color:#e2e8f0 !important; box-shadow:0 1px 2px rgba(15,23,42,.04); }
.admin-light .bg-white\\/10, .admin-light .bg-white\\/5 { background:#f1f5f9 !important; }
.admin-light .text-signal-yellow { color:#b45309 !important; }
.admin-light .bg-signal-yellow\\/15, .admin-light .bg-signal-yellow\\/10 { background:#fef3c7 !important; }
.admin-light .text-signal-green:not(.keep) { color:#059669 !important; }
.admin-light .bg-signal-green\\/15, .admin-light .bg-signal-green\\/10 { background:#d1fae5 !important; }
.admin-light .text-red-300, .admin-light .text-red-300\\/80 { color:#dc2626 !important; }
.admin-light .bg-red-500\\/15, .admin-light .bg-red-500\\/10, .admin-light .bg-red-500\\/20 { background:#fee2e2 !important; }
.admin-light .btn-secondary { background:#f1f5f9 !important; color:#0f172a !important; border-color:#e2e8f0 !important; }
.admin-light input, .admin-light select, .admin-light textarea { color:#0f172a; }
.admin-light input::placeholder, .admin-light textarea::placeholder { color:#94a3b8; }
.admin-light .bg-signal-green { color:#052e16 !important; }
.admin-light h1, .admin-light h2, .admin-light h3 { color:#0f172a; }
@keyframes adm-rise { from { opacity:0; transform:translateY(10px); } to { opacity:1; transform:none; } }
.admin-light main > * { animation: adm-rise .45s cubic-bezier(.22,1,.36,1) both; }
@media (prefers-reduced-motion: reduce) { .admin-light main > * { animation:none; } }
`

export default function AdminLayout() {
  const location = useLocation()
  const { user, signOut } = useAuth()
  const [isSuper, setIsSuper] = useState(false)

  // Only shows the Team link; the database enforces the real permission on every call.
  useEffect(() => { supabase.rpc('is_super_admin').then(({ data }) => setIsSuper(data === true)) }, [])

  const nav = isSuper ? [...ADMIN_NAV, { to: '/admin/team', label: 'Admin Team', icon: Crown }] : ADMIN_NAV
  const isActive = (item: { to: string; exact?: boolean }) => (item.exact ? location.pathname === item.to : location.pathname.startsWith(item.to))

  return (
    <div className="admin-light min-h-screen">
      <style>{LIGHT}</style>
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/90 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-900"><Radar size={18} className="keep text-emerald-400" /></div>
            <div className="min-w-0">
              <p className="font-display text-sm font-bold leading-tight text-slate-900">Odds Bora <span className="text-emerald-600">Admin</span></p>
              <p className="truncate text-[11px] text-slate-500">{isSuper ? 'Super admin' : 'Admin'}{user?.email ? ` · ${user.email}` : ''}</p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <Link to="/markets" className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 transition hover:bg-slate-50"><ArrowLeft size={14} /> Site</Link>
            <button onClick={signOut} className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-600 transition hover:bg-slate-50"><LogOut size={14} /> Log out</button>
          </div>
        </div>
        <nav className="mx-auto flex max-w-7xl gap-1 overflow-x-auto px-3 pb-2 [scrollbar-width:none]">
          {nav.map((item) => {
            const Icon = item.icon; const active = isActive(item)
            return (
              <Link key={item.to} to={item.to}
                className={`flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[13px] font-medium transition-all ${active ? 'bg-slate-900 text-white shadow-sm' : 'text-slate-600 hover:bg-slate-100'}`}>
                <Icon size={14} className={active ? 'keep text-emerald-400' : ''} /> <span className={active ? '!text-white' : ''}>{item.label}</span>
              </Link>
            )
          })}
        </nav>
      </header>
      <main className="mx-auto max-w-7xl space-y-6 p-4 pb-16 md:p-6"><Outlet /></main>
    </div>
  )
}
