/**
 * OddsBora Match Intelligence: deterministic renderer (template `match-intel-v1`).
 * Draws the 1920x1080 landscape poster and the 1920x1080 landscape video from a CreativeData record.
 * All text, crests and branding come from the record and the official assets; nothing is generated.
 */
import { fixMp4Duration } from './mp4fix'
import { SITE, EMAIL, PACKAGE_NAME, type CreativeData, type RenderReport } from './data'
import type { Assets } from './assets'

const NAVY = '#07182B', MID = '#0D2940', GREEN = '#16B957', WHITE = '#FFFFFF', STEEL = '#8FA3B7'
const FONT = "Inter, Roboto, 'Helvetica Neue', Arial, sans-serif"

export const POSTER_SIZE: [number, number] = [1920, 1200]
export const VIDEO_SIZE: [number, number] = [1920, 1080]
export const VIDEO_SECONDS = 20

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
    sc.addColorStop(0, 'rgba(7,24,43,.42)'); sc.addColorStop(0.5, 'rgba(7,24,43,.34)'); sc.addColorStop(0.8, 'rgba(7,24,43,.55)'); sc.addColorStop(1, 'rgba(7,24,43,.82)')
    c.fillStyle = sc; c.fillRect(0, 0, W, H)
    const gl = c.createRadialGradient(W / 2, H * 0.15, 0, W / 2, H * 0.15, Math.max(W, H) * 0.6)
    gl.addColorStop(0, 'rgba(160,210,255,.12)'); gl.addColorStop(1, 'rgba(160,210,255,0)')
    c.fillStyle = gl; c.fillRect(0, 0, W, H)
    const vg = c.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.4, W / 2, H / 2, Math.max(W, H) * 0.75)
    vg.addColorStop(0, 'rgba(2,8,18,0)'); vg.addColorStop(1, 'rgba(2,8,18,.45)')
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

/* ───────── 1920 x 1080 landscape video (20 s, with synthesised background sound) ───────── */
const sprites = new Map<string, HTMLCanvasElement>()
const imgIds = new WeakMap<HTMLImageElement, number>()
let imgSeq = 0
const imgId = (i: HTMLImageElement | null) => { if (!i) return 0; let n = imgIds.get(i); if (!n) { n = ++imgSeq; imgIds.set(i, n) } return n }
function sprite(key: string, w: number, h: number, draw: (c: Ctx) => void) {
  let s = sprites.get(key)
  if (!s) { s = document.createElement('canvas'); s.width = w; s.height = h; draw(s.getContext('2d')!); sprites.set(key, s) }
  return s
}
const bgCache = new WeakMap<Assets, HTMLCanvasElement>()
function bgFor(A: Assets, W: number, H: number) {
  let b = bgCache.get(A)
  if (!b) { b = document.createElement('canvas'); b.width = W; b.height = H; stadium(b.getContext('2d')!, W, H, 0, A.stadium); bgCache.set(A, b) }
  return b
}
const lerp = (a: number, b: number, k: number) => a + (b - a) * k

/** t is the time in seconds (0 to VIDEO_SECONDS). */
export function renderVideoFrame(canvas: HTMLCanvasElement, d: CreativeData, A: Assets, t: number) {
  const [W, H] = VIDEO_SIZE
  if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H }
  const c = canvas.getContext('2d')!
  spaced(c, '0px'); c.shadowColor = 'transparent'; c.globalAlpha = 1
  const cx = W / 2

  // background with a slow push-in
  const z = 1 + 0.05 * Math.min(1, t / VIDEO_SECONDS)
  c.save(); c.translate(cx, H / 2); c.scale(z, z); c.translate(-cx, -H / 2); c.drawImage(bgFor(A, W, H), 0, 0); c.restore()

  const closeF = seg(t, 17.4, 0.8)
  const dim = 1 - closeF
  const block = (alpha: number, dx: number, dy: number, fn: () => void) => {
    if (alpha <= 0.001) return
    c.save(); c.globalAlpha = Math.min(1, alpha) * dim; c.translate(dx, dy); fn(); c.restore()
  }
  c.textBaseline = 'middle'

  // 1. intro: logo, wordmark, descriptor, package
  const introA = seg(t, 0.2, 1.0) * (1 - seg(t, 2.8, 0.6))
  if (introA > 0.001) {
    c.save(); c.globalAlpha = introA
    const k = 0.7 + 0.3 * seg(t, 0.2, 1.2)
    const bs = sprite(`badge240:${imgId(A.brand)}`, 320, 320, (g) => logoBadge(g, A.brand, 40, 40, 240))
    c.translate(cx, 330); c.scale(k, k); c.drawImage(bs, -160, -160); c.restore()
    c.save(); c.textAlign = 'center'
    c.globalAlpha = seg(t, 0.6, 0.9) * (1 - seg(t, 2.8, 0.6)); c.fillStyle = WHITE
    spaced(c, `${Math.round(44 - 30 * seg(t, 0.6, 1.6))}px`); c.font = `900 132px ${FONT}`; c.fillText('ODDSBORA', cx, 580)
    c.globalAlpha = seg(t, 1.4, 0.9) * (1 - seg(t, 2.8, 0.6)); c.fillStyle = STEEL; spaced(c, '14px'); c.font = `600 30px ${FONT}`; c.fillText('AI SPORTS INTELLIGENCE', cx + 7, 668)
    c.globalAlpha = seg(t, 1.2, 1.0) * (1 - seg(t, 2.8, 0.6)); c.fillStyle = GREEN; c.fillRect(cx - 300 * seg(t, 1.2, 1.0), 722, 600 * seg(t, 1.2, 1.0), 5)
    spaced(c, '0px'); c.restore()
    c.save(); c.globalAlpha = seg(t, 1.9, 0.8) * (1 - seg(t, 2.8, 0.6)); chip(c, PACKAGE_NAME, cx, 790, 76, 32, 'center'); c.restore()
  }

  // 2. header (from 3 s) and package
  block(seg(t, 3.0, 0.7), 0, (1 - seg(t, 3.0, 0.7)) * -24, () => {
    const hb = sprite(`badge104:${imgId(A.brand)}`, 184, 184, (g) => logoBadge(g, A.brand, 40, 40, 104))
    c.drawImage(hb, 84 - 40, 56 - 40)
    c.textAlign = 'left'; c.fillStyle = WHITE
    spaced(c, '8px'); c.font = `800 46px ${FONT}`; c.fillText('ODDSBORA', 216, 92)
    c.fillStyle = STEEL; spaced(c, '6px'); c.font = `600 19px ${FONT}`; c.fillText('AI SPORTS INTELLIGENCE', 218, 138); spaced(c, '0px')
    chip(c, PACKAGE_NAME, W - 84, 72, 70, 28, 'right')
  })

  // 3. competition: large first, then settles under the header
  const m = seg(t, 5.0, 0.9)
  block(seg(t, 3.3, 0.8), 0, 0, () => {
    c.textAlign = 'center'
    if (d.country) { c.fillStyle = STEEL; spaced(c, `${Math.round(lerp(16, 9, m))}px`); c.font = `700 ${Math.round(lerp(34, 22, m))}px ${FONT}`; c.fillText(d.country.toUpperCase(), cx, lerp(440, 232, m)); spaced(c, '0px') }
    c.fillStyle = WHITE
    const lg = d.league.toUpperCase(), size = Math.round(lerp(112, 50, m))
    fit(c, lg, 1300, size, 28, '800', undefined, ''); c.fillText(lg, cx, lerp(540, 284, m))
    const lw = c.measureText(lg).width / 2
    c.fillStyle = 'rgba(143,163,183,.5)'; const gap = lerp(70, 50, m), ln = lerp(220, 110, m), ly = lerp(540, 283, m)
    c.fillRect(cx - lw - gap - ln, ly, ln, 3); c.fillRect(cx + lw + gap, ly, ln, 3)
  })

  // 4. team reveal
  const ty = 470, r = 140, off = 470
  const team = (img: HTMLImageElement | null, name: string, x: number, s: number, dir: number) => {
    const p = seg(t, s, 0.9)
    block(p, (1 - p) * 320 * dir, 0, () => {
      const cs = sprite(`crest:${imgId(img)}:${name}:${r}`, 2 * (r + 90), 2 * (r + 90), (g) => crest(g, img, name, r + 90, r + 90, r))
      c.drawImage(cs, x - r - 90, ty - r - 90)
      c.fillStyle = WHITE; c.textAlign = 'center'; fit(c, name, 640, 58, 30, '800', undefined, ''); c.fillText(name, x, ty + r + 58)
    })
  }
  team(A.home, d.homeName, cx - off, 5.8, -1)
  team(A.away, d.awayName, cx + off, 6.9, 1)

  // 5. VS impact
  const vp = seg(t, 9.0, 0.45)
  block(vp, 0, 0, () => {
    const pulse = seg(t, 9.1, 1.2)
    c.strokeStyle = `rgba(22,185,87,${0.6 * (1 - pulse)})`; c.lineWidth = 4; c.beginPath(); c.arc(cx, ty, 70 + pulse * 130, 0, Math.PI * 2); c.stroke()
    const vs = sprite('vs', 240, 240, (g) => {
      g.strokeStyle = 'rgba(22,185,87,.35)'; g.lineWidth = 2; g.beginPath(); g.arc(120, 120, 78, 0, Math.PI * 2); g.stroke()
      const vg = g.createLinearGradient(120, 62, 120, 178); vg.addColorStop(0, '#2FD474'); vg.addColorStop(1, GREEN)
      g.save(); g.shadowColor = 'rgba(22,185,87,.5)'; g.shadowBlur = 40; g.fillStyle = vg; g.beginPath(); g.arc(120, 120, 58, 0, Math.PI * 2); g.fill(); g.restore()
      g.fillStyle = NAVY; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `900 44px ${FONT}`; g.fillText('VS', 120, 122)
    })
    const k = 2.2 - 1.2 * vp
    c.translate(cx, ty); c.scale(k, k); c.drawImage(vs, -120, -120)
  })
  const flash = (1 - seg(t, 9.0, 0.5)) * (t >= 9.0 ? 1 : 0)
  if (flash > 0.01) { c.save(); c.globalAlpha = 0.22 * flash; c.fillStyle = WHITE; c.fillRect(0, 0, W, H); c.restore() }

  // 6. kickoff
  const kp = seg(t, 11.0, 0.8)
  block(kp, 0, (1 - kp) * 36, () => {
    const info = `${d.dateLabel}   ·   ${d.timeLabel} EAT`
    c.textAlign = 'center'; spaced(c, '3px'); c.font = `700 30px ${FONT}`
    const iw = Math.min(1500, c.measureText(info).width + 110)
    c.fillStyle = 'rgba(13,41,64,.88)'; rr(c, cx - iw / 2, 728, iw, 70, 35); c.fill()
    c.strokeStyle = 'rgba(143,163,183,.5)'; c.lineWidth = 2; c.stroke()
    c.fillStyle = WHITE; c.fillText(info, cx + 1, 764); spaced(c, '0px')
  })

  // 7. selection reveal
  const wp = seg(t, 14.0, 1.0)
  if (wp > 0.001) {
    const pw = 1200, ph = 168, pad = 90
    const ps = sprite(`panel:${d.selection}:${pw}`, pw + 2 * pad, ph + 2 * pad, (g) => selectionPanel(g, d, pad, pad, pw, ph, 25, 84))
    c.save(); c.globalAlpha = Math.min(1, wp * 2) * dim
    c.beginPath(); c.rect(cx - pw / 2 - pad, 822 - pad, (pw + 2 * pad) * wp, ph + 2 * pad); c.clip()
    c.drawImage(ps, cx - pw / 2 - pad, 822 - pad); c.restore()
  }

  // footer
  block(seg(t, 15.6, 0.8), 0, 0, () => {
    c.textAlign = 'center'
    c.fillStyle = WHITE; c.font = `800 28px ${FONT}`; c.fillText(`${SITE}   ·   ${EMAIL}`, cx, 1026)
    c.fillStyle = STEEL; spaced(c, '1px'); c.font = `600 20px ${FONT}`; c.fillText('18+   ·   Betting involves risk   ·   Play responsibly', cx, 1058); spaced(c, '0px')
  })

  // 8. closing brand card on a darkened frame
  if (closeF > 0.001) { c.save(); c.globalAlpha = 0.5 * closeF; c.fillStyle = '#02080F'; c.fillRect(0, 0, W, H); c.restore() }
  const cl = seg(t, 17.8, 0.9)
  if (cl > 0.001) {
    c.save(); c.globalAlpha = cl; c.textAlign = 'center'
    const k = 0.92 + 0.08 * cl
    const bs = sprite(`badge240:${imgId(A.brand)}`, 320, 320, (g) => logoBadge(g, A.brand, 40, 40, 240))
    c.translate(cx, 330); c.scale(k, k); c.drawImage(bs, -160, -160); c.setTransform(1, 0, 0, 1, 0, 0)
    c.fillStyle = WHITE; spaced(c, '16px'); c.font = `900 104px ${FONT}`; c.fillText('ODDSBORA', cx + 8, 560)
    c.fillStyle = STEEL; spaced(c, '12px'); c.font = `600 28px ${FONT}`; c.fillText('AI SPORTS INTELLIGENCE', cx + 6, 636)
    c.fillStyle = GREEN; spaced(c, '2px'); c.font = `800 64px ${FONT}`; c.fillText(SITE, cx, 750)
    c.fillStyle = WHITE; c.font = `600 30px ${FONT}`; c.fillText(EMAIL, cx, 820)
    c.fillStyle = STEEL; spaced(c, '2px'); c.font = `600 26px ${FONT}`; c.fillText('18+   ·   Betting involves risk   ·   Play responsibly', cx, 930); spaced(c, '0px')
    c.restore()
  }
  const out = seg(t, VIDEO_SECONDS - 0.7, 0.7)
  if (out > 0.001) { c.save(); c.globalAlpha = out; c.fillStyle = '#02080F'; c.fillRect(0, 0, W, H); c.restore() }
}

/* ───────── background sound (synthesised in the browser: no samples, no licensing issues) ───────── */
export function scheduleAudio(ac: BaseAudioContext, out: AudioNode, T0: number) {
  const D = VIDEO_SECONDS
  const master = ac.createGain()
  master.gain.setValueAtTime(0, T0); master.gain.linearRampToValueAtTime(0.8, T0 + 1.2)
  master.gain.setValueAtTime(0.8, T0 + D - 1.8); master.gain.linearRampToValueAtTime(0, T0 + D - 0.05)
  const comp = ac.createDynamicsCompressor(); comp.threshold.value = -18; comp.ratio.value = 4
  comp.connect(master); master.connect(out)
  const bus = comp

  const nb = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate)
  const nd = nb.getChannelData(0); for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1
  const noise = (loop: boolean) => { const s = ac.createBufferSource(); s.buffer = nb; s.loop = loop; return s }

  const bpm = 96, beat = 60 / bpm
  // chords: Am, F, C, G, five seconds each
  const chords = [[220, 261.63, 329.63], [174.61, 220, 261.63], [261.63, 329.63, 392], [196, 246.94, 293.66]]
  const roots = [55, 43.65, 65.41, 49]
  chords.forEach((ch, i) => {
    const s = T0 + i * 5, e = s + 5.8
    for (const f of ch) for (const det of [-7, 7]) {
      const o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.detune.value = det
      const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 900; lp.Q.value = 0.7
      const g = ac.createGain(); g.gain.setValueAtTime(0, s); g.gain.linearRampToValueAtTime(0.03, s + 1.2); g.gain.setValueAtTime(0.03, e - 1.2); g.gain.linearRampToValueAtTime(0, e)
      o.connect(lp); lp.connect(g); g.connect(bus); o.start(s); o.stop(e)
    }
    const b = ac.createOscillator(); b.type = 'triangle'; b.frequency.value = roots[i] * 2
    const bl = ac.createBiquadFilter(); bl.type = 'lowpass'; bl.frequency.value = 240
    const bg = ac.createGain(); bg.gain.setValueAtTime(0, s); bg.gain.linearRampToValueAtTime(0.2, s + 0.6); bg.gain.setValueAtTime(0.2, e - 1); bg.gain.linearRampToValueAtTime(0, e)
    b.connect(bl); bl.connect(bg); bg.connect(bus); b.start(s); b.stop(e)
  })

  // beat: kick on every beat, hats on the off-beat, from the competition reveal to the closing
  for (let tt = 3.0; tt < 17.4; tt += beat) {
    const at = T0 + tt
    const k = ac.createOscillator(); k.type = 'sine'; k.frequency.setValueAtTime(150, at); k.frequency.exponentialRampToValueAtTime(45, at + 0.12)
    const kg = ac.createGain(); kg.gain.setValueAtTime(0.55, at); kg.gain.exponentialRampToValueAtTime(0.001, at + 0.32)
    k.connect(kg); kg.connect(bus); k.start(at); k.stop(at + 0.35)
    if (tt >= 5.0) {
      const h = noise(false); const hp = ac.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 7000
      const hg = ac.createGain(); const ha = at + beat / 2; hg.gain.setValueAtTime(0.06, ha); hg.gain.exponentialRampToValueAtTime(0.001, ha + 0.06)
      h.connect(hp); hp.connect(hg); hg.connect(bus); h.start(ha, 0, 0.1)
    }
  }

  // stadium crowd bed, swelling at the selection reveal
  const cr = noise(true); const bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 520; bp.Q.value = 0.4
  const cg = ac.createGain(); cg.gain.setValueAtTime(0.04, T0); cg.gain.setValueAtTime(0.04, T0 + 13.6); cg.gain.linearRampToValueAtTime(0.12, T0 + 14.4); cg.gain.linearRampToValueAtTime(0.05, T0 + 17)
  cr.connect(bp); bp.connect(cg); cg.connect(bus); cr.start(T0)

  // whooshes on scene changes and risers into the big moments
  const whoosh = (tt: number, len = 0.8, peak = 0.22) => {
    const a = T0 + tt, w = noise(false), f = ac.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 1.2
    f.frequency.setValueAtTime(400, a); f.frequency.exponentialRampToValueAtTime(4200, a + len)
    const g = ac.createGain(); g.gain.setValueAtTime(0.0001, a); g.gain.linearRampToValueAtTime(peak, a + len * 0.5); g.gain.linearRampToValueAtTime(0, a + len)
    w.connect(f); f.connect(g); g.connect(bus); w.start(a, 0, len + 0.1)
  }
  for (const tt of [3.0, 5.0, 5.8, 6.9, 11.0, 14.0, 17.6]) whoosh(tt)
  const riser = (from: number, to: number, peak: number) => {
    const a = T0 + from, w = noise(true), f = ac.createBiquadFilter(); f.type = 'highpass'
    f.frequency.setValueAtTime(800, a); f.frequency.exponentialRampToValueAtTime(7000, T0 + to)
    const g = ac.createGain(); g.gain.setValueAtTime(0.0001, a); g.gain.linearRampToValueAtTime(peak, T0 + to); g.gain.setValueAtTime(0, T0 + to + 0.02)
    w.connect(f); f.connect(g); g.connect(bus); w.start(a); w.stop(T0 + to + 0.05)
  }
  riser(1.6, 3.0, 0.12); riser(7.8, 9.0, 0.16); riser(12.8, 14.0, 0.16)
  // impacts on VS and on the selection
  for (const tt of [9.0, 14.0]) {
    const a = T0 + tt
    const o = ac.createOscillator(); o.type = 'sine'; o.frequency.setValueAtTime(75, a); o.frequency.exponentialRampToValueAtTime(28, a + 0.7)
    const g = ac.createGain(); g.gain.setValueAtTime(0.9, a); g.gain.exponentialRampToValueAtTime(0.001, a + 1.3)
    o.connect(g); g.connect(bus); o.start(a); o.stop(a + 1.4)
    const n = noise(false), lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 500
    const ng = ac.createGain(); ng.gain.setValueAtTime(0.5, a); ng.gain.exponentialRampToValueAtTime(0.001, a + 0.6)
    n.connect(lp); lp.connect(ng); ng.connect(bus); n.start(a, 0, 0.7)
  }
}

/* ───────── OddsBora signature sound (public/sound/oddsbora-signature.mp3, 15 s) ─────────
   The track starts at 5 s so its climax lands on the selection reveal (~14 s) and its
   three-note signature lands on the closing card (~17.4 s). 0-5 s gets a short pad + riser. */
const SIGNATURE_SOUND = '/sound/oddsbora-signature.mp3'
const SIGNATURE_START = 5

function scheduleSignature(ac: BaseAudioContext, out: AudioNode, T0: number, buf: AudioBuffer) {
  const D = VIDEO_SECONDS
  const master = ac.createGain()
  master.gain.setValueAtTime(0.9, T0); master.gain.setValueAtTime(0.9, T0 + D - 0.6); master.gain.linearRampToValueAtTime(0, T0 + D - 0.05)
  master.connect(out)
  // intro: soft A-minor pad swelling with a rising noise riser into the beat at 5 s
  const pad = ac.createGain()
  pad.gain.setValueAtTime(0.0001, T0); pad.gain.exponentialRampToValueAtTime(0.16, T0 + 2.2); pad.gain.linearRampToValueAtTime(0.1, T0 + SIGNATURE_START - 0.05); pad.gain.linearRampToValueAtTime(0, T0 + SIGNATURE_START + 0.4)
  const lp = ac.createBiquadFilter(); lp.type = 'lowpass'
  lp.frequency.setValueAtTime(500, T0); lp.frequency.exponentialRampToValueAtTime(3200, T0 + SIGNATURE_START)
  pad.connect(lp); lp.connect(master)
  for (const f of [110, 220, 261.63, 329.63]) {
    for (const det of [-6, 6]) {
      const o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.detune.value = det
      o.connect(pad); o.start(T0); o.stop(T0 + SIGNATURE_START + 0.5)
    }
  }
  const nb = ac.createBuffer(1, Math.floor(ac.sampleRate * (SIGNATURE_START + 0.1)), ac.sampleRate)
  const nd = nb.getChannelData(0)
  for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1
  const ns = ac.createBufferSource(); ns.buffer = nb
  const bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 0.8
  bp.frequency.setValueAtTime(400, T0 + 1); bp.frequency.exponentialRampToValueAtTime(8000, T0 + SIGNATURE_START)
  const ng = ac.createGain(); ng.gain.setValueAtTime(0.0001, T0 + 1); ng.gain.exponentialRampToValueAtTime(0.22, T0 + SIGNATURE_START - 0.05); ng.gain.linearRampToValueAtTime(0, T0 + SIGNATURE_START + 0.05)
  ns.connect(bp); bp.connect(ng); ng.connect(master); ns.start(T0 + 1, 0, SIGNATURE_START - 1 + 0.1)
  // the signature track itself
  const src = ac.createBufferSource(); src.buffer = buf
  src.connect(master); src.start(T0 + SIGNATURE_START)
}

/* ───────── video recording ───────── */
export type SoundMode = 'match' | 'result'

/** Plays the 15 s signature track from 0 s: hit at 0 s, climax at about 9.3 s, three-note signature at about 12.4 s. */
function scheduleResultSound(ac: BaseAudioContext, out: AudioNode, T0: number, buf: AudioBuffer, seconds: number) {
  const master = ac.createGain()
  master.gain.setValueAtTime(0.9, T0); master.gain.setValueAtTime(0.9, T0 + seconds - 0.6); master.gain.linearRampToValueAtTime(0, T0 + seconds - 0.05)
  master.connect(out)
  const src = ac.createBufferSource(); src.buffer = buf; src.connect(master); src.start(T0)
}

/** Records any canvas animation to MP4/WebM with sound. `draw` paints the frame for time t (seconds). */
export async function recordFrames(draw: (cv: HTMLCanvasElement, t: number) => void, seconds: number, mode: SoundMode, onProgress?: (p: number) => void): Promise<{ blob: Blob; ext: 'mp4' | 'webm'; audio: boolean } | null> {
  if (typeof MediaRecorder === 'undefined') return null
  const types = ['video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/mp4;codecs=avc1,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm']
  const mime = types.find((m) => MediaRecorder.isTypeSupported(m))
  if (!mime) return null

  // audio graph (created straight from the click so the browser allows sound)
  const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
  let ac: AudioContext | null = null
  let audioTracks: MediaStreamTrack[] = []
  try {
    if (AC) {
      ac = new AC(); void ac.resume()
      const dest = ac.createMediaStreamDestination()
      let sig: AudioBuffer | null = null
      try {
        const r = await fetch(SIGNATURE_SOUND)
        if (r.ok) sig = await ac.decodeAudioData(await r.arrayBuffer())
      } catch { sig = null }
      if (mode === 'result') { if (sig) scheduleResultSound(ac, dest, ac.currentTime + 0.2, sig, seconds) }
      else if (sig) scheduleSignature(ac, dest, ac.currentTime + 0.2, sig)
      else scheduleAudio(ac, dest, ac.currentTime + 0.2)
      audioTracks = dest.stream.getAudioTracks()
    }
  } catch { ac = null; audioTracks = [] }

  const cv = document.createElement('canvas')
  draw(cv, 0)
  const stream = new MediaStream([...cv.captureStream(30).getVideoTracks(), ...audioTracks])
  const rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 8_000_000, audioBitsPerSecond: 160_000 })
  const chunks: Blob[] = []
  rec.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data) }
  const stopped = new Promise<void>((res) => { rec.onstop = () => res() })
  rec.start(500)
  const t0 = performance.now() + 200
  await new Promise<void>((res) => {
    const tick = () => {
      const el = Math.max(0, (performance.now() - t0) / 1000)
      draw(cv, Math.min(el, seconds))
      onProgress?.(Math.min(1, el / seconds))
      if (el < seconds) requestAnimationFrame(tick); else res()
    }
    tick()
  })
  rec.stop(); await stopped
  void ac?.close()
  const raw = new Blob(chunks, { type: mime.split(';')[0] })
  return { blob: await fixMp4Duration(raw), ext: mime.startsWith('video/mp4') ? 'mp4' : 'webm', audio: audioTracks.length > 0 }
}

export function recordVideo(d: CreativeData, A: Assets, onProgress?: (p: number) => void) {
  return recordFrames((cv, t) => renderVideoFrame(cv, d, A, t), VIDEO_SECONDS, 'match', onProgress)
}

/** Drawing kit shared with the Win Posters renderer (src/lib/creative/winRender.ts). */
export const kit = { stadium, crest, logoBadge, chip, fit, rr, spaced, seg, ease, lerp, rng, sprite, imgId, bgFor, contain, NAVY, MID, GREEN, WHITE, STEEL, FONT }
