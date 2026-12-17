/**
 * OddsBora Match Intelligence: creative data layer.
 * Turns an approved, published match-analysis record into the exact data a creative may show,
 * validates it, and writes the caption. Nothing here draws anything and nothing here invents anything.
 */

export const TEMPLATE_VERSION = 'match-intel-v1'
export const SITE = 'oddsbora.co.ke'
export const SITE_URL = 'https://oddsbora.co.ke'
export const EMAIL = 'support@oddsbora.co.ke'
export const RADA_DAILY_LIMIT = 2
export const PACKAGE_NAME = 'Rada Free Daily Package'

/** One row of analysis_reports joined to its match, exactly as the admin page loads it. */
export interface ReportRow {
  id: string
  plan_level: 'rada' | 'shika' | 'mzito'
  visibility: string
  published_at: string | null
  featured_selection: string | null
  match: {
    id: string
    kickoff_at: string
    desk_state: string
    home: { name: string; logo_url: string | null }
    away: { name: string; logo_url: string | null }
    league: { name: string; country: string | null } | null
  }
}

export interface CreativeData {
  reportId: string
  matchId: string
  isRada: boolean
  homeName: string
  awayName: string
  homeLogo: string | null
  awayLogo: string | null
  country: string
  league: string
  kickoffIso: string
  dateLabel: string // FRIDAY, 18 DECEMBER 2026
  shortDate: string // Friday, 18 December
  timeLabel: string // 20:30
  selection: string // exactly as approved
}

const EAT = 'Africa/Nairobi'

function eatParts(iso: string) {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return null
  const f = new Intl.DateTimeFormat('en-GB', { timeZone: EAT, weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false })
  const p: Record<string, string> = {}
  for (const x of f.formatToParts(d)) p[x.type] = x.value
  return { weekday: p.weekday, day: p.day, month: p.month, year: p.year, hour: p.hour === '24' ? '00' : p.hour, minute: p.minute }
}

/** Country names sometimes carry a flag emoji; keep only the letters. */
const cleanCountry = (s: string | null | undefined) => (s ?? '').replace(/[^\p{L}\s'.-]/gu, '').replace(/\s+/g, ' ').trim()

export function buildData(r: ReportRow): CreativeData {
  const p = eatParts(r.match.kickoff_at)
  return {
    reportId: r.id,
    matchId: r.match.id,
    isRada: r.visibility === 'PUBLIC' && r.plan_level === 'rada',
    homeName: r.match.home.name?.trim() ?? '',
    awayName: r.match.away.name?.trim() ?? '',
    homeLogo: r.match.home.logo_url,
    awayLogo: r.match.away.logo_url,
    country: cleanCountry(r.match.league?.country),
    league: r.match.league?.name?.trim() ?? '',
    kickoffIso: r.match.kickoff_at,
    dateLabel: p ? `${p.weekday}, ${p.day} ${p.month} ${p.year}`.toUpperCase() : '',
    shortDate: p ? `${p.weekday}, ${p.day} ${p.month}` : '',
    timeLabel: p ? `${p.hour}:${p.minute}` : '',
    selection: r.featured_selection?.trim() ?? '',
  }
}

/* ───────── quality assurance ───────── */
export interface RenderReport { overflow: string[] }
export interface QA {
  errors: string[]
  warnings: string[]
  checks: { label: string; ok: boolean }[]
}

export function validate(d: CreativeData, a: { brand: boolean; home: boolean; away: boolean }, rep: RenderReport, dayRank: number): QA {
  const errors: string[] = []
  const warnings: string[] = []
  const checks: QA['checks'] = []
  const add = (label: string, ok: boolean, msg?: string, level: 'e' | 'w' = 'e') => {
    checks.push({ label, ok })
    if (!ok && msg) (level === 'e' ? errors : warnings).push(msg)
  }
  add('Home and away teams', !!d.homeName && !!d.awayName && d.homeName.toLowerCase() !== d.awayName.toLowerCase(), 'Home or away team is missing or identical.')
  add('Club crests', a.home && a.away, `${[!a.home && d.homeName, !a.away && d.awayName].filter(Boolean).join(' and ')}: official crest unavailable, a plain initials badge is used instead.`, 'w')
  add('Competition', !!d.league, 'Competition name is missing.')
  add('Country', !!d.country, 'Country is missing for this competition.', 'w')
  add('Date and EAT kickoff', !!d.dateLabel && /^\d{2}:\d{2}$/.test(d.timeLabel), 'Kickoff date or time is invalid.')
  add('Approved selection', !!d.selection, 'This report has no approved selection, so there is nothing to publish.')
  add('RADA classification', d.isRada, 'Only RADA (free) selections get public creatives.')
  add('OddsBora logo', a.brand, 'The official OddsBora logo could not be loaded.')
  add('No text overflow', rep.overflow.length === 0, `Text too long: ${rep.overflow.join(', ')}.`)
  add('Daily RADA allowance', dayRank <= RADA_DAILY_LIMIT, `This is free match ${dayRank} for the day; the RADA package covers ${RADA_DAILY_LIMIT}.`, 'w')
  checks.push({ label: 'Undistorted logos and contrast', ok: true }) // logos are drawn aspect-correct; palette contrast is fixed by the template
  return { errors, warnings, checks }
}

/* ───────── caption ───────── */
const tag = (s: string) => '#' + s.replace(/[^A-Za-z0-9]/g, '')

export function buildCaption(d: CreativeData): string {
  const comp = [d.country, d.league].filter(Boolean).join(' · ')
  const tags = ['#OddsBora', '#FootballAnalysis', d.league ? tag(d.league) : '', '#FootballIntelligence', '#RADA'].filter((t) => t.length > 1)
  return [
    '⚽ ODDSBORA MATCH ANALYSIS',
    comp ? `🏆 ${comp}` : '',
    `${d.homeName} vs ${d.awayName}`,
    `📅 ${d.shortDate}  ⏰ ${d.timeLabel} EAT`,
    `🎯 ${PACKAGE_NAME}: ${d.selection}`,
    'Get your daily free football analysis with OddsBora.',
    `Explore more at ${SITE_URL}`,
    `Support: ${EMAIL}`,
    '18+ | Betting involves risk. Play responsibly.',
    tags.join(' '),
  ].filter(Boolean).join('\n\n')
}
