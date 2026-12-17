/**
 * OddsBora Match Intelligence: deterministic renderer (template `match-intel-v1`).
 * Draws the 1920x1080 landscape poster and the 1080x1920 vertical video from a CreativeData record.
 * All text, crests and branding come from the record and the official assets; nothing is generated.
 */
import { SITE, EMAIL, PACKAGE_NAME, type CreativeData, type RenderReport } from './data'
import type { Assets } from './assets'

const NAVY = '#07182B', MID = '#0D2940', GREEN = '#16B957', WHITE = '#FFFFFF', STEEL = '#8FA3B7'
const FONT = "Inter, Roboto, 'Helvetica Neue', Arial, sans-serif"

export const POSTER_SIZE: [number, number] = [1920, 1200]
export const VIDEO_SIZE: [number, number] = [1080, 1920]
export const VIDEO_SECONDS = 9.2

type Ctx = CanvasRenderingContext2D

/* ───────── helpers ───────── */
const spaced = (c: Ctx, v: string) => { (c as Ctx & { letterSpacing?: string }).letterSpacing = v }
function rr(c: Ctx, x: number, y: number, w: number, h: number, r: number) {
  c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath()
}
function contain(c: Ctx, img: HTMLImageElement, cx: number, cy: number, box: number) {
  const iw = img.naturalWidth || img.width || box
  const ih = img.naturalHeight || img.height || box
  const k = Math.min(box / iw, box / ih) // one scale for both axes: crests are never stretched
  c.drawImage(img, cx - (iw * k) / 2, cy - (ih * k) / 2, iw * k, ih * k)
}
/** Shrinks text to fit; records an overflow if it still does not fit at the minimum size. */
function fit(c: Ctx, text: string, max: number, size: number, min: number, weight: string, rep: RenderReport | undefined, label: string) {
  let s = size
  c.font = `${weight} ${s}px ${FONT}`
  while (c.measureText(text).width > max && s > min) { s -= 2; c.font = `${weight} ${s}px ${FONT}` }
  if (c.measureText(text).width > max && rep && !rep.overflow.includes(label)) rep.overflow.push(label)
  return s
}
const ease = (x: number) => { const k = Math.max(0, Math.min(1, x)); return 1 - Math.pow(1 - k, 3) }
const seg = (t: number, s: number, d: number) => ease((t - s) / d)
function rng(seed: number) { let s = seed >>> 0; return () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296 }

/* ───────── cinematic night-stadium background (shared by poster and video) ───────── */
/** Diagonal repeating ODDSBORA wordmark pattern across the whole frame. */
function watermarkPattern(c: Ctx, W: number, H: number) {
  const fs = Math.round(Math.min(W, H) * 0.044)
  c.save(); c.translate(W / 2, H / 2); c.rotate(-0.52)
  c.textAlign = 'left'; c.textBaseline = 'middle'; c.fillStyle = 'rgba(255,255,255,.05)'
  spaced(c, `${Math.round(fs * 0.18)}px`); c.font = `900 ${fs}px ${FONT}`
  const tw = c.measureText('ODDSBORA').width, gx = tw + fs * 1.6, gy = fs * 2.7
  const R = Math.hypot(W, H) / 2 + gx
  let row = 0
  for (let y = -R; y <= R; y += gy, row++) {
    const off = (row % 2) * (gx / 2)
    for (let x = -R - gx + off; x <= R; x += gx) c.fillText('ODDSBORA', x, y)
  }
  c.restore(); spaced(c, '0px')
}

function cover(c: Ctx, img: HTMLImageElement, W: number, H: number) {
  const k = Math.max(W / img.naturalWidth, H / img.naturalHeight)
  const w = img.naturalWidth * k, h = img.naturalHeight * k
  c.drawImage(img, (W - w) / 2, (H - h) / 2, w, h)
}

function stadium(c: Ctx, W: number, H: number, ph = 0, photo: HTMLImageElement | null = null) {
  if (photo) {
    // real stadium photograph, darkened so it stays behind the match information
    cover(c, photo, W, H)
    const sc = c.createLinearGradient(0, 0, 0, H)
    sc.addColorStop(0, 'rgba(7,24,43,.80)'); sc.addColorStop(0.45, 'rgba(7,24,43,.58)'); sc.addColorStop(1, 'rgba(7,24,43,.90)')
    c.fillStyle = sc; c.fillRect(0, 0, W, H)
    const gl = c.createRadialGradient(W / 2, H * 0.15, 0, W / 2, H * 0.15, Math.max(W, H) * 0.6)
    gl.addColorStop(0, 'rgba(160,210,255,.12)'); gl.addColorStop(1, 'rgba(160,210,255,0)')
    c.fillStyle = gl; c.fillRect(0, 0, W, H)
    watermarkPattern(c, W, H)
    const vg = c.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.4, W / 2, H / 2, Math.max(W, H) * 0.75)
    vg.addColorStop(0, 'rgba(2,8,18,0)'); vg.addColorStop(1, 'rgba(2,8,18,.6)')
    c.fillStyle = vg; c.fillRect(0, 0, W, H)
    return
  }
  const sky = c.createLinearGradient(0, 0, 0, H)
  sky.addColorStop(0, '#030a14'); sky.addColorStop(0.42, NAVY); sky.addColorStop(0.68, MID); sky.addColorStop(1, '#050f1b')
  c.fillStyle = sky; c.fillRect(0, 0, W, H)

  const horizon = H * 0.56
  const R = Math.max(W, H)
  // floodlight glow and soft beams
  const lights: [number, number, boolean][] = [[0.04, 0.06, false], [0.96, 0.06, false], [0.3, 0.028, true], [0.7, 0.028, true]]
  for (const [fx, fy, head] of lights) {
    const x = W * fx, y = H * fy
    const g = c.createRadialGradient(x, y, 0, x, y, R * 0.36)
    g.addColorStop(0, `rgba(190,220,255,${0.26 + Math.sin(ph + fx * 9) * 0.02})`); g.addColorStop(1, 'rgba(190,220,255,0)')
    c.fillStyle = g; c.fillRect(0, 0, W, H)
    const bg = c.createLinearGradient(x, y, W / 2, horizon)
    bg.addColorStop(0, 'rgba(190,220,255,.07)'); bg.addColorStop(1, 'rgba(190,220,255,0)')
    c.fillStyle = bg
    c.beginPath(); c.moveTo(x - 14, y); c.lineTo(x + 14, y); c.lineTo(W / 2 + (fx < 0.5 ? 260 : -60), horizon); c.lineTo(W / 2 - (fx < 0.5 ? 60 : -260), horizon); c.closePath(); c.fill()
    // lamp head: a small grid of bright points
    if (head) { c.fillStyle = 'rgba(235,245,255,.95)'; for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) c.fillRect(x - 30 + i * 17, y - 18 + j * 14, 11, 8) }
  }

  // stands and crowd: dark band with soft bokeh
  const stand = c.createLinearGradient(0, horizon - H * 0.12, 0, horizon + 8)
  stand.addColorStop(0, 'rgba(2,8,16,0)'); stand.addColorStop(1, 'rgba(2,8,16,.88)')
  c.fillStyle = stand; c.fillRect(0, horizon - H * 0.12, W, H * 0.12 + 8)
  const rnd = rng(7)
  const cols = ['255,255,255', '120,200,255', '22,185,87', '255,214,120']
  for (let i = 0; i < 160; i++) {
    const x = rnd() * W, y = horizon - H * 0.10 + rnd() * H * 0.10, r = 1.5 + rnd() * 3.2
    c.fillStyle = `rgba(${cols[Math.floor(rnd() * cols.length)]},${0.10 + rnd() * 0.2})`
    c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill()
  }

  // pitch in perspective with subtle mowing stripes
  const pitch = c.createLinearGradient(0, horizon, 0, H)
  pitch.addColorStop(0, 'rgba(16,47,39,.95)'); pitch.addColorStop(1, 'rgba(6,20,22,.98)')
  c.fillStyle = pitch; c.fillRect(0, horizon, W, H - horizon)
  const n = 9
  for (let i = 0; i < n; i++) {
    if (i % 2) continue
    const y0 = horizon + (H - horizon) * Math.pow(i / n, 1.7), y1 = horizon + (H - horizon) * Math.pow((i + 1) / n, 1.7)
    c.fillStyle = 'rgba(22,185,87,.055)'; c.fillRect(0, y0, W, y1 - y0)
  }
  c.strokeStyle = 'rgba(255,255,255,.07)'; c.lineWidth = 3
  const cy = horizon + (H - horizon) * 0.5, rx = W * (W > H ? 0.17 : 0.3)
  c.beginPath(); c.ellipse(W / 2, cy, rx, rx * 0.2, 0, 0, Math.PI * 2); c.stroke()
  c.beginPath(); c.moveTo(0, cy); c.lineTo(W, cy); c.stroke()
  // horizon haze
  const haze = c.createLinearGradient(0, horizon - 40, 0, horizon + 90)
  haze.addColorStop(0, 'rgba(22,185,87,0)'); haze.addColorStop(0.5, 'rgba(22,185,87,.10)'); haze.addColorStop(1, 'rgba(22,185,87,0)')
  c.fillStyle = haze; c.fillRect(0, horizon - 40, W, 130)

  watermarkPattern(c, W, H)

  // vignette keeps the edges quiet
  const v = c.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, R * 0.75)
  v.addColorStop(0, 'rgba(2,8,18,0)'); v.addColorStop(1, 'rgba(2,8,18,.72)')
  c.fillStyle = v; c.fillRect(0, 0, W, H)
}

/* ───────── shared pieces ───────── */
function crest(c: Ctx, img: HTMLImageElement | null, name: string, x: number, y: number, r: number) {
  c.save(); c.shadowColor = 'rgba(0,0,0,.55)'; c.shadowBlur = r * 0.35; c.shadowOffsetY = r * 0.1
  c.fillStyle = WHITE; c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill(); c.restore()
  c.strokeStyle = GREEN; c.lineWidth = Math.max(5, r * 0.04); c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.stroke()
  if (img) { contain(c, img, x, y, r * 1.42); return }
  const g = c.createLinearGradient(x, y - r, x, y + r); g.addColorStop(0, MID); g.addColorStop(1, NAVY)
  c.fillStyle = g; c.beginPath(); c.arc(x, y, r * 0.86, 0, Math.PI * 2); c.fill()
  c.fillStyle = WHITE; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `800 ${r * 0.66}px ${FONT}`
  c.fillText(name.split(/\s+/).map((w) => w[0]).join('').slice(0, 3).toUpperCase(), x, y + 3)
}
function logoBadge(c: Ctx, img: HTMLImageElement | null, x: number, y: number, s: number) {
  c.save(); c.shadowColor = 'rgba(0,0,0,.5)'; c.shadowBlur = s * 0.25; c.shadowOffsetY = s * 0.06
  c.fillStyle = WHITE; rr(c, x, y, s, s, s * 0.22); c.fill(); c.restore()
  if (img) contain(c, img, x + s / 2, y + s / 2, s * 0.86)
}
function chip(c: Ctx, text: string, x: number, y: number, h: number, size: number, align: 'left' | 'right' | 'center') {
  spaced(c, `${size * 0.04}px`); c.font = `800 ${size}px ${FONT}`
  const w = c.measureText(text).width + h * 1.1
  const x0 = align === 'right' ? x - w : align === 'center' ? x - w / 2 : x
  const g = c.createLinearGradient(x0, y, x0 + w, y); g.addColorStop(0, GREEN); g.addColorStop(1, '#2FD474')
  c.fillStyle = g; rr(c, x0, y, w, h, h / 2); c.fill()
  c.fillStyle = NAVY; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(text, x0 + w / 2 + size * 0.05, y + h / 2 + 1); spaced(c, '0px')
}
function selectionPanel(c: Ctx, d: CreativeData, x: number, y: number, w: number, h: number, labelSize: number, selSize: number, rep?: RenderReport, wipe = 1) {
  c.save()
  if (wipe < 1) { c.beginPath(); c.rect(x - 40, y - 40, (w + 80) * wipe, h + 80); c.clip() }
  const g = c.createLinearGradient(x, y, x + w, y + h); g.addColorStop(0, GREEN); g.addColorStop(1, '#27D170')
  c.save(); c.shadowColor = 'rgba(22,185,87,.45)'; c.shadowBlur = 50; c.shadowOffsetY = 14
  c.fillStyle = g; rr(c, x, y, w, h, h * 0.2); c.fill(); c.restore()
  c.fillStyle = 'rgba(255,255,255,.13)'; rr(c, x, y, w, h * 0.5, h * 0.2); c.fill()
  c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = NAVY
  spaced(c, `${labelSize * 0.22}px`); c.font = `800 ${labelSize}px ${FONT}`
  c.fillText("ODDSBORA'S FREE SELECTION", x + w / 2, y + h * 0.25); spaced(c, '0px')
  fit(c, d.selection, w - h * 0.7, selSize, Math.round(selSize * 0.45), '900', rep, 'selection')
  c.fillText(d.selection, x + w / 2, y + h * 0.68)
  c.restore()
}

/* ───────── 1920 x 1080 landscape poster ───────── */
export function renderPoster(canvas: HTMLCanvasElement, d: CreativeData, A: Assets, rep?: RenderReport) {
  const [W, H] = POSTER_SIZE
  canvas.width = W; canvas.height = H
  const c = canvas.getContext('2d')!
  spaced(c, '0px'); c.shadowColor = 'transparent'
  stadium(c, W, H, 0, A.stadium)
  const cx = W / 2

  // header
  logoBadge(c, A.brand, 84, 56, 104)
  c.textAlign = 'left'; c.textBaseline = 'middle'; c.fillStyle = WHITE
  spaced(c, '8px'); c.font = `800 46px ${FONT}`; c.fillText('ODDSBORA', 216, 92)
  c.fillStyle = STEEL; spaced(c, '6px'); c.font = `600 19px ${FONT}`; c.fillText('AI SPORTS INTELLIGENCE', 218, 138); spaced(c, '0px')
  chip(c, PACKAGE_NAME, W - 84, 72, 70, 28, 'right')

  // competition
  c.textAlign = 'center'; c.textBaseline = 'middle'
  if (d.country) { c.fillStyle = STEEL; spaced(c, '9px'); c.font = `700 22px ${FONT}`; c.fillText(d.country.toUpperCase(), cx, 232); spaced(c, '0px') }
  c.fillStyle = WHITE; fit(c, d.league.toUpperCase(), 1000, 50, 28, '800', rep, 'competition'); c.fillText(d.league.toUpperCase(), cx, 284)
  const lw = c.measureText(d.league.toUpperCase()).width / 2
  c.fillStyle = 'rgba(143,163,183,.45)'; c.fillRect(cx - lw - 160, 283, 110, 2); c.fillRect(cx + lw + 50, 283, 110, 2)

  // match
  const ty = 520, r = 150, off = 470
  crest(c, A.home, d.homeName, cx - off, ty, r)
  crest(c, A.away, d.awayName, cx + off, ty, r)
  c.fillStyle = WHITE; c.textAlign = 'center'; c.textBaseline = 'middle'
  fit(c, d.homeName, 640, 58, 30, '800', rep, 'home team'); c.fillText(d.homeName, cx - off, ty + r + 62)
  fit(c, d.awayName, 640, 58, 30, '800', rep, 'away team'); c.fillText(d.awayName, cx + off, ty + r + 62)
  // VS
  c.strokeStyle = 'rgba(22,185,87,.35)'; c.lineWidth = 2; c.beginPath(); c.arc(cx, ty, 78, 0, Math.PI * 2); c.stroke()
  const vg = c.createLinearGradient(cx, ty - 58, cx, ty + 58); vg.addColorStop(0, '#2FD474'); vg.addColorStop(1, GREEN)
  c.save(); c.shadowColor = 'rgba(22,185,87,.5)'; c.shadowBlur = 40; c.fillStyle = vg; c.beginPath(); c.arc(cx, ty, 58, 0, Math.PI * 2); c.fill(); c.restore()
  c.fillStyle = NAVY; c.font = `900 44px ${FONT}`; c.fillText('VS', cx, ty + 2)

  // match information
  const info = `${d.dateLabel}   ·   ${d.timeLabel} EAT`
  spaced(c, '3px'); c.font = `700 30px ${FONT}`
  const iw = Math.min(1500, c.measureText(info).width + 110)
  c.fillStyle = 'rgba(13,41,64,.85)'; rr(c, cx - iw / 2, 790, iw, 70, 35); c.fill()
  c.strokeStyle = 'rgba(143,163,183,.45)'; c.lineWidth = 2; c.stroke()
  c.fillStyle = WHITE; c.fillText(info, cx + 1, 826); spaced(c, '0px')

  // prediction
  selectionPanel(c, d, 360, 896, 1200, 184, 25, 84, rep)

  // footer
  c.textAlign = 'center'; c.textBaseline = 'middle'
  c.fillStyle = WHITE; c.font = `800 28px ${FONT}`; c.fillText(`${SITE}   ·   ${EMAIL}`, cx, 1128)
  c.fillStyle = STEEL; spaced(c, '1px'); c.font = `600 20px ${FONT}`; c.fillText('18+   ·   Betting involves risk   ·   Play responsibly', cx, 1166); spaced(c, '0px')
}

/* ───────── 1080 x 1920 vertical video (its own layout, not a rescaled poster) ───────── */
/** t is the time in seconds. */
export function renderVertical(canvas: HTMLCanvasElement, d: CreativeData, A: Assets, t: number, rep?: RenderReport) {
  const [W, H] = VIDEO_SIZE
  if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H }
  const c = canvas.getContext('2d')!
  spaced(c, '0px'); c.shadowColor = 'transparent'; c.globalAlpha = 1
  c.clearRect(0, 0, W, H)
  const cx = W / 2

  // slow push-in on the whole frame
  c.save()
  const z = 1 + 0.025 * Math.min(1, t / VIDEO_SECONDS)
  c.translate(cx, H / 2); c.scale(z, z); c.translate(-cx, -H / 2)
  stadium(c, W, H, t * 1.4, A.stadium)

  const grp = (s: number, dur: number, dx: number, dy: number, fn: () => void, scale = 1) => {
    const p = seg(t, s, dur); if (p <= 0) return
    c.save(); c.globalAlpha = p
    const k = scale + (1 - scale) * p
    c.translate(cx, 0); c.scale(k, k); c.translate(-cx, 0)
    c.translate((1 - p) * dx, (1 - p) * dy); fn(); c.restore()
  }

  // 1. brand and competition
  grp(0.0, 0.9, 0, 0, () => logoBadge(c, A.brand, cx - 64, 96, 128), 0.8)
  grp(0.5, 0.8, 0, 24, () => {
    c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = WHITE
    spaced(c, '10px'); c.font = `800 56px ${FONT}`; c.fillText('ODDSBORA', cx + 5, 284)
    c.fillStyle = STEEL; spaced(c, '7px'); c.font = `600 22px ${FONT}`; c.fillText('AI SPORTS INTELLIGENCE', cx + 3, 334); spaced(c, '0px')
    chip(c, PACKAGE_NAME, cx, 376, 60, 24, 'center')
  })
  grp(1.2, 0.8, 0, 24, () => {
    c.textAlign = 'center'; c.textBaseline = 'middle'
    if (d.country) { c.fillStyle = STEEL; spaced(c, '9px'); c.font = `700 24px ${FONT}`; c.fillText(d.country.toUpperCase(), cx, 500); spaced(c, '0px') }
    c.fillStyle = WHITE; fit(c, d.league.toUpperCase(), 900, 56, 30, '800', rep, 'competition'); c.fillText(d.league.toUpperCase(), cx, 552)
  })

  // 2. team reveal
  const teamBlock = (img: HTMLImageElement | null, name: string, y: number, label: string) => {
    crest(c, img, name, cx, y, 105)
    c.fillStyle = WHITE; c.textAlign = 'center'; c.textBaseline = 'middle'
    fit(c, name, 900, 60, 32, '800', rep, label); c.fillText(name, cx, y + 105 + 54)
  }
  grp(2.0, 0.9, -260, 0, () => teamBlock(A.home, d.homeName, 735, 'home team'))
  grp(2.5, 0.9, 260, 0, () => teamBlock(A.away, d.awayName, 1160, 'away team'))

  // 3. VS transition
  grp(3.3, 0.6, 0, 0, () => {
    const y = 1002
    const pulse = ease((t - 3.5) / 0.9)
    c.strokeStyle = `rgba(22,185,87,${0.55 * (1 - pulse)})`; c.lineWidth = 3
    c.beginPath(); c.arc(cx, y, 48 + pulse * 46, 0, Math.PI * 2); c.stroke()
    c.fillStyle = 'rgba(143,163,183,.35)'; c.fillRect(cx - 330, y - 1, 220, 2); c.fillRect(cx + 110, y - 1, 220, 2)
    const vg = c.createLinearGradient(cx, y - 44, cx, y + 44); vg.addColorStop(0, '#2FD474'); vg.addColorStop(1, GREEN)
    c.save(); c.shadowColor = 'rgba(22,185,87,.5)'; c.shadowBlur = 36; c.fillStyle = vg; c.beginPath(); c.arc(cx, y, 44, 0, Math.PI * 2); c.fill(); c.restore()
    c.fillStyle = NAVY; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `900 34px ${FONT}`; c.fillText('VS', cx, y + 2)
  }, 0.5)

  // 4. kickoff information
  grp(4.4, 0.8, 0, 28, () => {
    c.textAlign = 'center'; c.textBaseline = 'middle'
    c.fillStyle = 'rgba(13,41,64,.88)'; rr(c, 120, 1432, W - 240, 128, 28); c.fill()
    c.strokeStyle = 'rgba(143,163,183,.45)'; c.lineWidth = 2; c.stroke()
    c.fillStyle = STEEL; spaced(c, '3px'); c.font = `700 25px ${FONT}`; fit(c, d.dateLabel, W - 300, 25, 16, '700', rep, 'date'); c.fillText(d.dateLabel, cx, 1472); spaced(c, '0px')
    c.fillStyle = WHITE; c.font = `800 52px ${FONT}`; c.fillText(`${d.timeLabel} EAT`, cx, 1526)
  })

  // 5. selection reveal
  const wipe = seg(t, 5.5, 0.9)
  if (wipe > 0) {
    c.save(); c.globalAlpha = Math.min(1, wipe * 2)
    selectionPanel(c, d, 90, 1596, W - 180, 190, 26, 76, rep, wipe)
    c.restore()
  }

  // 6. closing brand and responsible-betting notice
  grp(7.0, 0.8, 0, 20, () => {
    c.textAlign = 'center'; c.textBaseline = 'middle'
    c.fillStyle = WHITE; c.font = `800 34px ${FONT}`; c.fillText(`${SITE}`, cx, 1838)
    c.fillStyle = STEEL; spaced(c, '1px'); c.font = `600 21px ${FONT}`; c.fillText('18+   ·   Betting involves risk   ·   Play responsibly', cx, 1882); spaced(c, '0px')
  })
  c.restore()
}

/* ───────── video recording ───────── */
export async function recordVertical(d: CreativeData, A: Assets, onProgress?: (p: number) => void): Promise<{ blob: Blob; ext: 'mp4' | 'webm' } | null> {
  if (typeof MediaRecorder === 'undefined') return null
  const types = ['video/mp4;codecs=avc1.42E01E', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm']
  const mime = types.find((m) => MediaRecorder.isTypeSupported(m))
  if (!mime) return null
  const cv = document.createElement('canvas')
  renderVertical(cv, d, A, 0)
  const rec = new MediaRecorder(cv.captureStream(30), { mimeType: mime, videoBitsPerSecond: 9_000_000 })
  const chunks: Blob[] = []
  rec.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data) }
  const stopped = new Promise<void>((res) => { rec.onstop = () => res() })
  rec.start()
  const t0 = performance.now()
  await new Promise<void>((res) => {
    const tick = () => {
      const el = (performance.now() - t0) / 1000
      renderVertical(cv, d, A, Math.min(el, VIDEO_SECONDS))
      onProgress?.(Math.min(1, el / VIDEO_SECONDS))
      if (el < VIDEO_SECONDS) requestAnimationFrame(tick); else res()
    }
    tick()
  })
  rec.stop(); await stopped
  const mp4 = mime.startsWith('video/mp4')
  return { blob: new Blob(chunks, { type: mime.split(';')[0] }), ext: mp4 ? 'mp4' : 'webm' }
}
