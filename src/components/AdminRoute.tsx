
import { Navigate, Outlet } from 'react-router-dom'
import { useRole } from '@/lib/useRole'

export default function AdminRoute() {
  const { ready, isAdmin } = useRole()

  if (!ready) {
    return <div className="min-h-screen flex items-center justify-center text-white/50 font-mono text-sm">Checking permissions…</div>
  }
  if (!isAdmin) return <Navigate to="/markets" replace />
  return <Outlet />
}
