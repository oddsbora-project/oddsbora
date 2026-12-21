import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { X, Home, Sparkles, Compass, BarChart3, Newspaper, Info, ShieldCheck, LogIn, UserPlus, ChevronRight } from 'lucide-react'
import OddsBoraLogo from './OddsBoraLogo' // Import the new logo component
import { SocialRow } from '@/components/SocialLinks'

const LEGAL_LINKS = [
  { to: '/privacy-policy', label: 'Privacy Policy' },
  { to: '/terms-of-service', label: 'Terms of Service' },
  { to: '/cookie-policy', label: 'Cookie Policy' },
  { to: '/methodology', label: 'Methodology' },
  { to: '/editorial-policy', label: 'Editorial Policy' },
]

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

        <div className="flex items-center justify-between px-5 h-16 border-b border-black/10 relative">
          <OddsBoraLogo variant="light" />
          
          <button onClick={onClose} aria-label="Close menu" className="text-navy-950/60 hover:text-navy-950 p-1">
            <X size={22} />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto relative">
          {MENU_ITEMS.map((item, i) => {
            const Icon = item.icon
            return (
              <Link
                key={item.to}
                to={item.to}
                onClick={onClose}
                className="menu-item-light group border-b border-black/5 transition-all duration-300 ease-out"
                style={{
                  transitionProperty: 'opacity, transform',
                  opacity: itemsIn ? 1 : 0,
                  transform: itemsIn ? 'translateX(0)' : 'translateX(12px)',
                  transitionDelay: `${i * 40}ms`,
                }}
              >
                <span className="flex items-center gap-3">
                  <span className={`menu-icon-chip ${item.bg} transition-transform duration-200 group-hover:scale-110 group-active:scale-95`}>
                    <Icon size={18} className={item.fg} />
                  </span>
                  {item.label}
                </span>
                <ChevronRight
                  size={16}
                  className="text-navy-950/25 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:text-navy-950/50"
                />
              </Link>
            )
          })}
        </nav>

        <div className="border-t border-black/10 relative bg-white">
          <Link to="/login" onClick={onClose} className="menu-item-light">
            <span className="flex items-center gap-3">
              <span className="menu-icon-chip bg-black/5">
                <LogIn size={18} className="text-navy-950/50" />
              </span>
              Log in
            </span>
            <ChevronRight size={16} className="text-navy-950/25" />
          </Link>
          <Link to="/register" onClick={onClose} className="menu-item-light">
            <span className="flex items-center gap-3">
              <span className="menu-icon-chip bg-black/5">
                <UserPlus size={18} className="text-navy-950/50" />
              </span>
              Create account
            </span>
            <ChevronRight size={16} className="text-navy-950/25" />
          </Link>

          <div className="border-t border-black/5 px-5 pt-4">
            <p className="mb-2 text-center text-[10px] font-bold uppercase tracking-[0.18em] text-navy-950/40">Follow OddsBora</p>
            <SocialRow size={40} className="justify-center" />
          </div>

          <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 px-5 py-4 text-xs font-semibold">
            {LEGAL_LINKS.map((link, i) => (
              <span key={link.to} className="flex items-center gap-3">
                {i > 0 && <span className="text-navy-950/15">·</span>}
                <Link
                  to={link.to}
                  onClick={onClose}
                  className="bg-gradient-to-r from-emerald-600 to-sky-600 bg-clip-text text-transparent hover:opacity-75 transition-opacity"
                >
                  {link.label}
                </Link>
              </span>
            ))}
          </div>

          <p className="px-5 pb-3 text-center text-[10px] leading-relaxed text-navy-950/40">© 2026 S-Sports Ventures Capital. All rights reserved.</p>
        </div>
      </div>
    </div>
  )
}