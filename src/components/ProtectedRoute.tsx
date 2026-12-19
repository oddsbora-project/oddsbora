import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '@/lib/auth-context'
import { useSeason } from '@/lib/season'

export default function ProtectedRoute() {
  const { user, loading } = useAuth()
  const location = useLocation()
  const { active, theme } = useSeason()

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-navy-950">
        {active && theme ? (
          <div role="status" className="flex flex-col items-center gap-3 font-mono text-sm text-white/50">
            <svg width="30" height="30" viewBox="0 0 24 24" aria-hidden="true" className="fx-loader-star fx-anim"><path d="M12 2.2l2.9 6.3 6.9.8-5.1 4.7 1.4 6.8L12 17.3 5.9 20.8l1.4-6.8L2.2 9.3l6.9-.8z" fill="#e0b13c" /></svg>
            <span>{theme.loading}</span>
          </div>
        ) : (
          <div className="animate-pulse text-navy-600 font-mono text-sm">Loading OddsBora…</div>
        )}
      </div>
    )
  }

  // Remember where the user was trying to go (e.g. /admin) so Login.tsx
  // can send them back there after they sign in, instead of always
  // dropping them on the default page.
  if (!user) return <Navigate to="/login" state={{ from: location }} replace />
  return <Outlet />
}
