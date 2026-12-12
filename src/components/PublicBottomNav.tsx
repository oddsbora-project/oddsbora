import { Link, useLocation } from 'react-router-dom'
import { Home, BarChart3, Newspaper, Menu as MenuIcon, User } from 'lucide-react'
import { useAuth } from '@/lib/auth-context'

interface PublicBottomNavProps {
  onMenuClick: () => void
}

const TABS = [
  { to: '/', label: 'Home', icon: Home },
  { to: '/markets', label: 'Markets', icon: BarChart3 },
  { to: '/news', label: 'News', icon: Newspaper },
]

// The same five tabs for everyone. Only the Account tab changes: it opens the
// profile when signed in and the login page when not.
export default function PublicBottomNav({ onMenuClick }: PublicBottomNavProps) {
  const location = useLocation()
  const { user } = useAuth()
  const accountTo = user ? '/profile' : '/login'
  const accountActive = ['/profile', '/login', '/register', '/subscription', '/notifications'].includes(location.pathname)

  return (
    <nav className="md:hidden fixed bottom-0 left-0 right-0 bg-navy-900 border-t border-navy-700 flex justify-around py-2 z-40">
      {TABS.map((tab) => {
        const Icon = tab.icon
        const active = tab.to === '/' ? location.pathname === '/' : location.pathname.startsWith(tab.to)
        return (
          <Link
            key={tab.to} to={tab.to}
            className={`flex flex-col items-center gap-0.5 text-[11px] px-3 py-1 transition-colors ${active ? 'text-signal-green' : 'text-white/50 hover:text-white/80'}`}
          >
            <Icon size={20} />
            {tab.label}
          </Link>
        )
      })}

      <Link
        to={accountTo}
        className={`flex flex-col items-center gap-0.5 text-[11px] px-3 py-1 transition-colors ${accountActive ? 'text-signal-green' : 'text-white/50 hover:text-white/80'}`}
      >
        <User size={20} />
        Account
      </Link>

      <button
        onClick={onMenuClick}
        className="flex flex-col items-center gap-0.5 text-[11px] px-3 py-1 text-white/50 hover:text-white/80 transition-colors"
      >
        <MenuIcon size={20} />
        Menu
      </button>
    </nav>
  )
}
