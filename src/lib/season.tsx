import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { supabase } from '@/lib/supabase'
import { CACHE_KEY, SEASON_KEY, THEMES, defaultConfig, parseConfig, seasonStatus, type SeasonConfig, type SeasonStatus, type ThemeDef } from '@/lib/seasonCore'

// Seasonal appearance. The admin setting lives in app_settings('season_theme') and is read
// publicly (one allow-listed key). The date window is re-checked every minute, so the
// experience switches on and off by itself, with no deploy and no page reload.

interface SeasonValue {
  config: SeasonConfig | null
  status: SeasonStatus | 'unknown'
  active: boolean            // switched on AND inside its dates right now
  theme: ThemeDef | null
  greeting: boolean
  reload: () => void
}

const NONE: SeasonValue = { config: null, status: 'unknown', active: false, theme: null, greeting: false, reload: () => {} }
const Ctx = createContext<SeasonValue>(NONE)
export const useSeason = () => useContext(Ctx)

const safeGet = (k: string) => { try { return localStorage.getItem(k) } catch { return null } }
const safeSet = (k: string, v: string) => { try { localStorage.setItem(k, v) } catch { /* private mode */ } }

function readCache(): SeasonConfig | null {
  const raw = safeGet(CACHE_KEY)
  if (!raw) return null
  try { return parseConfig(JSON.parse(raw)) } catch { return null }
}

export function SeasonProvider({ children }: { children: ReactNode }) {
  // Start from the last known config so the first paint matches. Dates are always re-checked against the clock.
  const [config, setConfig] = useState<SeasonConfig | null>(readCache)
  const [now, setNow] = useState(() => Date.now())
  const lastFetch = useRef(0)

  const load = useCallback(async () => {
    lastFetch.current = Date.now()
    const { data, error } = await supabase.from('app_settings').select('value').eq('key', SEASON_KEY).maybeSingle()
    if (error) return                                   // keep what we have; never invent a state
    const cfg = data ? parseConfig(data.value) : defaultConfig()
    setConfig(cfg)
    safeSet(CACHE_KEY, JSON.stringify(cfg))
  }, [])

  useEffect(() => { void load() }, [load])

  useEffect(() => {
    const tick = window.setInterval(() => setNow(Date.now()), 60_000)
    const onVisible = () => {
      if (document.visibilityState !== 'visible') return
      setNow(Date.now())
      if (Date.now() - lastFetch.current > 5 * 60_000) void load()   // pick up an admin switch-off
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => { window.clearInterval(tick); document.removeEventListener('visibilitychange', onVisible) }
  }, [load])

  const value = useMemo<SeasonValue>(() => {
    if (!config) return { ...NONE, reload: load }
    const status = seasonStatus(config, now)
    const active = status === 'active'
    return { config, status, active, theme: THEMES[config.theme] ?? null, greeting: active && config.greeting, reload: load }
  }, [config, now, load])

  // Lets CSS give the page its white base while the animation layer is present.
  useEffect(() => {
    document.documentElement.dataset.festive = value.active ? 'on' : 'off'
    return () => { delete document.documentElement.dataset.festive }
  }, [value.active])

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}
