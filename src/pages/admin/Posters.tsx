import { useCallback, useEffect, useRef, useState } from 'react'
import { Download, Copy, Check, Sparkles, RefreshCw, Image as ImageIcon, Loader2, Film } from 'lucide-react'
import { supabase } from '@/lib/supabase'

/* Poster Studio: one 1080x1080 poster per published match, drawn in the browser, plus an AI caption. */

const SITE_SHOW = 'oddsbora.co.ke'
const EMAIL = 'support@oddsbora.co.ke'
const FREE_CAP = 2

type Level = 'rada' | 'shika' | 'mzito'
interface Team { name: string; logo_url: string | null }
interface Row {
  id: string; plan_level: Level; visibility: string; featured_selection: string | null
  match: { id: string; kickoff_at: string; desk_state: string; home: Team; away: Team; league: { name: string } | null }
}

const LABEL: Record<Level, string> = { rada: 'RADA · FREE', shika: 'SHIKA', mzito: 'MZITO' }
const PLAN_NAME: Record<Level, string> = { rada: 'RADA (free)', shika: 'SHIKA', mzito: 'MZITO' }

const panel = 'rounded-2xl border border-slate-200 bg-white p-4 shadow-sm md:p-5'
const b = 'inline-flex items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition active:scale-95 disabled:opacity-50'
const bGhost = `${b} border border-slate-200 bg-white text-slate-700 hover:bg-slate-50`
const bGreen = `${b} bg-emerald-600 text-[#fff] hover:bg-emerald-700`

const eat = (iso: string, opts: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('en-GB', { timeZone: 'Africa/Nairobi', ...opts }).format(new Date(iso))
const kickoffLabel = (iso: string) => `${eat(iso, { weekday: 'short', day: 'numeric', month: 'short' })} · ${eat(iso, { hour: '2-digit', minute: '2-digit', hour12: false })} EAT`.toUpperCase()

/* ───────── image loading ───────── */
// Team crests live on another origin, so they are fetched through the admin-only proxy (returns a data URL),
// which keeps the canvas exportable. A direct load is the fallback.
const cache = new Map<string, Promise<HTMLImageElement | null>>()
const loadEl = (src: string, cors = false) => new Promise<HTMLImageElement | null>((res) => {
  const i = new Image()
  if (cors) i.crossOrigin = 'anonymous'
  i.onload = () => res(i)
  i.onerror = () => res(null)
  i.src = src
})
function loadLogo(url: string | null): Promise<HTMLImageElement | null> {
  if (!url) return Promise.resolve(null)
  let p = cache.get(url)
  if (!p) {
    p = (async () => {
      for (let n = 0; n < 2; n++) {
        try {
          const { data } = await supabase.functions.invoke('poster-tools', { body: { action: 'logo', url } })
          if (data?.data_url) { const img = await loadEl(data.data_url); if (img) return img }
        } catch { /* retry */ }
      }
      return await loadEl(url, true)
    })()
    cache.set(url, p)
  }
  return p
}

/** The OddsBora logo is read from /public/email-logo.png at generation time. */
interface Brand { raw: HTMLImageElement | null; mark: HTMLCanvasElement | null }
let brandP: Promise<Brand> | null = null
function loadBrand(): Promise<Brand> {
  if (!brandP) {
    brandP = (async () => {
      const raw = (await loadEl('/email-logo.png')) ?? (await loadEl('/oddsbora-logo.png'))
      if (!raw) return { raw: null, mark: null }
      // white silhouette of the logo (dark/colour areas become opaque white) used as the watermark
      const w = 640, h = Math.round((raw.height / raw.width) * w)
      const c = document.createElement('canvas'); c.width = w; c.height = h
      const x = c.getContext('2d')!
      x.drawImage(raw, 0, 0, w, h)
      try {
        const d = x.getImageData(0, 0, w, h)
        for (let i = 0; i < d.data.length; i += 4) {
          const wh = Math.min(d.data[i], d.data[i + 1], d.data[i + 2]) / 255
          d.data[i] = 255; d.data[i + 1] = 255; d.data[i + 2] = 255
          d.data[i + 3] = Math.max(0, Math.min(255, (1 - wh) * 1.7 * 255))
        }
        x.putImageData(d, 0, 0)
        return { raw, mark: c }
      } catch { return { raw, mark: null } }
    })()
  }
  return brandP
}

/* ───────── drawing ───────── */
const FONT = "Inter, Roboto, 'Helvetica Neue', Arial, sans-serif"
type Fmt = 'square' | 'land'
const SIZE: Record<Fmt, [number, number]> = { square: [1080, 1080], land: [1350, 1080] }

function fit(ctx: CanvasRenderingContext2D, text: string, max: number, size: number, min = 18, weight = '800') {
  let s = size
  do { ctx.font = `${weight} ${s}px ${FONT}`; if (ctx.measureText(text).width <= max) break; s -= 2 } while (s > min)
  return s
}
function spaced(ctx: CanvasRenderingContext2D, v: string) { (ctx as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = v }
function rr(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath()
}
function contain(ctx: CanvasRenderingContext2D, img: HTMLImageElement | HTMLCanvasElement, cx: number, cy: number, box: number) {
  const iw = (img as HTMLImageElement).naturalWidth || img.width || box
  const ih = (img as HTMLImageElement).naturalHeight || img.height || box
  const r = Math.min(box / iw, box / ih)
  ctx.drawImage(img, cx - (iw * r) / 2, cy - (ih * r) / 2, iw * r, ih * r)
}
const ease = (x: number) => { const c = Math.max(0, Math.min(1, x)); return 1 - Math.pow(1 - c, 3) }
const seg = (t: number, s: number, d: number) => ease((t - s) / d)

interface Assets { brand: Brand; home: HTMLImageElement | null; away: HTMLImageElement | null }
async function loadAssets(row: Row): Promise<Assets> {
  const [brand, home, away] = await Promise.all([loadBrand(), loadLogo(row.match.home.logo_url), loadLogo(row.match.away.logo_url)])
  try { await document.fonts.ready } catch { /* ignore */ }
  return { brand, home, away }
}

function crest(ctx: CanvasRenderingContext2D, img: HTMLImageElement | null, name: string, x: number, y: number, r: number) {
  ctx.save()
  ctx.shadowColor = 'rgba(0,0,0,.45)'; ctx.shadowBlur = 36; ctx.shadowOffsetY = 12
  ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill()
  ctx.restore()
  ctx.strokeStyle = 'rgba(34,197,94,.9)'; ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.stroke()
  if (img) { contain(ctx, img, x, y, r * 1.45); return }
  // no crest available: a clean shield with initials so the slot is never empty
  const g = ctx.createLinearGradient(x, y - r, x, y + r); g.addColorStop(0, '#0f2a52'); g.addColorStop(1, '#06142e')
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r - 12, 0, Math.PI * 2); ctx.fill()
  ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = `800 ${r * 0.7}px ${FONT}`
  ctx.fillText(name.split(/\s+/).map((w) => w[0]).join('').slice(0, 3).toUpperCase(), x, y + 3)
}

/** t: 0..1 animation progress (1 = finished poster). ph: slow pulse phase for the light effects. */
function render(canvas: HTMLCanvasElement, row: Row, A: Assets, fmt: Fmt, t = 1, ph = 0) {
  const [W, H] = SIZE[fmt]
  if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H }
  const ctx = canvas.getContext('2d')!
  const cx = W / 2
  ctx.clearRect(0, 0, W, H); spaced(ctx, '0px'); ctx.shadowColor = 'transparent'

  // background: deep navy into rich emerald, stadium light from above
  const bg = ctx.createLinearGradient(0, 0, W, H)
  bg.addColorStop(0, '#050d24'); bg.addColorStop(0.5, '#0a2a4a'); bg.addColorStop(1, '#0b7a4b')
  ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H)
  const spot = ctx.createRadialGradient(cx, -40, 0, cx, -40, H * 0.95)
  spot.addColorStop(0, 'rgba(255,255,255,.30)'); spot.addColorStop(0.5, 'rgba(120,200,255,.08)'); spot.addColorStop(1, 'rgba(255,255,255,0)')
  ctx.fillStyle = spot; ctx.fillRect(0, 0, W, H)
  const em = ctx.createRadialGradient(W, H, 0, W, H, H * 0.8)
  em.addColorStop(0, `rgba(34,197,94,${0.55 + Math.sin(ph) * 0.08})`); em.addColorStop(1, 'rgba(34,197,94,0)')
  ctx.fillStyle = em; ctx.fillRect(0, 0, W, H)
  // light beams
  for (const k of [-1, 0, 1]) {
    const sw = Math.sin(ph + k) * 24
    ctx.fillStyle = 'rgba(255,255,255,.045)'
    ctx.beginPath(); ctx.moveTo(cx + k * 70, -20); ctx.lineTo(cx + k * 70 + 90, -20); ctx.lineTo(cx + k * 520 + 160 + sw, H); ctx.lineTo(cx + k * 520 - 160 + sw, H); ctx.closePath(); ctx.fill()
  }
  // pitch markings
  ctx.strokeStyle = 'rgba(255,255,255,.07)'; ctx.lineWidth = 4
  ctx.beginPath(); ctx.arc(cx, H * 0.5, 230, 0, Math.PI * 2); ctx.stroke()
  ctx.beginPath(); ctx.moveTo(50, H * 0.5); ctx.lineTo(W - 50, H * 0.5); ctx.stroke()
  // watermark: the OddsBora logo as a large white silhouette
  if (A.brand.mark) { ctx.save(); ctx.globalAlpha = 0.075; contain(ctx, A.brand.mark, cx, H * 0.5, Math.min(W, H) * 0.92); ctx.restore() }
  // frame
  ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = 2; rr(ctx, 26, 26, W - 52, H - 52, 34); ctx.stroke()

  const grp = (s: number, d: number, dx: number, dy: number, fn: () => void) => {
    const p = seg(t, s, d); if (p <= 0) return
    ctx.save(); ctx.globalAlpha = p; ctx.translate((1 - p) * dx, (1 - p) * dy); fn(); ctx.restore()
  }

  // header: logo badge + brand name, plan chip
  grp(0, 0.14, 0, -30, () => {
    const bx = 62, by = 58, bs = 104
    ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.4)'; ctx.shadowBlur = 24; ctx.shadowOffsetY = 8
    ctx.fillStyle = '#fff'; rr(ctx, bx, by, bs, bs, 24); ctx.fill(); ctx.restore()
    if (A.brand.raw) contain(ctx, A.brand.raw, bx + bs / 2, by + bs / 2, bs - 14)
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#fff'
    spaced(ctx, '5px'); ctx.font = `800 44px ${FONT}`; ctx.fillText('ODDSBORA', bx + bs + 24, by + bs / 2 + 2)
    const chip = LABEL[row.plan_level]
    spaced(ctx, '3px'); ctx.font = `800 28px ${FONT}`
    const cw = ctx.measureText(chip).width + 60
    const g = ctx.createLinearGradient(0, 0, cw, 0); g.addColorStop(0, '#22c55e'); g.addColorStop(1, '#4ade80')
    ctx.save(); ctx.translate(W - 62 - cw, by + 24); ctx.fillStyle = g; rr(ctx, 0, 0, cw, 58, 29); ctx.fill()
    ctx.fillStyle = '#04210f'; ctx.textAlign = 'center'; ctx.fillText(chip, cw / 2 + 1, 31); ctx.restore(); spaced(ctx, '0px')
  })

  // league
  grp(0.08, 0.14, 0, 20, () => {
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
    const lg = (row.match.league?.name ?? 'FOOTBALL').toUpperCase().slice(0, 34)
    spaced(ctx, '6px'); ctx.font = `700 28px ${FONT}`
    const lw = ctx.measureText(lg).width
    ctx.fillStyle = '#fff'; ctx.fillText(lg, cx, 232)
    ctx.fillStyle = 'rgba(255,255,255,.4)'; ctx.fillRect(cx - lw / 2 - 150, 231, 110, 2); ctx.fillRect(cx + lw / 2 + 40, 231, 110, 2); spaced(ctx, '0px')
  })

  // teams
  const off = fmt === 'square' ? 265 : 380
  const cy = 412, cr = 112
  const side = (team: Team, img: HTMLImageElement | null, x: number, dir: number, s: number) => grp(s, 0.22, dir * 140, 0, () => {
    crest(ctx, img, team.name, x, cy, cr)
    ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
    fit(ctx, team.name, fmt === 'square' ? 390 : 520, 42, 20); ctx.fillText(team.name, x, cy + cr + 52)
  })
  side(row.match.home, A.home, cx - off, -1, 0.18)
  side(row.match.away, A.away, cx + off, 1, 0.22)
  grp(0.4, 0.12, 0, 0, () => {
    const k = 0.6 + 0.4 * seg(t, 0.4, 0.12)
    ctx.save(); ctx.translate(cx, cy); ctx.scale(k, k)
    ctx.fillStyle = '#22c55e'; ctx.beginPath(); ctx.arc(0, 0, 46, 0, Math.PI * 2); ctx.fill()
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 4; ctx.stroke()
    ctx.fillStyle = '#04210f'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = `800 36px ${FONT}`; ctx.fillText('VS', 0, 2); ctx.restore()
  })

  // kickoff
  grp(0.5, 0.12, 0, 20, () => {
    const ko = kickoffLabel(row.match.kickoff_at)
    spaced(ctx, '2px'); ctx.font = `800 30px ${FONT}`
    const kw = ctx.measureText(ko).width + 72
    ctx.fillStyle = 'rgba(2,10,30,.55)'; rr(ctx, cx - kw / 2, 664, kw, 62, 31); ctx.fill()
    ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = 2; ctx.stroke()
    ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(ko, cx + 1, 696); spaced(ctx, '0px')
  })

  // pick of the day
  grp(0.6, 0.18, 0, 50, () => {
    const pw = W - (fmt === 'square' ? 150 : 260), px = cx - pw / 2, py = 752, ph2 = 186
    const g = ctx.createLinearGradient(px, py, px + pw, py + ph2); g.addColorStop(0, '#16a34a'); g.addColorStop(1, '#4ade80')
    ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.45)'; ctx.shadowBlur = 40; ctx.shadowOffsetY = 14
    ctx.fillStyle = g; rr(ctx, px, py, pw, ph2, 34); ctx.fill(); ctx.restore()
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
    ctx.fillStyle = 'rgba(2,28,14,.8)'; spaced(ctx, '7px'); ctx.font = `800 25px ${FONT}`; ctx.fillText('OUR PICK OF THE DAY', cx, py + 44); spaced(ctx, '0px')
    const pick = row.featured_selection ?? 'Full analysis on OddsBora'
    ctx.fillStyle = '#021a0d'; fit(ctx, pick, pw - 80, 74, 28, '900'); ctx.fillText(pick, cx, py + 118)
  })

  // footer
  grp(0.78, 0.15, 0, 20, () => {
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
    ctx.fillStyle = '#fff'; ctx.font = `800 31px ${FONT}`; ctx.fillText(`${SITE_SHOW}   ·   ${EMAIL}`, cx, 981)
    ctx.fillStyle = 'rgba(255,255,255,.7)'; ctx.font = `600 21px ${FONT}`
    ctx.fillText('18+ only  ·  Betting involves risk  ·  Play responsibly', cx, 1025)
  })
}

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')

/** Records a short animated reveal of the poster as a video file. */
async function recordVideo(row: Row, A: Assets, fmt: Fmt): Promise<{ blob: Blob; ext: string } | null> {
  if (typeof MediaRecorder === 'undefined') return null
  const types = ['video/mp4;codecs=avc1.42E01E', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm']
  const mime = types.find((m) => MediaRecorder.isTypeSupported(m))
  if (!mime) return null
  const c = document.createElement('canvas')
  render(c, row, A, fmt, 0, 0)
  const rec = new MediaRecorder(c.captureStream(30), { mimeType: mime, videoBitsPerSecond: 8_000_000 })
  const chunks: Blob[] = []
  rec.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data) }
  const done = new Promise<void>((res) => { rec.onstop = () => res() })
  rec.start()
  const ANIM = 4200, TOTAL = 6500, t0 = performance.now()
  await new Promise<void>((res) => {
    const tick = () => {
      const el = performance.now() - t0
      render(c, row, A, fmt, Math.min(1, el / ANIM), (el / 1000) * 2)
      if (el < TOTAL) requestAnimationFrame(tick); else res()
    }
    tick()
  })
  rec.stop(); await done
  return { blob: new Blob(chunks, { type: mime.split(';')[0] }), ext: mime.startsWith('video/mp4') ? 'mp4' : 'webm' }
}

const save = (blob: Blob, name: string) => {
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 4000)
}

/* ───────── one poster ───────── */
function PosterCard({ row, fmt }: { row: Row; fmt: Fmt }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const assets = useRef<Assets | null>(null)
  const [ready, setReady] = useState(false)
  const [noLogo, setNoLogo] = useState(0)
  const [caption, setCaption] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [vid, setVid] = useState(false)
  const [copied, setCopied] = useState(false)
  const [ai, setAi] = useState(true)

  useEffect(() => {
    let live = true
    setReady(false)
    loadAssets(row).then((a) => {
      if (!live || !ref.current) return
      assets.current = a
      setNoLogo((a.home ? 0 : 1) + (a.away ? 0 : 1))
      render(ref.current, row, a, fmt)
      setReady(true)
    })
    return () => { live = false }
  }, [row, fmt])

  const makeCaption = useCallback(async () => {
    setBusy(true)
    const { data, error } = await supabase.functions.invoke('poster-tools', {
      body: { action: 'caption', plan: PLAN_NAME[row.plan_level], date: eat(row.match.kickoff_at, { weekday: 'long', day: 'numeric', month: 'long' }),
        items: [{ home: row.match.home.name, away: row.match.away.name, league: row.match.league?.name, time: kickoffLabel(row.match.kickoff_at), pick: row.featured_selection }] },
    })
    setBusy(false)
    if (error || !data?.caption) { setCaption('Could not generate a caption. Try again.'); return }
    setCaption(data.caption); setAi(!!data.ai)
  }, [row])

  const base = `oddsbora-${row.plan_level}-${slug(row.match.home.name)}-vs-${slug(row.match.away.name)}-${fmt === 'square' ? '1x1' : '5x4'}`
  const download = () => {
    ref.current?.toBlob((blob) => { if (blob) save(blob, base + '.png') }, 'image/png')
    if (!caption && !busy) void makeCaption()
  }
  const video = async () => {
    if (!assets.current) return
    setVid(true)
    try {
      const r = await recordVideo(row, assets.current, fmt)
      if (r) save(r.blob, `${base}.${r.ext}`); else window.alert('This browser cannot record video. Try Chrome.')
    } finally { setVid(false); if (ref.current) render(ref.current, row, assets.current, fmt) }
    if (!caption && !busy) void makeCaption()
  }
  const copy = async () => {
    if (!caption) return
    try { await navigator.clipboard.writeText(caption); setCopied(true); setTimeout(() => setCopied(false), 1800) } catch { /* ignore */ }
  }

  return (
    <div className={panel}>
      <div className="relative overflow-hidden rounded-xl bg-slate-100">
        <canvas ref={ref} className="block h-auto w-full" />
        {!ready && <div className="absolute inset-0 flex items-center justify-center bg-slate-100 text-slate-400"><Loader2 className="animate-spin" size={22} /></div>}
      </div>
      <p className="mt-2 truncate text-xs text-slate-500">{row.match.home.name} vs {row.match.away.name} · {kickoffLabel(row.match.kickoff_at)}</p>
      {ready && noLogo > 0 && <p className="mt-1 text-[11px] text-amber-600">{noLogo} team logo{noLogo > 1 ? 's' : ''} not available, initials used instead.</p>}
      <div className="mt-2 flex flex-wrap gap-2">
        <button onClick={download} disabled={!ready} className={bGreen}><Download size={13} /> Image (PNG)</button>
        <button onClick={video} disabled={!ready || vid} className={bGhost}>{vid ? <Loader2 size={13} className="animate-spin" /> : <Film size={13} />} {vid ? 'Recording 7s…' : 'Video'}</button>
        <button onClick={makeCaption} disabled={busy} className={bGhost}>{busy ? <Loader2 size={13} className="animate-spin" /> : <Sparkles size={13} />} {caption ? 'New caption' : 'Caption'}</button>
      </div>
      {caption && (
        <div className="mt-3 rounded-xl border border-slate-200 bg-slate-50 p-3">
          <textarea value={caption} onChange={(e) => setCaption(e.target.value)} rows={9} className="w-full resize-y rounded-lg border border-slate-200 bg-white p-2 text-sm text-slate-800" />
          <div className="mt-2 flex items-center gap-2">
            <button onClick={copy} className={bGhost}>{copied ? <Check size={13} /> : <Copy size={13} />} {copied ? 'Copied' : 'Copy caption'}</button>
            {!ai && <span className="text-[11px] text-slate-400">Template caption (AI unavailable)</span>}
          </div>
        </div>
      )}
    </div>
  )
}

/* ───────── page ───────── */
export default function Posters() {
  const [rows, setRows] = useState<Row[]>([])
  const [loading, setLoading] = useState(true)
  const [err, setErr] = useState<string | null>(null)
  const [allFree, setAllFree] = useState(false)
  const [day, setDay] = useState<'today' | 'upcoming'>('upcoming')
  const [fmt, setFmt] = useState<Fmt>('square')

  const load = useCallback(async () => {
    setLoading(true); setErr(null)
    const { data, error } = await supabase
      .from('analysis_reports')
      .select('id, plan_level, visibility, featured_selection, match:matches!inner(id, kickoff_at, desk_state, home:teams!matches_home_team_id_fkey(name, logo_url), away:teams!matches_away_team_id_fkey(name, logo_url), league:leagues(name))')
      .eq('is_current', true).neq('visibility', 'UNPUBLISHED').not('published_at', 'is', null)
      .limit(300)
    if (error) setErr(error.message)
    setRows(((data as unknown as Row[]) ?? []).filter((r) => r.match.desk_state === 'active'))
    setLoading(false)
  }, [])
  useEffect(() => { void load() }, [load])

  const now = Date.now()
  const todayKey = eat(new Date().toISOString(), { day: '2-digit', month: '2-digit', year: 'numeric' })
  const shown = rows
    .filter((r) => new Date(r.match.kickoff_at).getTime() > now - 3 * 3600_000)
    .filter((r) => day === 'upcoming' || eat(r.match.kickoff_at, { day: '2-digit', month: '2-digit', year: 'numeric' }) === todayKey)
    .sort((a, c) => a.match.kickoff_at.localeCompare(c.match.kickoff_at))

  const groups: Level[] = ['rada', 'shika', 'mzito']
  return (
    <div className="mx-auto max-w-6xl space-y-6 p-4 md:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900">Poster Studio</h1>
          <p className="text-sm text-slate-500">A square poster is made for every published match. Download it, then copy the caption.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <div className="inline-flex overflow-hidden rounded-xl border border-slate-200 bg-white text-xs font-semibold">
            {([['square', 'Square 1:1'], ['land', 'Landscape 5:4']] as const).map(([k, l]) => (
              <button key={k} onClick={() => setFmt(k)} className={`px-3 py-2 ${fmt === k ? 'bg-slate-900 text-[#fff]' : 'text-slate-700 hover:bg-slate-50'}`}>{l}</button>
            ))}
          </div>
          <select value={day} onChange={(e) => setDay(e.target.value as 'today' | 'upcoming')} className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700">
            <option value="upcoming">All upcoming</option><option value="today">Today only</option>
          </select>
          <button onClick={load} className={bGhost}><RefreshCw size={13} /> Refresh</button>
        </div>
      </div>

      {err && <p className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{err}</p>}
      {loading && <p className="text-sm text-slate-400">Loading…</p>}
      {!loading && !shown.length && (
        <div className={`${panel} text-center text-sm text-slate-500`}><ImageIcon className="mx-auto mb-2 text-slate-300" /> No published matches yet. Publish a match on the Analysis Desk and its poster will appear here.</div>
      )}

      {groups.map((lvl) => {
        const all = shown.filter((r) => (r.visibility === 'PUBLIC' ? 'rada' : r.plan_level) === lvl)
        if (!all.length) return null
        const list = lvl === 'rada' && !allFree ? all.slice(0, FREE_CAP) : all
        return (
          <section key={lvl}>
            <div className="mb-3 flex items-center gap-3">
              <h2 className="text-[11px] font-bold uppercase tracking-[0.14em] text-slate-500">{PLAN_NAME[lvl]} · {all.length} match{all.length > 1 ? 'es' : ''}</h2>
              {lvl === 'rada' && all.length > FREE_CAP && <button onClick={() => setAllFree((x) => !x)} className="text-xs font-semibold text-emerald-700 hover:underline">{allFree ? `Show only ${FREE_CAP}` : `Free posts are capped at ${FREE_CAP} a day. Show all ${all.length}`}</button>}
            </div>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{list.map((r) => <PosterCard key={r.id} row={r} fmt={fmt} />)}</div>
          </section>
        )
      })}
    </div>
  )
}
