import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/lib/auth-context'

interface RoleState { ready: boolean; isAdmin: boolean; isSuper: boolean }

// Reads the signed-in user's role. This only decides what to show; the database
// enforces the real permissions on every request.
export function useRole(): RoleState {
  const { user, loading } = useAuth()
  const [state, setState] = useState<RoleState>({ ready: false, isAdmin: false, isSuper: false })

  useEffect(() => {
    if (loading) return
    if (!user) { setState({ ready: true, isAdmin: false, isSuper: false }); return }
    let active = true
    supabase.from('profiles').select('role, is_super_admin').eq('id', user.id).maybeSingle().then(({ data }) => {
      if (active) setState({ ready: true, isAdmin: data?.role === 'admin', isSuper: data?.is_super_admin === true })
    })
    return () => { active = false }
  }, [user, loading])

  return state
}
