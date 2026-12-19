// Seasonal appearance: pure logic (no React, no network) so it can be tested in Node.
// Decoration only. Nothing here touches probabilities, pricing, payments or sign-in.
//
// Dates are Africa/Nairobi calendar days. Kenya has no daylight saving (always UTC+03:00),
// so a fixed offset is exact. The end date is INCLUSIVE: it is the last day decorations show.

export type SeasonStatus = 'disabled' | 'scheduled' | 'active' | 'expired'

export interface SeasonConfig {
  theme: string          // key of THEMES
  enabled: boolean       // manual master switch
  start: string          // YYYY-MM-DD, Nairobi
  end: string            // YYYY-MM-DD, Nairobi, inclusive
  particles: boolean     // sparkles inside the homepage banner
  lights: boolean        // thin string of lights under the top edge
  greeting: boolean      // homepage banner + small greetings
}

export interface ThemeDef {
  id: string
  label: string
  title: string          // banner heading
  subtitle: string       // banner supporting line
  emptyNote: string      // small line for quiet empty states
  loading: string        // short loading message
  defaultStart: string
  defaultEnd: string
}

// Add future themes here (Eid, New Year, Easter...). Components read the theme from this table.
export const THEMES: Record<string, ThemeDef> = {
  christmas: {
    id: 'christmas',
    label: 'Christmas',
    title: 'Merry Christmas from OddsBora!',
    subtitle: 'Celebrating the season with clearer insights, smarter sports intelligence and the spirit of the game.',
    emptyNote: 'Merry Christmas from OddsBora.',
    loading: 'Loading OddsBora, season’s greetings…',
    defaultStart: '2026-12-01',
    defaultEnd: '2027-01-02',
  },
}

export const DEFAULT_THEME = 'christmas'
const NAIROBI = '+03:00'
const DAY_MS = 86_400_000
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/

export const defaultConfig = (theme = DEFAULT_THEME): SeasonConfig => {
  const t = THEMES[theme] ?? THEMES[DEFAULT_THEME]
  return { theme: t.id, enabled: true, start: t.defaultStart, end: t.defaultEnd, particles: true, lights: true, greeting: true }
}

export const isValidDate = (s: unknown): s is string => {
  if (typeof s !== 'string' || !DATE_RE.test(s)) return false
  const t = Date.parse(`${s}T00:00:00${NAIROBI}`)
  if (Number.isNaN(t)) return false
  // reject roll-overs such as 2026-02-31
  return new Date(t + 3 * 3600_000).toISOString().slice(0, 10) === s
}

// Turns whatever is stored (or cached) into a safe config. Anything unexpected falls back to defaults.
export function parseConfig(raw: unknown): SeasonConfig {
  const o = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {}
  const theme = typeof o.theme === 'string' && THEMES[o.theme] ? o.theme : DEFAULT_THEME
  const d = defaultConfig(theme)
  const bool = (v: unknown, fb: boolean) => (typeof v === 'boolean' ? v : fb)
  let start = isValidDate(o.start) ? o.start : d.start
  let end = isValidDate(o.end) ? o.end : d.end
  if (end < start) { start = d.start; end = d.end }
  return { theme, enabled: bool(o.enabled, d.enabled), start, end, particles: bool(o.particles, d.particles), lights: bool(o.lights, d.lights), greeting: bool(o.greeting, d.greeting) }
}

export const windowMs = (c: Pick<SeasonConfig, 'start' | 'end'>) => ({
  from: Date.parse(`${c.start}T00:00:00${NAIROBI}`),
  until: Date.parse(`${c.end}T00:00:00${NAIROBI}`) + DAY_MS, // exclusive
})

export function seasonStatus(c: SeasonConfig, now: number = Date.now()): SeasonStatus {
  if (!c.enabled) return 'disabled'
  const { from, until } = windowMs(c)
  if (now < from) return 'scheduled'
  if (now >= until) return 'expired'
  return 'active'
}

export const isSeasonActive = (c: SeasonConfig | null, now: number = Date.now()) => !!c && seasonStatus(c, now) === 'active'

// Whole days from today (Nairobi) until the decorations switch on / off. For the admin page.
export function daysUntil(isoDate: string, now: number = Date.now()): number {
  const today = new Date(now + 3 * 3600_000).toISOString().slice(0, 10)
  return Math.round((Date.parse(`${isoDate}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / DAY_MS)
}

export const SEASON_KEY = 'season_theme'
export const MOTION_KEY = 'ob_festive_motion'   // localStorage: 'off' when the visitor paused decorative motion
export const CACHE_KEY = 'ob_season_cfg'        // localStorage: last config, so the first paint matches
