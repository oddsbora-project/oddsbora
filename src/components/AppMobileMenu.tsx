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
  { to: '/about', label: 'About OddsBora', icon: Info },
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

        <nav className="relative flex min-h-0 flex-1 flex-col overflow-y-auto">
          <div>
            {[...MENU_ITEMS, ...INFO_ITEMS.map((i) => ({ ...i, bg: 'bg-white/5', fg: 'text-white/50' }))].map((item, i) => {
              const Icon = item.icon
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  onClick={onClose}
                  className="group flex items-center justify-between gap-3 border-b border-white/5 px-5 py-1 text-[14px] font-semibold text-white transition-all duration-300 ease-out hover:bg-white/5"
                  style={{ opacity: itemsIn ? 1 : 0, transform: itemsIn ? 'translateX(0)' : 'translateX(12px)', transitionDelay: `${i * 30}ms` }}
                >
                  <span className="flex items-center gap-3">
                    <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${item.bg}`}>
                      <Icon size={16} className={item.fg} />
                    </span>
                    {item.label}
                  </span>
                  <ChevronRight size={15} className="text-white/25 transition-transform duration-200 group-hover:translate-x-0.5" />
                </Link>
              )
            })}
            {isAdmin && (
              <Link to="/admin" onClick={onClose} className="flex items-center justify-between gap-3 border-b border-white/5 px-5 py-1 text-[14px] font-semibold text-signal-yellow">
                <span className="flex items-center gap-3">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-signal-yellow/10"><ShieldCheck size={16} /></span>
                  Admin area
                </span>
                <ChevronRight size={15} className="text-signal-yellow/40" />
              </Link>
            )}
          </div>

          {/* anchored to the bottom, so on a taller phone the spare room sits between the links and this block */}
          <div className="mt-auto space-y-2.5 pt-3 pb-2.5">
            <div className="flex items-center justify-between gap-3 px-5">
              <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-white/40">Follow OddsBora</p>
              <SocialRow size={30} onDark />
            </div>
            <MenuLegal onClose={onClose} onDark />
            <div className="flex items-center justify-between gap-3 px-5">
              <p className="text-[10px] leading-snug text-white/40">© 2026 S-Sports Ventures Capital. All rights reserved.</p>
              <Link to="/delete-account" onClick={onClose} className="inline-flex shrink-0 items-center gap-1 text-[11px] text-red-400/70 hover:text-red-400 transition-colors">
                <Trash2 size={11} /> Delete account
              </Link>
            </div>
          </div>
        </nav>

        <div className="border-t border-white/10 relative bg-navy-900">
          <button onClick={() => { onClose(); signOut() }} className="menu-item-dark w-full text-left !py-2">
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
