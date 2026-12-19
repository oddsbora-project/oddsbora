import { Outlet } from 'react-router-dom'
import { AppLoading } from '@/components/Festive'
import { useRef } from 'react'
import { useAuth } from '@/lib/auth-context'
import RedirectHome from './RedirectHome'

// Login, Register and Forgot password are for visitors. Someone who is already signed in when they
// open one of these pages is sent on. The check is made once, on arrival, so the sign-in flow
// itself (including the emailed-code step) is never interrupted.
export default function GuestRoute() {
  const { user, loading } = useAuth()
  const arrivedSignedIn = useRef<boolean | null>(null)

  if (loading) {
    return <AppLoading />
  }
  if (arrivedSignedIn.current === null) arrivedSignedIn.current = !!user
  if (arrivedSignedIn.current) return <RedirectHome />
  return <Outlet />
}
