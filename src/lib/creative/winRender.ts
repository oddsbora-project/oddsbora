/**
 * OddsBora Win Proof: renderer (template `win-proof-v1`).
 * Poster 1920x1200 and landscape video 1920x1080 (15 s) for a pick that has WON.
 * Same palette, logo, crests and stadium as the match-intelligence template, plus the APPROVED stamp,
 * the final score and, from three wins in a row, a flame streak badge.
 */
import { SITE, EMAIL, type RenderReport } from './data'
import { STREAK_BADGE_MIN, type WinData } from './winData'
import type { Assets } from './assets'
import { kit, recordFrames, POSTER_SIZE, VIDEO_SIZE } from './render'

const { stadium, crest, logoBadge, chip, fit, rr, spaced, seg, lerp, rng, sprite, imgId, bgFor, NAVY, GREEN, WHITE, STEEL, FONT } = kit
type Ctx = CanvasRenderingContext2D
export const WIN_VIDEO_SECONDS = 15
const FIRE_A = '#FF5A1F', FIRE_B = '#FFB02E', FIRE_C = '#FFE27A'

/** Progress of every element, 0 to 1. The poster uses 1 everywhere. */
interface Frame { header: number; comp: number; home: number; away: number; vs: number; score: number; date: number; panel: number; streak: number; foot: number; stampT: number; now: number; dim: number }
const FULL: Frame = { header: 1, comp: 1, home: 1, away: 1, vs: 1, score: 1, date: 1, panel: 1, streak: 1, foot: 1, stampT: 99, now: 0, dim: 1 }

/* ───────── pieces ───────── */
function flame(c: Ctx, x: number, y: number, h: number, t: number) {
  const sway = Math.sin(t * 9) * h * 0.045
  const layers: [string, string, number][] = [[FIRE_A, FIRE_B, 1], [FIRE_B, FIRE_C, 0.62]]
  for (const [a, b, k] of layers) {
    const hh = h * k * (1 + Math.sin(t * 13 + k) * 0.03), w = h * 0.6 * k
    const g = c.createLinearGradient(x, y, x, y - hh); g.addColorStop(0, a); g.addColorStop(1, b)
    c.fillStyle = g; c.beginPath(); c.moveTo(x, y)
    c.bezierCurveTo(x - w * 0.8, y - hh * 0.04, x - w * 0.62, y - hh * 0.55, x + sway * k, y - hh)
    c.bezierCurveTo(x + w * 0.22 + sway, y - hh * 0.62, x + w * 0.95, y - hh * 0.48, x + w * 0.66, y - hh * 0.14)
    c.bezierCurveTo(x + w * 0.52, y + hh * 0.03, x + w * 0.2, y + hh * 0.01, x, y)
    c.fill()
  }
}

function streakBadge(c: Ctx, xRight: number, y: number, h: number, n: number, now: number, pop = 1) {
  const text = `${n} WINS IN A ROW`
  spaced(c, `${h * 0.05}px`); c.font = `900 ${h * 0.4}px ${FONT}`
  const w = c.measureText(text).width + h * 1.6
  c.save(); c.translate(xRight - w / 2, y + h / 2); c.scale(pop, pop); c.translate(-(xRight - w / 2), -(y + h / 2))
  const x0 = xRight - w
  c.save(); c.shadowColor = 'rgba(255,120,30,.6)'; c.shadowBlur = 36
  c.fillStyle = 'rgba(7,24,43,.92)'; rr(c, x0, y, w, h, h / 2); c.fill(); c.restore()
  const g = c.createLinearGradient(x0, y, x0 + w, y); g.addColorStop(0, FIRE_A); g.addColorStop(1, FIRE_B)
  c.strokeStyle = g; c.lineWidth = 4; rr(c, x0, y, w, h, h / 2); c.stroke()
  flame(c, x0 + h * 0.62, y + h * 0.82, h * 0.62, now)
  c.fillStyle = FIRE_C; c.textAlign = 'left'; c.textBaseline = 'middle'; c.fillText(text, x0 + h * 1.12, y + h / 2 + 2)
  spaced(c, '0px'); c.restore()
}

/** The APPROVED stamp: double border, check mark, worn ink. Cached as a sprite. */
function stampSprite() {
  const w = 760, h = 340
  return sprite('win-stamp', w, h, (g) => {
    const X = 50, Y = 50, bw = w - 100, bh = h - 100, ink = '#19E56E'
    g.fillStyle = 'rgba(7,24,43,.66)'; rr(g, X, Y, bw, bh, 26); g.fill()
    g.strokeStyle = ink; g.lineWidth = 11; rr(g, X, Y, bw, bh, 26); g.stroke()
    g.lineWidth = 3; rr(g, X + 20, Y + 20, bw - 40, bh - 40, 16); g.stroke()
    // check mark in a ring
    const rx = X + 100, cy = Y + bh / 2 + 8
    g.lineWidth = 9; g.beginPath(); g.arc(rx, cy, 54, 0, Math.PI * 2); g.stroke()
    g.lineWidth = 14; g.lineCap = 'round'; g.lineJoin = 'round'; g.beginPath(); g.moveTo(rx - 26, cy + 2); g.lineTo(rx - 6, cy + 23); g.lineTo(rx + 29, cy - 22); g.stroke()
    // words, fitted to the space right of the ring
    const tx0 = X + 100 + 54 + 36, tw = X + bw - 40 - tx0, tc = tx0 + tw / 2
    g.fillStyle = ink; g.textAlign = 'center'; g.textBaseline = 'middle'
    let fs = 78; spaced(g, '5px'); g.font = `900 ${fs}px ${FONT}`
    while (g.measureText('APPROVED').width > tw && fs > 30) { fs -= 2; g.font = `900 ${fs}px ${FONT}` }
    g.fillText('APPROVED', tc + 2, cy - 26)
    spaced(g, '14px'); g.font = `900 56px ${FONT}`; g.fillText('WON', tc + 7, cy + 44)
    spaced(g, '5px'); g.font = `700 17px ${FONT}`; g.fillText('ODDSBORA VERIFIED RESULT', X + bw / 2, Y + 40)
    spaced(g, '0px')
    // worn ink: remove small specks and scratches
    const r = rng(11)
    g.globalCompositeOperation = 'destination-out'
    for (let i = 0; i < 260; i++) { g.globalAlpha = 0.25 + r() * 0.55; g.beginPath(); g.arc(X + r() * bw, Y + r() * bh, 0.8 + r() * 2.2, 0, Math.PI * 2); g.fill() }
    g.lineWidth = 1.5
    for (let i = 0; i < 14; i++) { g.globalAlpha = 0.35; const x = X + r() * bw, y = Y + r() * bh; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r() - 0.5) * 70, y + (r() - 0.5) * 16); g.stroke() }
    g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'
  })
}

function drawStamp(c: Ctx, cx: number, cy: number, ts: number) {
  if (ts < 0) return
  // slam: big and fast, overshoot, then settle
  const base = 0.82
  const k = base * (ts < 0.18 ? lerp(2.6, 0.94, ts / 0.18) : ts < 0.32 ? lerp(0.94, 1, (ts - 0.18) / 0.14) : 1)
  const a = Math.min(1, ts / 0.08)
  const sp = stampSprite()
  c.save(); c.globalAlpha *= a; c.translate(cx, cy); c.rotate(-0.14); c.scale(k, k)
  c.shadowColor = 'rgba(25,229,110,.55)'; c.shadowBlur = 40
  c.drawImage(sp, -sp.width / 2, -sp.height / 2); c.restore()
}

function pickPanel(c: Ctx, d: WinData, x: number, y: number, w: number, h: number, rep: RenderReport | undefined, wipe: number) {
  c.save()
  if (wipe < 1) { c.beginPath(); c.rect(x - 40, y - 40, (w + 80) * wipe, h + 80); c.clip() }
  const g = c.createLinearGradient(x, y, x + w, y + h); g.addColorStop(0, GREEN); g.addColorStop(1, '#27D170')
  c.save(); c.shadowColor = 'rgba(22,185,87,.45)'; c.shadowBlur = 50; c.shadowOffsetY = 14
  c.fillStyle = g; rr(c, x, y, w, h, h * 0.2); c.fill(); c.restore()
  c.fillStyle = 'rgba(255,255,255,.13)'; rr(c, x, y, w, h * 0.5, h * 0.2); c.fill()
  c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = NAVY
  const label = d.odds != null && d.odds > 1 ? `ODDSBORA'S PICK   ·   ODDS ${d.odds.toFixed(2)}` : "ODDSBORA'S PICK"
  spaced(c, '6px'); c.font = `800 ${Math.round(h * 0.135)}px ${FONT}`
  c.fillText(label, x + w * 0.44, y + h * 0.25); spaced(c, '0px')
  fit(c, d.selection, w * 0.72, Math.round(h * 0.46), Math.round(h * 0.2), '900', rep, 'selection')
  c.fillText(d.selection, x + w * 0.44, y + h * 0.68)
  c.restore()
}

/* ───────── one drawing routine for the poster and every video frame ───────── */
function draw(c: Ctx, W: number, H: number, d: WinData, A: Assets, f: Frame, rep?: RenderReport) {
  const cx = W / 2
  const poster = H > 1100
  const L = poster
    ? { ty: 500, pill: 790, py: 880, ph: 184, f1: 1128, f2: 1166 }
    : { ty: 450, pill: 740, py: 800, ph: 168, f1: 1026, f2: 1058 }
  const r = 140, off = 520
  const block = (alpha: number, dx: number, dy: number, fn: () => void) => {
    if (alpha <= 0.001) return
    c.save(); c.globalAlpha = Math.min(1, alpha) * f.dim; c.translate(dx, dy); fn(); c.restore()
  }
  c.textBaseline = 'middle'

  // header
  block(f.header, 0, (1 - f.header) * -24, () => {
    logoBadge(c, A.brand, 84, 56, 104)
    c.textAlign = 'left'; c.fillStyle = WHITE
    spaced(c, '8px'); c.font = `800 46px ${FONT}`; c.fillText('ODDSBORA', 216, 92)
    c.fillStyle = STEEL; spaced(c, '6px'); c.font = `600 19px ${FONT}`; c.fillText('AI SPORTS INTELLIGENCE', 218, 138); spaced(c, '0px')
    chip(c, d.packageLabel, W - 84, 72, 70, 28, 'right')
  })
  // streak badge (flame)
  if (d.streak >= STREAK_BADGE_MIN) {
    const pop = f.streak < 1 ? 0.6 + 0.4 * f.streak + Math.sin(f.streak * Math.PI) * 0.15 : 1
    block(f.streak, 0, 0, () => streakBadge(c, W - 84, 160, 70, d.streak, f.now, pop))
  }

  // competition
  block(f.comp, 0, (1 - f.comp) * 18, () => {
    c.textAlign = 'center'
    if (d.country) { c.fillStyle = STEEL; spaced(c, '9px'); c.font = `700 22px ${FONT}`; c.fillText(d.country.toUpperCase(), cx, 232); spaced(c, '0px') }
    c.fillStyle = WHITE; fit(c, d.league.toUpperCase(), 1000, 50, 28, '800', rep, 'competition'); c.fillText(d.league.toUpperCase(), cx, 284)
    const lw = c.measureText(d.league.toUpperCase()).width / 2
    c.fillStyle = 'rgba(143,163,183,.45)'; c.fillRect(cx - lw - 160, 283, 110, 2); c.fillRect(cx + lw + 50, 283, 110, 2)
  })

  // teams
  const team = (img: HTMLImageElement | null, name: string, x: number, p: number, dir: number) => block(p, (1 - p) * 320 * dir, 0, () => {
    const cs = sprite(`wcrest:${imgId(img)}:${name}:${r}`, 2 * (r + 90), 2 * (r + 90), (g) => crest(g, img, name, r + 90, r + 90, r))
    c.drawImage(cs, x - r - 90, L.ty - r - 90)
    c.fillStyle = WHITE; c.textAlign = 'center'; fit(c, name, 640, 58, 30, '800', rep, name === d.homeName ? 'home team' : 'away team'); c.fillText(name, x, L.ty + r + 60)
  })
  team(A.home, d.homeName, cx - off, f.home, -1)
  team(A.away, d.awayName, cx + off, f.away, 1)

  // VS, then the final score
  const vsA = f.vs * (1 - f.score)
  block(vsA, 0, 0, () => {
    const vg = c.createLinearGradient(cx, L.ty - 58, cx, L.ty + 58); vg.addColorStop(0, '#2FD474'); vg.addColorStop(1, GREEN)
    c.save(); c.shadowColor = 'rgba(22,185,87,.5)'; c.shadowBlur = 40; c.fillStyle = vg; c.beginPath(); c.arc(cx, L.ty, 58, 0, Math.PI * 2); c.fill(); c.restore()
    c.fillStyle = NAVY; c.textAlign = 'center'; c.font = `900 44px ${FONT}`; c.fillText('VS', cx, L.ty + 2)
  })
  if (f.score > 0.001) {
    const pop = f.score < 1 ? 1.35 - 0.35 * f.score : 1
    block(Math.min(1, f.score * 2), 0, 0, () => {
      const sw = 470, sh = 196
      c.save(); c.translate(cx, L.ty); c.scale(pop, pop)
      c.save(); c.shadowColor = 'rgba(22,185,87,.55)'; c.shadowBlur = 50
      c.fillStyle = 'rgba(7,24,43,.9)'; rr(c, -sw / 2, -sh / 2, sw, sh, 34); c.fill(); c.restore()
      c.strokeStyle = GREEN; c.lineWidth = 5; rr(c, -sw / 2, -sh / 2, sw, sh, 34); c.stroke()
      c.textAlign = 'center'; c.fillStyle = GREEN; spaced(c, '10px'); c.font = `800 23px ${FONT}`; c.fillText('FULL TIME', 5, -sh / 2 + 36); spaced(c, '0px')
      c.fillStyle = WHITE; c.font = `900 118px ${FONT}`; c.fillText(`${d.homeScore}  –  ${d.awayScore}`, 0, 22)
      c.restore()
    })
  }

  // date
  block(f.date, 0, (1 - f.date) * 30, () => {
    const info = `${d.dateLabel}   ·   ${d.timeLabel} EAT`
    c.textAlign = 'center'; spaced(c, '3px'); c.font = `700 30px ${FONT}`
    const iw = Math.min(1500, c.measureText(info).width + 110)
    c.fillStyle = 'rgba(13,41,64,.88)'; rr(c, cx - iw / 2, L.pill, iw, 70, 35); c.fill()
    c.strokeStyle = 'rgba(143,163,183,.5)'; c.lineWidth = 2; c.stroke()
    c.fillStyle = WHITE; c.fillText(info, cx + 1, L.pill + 36); spaced(c, '0px')
  })

  // pick panel, then the stamp across its right corner
  const px = 130, pw = 1260
  if (f.panel > 0.001) {
    const key = `wpanel:${d.selection}:${d.odds}:${pw}:${L.ph}`
    const pad = 90
    const ps = sprite(key, pw + 2 * pad, L.ph + 2 * pad, (g) => pickPanel(g, d, pad, pad, pw, L.ph, rep, 1))
    if (rep) pickPanel(document.createElement('canvas').getContext('2d')!, d, 0, 0, pw, L.ph, rep, 1) // records overflow only
    c.save(); c.globalAlpha = Math.min(1, f.panel * 2) * f.dim
    c.beginPath(); c.rect(px - pad, L.py - pad, (pw + 2 * pad) * f.panel, L.ph + 2 * pad); c.clip()
    c.drawImage(ps, px - pad, L.py - pad); c.restore()
  }
  c.save(); c.globalAlpha = f.dim; drawStamp(c, W - 320, L.py + L.ph * 0.42, f.stampT); c.restore()

  // footer
  block(f.foot, 0, 0, () => {
    c.textAlign = 'center'
    c.fillStyle = WHITE; c.font = `800 28px ${FONT}`; c.fillText(`${SITE}   ·   ${EMAIL}`, cx, L.f1)
    c.fillStyle = STEEL; spaced(c, '1px'); c.font = `600 20px ${FONT}`; c.fillText('18+   ·   Betting involves risk   ·   Play responsibly', cx, L.f2); spaced(c, '0px')
  })
}

/* ───────── poster ───────── */
export function renderWinPoster(canvas: HTMLCanvasElement, d: WinData, A: Assets, rep?: RenderReport) {
  const [W, H] = POSTER_SIZE
  canvas.width = W; canvas.height = H
  const c = canvas.getContext('2d')!
  spaced(c, '0px'); c.shadowColor = 'transparent'
  stadium(c, W, H, 0, A.stadium)
  draw(c, W, H, d, A, { ...FULL, now: 0.4 }, rep)
}

/* ───────── video (15 s). Beats follow public/sound/oddsbora-signature.mp3: hit 0 s, climax 9.3 s, signature 12.4 s ───────── */
const T = { slam: 9.31, close: 12.0, notes: [12.41, 12.83, 13.24] }

export function renderWinFrame(canvas: HTMLCanvasElement, d: WinData, A: Assets, t: number, rep?: RenderReport) {
  const [W, H] = VIDEO_SIZE
  if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H }
  const c = canvas.getContext('2d')!
  spaced(c, '0px'); c.shadowColor = 'transparent'; c.globalAlpha = 1
  const cx = W / 2

  const ts = t - T.slam
  const shake = ts >= 0 && ts < 0.4 ? Math.sin(ts * 90) * (1 - ts / 0.4) * 12 : 0
  const z = 1 + 0.05 * Math.min(1, t / WIN_VIDEO_SECONDS)
  c.save(); c.translate(shake, -shake * 0.6)
  c.save(); c.translate(cx, H / 2); c.scale(z, z); c.translate(-cx, -H / 2); c.drawImage(bgFor(A, W, H), 0, 0); c.restore()

  const closeF = seg(t, T.close, 0.7)
  const f: Frame = {
    header: seg(t, 0.1, 0.6), comp: seg(t, 0.5, 0.7), home: seg(t, 1.0, 0.8), away: seg(t, 1.5, 0.8), vs: seg(t, 2.0, 0.4),
    score: seg(t, 6.2, 0.5), date: seg(t, 2.6, 0.7), panel: seg(t, 3.6, 1.0), streak: seg(t, 10.0, 0.5), foot: seg(t, 10.4, 0.7),
    stampT: ts, now: t, dim: 1 - closeF,
  }
  draw(c, W, H, d, A, f, rep)

  // impact flashes: score reveal, then the stamp
  const fl1 = t >= 6.2 ? 0.12 * (1 - seg(t, 6.2, 0.4)) : 0
  const fl2 = ts >= 0 ? 0.28 * (1 - seg(t, T.slam, 0.5)) : 0
  if (fl1 + fl2 > 0.01) { c.save(); c.globalAlpha = fl1 + fl2; c.fillStyle = WHITE; c.fillRect(0, 0, W, H); c.restore() }
  if (ts >= 0.1 && ts < 1.2) { // shockwave from the stamp
    const p = seg(t, T.slam + 0.1, 1.0), by = 800 + 168 * 0.42
    c.save(); c.strokeStyle = `rgba(25,229,110,${0.65 * (1 - p)})`; c.lineWidth = 6; c.beginPath(); c.arc(W - 320, by, 60 + p * 420, 0, Math.PI * 2); c.stroke(); c.restore()
  }
  c.restore()

  // closing brand card with the three-note signature lighting up
  if (closeF > 0.001) { c.save(); c.globalAlpha = 0.5 * closeF; c.fillStyle = '#02080F'; c.fillRect(0, 0, W, H); c.restore() }
  const cl = seg(t, T.close + 0.2, 0.8)
  if (cl > 0.001) {
    c.save(); c.globalAlpha = cl; c.textAlign = 'center'; c.textBaseline = 'middle'
    const bs = sprite(`wbadge240:${imgId(A.brand)}`, 320, 320, (g) => logoBadge(g, A.brand, 40, 40, 240))
    c.drawImage(bs, cx - 160, 170)
    c.fillStyle = WHITE; spaced(c, '16px'); c.font = `900 104px ${FONT}`; c.fillText('ODDSBORA', cx + 8, 560)
    c.fillStyle = STEEL; spaced(c, '12px'); c.font = `600 28px ${FONT}`; c.fillText('AI SPORTS INTELLIGENCE', cx + 6, 636)
    c.fillStyle = GREEN; spaced(c, '2px'); c.font = `800 64px ${FONT}`; c.fillText(SITE, cx, 750)
    c.fillStyle = WHITE; c.font = `600 30px ${FONT}`; c.fillText(EMAIL, cx, 820)
    spaced(c, '0px')
    // three notes: each lights up on its beat
    T.notes.forEach((nt, i) => {
      const lit = t >= nt ? 1 - 0.55 * seg(t, nt, 1.2) : 0
      const x = cx + (i - 1) * 74, y = 900 - i * 14
      c.fillStyle = `rgba(22,185,87,${0.25 + 0.75 * lit})`
      if (lit > 0.2) { c.save(); c.shadowColor = 'rgba(22,185,87,.8)'; c.shadowBlur = 24 * lit; c.beginPath(); c.arc(x, y, 14, 0, Math.PI * 2); c.fill(); c.restore() }
      else { c.beginPath(); c.arc(x, y, 14, 0, Math.PI * 2); c.fill() }
    })
    c.fillStyle = STEEL; spaced(c, '2px'); c.font = `600 24px ${FONT}`; c.fillText('18+   ·   Betting involves risk   ·   Play responsibly', cx, 985); spaced(c, '0px')
    c.restore()
  }
  const out = seg(t, WIN_VIDEO_SECONDS - 0.6, 0.6)
  if (out > 0.001) { c.save(); c.globalAlpha = out; c.fillStyle = '#02080F'; c.fillRect(0, 0, W, H); c.restore() }
}

export function recordWinVideo(d: WinData, A: Assets, onProgress?: (p: number) => void) {
  return recordFrames((cv, t) => renderWinFrame(cv, d, A, t), WIN_VIDEO_SECONDS, 'result', onProgress)
}
