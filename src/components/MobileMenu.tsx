import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { X, Home, Sparkles, Compass, BarChart3, Newspaper, Info, ShieldCheck, LogIn, UserPlus, ChevronRight } from 'lucide-react'
import OddsBoraLogo from './OddsBoraLogo' // Import the new logo component
import { SocialHandles } from '@/components/SocialLinks'
import MenuLegal from '@/components/MenuLegal'

interface MobileMenuProps {
  open: boolean
  onClose: () => void
}

const MENU_ITEMS = [
  { to: '/', label: 'Home', icon: Home, bg: 'bg-signal-green/10', fg: 'text-signal-green' },
  { to: '/features', label: 'Features', icon: Sparkles, bg: 'bg-sky-500/10', fg: 'text-sky-500' },
  { to: '/how-it-works', label: 'How It Works', icon: Compass, bg: 'bg-signal-yellow/10', fg: 'text-signal-yellow' },
  { to: '/markets', label: 'Markets', icon: BarChart3, bg: 'bg-violet-500/10', fg: 'text-violet-500' },
  { to: '/news', label: 'Sports News', icon: Newspaper, bg: 'bg-sky-500/10', fg: 'text-sky-500' }, // Updated from Pricing
  { to: '/about', label: 'About', icon: Info, bg: 'bg-sky-500/10', fg: 'text-sky-500' },
  { to: '/responsible-use', label: 'Responsible Use', icon: ShieldCheck, bg: 'bg-signal-yellow/10', fg: 'text-signal-yellow' },
]

export default function MobileMenu({ open, onClose }: MobileMenuProps) {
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
      <div className="menu-panel-light panel-slide-in">
        <div className="menu-blob bg-signal-green/15 -bottom-10 -right-10" />
        <div
          className="pointer-events-none absolute top-20 -left-8 w-32 h-32 rounded-full bg-gradient-to-br from-emerald-400/20 to-sky-400/20 blur-2xl"
          style={{ animation: 'ob-menu-glow-pulse 5s ease-in-out infinite' }}
        />

        <div className="flex items-center justify-between px-5 h-14 border-b border-black/10 relative">
          <OddsBoraLogo variant="light" />
          
          <button onClick={onClose} aria-label="Close menu" className="text-navy-950/60 hover:text-navy-950 p-1">
            <X size={22} />
          </button>
        </div>

        <nav className="relative flex min-h-0 flex-1 flex-col overflow-y-auto pt-2">
          <div>
            {MENU_ITEMS.map((item, i) => {
              const Icon = item.icon
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  onClick={onClose}
                  className="group flex items-center justify-between gap-3 border-b border-black/5 px-5 py-1.5 [@media(min-height:880px)]:py-2.5 [@media(max-height:831px)]:py-0.5 text-[14px] font-semibold text-navy-950 transition-all duration-300 ease-out hover:bg-black/[0.03]"
                  style={{ opacity: itemsIn ? 1 : 0, transform: itemsIn ? 'translateX(0)' : 'translateX(12px)', transitionDelay: `${i * 30}ms` }}
                >
                  <span className="flex items-center gap-3">
                    <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${item.bg}`}>
                      <Icon size={16} className={item.fg} />
                    </span>
                    {item.label}
                  </span>
                  <ChevronRight size={15} className="text-navy-950/25 transition-transform duration-200 group-hover:translate-x-0.5" />
                </Link>
              )
            })}
          </div>

          <div className="pt-4">
            <MenuLegal onClose={onClose} roomy />
          </div>

          <div className="px-5 pt-4">
            <div className="grid grid-cols-2 gap-2">
              <Link to="/login" onClick={onClose} className="flex items-center justify-center gap-2 rounded-xl border border-black/10 bg-white py-2.5 text-[13px] font-bold text-navy-950">
                <LogIn size={16} className="text-navy-950/60" /> Log in
              </Link>
              <Link to="/register" onClick={onClose} className="flex items-center justify-center gap-2 rounded-xl bg-signal-green py-2.5 text-[13px] font-bold text-navy-950">
                <UserPlus size={16} /> Create account
              </Link>
            </div>
          </div>

          <div className="px-5 pt-4">
            <p className="pb-2 text-[10px] font-bold uppercase tracking-[0.18em] text-navy-950/40">Follow OddsBora</p>
            <SocialHandles />
          </div>

          <p className="mt-auto px-5 pt-5 pb-3 text-center text-[10px] leading-snug text-navy-950/40">© 2026 S-Sports Ventures Capital. All rights reserved.</p>
        </nav>
      </div>
    </div>
  )
}