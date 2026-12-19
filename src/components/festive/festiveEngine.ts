// OddsBora Christmas experience: one canvas-based visual layer for the whole site.
// No dependencies. Two canvases share one requestAnimationFrame loop:
//   back  (behind the page content): white base, soft glows, bokeh, flowing ribbons
//   front (above the content, pointer-events none): stars, sparkles, light trails, ornaments, bursts
// Decoration only. It never touches page layout, data, payments or sign-in.

const TAU = Math.PI * 2
const rnd = (a: number, b: number) => a + Math.random() * (b - a)
const lerp = (a: number, b: number, t: number) => a + (b - a) * t
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v))

const RED = [205, 40, 40], GREEN = [14, 150, 74], GOLD = [232, 160, 24], CREAM = [255, 240, 205]
type RGB = number[]
const rgba = (c: RGB, a: number) => `rgba(${c[0]},${c[1]},${c[2]},${a})`

// ───────── pre-rendered sprites (drawn once, stamped many times: cheap on phones) ─────────
type Sprite = HTMLCanvasElement
function sprite(size: number, draw: (c: CanvasRenderingContext2D, s: number) => void): Sprite {
  const cv = document.createElement('canvas')
  cv.width = cv.height = size
  const c = cv.getContext('2d')
  if (c) draw(c, size)
  return cv
}
function starPath(c: CanvasRenderingContext2D, cx: number, cy: number, r: number, inner: number, points: number, round = 0) {
  c.beginPath()
  for (let i = 0; i < points * 2; i++) {
    const ang = (i * Math.PI) / points - Math.PI / 2
    const rad = i % 2 === 0 ? r : inner
    const x = cx + Math.cos(ang) * rad, y = cy + Math.sin(ang) * rad
    if (i === 0) c.moveTo(x, y); else c.lineTo(x, y)
  }
  c.closePath()
  if (round) { c.lineJoin = 'round'; c.lineWidth = round; c.stroke() }
}
const glowSprite = (col: RGB, core = 0.9): Sprite => sprite(64, (c, s) => {
  const g = c.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2)
  g.addColorStop(0, rgba(col, core)); g.addColorStop(0.35, rgba(col, core * 0.45)); g.addColorStop(1, rgba(col, 0))
  c.fillStyle = g; c.fillRect(0, 0, s, s)
})
const sparkleSprite = (col: RGB): Sprite => sprite(64, (c, s) => {
  const g = c.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2)
  g.addColorStop(0, rgba(col, 0.55)); g.addColorStop(1, rgba(col, 0))
  c.fillStyle = g; c.fillRect(0, 0, s, s)
  c.fillStyle = rgba(col, 1); c.strokeStyle = rgba(col, 1)
  starPath(c, s / 2, s / 2, s * 0.46, s * 0.1, 4); c.fill()
  c.fillStyle = 'rgba(255,255,255,0.95)'
  starPath(c, s / 2, s / 2, s * 0.2, s * 0.06, 4); c.fill()
})
const starSprite = (col: RGB): Sprite => sprite(64, (c, s) => {
  const g = c.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2)
  g.addColorStop(0, rgba(col, 0.4)); g.addColorStop(1, rgba(col, 0))
  c.fillStyle = g; c.fillRect(0, 0, s, s)
  c.fillStyle = rgba(col, 1); c.strokeStyle = rgba(col, 1)
  starPath(c, s / 2, s / 2 + 1, s * 0.36, s * 0.16, 5, 3); c.fill()
  c.fillStyle = 'rgba(255,255,255,0.55)'
  starPath(c, s / 2 - 2, s / 2 - 2, s * 0.14, s * 0.07, 5); c.fill()
})
const baubleSprite = (col: RGB): Sprite => sprite(96, (c, s) => {
  c.fillStyle = rgba(GOLD, 1); c.fillRect(s / 2 - 5, 6, 10, 9)                       // cap
  c.strokeStyle = rgba(GOLD, 1); c.lineWidth = 2; c.beginPath(); c.arc(s / 2, 7, 4, Math.PI, 0); c.stroke()
  const g = c.createRadialGradient(s * 0.38, s * 0.5, 2, s / 2, s * 0.6, s * 0.36)
  g.addColorStop(0, rgba([Math.min(255, col[0] + 70), Math.min(255, col[1] + 70), Math.min(255, col[2] + 70)], 1))
  g.addColorStop(0.55, rgba(col, 1)); g.addColorStop(1, rgba(col.map((v) => v * 0.6), 1))
  c.fillStyle = g; c.beginPath(); c.arc(s / 2, s * 0.6, s * 0.34, 0, TAU); c.fill()
  c.strokeStyle = rgba(GOLD, 0.9); c.lineWidth = 2.5; c.beginPath(); c.ellipse(s / 2, s * 0.6, s * 0.34, s * 0.1, 0, 0, TAU); c.stroke()
  c.fillStyle = 'rgba(255,255,255,0.55)'; c.beginPath(); c.ellipse(s * 0.4, s * 0.47, 6, 10, -0.6, 0, TAU); c.fill()
})
const bigStarSprite = (): Sprite => sprite(96, (c, s) => {
  const g = c.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2)
  g.addColorStop(0, rgba(GOLD, 0.45)); g.addColorStop(1, rgba(GOLD, 0))
  c.fillStyle = g; c.fillRect(0, 0, s, s)
  c.fillStyle = rgba(GOLD, 1); c.strokeStyle = rgba(GOLD, 1)
  starPath(c, s / 2, s / 2 + 2, s * 0.36, s * 0.16, 5, 5); c.fill()
  c.fillStyle = 'rgba(255,248,220,0.75)'; starPath(c, s / 2 - 3, s / 2 - 2, s * 0.17, s * 0.08, 5); c.fill()
})
const bellSprite = (): Sprite => sprite(96, (c, s) => {
  c.strokeStyle = rgba(GOLD, 1); c.lineWidth = 3; c.beginPath(); c.arc(s / 2, 12, 5, 0, TAU); c.stroke()
  const g = c.createLinearGradient(s * 0.25, 0, s * 0.75, 0)
  g.addColorStop(0, rgba([255, 226, 150], 1)); g.addColorStop(0.5, rgba(GOLD, 1)); g.addColorStop(1, rgba([170, 120, 35], 1))
  c.fillStyle = g; c.beginPath()
  c.moveTo(s * 0.5, 16); c.bezierCurveTo(s * 0.72, 16, s * 0.72, s * 0.5, s * 0.82, s * 0.72)
  c.lineTo(s * 0.18, s * 0.72); c.bezierCurveTo(s * 0.28, s * 0.5, s * 0.28, 16, s * 0.5, 16); c.fill()
  c.fillRect(s * 0.16, s * 0.7, s * 0.68, 6)
  c.fillStyle = rgba(RED, 1); c.beginPath(); c.arc(s / 2, s * 0.82, 6, 0, TAU); c.fill()
  c.fillStyle = 'rgba(255,255,255,0.5)'; c.beginPath(); c.ellipse(s * 0.4, s * 0.4, 4, 14, 0.15, 0, TAU); c.fill()
})

interface Sprites {
  sparkle: Sprite[]; star: Sprite[]; glow: Sprite[]; bokeh: Sprite[]; orn: Sprite[]
}
function buildSprites(): Sprites {
  return {
    sparkle: [sparkleSprite(GOLD), sparkleSprite([240, 200, 110]), sparkleSprite(RED), sparkleSprite(GREEN)],
    star: [starSprite(GOLD), starSprite([240, 200, 110])],
    glow: [glowSprite(GOLD), glowSprite([243, 213, 138]), glowSprite(RED, 0.7), glowSprite(GREEN, 0.7)],
    bokeh: [glowSprite(GOLD, 0.55), glowSprite(GREEN, 0.45), glowSprite(RED, 0.4), glowSprite([243, 213, 138], 0.6)],
    orn: [baubleSprite(RED), baubleSprite(GREEN), baubleSprite([214, 160, 50]), bigStarSprite(), bellSprite()],
  }
}

// ───────── world objects ─────────
interface Particle { x: number; y: number; vx: number; vy: number; z: number; size: number; rot: number; vr: number; tw: number; ph: number; life: number; age: number; kind: 0 | 1 | 2; img: number; a: number }
interface Spark { x: number; y: number; vx: number; vy: number; age: number; life: number; size: number; img: number }
interface Trail { x: number; y: number; vx: number; vy: number; age: number; life: number }
interface Ornament { x: number; y: number; vy: number; size: number; img: number; ph: number; sw: number; age: number }
interface Ribbon { x0: number; y0: number; x1: number; y1: number; amp: number; k: number; ph: number; sp: number; w: number; a: RGB; b: RGB; p: number; dur: number; tail: number; tw: number; side: number }

export interface EngineStats { fps: number; particles: number; ribbons: number; sparks: number; quality: number; frames: number; running: boolean }
export interface Engine { destroy: () => void; burst: (x: number, y: number, n?: number) => void; stats: () => EngineStats }
export interface EngineOptions { back: HTMLCanvasElement; front: HTMLCanvasElement; reduced: boolean; intro: boolean }

const INTERACTIVE = 'a,button,input,textarea,select,label,summary,video,audio,iframe,[role="button"],[role="link"],[role="tab"],[role="menuitem"],[contenteditable="true"],[onclick]'

// A tap that should NOT sparkle: anything clickable (links, buttons, cards that behave like buttons).
function isControl(t: EventTarget | null): boolean {
  let el = t instanceof Element ? t : null
  if (!el) return true
  if (el.closest(INTERACTIVE)) return true
  for (let i = 0; el && i < 6; i++, el = el.parentElement) {
    if (getComputedStyle(el).cursor === 'pointer') return true
  }
  return false
}

export function startFestive(opts: EngineOptions): Engine {
  const { back, front, reduced } = opts
  const bctx = back.getContext('2d', { alpha: false })
  const fctx = front.getContext('2d')
  if (!bctx || !fctx) return { destroy() {}, burst() {}, stats: () => ({ fps: 0, particles: 0, ribbons: 0, sparks: 0, quality: 0, frames: 0, running: false }) }

  const S = buildSprites()
  const nav = navigator as Navigator & { deviceMemory?: number }
  const weak = (nav.hardwareConcurrency ?? 8) <= 2 || (nav.deviceMemory ?? 8) <= 1
  let quality = weak ? 0.6 : 1                 // adapts down if frames get slow
  let W = 0, H = 0, dprF = 1, dprB = 1
  let particles: Particle[] = []
  let ribbons: Ribbon[] = []
  const sparks: Spark[] = []
  const trails: Trail[] = []
  const orns: Ornament[] = []
  const bokeh: { x: number; y: number; r: number; vx: number; vy: number; z: number; img: number; a: number; ph: number }[] = []
  let maxParticles = 0

  // interaction state
  const ptr = { x: -999, y: -999, nx: 0, ny: 0, sx: 0, sy: 0, active: false, last: 0 }
  let scrollY = window.scrollY, scrollVel = 0

  // timeline
  let t = 0, last = 0, raf = 0, frames = 0, running = false
  let nextTrail = rnd(2.5, 5), nextOrn = rnd(5, 9)
  let ema = 16, slow = 0
  const born = performance.now()
  const introLen = 4.6
  const introOn = opts.intro && !reduced

  function size() {
    W = Math.max(1, window.innerWidth); H = Math.max(1, window.innerHeight)
    const dpr = window.devicePixelRatio || 1
    dprF = Math.min(dpr, weak ? 1.25 : 2); dprB = 1
    front.width = Math.round(W * dprF); front.height = Math.round(H * dprF)
    back.width = Math.round(W * dprB); back.height = Math.round(H * dprB)
    const area = W * H
    maxParticles = Math.round(clamp(area / 7500, 30, 120) * (weak ? 0.6 : 1))
    const nb = Math.round(clamp(area / 70000, 6, 14) * (weak ? 0.6 : 1))
    while (bokeh.length < nb) bokeh.push({ x: rnd(0, W), y: rnd(0, H), r: rnd(50, 130), vx: rnd(-6, 6), vy: rnd(-9, 4), z: rnd(0.3, 1), img: Math.floor(rnd(0, 4)), a: rnd(0.2, 0.38), ph: rnd(0, TAU) })
    bokeh.length = nb
    for (const b of bokeh) { b.x = clamp(b.x, 0, W); b.y = clamp(b.y, 0, H) }
    while (particles.length < maxParticles) particles.push(newParticle(true))
    particles.length = Math.min(particles.length, maxParticles)
    const nr = weak ? 4 : 6
    while (ribbons.length < nr) ribbons.push(newRibbon(ribbons.length, true))
    ribbons.length = nr
  }

  function newParticle(initial: boolean): Particle {
    const mode = Math.random()
    const z = rnd(0.3, 1)
    let x = rnd(0, W), y = rnd(0, H), vx = rnd(-8, 8), vy = 0
    if (mode < 0.34) { vy = -rnd(14, 40); if (!initial) y = H + 20 }                   // rising
    else if (mode < 0.64) { vy = rnd(10, 30); if (!initial) y = -20 }                  // falling
    else if (mode < 0.9) { const d = Math.random() < 0.5 ? 1 : -1; vx = rnd(16, 36) * d; vy = rnd(-22, 22); if (!initial) x = d > 0 ? -20 : W + 20 } // diagonal
    else { vx = rnd(-3, 3); vy = rnd(-3, 3) }                                          // hovering
    const r = Math.random()
    const kind: 0 | 1 | 2 = r < 0.5 ? 0 : r < 0.66 ? 1 : 2
    const life = rnd(9, 22)
    return {
      x, y, vx, vy, z, size: (kind === 2 ? rnd(12, 30) : rnd(11, 26)) * (0.55 + z * 0.65), rot: rnd(0, TAU), vr: rnd(-0.5, 0.5),
      tw: rnd(1.4, 3.4), ph: rnd(0, TAU), life, age: initial ? rnd(0, life) : 0, kind,
      img: kind === 0 ? (Math.random() < 0.8 ? (Math.random() < 0.6 ? 0 : 1) : (Math.random() < 0.5 ? 2 : 3)) : kind === 1 ? Math.floor(rnd(0, 2)) : Math.floor(rnd(0, 4)),
      a: kind === 2 ? rnd(0.5, 0.85) : rnd(0.75, 1),
    }
  }

  const PALETTES: [RGB, RGB][] = [[RED, GOLD], [GREEN, CREAM], [GOLD, RED], [CREAM, GREEN], [RED, CREAM], [GREEN, GOLD]]
  function newRibbon(i: number, initial: boolean): Ribbon {
    // enter and leave beyond the screen edges; directions vary
    const dir = i % 4
    const m = 0.18
    let x0: number, y0: number, x1: number, y1: number
    if (dir === 0) { x0 = -m; y0 = rnd(0, 0.35); x1 = 1 + m; y1 = rnd(0.55, 1) }              // down to the right
    else if (dir === 1) { x0 = 1 + m; y0 = rnd(0.6, 1); x1 = -m; y1 = rnd(0, 0.4) }            // up to the left
    else if (dir === 2) { x0 = rnd(0.1, 0.5); y0 = -m; x1 = rnd(0.5, 0.95); y1 = 1 + m }       // top to bottom
    else { x0 = rnd(0.5, 0.95); y0 = 1 + m; x1 = rnd(0.05, 0.5); y1 = -m }                     // bottom to top
    const pal = PALETTES[Math.floor(rnd(0, PALETTES.length))]
    const dur = rnd(20, 32)
    return {
      x0, y0, x1, y1, amp: rnd(0.07, 0.15), k: rnd(0.9, 1.7), ph: rnd(0, TAU), sp: rnd(0.35, 0.7) * (Math.random() < 0.5 ? 1 : -1),
      w: rnd(38, 70), a: pal[0], b: pal[1], p: initial ? rnd(-0.1, 1.0) : -rnd(0.05, 0.5), dur, tail: rnd(0.4, 0.58), tw: rnd(0, TAU), side: Math.random() < 0.5 ? 1 : -1,
    }
  }

  // ───────── ribbons ─────────
  function ribbonPoint(r: Ribbon, s: number, out: { x: number; y: number; nx: number; ny: number }, ox: number, oy: number) {
    const ax = r.x0 * W, ay = r.y0 * H, bx = r.x1 * W, by = r.y1 * H
    const dx = bx - ax, dy = by - ay
    const len = Math.hypot(dx, dy) || 1
    const ux = dx / len, uy = dy / len
    const px = -uy, py = ux
    const disp = Math.min(W, H) * r.amp * 1.9 * (Math.sin(r.k * s * TAU + r.ph + t * r.sp) * 0.7 + Math.sin(r.k * 1.9 * s * TAU + r.ph * 1.3 - t * r.sp * 0.8) * 0.3)
    out.x = ax + dx * s + px * disp + ox
    out.y = ay + dy * s + py * disp + oy
    // normal of the curve (finite difference)
    const e = 0.004
    const s2 = s + e
    const disp2 = Math.min(W, H) * r.amp * 1.9 * (Math.sin(r.k * s2 * TAU + r.ph + t * r.sp) * 0.7 + Math.sin(r.k * 1.9 * s2 * TAU + r.ph * 1.3 - t * r.sp * 0.8) * 0.3)
    const tx = dx * e + px * (disp2 - disp), ty = dy * e + py * (disp2 - disp)
    const tl = Math.hypot(tx, ty) || 1
    out.nx = -ty / tl; out.ny = tx / tl
  }
  const pt = { x: 0, y: 0, nx: 0, ny: 0 }
  function drawRibbon(c: CanvasRenderingContext2D, r: Ribbon, idx: number, segs: number, alphaMul: number) {
    const head = r.p, tail = r.p - r.tail
    if (head <= 0 || tail >= 1) return
    const s0 = Math.max(0, tail), s1 = Math.min(1, head)
    if (s1 - s0 < 0.02) return
    const ox = ptr.sx * 14 * (idx % 2 ? 1 : -1), oy = ptr.sy * 10 * (idx % 2 ? -1 : 1)
    const L: number[] = [], R: number[] = []
    for (let i = 0; i <= segs; i++) {
      const u = i / segs
      const s = lerp(s0, s1, u)
      ribbonPoint(r, s, pt, ox, oy)
      const fold = 0.28 + 0.72 * Math.abs(Math.cos(r.tw + s * 6 + t * 0.9))     // the ribbon twists
      const taper = Math.pow(Math.sin(Math.PI * clamp((s - tail) / r.tail, 0, 1)), 0.7)
      const hw = (r.w * fold * (0.25 + 0.75 * taper)) / 2
      L.push(pt.x + pt.nx * hw, pt.y + pt.ny * hw)
      R.push(pt.x - pt.nx * hw, pt.y - pt.ny * hw)
    }
    c.beginPath()
    c.moveTo(L[0], L[1])
    for (let i = 2; i < L.length; i += 2) c.lineTo(L[i], L[i + 1])
    for (let i = R.length - 2; i >= 0; i -= 2) c.lineTo(R[i], R[i + 1])
    c.closePath()
    const g = c.createLinearGradient(L[0], L[1], L[L.length - 2], L[L.length - 1])
    const A = 0.62 * alphaMul
    g.addColorStop(0, rgba(r.a, 0)); g.addColorStop(0.18, rgba(r.a, A)); g.addColorStop(0.62, rgba(r.b, A)); g.addColorStop(1, rgba(r.b, 0))
    c.fillStyle = g; c.fill()
    // gold sheen along the edge so even warm-white ribbons read on a white page
    c.strokeStyle = rgba(GOLD, 0.7 * alphaMul); c.lineWidth = 1.4
    c.stroke()
  }

  // ───────── frame ─────────
  function drawBack(dt: number, intro: number) {
    const c = bctx!
    c.setTransform(dprB, 0, 0, dprB, 0, 0)
    c.fillStyle = '#ffffff'; c.fillRect(0, 0, W, H)
    // ambient light: slow, gentle pulses of champagne, emerald and red
    const pulse = 0.5 + 0.5 * Math.sin(t * 0.5)
    const glow = (x: number, y: number, r: number, col: RGB, a: number) => {
      const g = c.createRadialGradient(x, y, 0, x, y, r)
      g.addColorStop(0, rgba(col, a)); g.addColorStop(1, rgba(col, 0))
      c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2)
    }
    const R0 = Math.max(W, H) * 0.75
    glow(W * (0.12 + 0.05 * Math.sin(t * 0.13)), H * 0.1, R0, GOLD, 0.17 + 0.07 * pulse)
    glow(W * (0.92 + 0.04 * Math.sin(t * 0.11 + 1)), H * 0.55, R0 * 0.85, GREEN, 0.11 + 0.05 * (1 - pulse))
    glow(W * 0.55, H * (1.02 + 0.03 * Math.sin(t * 0.09)), R0 * 0.85, RED, 0.09 + 0.04 * pulse)
    if (intro > 0) glow(W / 2, H * 0.42, Math.max(W, H) * 0.65, GOLD, 0.32 * intro)
    // bokeh
    for (const b of bokeh) {
      b.x += (b.vx - scrollVel * 0.02) * dt; b.y += (b.vy - scrollVel * b.z * 0.28) * dt
      if (b.x < -b.r) b.x = W + b.r; else if (b.x > W + b.r) b.x = -b.r
      if (b.y < -b.r) b.y = H + b.r; else if (b.y > H + b.r) b.y = -b.r
      c.globalAlpha = b.a * (0.7 + 0.3 * Math.sin(t * 0.6 + b.ph))
      const px = b.x + ptr.sx * b.z * 18, py = b.y + ptr.sy * b.z * 12
      c.drawImage(S.bokeh[b.img], px - b.r, py - b.r, b.r * 2, b.r * 2)
    }
    c.globalAlpha = 1
    // ribbons
    const boost = 1 + 3.2 * intro
    const segs = quality < 0.7 ? 18 : 28
    ribbons.forEach((r, i) => {
      r.p += (dt / r.dur) * boost
      r.ph += scrollVel * 0.0016
      if (r.p > 1 + r.tail + 0.02) ribbons[i] = newRibbon(i, false)
      drawRibbon(c, ribbons[i], i, segs, 1)
    })
  }

  function drawFront(dt: number, introF: number) {
    const c = fctx!
    c.setTransform(1, 0, 0, 1, 0, 0)
    c.clearRect(0, 0, front.width, front.height)
    const live = Math.max(8, Math.round(particles.length * quality))
    // particles
    for (let i = 0; i < live; i++) {
      const p = particles[i]
      p.age += dt
      if (p.age >= p.life || p.x < -40 || p.x > W + 40 || p.y < -40 || p.y > H + 40) { particles[i] = newParticle(false); continue }
      const sp = 0.55 + p.z * 0.75
      p.x += p.vx * dt * sp; p.y += p.vy * dt * sp - scrollVel * p.z * 0.3 * dt * 0.0 // scroll handled below
      p.y -= scrollVel * p.z * 0.012                                             // scroll depth: nearer stars drift further
      p.rot += p.vr * dt
      let boostA = 0
      if (ptr.active) {
        const dx = p.x - ptr.x, dy = p.y - ptr.y, d = Math.hypot(dx, dy)
        if (d < 130 && d > 0.1) { const f = 1 - d / 130; p.x += (dx / d) * f * 70 * dt; p.y += (dy / d) * f * 70 * dt; boostA = f }
      }
      const env = Math.sin(Math.PI * clamp(p.age / p.life, 0, 1))
      const twk = 0.65 + 0.35 * Math.sin(t * p.tw + p.ph)
      const a = clamp(p.a * Math.min(1, env * 2.2) * twk * (1 + boostA * 0.9), 0, 1)
      if (a < 0.02) continue
      const img = p.kind === 0 ? S.sparkle[p.img] : p.kind === 1 ? S.star[p.img] : S.glow[p.img]
      const sc = ((p.size * (1 + boostA * 0.5)) / 64) * dprF
      const cs = Math.cos(p.rot) * sc, sn = Math.sin(p.rot) * sc
      const dx = p.x + ptr.sx * p.z * 12, dy = p.y + ptr.sy * p.z * 8
      c.globalAlpha = a
      c.setTransform(cs, sn, -sn, cs, dx * dprF, dy * dprF)
      c.drawImage(img, -32, -32)
    }
    // sparks (bursts)
    for (let i = sparks.length - 1; i >= 0; i--) {
      const s = sparks[i]
      s.age += dt
      if (s.age >= s.life) { sparks.splice(i, 1); continue }
      const drag = Math.pow(0.12, dt)
      s.vx *= drag; s.vy = s.vy * drag + 70 * dt
      s.x += s.vx * dt; s.y += s.vy * dt
      const k = s.age / s.life
      const sc = ((s.size * (1 - k * 0.5)) / 64) * dprF
      c.globalAlpha = (1 - k) * (0.6 + 0.4 * Math.sin(s.age * 28 + i))
      const rot = s.age * 3 + i
      const cs = Math.cos(rot) * sc, sn = Math.sin(rot) * sc
      c.setTransform(cs, sn, -sn, cs, s.x * dprF, s.y * dprF)
      c.drawImage(S.sparkle[s.img], -32, -32)
    }
    // light trails (soft shooting stars)
    c.setTransform(dprF, 0, 0, dprF, 0, 0)
    for (let i = trails.length - 1; i >= 0; i--) {
      const tr = trails[i]
      tr.age += dt
      if (tr.age >= tr.life) { trails.splice(i, 1); continue }
      tr.x += tr.vx * dt; tr.y += tr.vy * dt
      const k = tr.age / tr.life
      const a = Math.sin(Math.PI * k)
      const len = 150
      const sp = Math.hypot(tr.vx, tr.vy) || 1
      const tx = tr.x - (tr.vx / sp) * len, ty = tr.y - (tr.vy / sp) * len
      const g = c.createLinearGradient(tx, ty, tr.x, tr.y)
      g.addColorStop(0, rgba(GOLD, 0)); g.addColorStop(1, rgba(GOLD, 0.85 * a))
      c.globalAlpha = 1; c.strokeStyle = g; c.lineWidth = 3; c.lineCap = 'round'
      c.beginPath(); c.moveTo(tx, ty); c.lineTo(tr.x, tr.y); c.stroke()
      c.globalAlpha = a
      c.drawImage(S.glow[0], tr.x - 16, tr.y - 16, 32, 32)
    }
    // ornaments: rare, drifting through with a gentle swing
    for (let i = orns.length - 1; i >= 0; i--) {
      const o = orns[i]
      o.age += dt
      o.y += o.vy * dt - scrollVel * 0.004
      if (o.y < -o.size * 2) { orns.splice(i, 1); continue }
      const edge = Math.min(clamp((H - o.y) / (H * 0.14), 0, 1), clamp((o.y + o.size) / (H * 0.14), 0, 1))
      const ang = Math.sin(t * 1.1 + o.ph) * 0.32
      const x = o.x + Math.sin(t * 0.7 + o.ph) * o.sw + ptr.sx * 8
      const sc = (o.size / 96) * dprF
      const cs = Math.cos(ang) * sc, sn = Math.sin(ang) * sc
      c.globalAlpha = 0.95 * edge
      c.setTransform(cs, sn, -sn, cs, x * dprF, o.y * dprF)
      c.drawImage(S.orn[o.img], -48, -10)    // hangs from its cap
    }
    c.globalAlpha = 1
    c.setTransform(1, 0, 0, 1, 0, 0)
    void introF
  }

  function burst(x: number, y: number, n = 26) {
    const room = 240 - sparks.length
    n = Math.min(n, room)
    for (let i = 0; i < n; i++) {
      const a = rnd(0, TAU), v = rnd(50, 230) * (0.6 + Math.random() * 0.7)
      sparks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 30, age: 0, life: rnd(0.8, 1.6), size: rnd(16, 34), img: Math.random() < 0.7 ? Math.floor(rnd(0, 2)) : Math.floor(rnd(2, 4)) })
    }
  }

  function frame(ts: number) {
    if (!running) return
    raf = requestAnimationFrame(frame)
    if (!last) last = ts
    const rawDt = (ts - last) / 1000
    last = ts
    const dt = Math.min(rawDt, 0.05)
    t += dt
    frames++

    // adaptive quality: step down on sustained slow frames
    ema = ema * 0.94 + rawDt * 1000 * 0.06
    if (ema > 27) slow++; else slow = Math.max(0, slow - 1)
    if (slow > 90 && quality > 0.36) { quality = Math.max(0.36, quality * 0.78); slow = 0 }

    // scroll + pointer smoothing
    const sy = window.scrollY
    scrollVel = lerp(scrollVel, (sy - scrollY) / Math.max(dt, 0.001), 0.25)
    scrollVel = clamp(scrollVel, -2500, 2500)
    scrollY = sy
    ptr.sx = lerp(ptr.sx, ptr.nx, 0.05); ptr.sy = lerp(ptr.sy, ptr.ny, 0.05)
    if (ptr.active && performance.now() - ptr.last > 2500) ptr.active = false

    const tIntro = (performance.now() - born) / 1000
    const intro = introOn ? clamp(1 - tIntro / introLen, 0, 1) : 0
    if (introOn) {
      const pulse = Math.sin(Math.PI * clamp(tIntro / introLen, 0, 1))
      scheduleIntro(tIntro)
      void pulse
    }

    // spawners
    if ((nextTrail -= dt) <= 0) {
      nextTrail = rnd(3, 6)
      const fromLeft = Math.random() < 0.5
      const sp = rnd(380, 520), ang = rnd(0.25, 0.7)
      trails.push({ x: fromLeft ? rnd(-20, W * 0.4) : rnd(W * 0.6, W + 20), y: rnd(-20, H * 0.45), vx: (fromLeft ? 1 : -1) * Math.cos(ang) * sp, vy: Math.sin(ang) * sp, age: 0, life: rnd(1.0, 1.5) })
    }
    if ((nextOrn -= dt) <= 0) {
      nextOrn = rnd(8, 14)
      if (orns.length < (W > 900 ? 2 : 1)) {
        const size = rnd(46, 60)
        orns.push({ x: rnd(W * 0.08, W * 0.92), y: H + size * 2, vy: -rnd(34, 50), size, img: Math.floor(rnd(0, S.orn.length)), ph: rnd(0, TAU), sw: rnd(10, 22), age: 0 })
      }
    }

    drawBack(dt, intro)
    drawFront(dt, intro)

    if (frames % 20 === 0) {
      front.dataset.fps = String(Math.round(1000 / Math.max(ema, 1)))
      front.dataset.frames = String(frames)
      front.dataset.particles = String(Math.round(particles.length * quality))
      front.dataset.quality = quality.toFixed(2)
    }
  }

  // the entrance: golden bursts at three points, once
  const introDone = [false, false, false]
  function scheduleIntro(ti: number) {
    if (!introDone[0] && ti > 0.15) { introDone[0] = true; burst(W / 2, H * 0.4, 70) }
    if (!introDone[1] && ti > 0.55) { introDone[1] = true; burst(W * 0.2, H * 0.3, 38) }
    if (!introDone[2] && ti > 0.9) { introDone[2] = true; burst(W * 0.8, H * 0.32, 38) }
  }

  // ───────── static treatment for reduced motion ─────────
  function drawStatic() {
    t = 4
    drawBack(0, 0)
    const c = fctx!
    c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, front.width, front.height)
    const n = Math.round(clamp((W * H) / 40000, 8, 22))
    for (let i = 0; i < n; i++) {
      const x = ((i * 0.618 * 997) % 1) * W, y = ((i * 0.381 * 613 + 0.2) % 1) * H
      const sc = ((8 + (i % 4) * 3) / 64) * dprF
      c.globalAlpha = 0.5 + (i % 3) * 0.15
      c.setTransform(sc, 0, 0, sc, x * dprF, y * dprF)
      c.drawImage(i % 3 === 0 ? S.star[0] : S.sparkle[i % 2], -32, -32)
    }
    c.globalAlpha = 1; c.setTransform(1, 0, 0, 1, 0, 0)
  }

  // ───────── events ─────────
  let resizeTimer = 0
  const onResize = () => {
    window.clearTimeout(resizeTimer)
    resizeTimer = window.setTimeout(() => {
      if (Math.abs(window.innerWidth - W) < 2 && Math.abs(window.innerHeight - H) < 90 && W) {
        // mobile address bar showing/hiding: just keep the buffers, they stretch invisibly
        if (Math.abs(window.innerHeight - H) < 2) return
      }
      size()
      if (reduced) drawStatic()
    }, 140)
  }
  const onMove = (e: PointerEvent) => {
    if (e.pointerType === 'touch') return
    ptr.x = e.clientX; ptr.y = e.clientY; ptr.active = true; ptr.last = performance.now()
    ptr.nx = (e.clientX / W - 0.5) * 2; ptr.ny = (e.clientY / H - 0.5) * 2
  }
  const onLeave = () => { ptr.active = false; ptr.nx = 0; ptr.ny = 0 }
  let down: { x: number; y: number; t: number; ok: boolean } | null = null
  let lastBurst = 0
  const onDown = (e: PointerEvent) => { down = { x: e.clientX, y: e.clientY, t: performance.now(), ok: !isControl(e.target) } }
  const onUp = (e: PointerEvent) => {
    const d = down; down = null
    if (!d || !d.ok || reduced) return
    const now = performance.now()
    if (now - d.t > 500 || Math.hypot(e.clientX - d.x, e.clientY - d.y) > 10) return    // a swipe or a long press, not a tap
    if (now - lastBurst < 160) return
    lastBurst = now
    burst(e.clientX, e.clientY, 22)
  }
  const onVis = () => {
    if (document.hidden) { running = false; cancelAnimationFrame(raf) }
    else if (!running && !reduced) { running = true; last = 0; raf = requestAnimationFrame(frame) }
  }

  size()
  window.addEventListener('resize', onResize, { passive: true })
  if (reduced) {
    drawStatic()
  } else {
    window.addEventListener('pointermove', onMove, { passive: true })
    document.addEventListener('pointerleave', onLeave, { passive: true })
    window.addEventListener('pointerdown', onDown, { passive: true })
    window.addEventListener('pointerup', onUp, { passive: true })
    document.addEventListener('visibilitychange', onVis)
    running = true
    raf = requestAnimationFrame(frame)
  }

  return {
    burst,
    stats: () => ({ fps: Math.round(1000 / Math.max(ema, 1)), particles: Math.round(particles.length * quality), ribbons: ribbons.length, sparks: sparks.length, quality, frames, running }),
    destroy() {
      running = false
      cancelAnimationFrame(raf)
      window.clearTimeout(resizeTimer)
      window.removeEventListener('resize', onResize)
      window.removeEventListener('pointermove', onMove)
      document.removeEventListener('pointerleave', onLeave)
      window.removeEventListener('pointerdown', onDown)
      window.removeEventListener('pointerup', onUp)
      document.removeEventListener('visibilitychange', onVis)
      fctx.clearRect(0, 0, front.width, front.height)
    },
  }
}
