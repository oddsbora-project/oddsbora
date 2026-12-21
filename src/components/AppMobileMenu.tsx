import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  X, BarChart3, Newspaper, LineChart as LineChartIcon, Bell, User, CreditCard, ShieldCheck, LogOut, Info, ShieldQuestion, ChevronRight, Trash2,
} from 'lucide-react'
import { useRole } from '@/lib/useRole'
import { useAuth } from '@/lib/auth-context'
import { SocialRow } from '@/components/SocialLinks'
import OddsBoraLogo from '@/components/OddsBoraLogo'
import MenuLegal from '@/components/MenuLegal'

interface AppMobileMenuProps {
  open: boolean
  onClose: () => void
}

const MENU_ITEMS = [
  { to: '/markets', label: 'Markets', icon: BarChart3, bg: 'bg-signal-green/10', fg: 'text-signal-green' },
  { to: '/performance', label: 'Track record', icon: LineChartIcon, bg: 'bg-sky-500/10', fg: 'text-sky-500' },
  { to: '/news', label: 'News', icon: Newspaper, bg: 'bg-violet-500/10', fg: 'text-violet-500' },
  { to: '/notifications', label: 'Notifications', icon: Bell, bg: 'bg-sky-500/10', fg: 'text-sky-500' },
  { to: '/profile', label: 'Profile', icon: User, bg: 'bg-violet-500/10', fg: 'text-violet-500' },
  { to: '/subscription', label: 'Membership', icon: CreditCard, bg: 'bg-signal-green/10', fg: 'text-signal-green' },
]

const INFO_ITEMS = [
  { to: '/about', label: 'About', icon: Info },
  { to: '/responsible-use', label: 'Responsible use', icon: ShieldQuestion },
]

export default function AppMobileMenu({ open, onClose }: AppMobileMenuProps) {
  const { signOut } = useAuth()
  const { isAdmin } = useRole()

  // Drives the staggered item entrance below. Runs fresh each time the
  // panel opens, so the animation replays instead of only firing once.
  const [itemsIn, setItemsIn] = useState(false)
  useEffect(() => {
    if (!open) {
      setItemsIn(false)
      return
    }
    const id = requestAnimationFrame(() => setItemsIn(true))
    return () => cancelAnimationFrame(id)
  }, [open])

  if (!open) return null

  return (
    <div className="md:hidden">
      <style>{`
        @keyframes ob-menu-glow-pulse {
          0%, 100% { opacity: 0.5; transform: scale(1); }
          50% { opacity: 0.9; transform: scale(1.15); }
        }
      `}</style>
      <div className="menu-backdrop backdrop-fade-in" onClick={onClose} />
      <div className="menu-panel-dark panel-slide-in">
        <div className="menu-blob bg-signal-green/10 -top-10 -right-10" />
        <div
          className="pointer-events-none absolute top-24 -right-8 w-32 h-32 rounded-full bg-gradient-to-br from-emerald-400/10 to-sky-400/10 blur-2xl"
          style={{ animation: 'ob-menu-glow-pulse 5s ease-in-out infinite' }}
        />

        <div className="flex items-center justify-between px-5 h-14 border-b border-white/10 relative">
          <OddsBoraLogo variant="dark" />
          <button onClick={onClose} aria-label="Close menu" className="text-white/70 hover:text-white p-1">
            <X size={22} />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto relative pb-2">
          {/* main destinations as compact two-column tiles so they fit without scrolling */}
          <div className="grid grid-cols-2 gap-2 px-4 pt-3">
            {MENU_ITEMS.map((item, i) => {
              const Icon = item.icon
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  onClick={onClose}
                  className="group flex items-center gap-2.5 rounded-xl border border-white/10 bg-white/[0.04] px-2.5 py-1.5 text-[13px] font-semibold text-white transition-all duration-300 ease-out hover:bg-white/10 active:scale-[0.98]"
                  style={{
                    opacity: itemsIn ? 1 : 0,
                    transform: itemsIn ? 'translateY(0)' : 'translateY(8px)',
                    transitionDelay: `${i * 35}ms`,
                  }}
                >
                  <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${item.bg}`}>
                    <Icon size={16} className={item.fg} />
                  </span>
                  <span className="truncate">{item.label}</span>
                </Link>
              )
            })}
          </div>

          {isAdmin && (
            <div className="px-4 pt-2">
              <Link to="/admin" onClick={onClose} className="flex items-center justify-between rounded-xl border border-signal-yellow/20 bg-signal-yellow/10 px-3 py-2 text-[13px] font-semibold text-signal-yellow">
                <span className="flex items-center gap-2.5"><ShieldCheck size={16} /> Admin area</span>
                <ChevronRight size={14} className="text-signal-yellow/50" />
              </Link>
            </div>
          )}

          <p className="px-5 pt-4 pb-1.5 text-white/40 text-[10px] font-bold uppercase tracking-[0.18em]">About OddsBora</p>
          <div className="grid grid-cols-2 gap-2 px-4">
            {INFO_ITEMS.map((item) => {
              const Icon = item.icon
              return (
                <Link key={item.to} to={item.to} onClick={onClose} className="flex items-center gap-2.5 rounded-xl border border-white/10 bg-white/[0.03] px-2.5 py-1.5 text-[13px] font-semibold text-white/80 hover:bg-white/10">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white/5"><Icon size={16} className="text-white/50" /></span>
                  <span className="truncate">{item.label}</span>
                </Link>
              )
            })}
          </div>

          <div className="flex items-center justify-between gap-3 px-5 pt-4">
            <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-white/40">Follow us</p>
            <SocialRow size={32} onDark />
          </div>

          <MenuLegal onClose={onClose} onDark />

          <div className="flex items-center justify-between gap-3 px-5 pt-3">
            <p className="text-[10px] leading-snug text-white/40">© 2026 S-Sports Ventures Capital. All rights reserved.</p>
            <Link to="/delete-account" onClick={onClose} className="inline-flex shrink-0 items-center gap-1 text-[11px] text-red-400/70 hover:text-red-400 transition-colors">
              <Trash2 size={11} /> Delete account
            </Link>
          </div>
        </nav>

        <div className="border-t border-white/10 relative bg-navy-900">
          <button onClick={() => { onClose(); signOut() }} className="menu-item-dark w-full text-left !py-2.5">
            <span className="flex items-center gap-3">
              <span className="menu-icon-chip bg-white/5">
                <LogOut size={18} />
              </span>
              Log out
            </span>
          </button>
        </div>
      </div>
    </div>
  )
}
