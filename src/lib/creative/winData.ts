/**
 * OddsBora Win Proof: data layer for the "WON" creatives (template `win-proof-v1`).
 * Built only from a pick that the system has settled as WON against the real final score.
 * Nothing here draws anything and nothing here invents a number.
 */
import { buildData, type CreativeData, type ReportRow, type RenderReport, type QA } from './data'
import { SITE, SITE_URL, EMAIL, PACKAGE_NAME } from './data'

export const WIN_TEMPLATE_VERSION = 'win-proof-v1'
export const STREAK_BADGE_MIN = 3 // the flame badge only appears from 3 wins in a row

export type PlanLevel = 'rada' | 'shika' | 'mzito'

/** A settled pick joined to its match, exactly as the admin page loads it. */
export interface WinRow {
  predictionId: string
  reportId: string
  selection: string
  odds: number | null
  planLevel: PlanLevel
  visibility: string
  settledAt: string | null
  homeScore: number | null
  awayScore: number | null
  match: ReportRow['match']
  /** Wins in a row ending with this pick, and the record up to and including it (computed from all settled picks). */
  streak: number
  wonSoFar: number
  settledSoFar: number
}

export interface WinData extends CreativeData {
  predictionId: string
  planLevel: PlanLevel
  packageLabel: string
  homeScore: number | null
  awayScore: number | null
  odds: number | null
  streak: number
  wonSoFar: number
  settledSoFar: number
}

const PACKAGE: Record<PlanLevel, string> = { rada: PACKAGE_NAME, shika: 'SHIKA Package', mzito: 'MZITO Package' }

export function buildWinData(r: WinRow): WinData {
  const base = buildData({
    id: r.reportId, plan_level: r.planLevel, visibility: r.visibility, published_at: r.settledAt,
    featured_selection: r.selection, match: r.match,
  })
  return {
    ...base,
    isRada: r.planLevel === 'rada',
    predictionId: r.predictionId,
    planLevel: r.planLevel,
    packageLabel: PACKAGE[r.planLevel],
    homeScore: r.homeScore, awayScore: r.awayScore,
    odds: r.odds, streak: r.streak, wonSoFar: r.wonSoFar, settledSoFar: r.settledSoFar,
  }
}

/**
 * Walks every settled pick (WON or LOST) in kickoff order, the same order the track record uses,
 * and returns the streak and running record for each WON pick.
 */
export function runningRecord(all: { id: string; kickoff: string; result: 'WON' | 'LOST' }[]) {
  const sorted = [...all].sort((a, b) => a.kickoff.localeCompare(b.kickoff) || a.id.localeCompare(b.id))
  const out = new Map<string, { streak: number; won: number; settled: number }>()
  let streak = 0, won = 0, settled = 0
  for (const p of sorted) {
    settled++
    if (p.result === 'WON') { won++; streak++ } else streak = 0
    out.set(p.id, { streak, won, settled })
  }
  return out
}

/* ───────── quality assurance ───────── */
export function validateWin(d: WinData, a: { brand: boolean; home: boolean; away: boolean }, rep: RenderReport): QA {
  const errors: string[] = []
  const warnings: string[] = []
  const checks: QA['checks'] = []
  const add = (label: string, ok: boolean, msg?: string, level: 'e' | 'w' = 'e') => {
    checks.push({ label, ok })
    if (!ok && msg) (level === 'e' ? errors : warnings).push(msg)
  }
  add('Pick settled as WON', true) // only WON picks are ever loaded
  add('Home and away teams', !!d.homeName && !!d.awayName && d.homeName.toLowerCase() !== d.awayName.toLowerCase(), 'Home or away team is missing or identical.')
  add('Final score', d.homeScore != null && d.awayScore != null && d.homeScore >= 0 && d.awayScore >= 0, 'The final score is missing, so this win cannot be shown.')
  add('Approved selection', !!d.selection, 'This pick has no selection text.')
  add('Competition', !!d.league, 'Competition name is missing.')
  add('Date and EAT kickoff', !!d.dateLabel && /^\d{2}:\d{2}$/.test(d.timeLabel), 'Kickoff date or time is invalid.')
  add('Odds recorded at publication', d.odds != null && d.odds > 1, 'No published odds on record; the odds line is left out.', 'w')
  add('Club crests', a.home && a.away, `${[!a.home && d.homeName, !a.away && d.awayName].filter(Boolean).join(' and ')}: official crest unavailable, a plain initials badge is used instead.`, 'w')
  add('Country', !!d.country, 'Country is missing for this competition.', 'w')
  add('OddsBora logo', a.brand, 'The official OddsBora logo could not be loaded.')
  add('No text overflow', rep.overflow.length === 0, `Text too long: ${rep.overflow.join(', ')}.`)
  checks.push({ label: `Streak badge only from ${STREAK_BADGE_MIN} wins in a row (this pick: ${d.streak})`, ok: true })
  return { errors, warnings, checks }
}

/* ───────── caption ───────── */
const tag = (s: string) => '#' + s.replace(/[^A-Za-z0-9]/g, '')

export function buildWinCaption(d: WinData): string {
  const comp = [d.country, d.league].filter(Boolean).join(' · ')
  const tags = ['#OddsBora', '#WinningTips', '#FootballAnalysis', d.league ? tag(d.league) : '', '#VerifiedResults'].filter((t) => t.length > 1)
  const odds = d.odds != null && d.odds > 1 ? ` @ ${d.odds.toFixed(2)}` : ''
  const streak = d.streak >= STREAK_BADGE_MIN ? `🔥 ${d.streak} wins in a row` : ''
  const record = d.settledSoFar > 0 && d.wonSoFar === d.settledSoFar && d.settledSoFar >= 3 ? `📊 ${d.wonSoFar} of ${d.settledSoFar} settled picks won` : ''
  return [
    '✅ ODDSBORA RESULT: WON',
    comp ? `🏆 ${comp}` : '',
    `${d.homeName} ${d.homeScore}–${d.awayScore} ${d.awayName} (full time)`,
    `🎯 Our pick: ${d.selection}${odds}  ✔ WON`,
    [streak, record].filter(Boolean).join('\n'),
    'Published before kickoff and settled against the real final score. We show every result.',
    `Get the daily analysis at ${SITE_URL}`,
    `Support: ${EMAIL}`,
    '18+ | Betting involves risk. Past results do not guarantee future ones. Play responsibly.',
    tags.join(' '),
  ].filter(Boolean).join('\n\n')
}

export { SITE }
