import { Navigate, useLocation } from 'react-router-dom'
import { AppLoading } from '@/components/Festive'
import { useAuth } from '@/lib/auth-context'
import { useRole } from '@/lib/useRole'

// Where someone lands after signing in: admins go to the admin area, everyone else to Markets.
// If they were sent to the login page from a specific page, they go back there instead.
export default function RedirectHome() {
  const { user, loading } = useAuth()
  const { ready, isAdmin } = useRole()
  const location = useLocation()

  if (loading || (user && !ready)) {
    return <AppLoading />
  }
  if (!user) return <Navigate to="/login" replace />
  const from = (location.state as { from?: { pathname: string } } | null)?.from?.pathname
  return <Navigate to={from ?? (isAdmin ? '/admin' : '/markets')} replace />
}
