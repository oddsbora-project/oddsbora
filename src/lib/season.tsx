import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { supabase } from '@/lib/supabase'
import {
  CACHE_KEY, MOTION_KEY, SEASON_KEY, THEMES, defaultConfig, parseConfig, seasonStatus,
  type SeasonConfig, type SeasonStatus, type ThemeDef,
} from '@/lib/seasonCore'

// Seasonal appearance. The admin setting lives in app_settings('season_theme') and is read
// publicly (one extra allow-listed key). The date window is re-checked every minute, so
// decorations switch on and off by themselves, with no deploy and no page reload.

interface SeasonValue {
  config: SeasonConfig | null
  status: SeasonStatus | 'unknown'
  active: boolean            // theme is switched on AND inside its dates right now
  theme: ThemeDef | null
  lights: boolean
  particles: boolean         // false when motion is paused or the device asks for reduced motion
  greeting: boolean
  motionOff: boolean         // visitor chose to pause decorative motion
  setMotionOff: (off: boolean) => void
  reload: () => void
}

const NONE: SeasonValue = {
  config: null, status: 'unknown', active: false, theme: null, lights: false, particles: false, greeting: false,
  motionOff: false, setMotionOff: () => {}, reload: () => {},
}
const Ctx = createContext<SeasonValue>(NONE)
export const useSeason = () => useContext(Ctx)

const safeGet = (k: string) => { try { return localStorage.getItem(k) } catch { return null } }
const safeSet = (k: string, v: string | null) => { try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v) } catch { /* private mode */ } }

function readCache(): SeasonConfig | null {
  const raw = safeGet(CACHE_KEY)
  if (!raw) return null
  try { return parseConfig(JSON.parse(raw)) } catch { return null }
}

const prefersReduced = () => typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

export function SeasonProvider({ children }: { children: ReactNode }) {
  // Start from the last known config so the first paint already matches (no flash of decoration
  // for a site that switched it off). Dates are always re-checked against the clock.
  const [config, setConfig] = useState<SeasonConfig | null>(readCache)
  const [now, setNow] = useState(() => Date.now())
  const [motionOff, setMotionOffState] = useState(() => safeGet(MOTION_KEY) === 'off')
  const [reduced, setReduced] = useState(prefersReduced)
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

  useEffect(() => {
    const mq = window.matchMedia?.('(prefers-reduced-motion: reduce)')
    if (!mq) return
    const on = () => setReduced(mq.matches)
    mq.addEventListener?.('change', on)
    return () => mq.removeEventListener?.('change', on)
  }, [])

  const setMotionOff = useCallback((off: boolean) => {
    setMotionOffState(off)
    safeSet(MOTION_KEY, off ? 'off' : null)
  }, [])

  // CSS switches every decorative animation off when this is set (same effect as reduced motion).
  useEffect(() => {
    document.documentElement.dataset.fxMotion = motionOff ? 'off' : 'on'
  }, [motionOff])

  const value = useMemo<SeasonValue>(() => {
    if (!config) return { ...NONE, motionOff, setMotionOff, reload: load }
    const status = seasonStatus(config, now)
    const active = status === 'active'
    return {
      config, status, active,
      theme: THEMES[config.theme] ?? null,
      lights: active && config.lights,
      particles: active && config.particles && !motionOff && !reduced,
      greeting: active && config.greeting,
      motionOff, setMotionOff, reload: load,
    }
  }, [config, now, motionOff, reduced, setMotionOff, load])

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}
