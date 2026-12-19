// Run: node --experimental-strip-types worker/season.smoke.mjs
// Tests the seasonal date logic (activation, expiry, manual disable, bad data). Pure logic only:
// it does not render anything or touch the network.
import { seasonStatus, isSeasonActive, parseConfig, defaultConfig, isValidDate, daysUntil, windowMs } from '../src/lib/seasonCore.ts'

let pass = 0, fail = 0
const ok = (name, cond) => { cond ? pass++ : fail++; console.log((cond ? 'PASS ' : 'FAIL ') + name) }
const at = (s) => Date.parse(s)            // ISO with explicit offset
const d = defaultConfig()

ok('defaults are 1 Dec 2026 to 2 Jan 2027, enabled', d.start === '2026-12-01' && d.end === '2027-01-02' && d.enabled && d.lights && d.particles && d.greeting)
ok('before start: scheduled', seasonStatus(d, at('2026-11-30T23:59:59+03:00')) === 'scheduled')
ok('first second of 1 Dec (Nairobi): active', seasonStatus(d, at('2026-12-01T00:00:00+03:00')) === 'active')
ok('21:00 UTC on 30 Nov is already 00:00 1 Dec in Nairobi: active', seasonStatus(d, at('2026-11-30T21:00:00Z')) === 'active')
ok('25 Dec midday: active', seasonStatus(d, at('2026-12-25T12:00:00+03:00')) === 'active')
ok('2 Jan 23:59:59 Nairobi: still active (end date inclusive)', seasonStatus(d, at('2027-01-02T23:59:59+03:00')) === 'active')
ok('3 Jan 00:00:00 Nairobi: expired', seasonStatus(d, at('2027-01-03T00:00:00+03:00')) === 'expired')
ok('expired stays expired a year later', seasonStatus(d, at('2027-12-25T12:00:00+03:00')) === 'expired')
ok('manual disable wins inside the window', seasonStatus({ ...d, enabled: false }, at('2026-12-25T12:00:00+03:00')) === 'disabled')
ok('isSeasonActive(null) is false (config not loaded yet)', isSeasonActive(null) === false)
ok('isSeasonActive true in window, false after', isSeasonActive(d, at('2026-12-20T10:00:00+03:00')) && !isSeasonActive(d, at('2027-02-01T10:00:00+03:00')))
ok('single-day window works', seasonStatus({ ...d, start: '2026-12-25', end: '2026-12-25' }, at('2026-12-25T18:00:00+03:00')) === 'active' && seasonStatus({ ...d, start: '2026-12-25', end: '2026-12-25' }, at('2026-12-26T00:00:00+03:00')) === 'expired')
const w = windowMs(d); ok('window is 33 days long', (w.until - w.from) / 86400000 === 33)

ok('isValidDate accepts real dates', isValidDate('2026-12-01') && isValidDate('2027-02-28'))
ok('isValidDate rejects roll-overs and junk', !isValidDate('2027-02-31') && !isValidDate('2026-13-01') && !isValidDate('12/01/2026') && !isValidDate(null) && !isValidDate(20261201))

ok('parseConfig(null) gives defaults', JSON.stringify(parseConfig(null)) === JSON.stringify(d))
ok('parseConfig ignores unknown theme', parseConfig({ theme: 'halloween' }).theme === 'christmas')
ok('parseConfig keeps valid admin values', (() => { const c = parseConfig({ enabled: false, start: '2026-12-10', end: '2026-12-31', lights: false, particles: false, greeting: false }); return !c.enabled && c.start === '2026-12-10' && c.end === '2026-12-31' && !c.lights && !c.particles && !c.greeting })())
ok('parseConfig rejects end before start (falls back to defaults)', (() => { const c = parseConfig({ start: '2026-12-20', end: '2026-12-10' }); return c.start === d.start && c.end === d.end })())
ok('parseConfig rejects bad dates and non-boolean flags', (() => { const c = parseConfig({ start: 'soon', end: '2027-02-31', enabled: 'yes', lights: 1 }); return c.start === d.start && c.end === d.end && c.enabled === true && c.lights === true })())
ok('parseConfig survives odd input types', [undefined, 5, 'x', [], true].every((x) => parseConfig(x).theme === 'christmas'))

ok('daysUntil counts Nairobi calendar days', daysUntil('2026-12-25', at('2026-12-19T22:30:00Z')) === 5)   // 20 Dec 01:30 Nairobi
ok('daysUntil is 0 on the day', daysUntil('2026-12-25', at('2026-12-25T09:00:00+03:00')) === 0)

console.log(`\n${pass} passed, ${fail} failed`)
process.exit(fail ? 1 : 0)
