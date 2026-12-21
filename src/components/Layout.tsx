import { Suspense, lazy, useState } from 'react'
import { Link, Outlet } from 'react-router-dom'
import MobileMenu from './MobileMenu'
import AppMobileMenu from './AppMobileMenu'
import PublicBottomNav from './PublicBottomNav'
import KenyaFlagBadge from './KenyaFlagBadge'
import OddsBoraLogo from './OddsBoraLogo'
import { useAuth } from '@/lib/auth-context'
import { useRole } from '@/lib/useRole'
import { usePresenceBeacon } from '@/lib/live'
import { SocialRow } from '@/components/SocialLinks'
import { useSeo } from '@/lib/useSeo'
import { useSeason } from '@/lib/season'

// Loaded only while the Christmas period is active, so it costs nothing the rest of the year.
const FestiveExperience = lazy(() => import('@/components/festive/FestiveExperience'))

// One shell for the whole site. Signed-out visitors and signed-in members see the same
// header, tabs and pages; only the account links and the menu change.
export default function Layout() {
  useSeo()
  const { active: festive } = useSeason()
  const [menuOpen, setMenuOpen] = useState(false)
  const { user, signOut } = useAuth()
  const { isAdmin } = useRole()
  usePresenceBeacon()

  return (
    <>
    {festive && <Suspense fallback={null}><FestiveExperience /></Suspense>}
    <div className={`min-h-screen flex flex-col pb-16 md:pb-0 ${festive ? 'relative z-[1]' : 'bg-white'}`}>
      <header className="sticky top-0 z-40 pt-3 px-3">
        <div className="nav-pill-light header-logo-in">
          <Link to="/" className="flex items-center">
            <OddsBoraLogo variant="light" />
          </Link>

          <nav className="hidden md:flex items-center gap-6 text-sm text-navy-950/70">
            <Link to="/markets" className="hover:text-navy-950 transition">Markets</Link>
            <Link to="/news" className="hover:text-navy-950 transition">News</Link>
            {user ? (
              <>
                <Link to="/performance" className="hover:text-navy-950 transition">Track record</Link>
                <Link to="/subscription" className="hover:text-navy-950 transition">Plan</Link>
                <Link to="/profile" className="hover:text-navy-950 transition">Profile</Link>
                {isAdmin && <Link to="/admin" className="font-semibold text-amber-700 hover:text-amber-800 transition">Admin</Link>}
                <button onClick={signOut} className="text-navy-950/50 hover:text-navy-950 transition">Log out</button>
              </>
            ) : (
              <>
                <Link to="/features" className="hover:text-navy-950 transition">Features</Link>
                <Link to="/how-it-works" className="hover:text-navy-950 transition">How It Works</Link>
                <Link to="/login" className="hover:text-navy-950 transition">Log in</Link>
                <Link to="/register" className="btn-primary text-sm py-2 px-4">Get Started</Link>
              </>
            )}
          </nav>

          <div className="md:hidden">
            <KenyaFlagBadge />
          </div>
        </div>
      </header>

      <main className="flex-1">
        <Outlet />
      </main>

      <footer className="hidden md:block border-t border-black/10 text-xs text-navy-950/50 text-center py-6 px-4">
        <SocialRow size={36} label="Follow OddsBora" className="mb-4 justify-center" />
        OddsBora is a sports analytics platform, not a bookmaker. It does not guarantee outcomes or profits.
        <span className="mb-2 block"><Link to="/about" className="hover:text-navy-950 transition">About</Link> · <Link to="/methodology" className="hover:text-navy-950 transition">Methodology</Link> · <Link to="/editorial-policy" className="hover:text-navy-950 transition">Editorial policy</Link></span>
        18+ only. <Link to="/responsible-use" className="underline hover:text-navy-950 transition">Responsible use</Link>
        <span className="mt-2 block">© 2026 S-Sports Ventures Capital. All rights reserved. OddsBora is developed and managed by S-Sports Ventures Capital.</span>
      </footer>

      <PublicBottomNav onMenuClick={() => setMenuOpen(true)} />
      {user
        ? <AppMobileMenu open={menuOpen} onClose={() => setMenuOpen(false)} />
        : <MobileMenu open={menuOpen} onClose={() => setMenuOpen(false)} />}
    </div>
    </>
  )
}
