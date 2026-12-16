import { useCallback, useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { useLiveTick } from '@/lib/live'

export type Plan = {
  slug: string; name: string; tagline: string | null; description: string | null
  price_kes: number; currency: string; duration_hours: number | null
  daily_analysis_limit: number; features: string[]; display_order: number
}
export type Sub = {
  plan: string; plan_name: string; tagline: string | null; status: 'free' | 'active' | 'admin'
  starts_at: string | null; expires_at: string | null; seconds_remaining: number | null
  daily_limit: number | null; used_today: number; remaining_today: number | null; unlimited: boolean
}

export const USAGE_EVENT = 'oddsbora-usage'

export const fmtEAT = (iso: string | null | undefined) =>
  iso ? new Date(iso).toLocaleString('en-KE', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'Africa/Nairobi' }) + ' EAT' : '—'

export function timeLeft(iso: string | null | undefined): string {
  if (!iso) return '—'
  const s = Math.max(0, Math.floor((new Date(iso).getTime() - Date.now()) / 1000))
  const d = Math.floor(s / 86400), h = Math.floor((s % 86400) / 3600), m = Math.floor((s % 3600) / 60)
  if (d > 0) return `${d}d ${h}h`
  if (h > 0) return `${h}h ${m}m`
  return `${m}m`
}

export const durationLabel = (hours: number | null) =>
  hours == null ? 'free' : hours % 24 === 0 ? (hours === 24 ? '24 hours' : `${hours / 24} days`) : `${hours} hours`

let plansCache: Plan[] | null = null
export function usePlans() {
  const [plans, setPlans] = useState<Plan[]>(plansCache ?? [])
  useEffect(() => {
    let on = true
    supabase.from('subscription_plans').select('slug, name, tagline, description, price_kes, currency, duration_hours, daily_analysis_limit, features, display_order')
      .eq('is_active', true).order('display_order').then(({ data }) => {
        if (!on || !data) return
        plansCache = data as unknown as Plan[]; setPlans(plansCache)
      })
    return () => { on = false }
  }, [])
  return plans
}

export function useMySubscription(enabled = true) {
  const [sub, setSub] = useState<Sub | null>(null)
  const [loading, setLoading] = useState(enabled)
  const tick = useLiveTick(['memberships'])
  const load = useCallback(async () => {
    const { data, error } = await supabase.rpc('my_subscription')
    setSub(error ? null : (data as Sub))
    setLoading(false)
  }, [])
  useEffect(() => { if (enabled) load() }, [enabled, load, tick])
  useEffect(() => {
    if (!enabled) return
    const h = () => load()
    window.addEventListener(USAGE_EVENT, h)
    const id = setInterval(load, 60_000)
    return () => { window.removeEventListener(USAGE_EVENT, h); clearInterval(id) }
  }, [enabled, load])
  return { sub, loading, reload: load }
}
