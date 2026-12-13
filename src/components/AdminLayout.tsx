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
  { to: '/admin/members', label: 'Memberships', icon: BadgeCheck, ArrowLeft, LogOut },
  { to: '/admin/users', label: 'Users', icon: Users },
  { to: '/admin/audit', label: 'Audit Logs', icon: ScrollText },
]

export default function AdminLayout() {
  const location = useLocation()
  const { user, signOut } = useAuth()
  const [isSuper, setIsSuper] = useState(false)

  // Only shows the Team link; the database enforces the real permission on every call.
  useEffect(() => {
    supabase.rpc('is_super_admin').then(({ data }) => setIsSuper(data === true))
  }, [])

  const nav = isSuper ? [...ADMIN_NAV, { to: '/admin/team', label: 'Admin Team', icon: Crown }] : ADMIN_NAV

  return (
    <div className="min-h-screen bg-navy-950">
      <div className="border-b border-navy-700 px-4 py-3 flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs text-signal-yellow font-mono uppercase tracking-wide">{isSuper ? 'Super admin' : 'Admin'}</p>
          {user?.email && <p className="text-[11px] text-white/40 truncate">{user.email}</p>}
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <Link to="/markets" className="flex items-center gap-1.5 text-xs text-white/80 hover:text-white border border-navy-700 rounded-lg px-3 py-2">
            <ArrowLeft size={14} /> Back to site
          </Link>
          <button onClick={signOut} className="flex items-center gap-1.5 text-xs text-white/60 hover:text-white border border-navy-700 rounded-lg px-3 py-2">
            <LogOut size={14} /> Log out
          </button>
        </div>
      </div>
      <div className="flex flex-col md:flex-row">
        <nav className="md:w-56 border-b md:border-b-0 md:border-r border-navy-700 flex md:flex-col overflow-x-auto">
          {nav.map((item) => {
            const Icon = item.icon
            const active = 'exact' in item && item.exact ? location.pathname === item.to : location.pathname.startsWith(item.to)
            return (
              <Link
                key={item.to} to={item.to}
                className={`flex items-center gap-2 px-4 py-3 text-sm whitespace-nowrap ${active ? 'text-signal-green bg-navy-900' : 'text-white/60 hover:text-white'}`}
              >
                <Icon size={16} /> {item.label}
              </Link>
            )
          })}
        </nav>
        <div className="flex-1 p-4">
          <Outlet />
        </div>
      </div>
    </div>
  )
}
