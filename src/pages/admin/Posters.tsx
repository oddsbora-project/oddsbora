import { useCallback, useEffect, useRef, useState } from 'react'
import { Download, Copy, Check, Sparkles, RefreshCw, Image as ImageIcon, Loader2 } from 'lucide-react'
import { supabase } from '@/lib/supabase'

/* Poster Studio: one 1080x1080 poster per published match, drawn in the browser, plus an AI caption. */

const SITE_SHOW = 'oddsbora.co.ke'
const EMAIL = 'support@oddsbora.co.ke'
const FREE_CAP = 2
const W = 1080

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

/* ───────── image loading (logos may be on another origin, so fall back to the admin-only proxy) ───────── */
const cache = new Map<string, Promise<HTMLImageElement | null>>()
const loadEl = (src: string, cors: boolean) => new Promise<HTMLImageElement | null>((res) => {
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
      const direct = await loadEl(url, true)
      if (direct) return direct
      try {
        const { data, error } = await supabase.functions.invoke('poster-tools', { body: { action: 'logo', url } })
        if (error || !(data instanceof Blob)) return null
        return await loadEl(URL.createObjectURL(data), false)
      } catch { return null }
    })()
    cache.set(url, p)
  }
  return p
}
const brand = () => {
  let p = cache.get('/oddsbora-logo.png')
  if (!p) { p = loadEl('/oddsbora-logo.png', false); cache.set('/oddsbora-logo.png', p) }
  return p
}

/* ───────── drawing ───────── */
const FONT = "'Arial Black', 'Helvetica Neue', Arial, sans-serif"
function fit(ctx: CanvasRenderingContext2D, text: string, max: number, size: number, min = 18, weight = '800') {
  let s = size
  do { ctx.font = `${weight} ${s}px ${FONT}`; if (ctx.measureText(text).width <= max) break; s -= 2 } while (s > min)
  return s
}
function spaced(ctx: CanvasRenderingContext2D, v: string) {
  const c = ctx as CanvasRenderingContext2D & { letterSpacing?: string }
  c.letterSpacing = v
}
function rr(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath()
}
function contain(ctx: CanvasRenderingContext2D, img: HTMLImageElement, cx: number, cy: number, box: number) {
  const r = Math.min(box / img.width, box / img.height)
  const w = img.width * r, h = img.height * r
  ctx.drawImage(img, cx - w / 2, cy - h / 2, w, h)
}

async function drawPoster(canvas: HTMLCanvasElement, row: Row) {
  const [mark, hi, ai] = await Promise.all([brand(), loadLogo(row.match.home.logo_url), loadLogo(row.match.away.logo_url)])
  try { await document.fonts.ready } catch { /* ignore */ }
  canvas.width = W; canvas.height = W
  const ctx = canvas.getContext('2d')!
  ctx.clearRect(0, 0, W, W)

  const bg = ctx.createLinearGradient(0, 0, W, W)
  bg.addColorStop(0, '#040a18'); bg.addColorStop(0.55, '#0a1f3f'); bg.addColorStop(1, '#050f24')
  ctx.fillStyle = bg; ctx.fillRect(0, 0, W, W)
  const glow = ctx.createRadialGradient(920, 140, 0, 920, 140, 520)
  glow.addColorStop(0, 'rgba(34,197,94,.26)'); glow.addColorStop(1, 'rgba(34,197,94,0)')
  ctx.fillStyle = glow; ctx.fillRect(0, 0, W, W)
  const glow2 = ctx.createRadialGradient(120, 980, 0, 120, 980, 460)
  glow2.addColorStop(0, 'rgba(56,189,248,.16)'); glow2.addColorStop(1, 'rgba(56,189,248,0)')
  ctx.fillStyle = glow2; ctx.fillRect(0, 0, W, W)

  // pitch lines
  ctx.strokeStyle = 'rgba(255,255,255,.05)'; ctx.lineWidth = 3
  ctx.beginPath(); ctx.arc(540, 540, 210, 0, Math.PI * 2); ctx.stroke()
  ctx.beginPath(); ctx.moveTo(60, 540); ctx.lineTo(W - 60, 540); ctx.stroke()

  // watermark
  if (mark) { ctx.save(); ctx.globalCompositeOperation = 'screen'; ctx.globalAlpha = 0.12; contain(ctx, mark, 540, 540, 820); ctx.restore() }

  // frame
  ctx.strokeStyle = 'rgba(34,197,94,.55)'; ctx.lineWidth = 3; rr(ctx, 28, 28, W - 56, W - 56, 36); ctx.stroke()

  // header: logo + brand name, plan chip
  let hx = 64
  if (mark) { ctx.save(); ctx.globalCompositeOperation = 'screen'; contain(ctx, mark, hx + 32, 100, 64); ctx.restore(); hx += 82 }
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#fff'
  spaced(ctx, '4px'); ctx.font = `800 38px ${FONT}`; ctx.fillText('ODDSBORA', hx, 102); spaced(ctx, '0px')
  const chip = LABEL[row.plan_level]
  spaced(ctx, '3px'); ctx.font = `800 26px ${FONT}`
  const cw = ctx.measureText(chip).width + 52
  ctx.fillStyle = '#22c55e'; rr(ctx, W - 64 - cw, 74, cw, 56, 28); ctx.fill()
  ctx.fillStyle = '#04210f'; ctx.textAlign = 'center'; ctx.fillText(chip, W - 64 - cw / 2 + 1, 103); spaced(ctx, '0px')

  // league
  ctx.textAlign = 'center'; ctx.fillStyle = 'rgba(190,255,215,.85)'
  spaced(ctx, '5px'); ctx.font = `700 26px ${FONT}`
  ctx.fillText((row.match.league?.name ?? 'FOOTBALL').toUpperCase().slice(0, 34), 540, 235); spaced(ctx, '0px')

  // teams
  const teams: [Team, HTMLImageElement | null, number][] = [[row.match.home, hi, 270], [row.match.away, ai, 810]]
  for (const [t, img, x] of teams) {
    ctx.fillStyle = 'rgba(255,255,255,.08)'; ctx.beginPath(); ctx.arc(x, 420, 135, 0, Math.PI * 2); ctx.fill()
    ctx.strokeStyle = 'rgba(255,255,255,.18)'; ctx.lineWidth = 3; ctx.stroke()
    if (img) contain(ctx, img, x, 420, 190)
    else {
      ctx.fillStyle = '#fff'; ctx.font = `800 84px ${FONT}`; ctx.textAlign = 'center'
      ctx.fillText(t.name.split(/\s+/).map((w) => w[0]).join('').slice(0, 3).toUpperCase(), x, 424)
    }
    ctx.fillStyle = '#fff'; ctx.textAlign = 'center'
    fit(ctx, t.name, 400, 48, 22); ctx.fillText(t.name, x, 612)
  }
  ctx.fillStyle = '#22c55e'; ctx.font = `800 64px ${FONT}`; ctx.fillText('VS', 540, 424)

  // kickoff
  const ko = kickoffLabel(row.match.kickoff_at)
  spaced(ctx, '2px'); ctx.font = `800 30px ${FONT}`
  const kw = ctx.measureText(ko).width + 64
  ctx.fillStyle = 'rgba(255,255,255,.1)'; rr(ctx, 540 - kw / 2, 664, kw, 60, 30); ctx.fill()
  ctx.fillStyle = '#fff'; ctx.fillText(ko, 541, 695); spaced(ctx, '0px')

  // pick
  const pg = ctx.createLinearGradient(0, 760, 0, 930)
  pg.addColorStop(0, 'rgba(34,197,94,.20)'); pg.addColorStop(1, 'rgba(34,197,94,.08)')
  ctx.fillStyle = pg; rr(ctx, 90, 760, W - 180, 170, 30); ctx.fill()
  ctx.strokeStyle = 'rgba(34,197,94,.7)'; ctx.lineWidth = 3; ctx.stroke()
  ctx.fillStyle = 'rgba(255,255,255,.75)'; spaced(ctx, '6px'); ctx.font = `700 24px ${FONT}`
  ctx.fillText('OUR PICK OF THE DAY', 540, 806); spaced(ctx, '0px')
  const pick = row.featured_selection ?? 'Full analysis on OddsBora'
  ctx.fillStyle = '#4ade80'; fit(ctx, pick, W - 260, 66, 26); ctx.fillText(pick, 540, 876)

  // footer
  ctx.fillStyle = 'rgba(255,255,255,.92)'; ctx.font = `700 30px ${FONT}`
  ctx.fillText(`${SITE_SHOW}   ·   ${EMAIL}`, 540, 975)
  ctx.fillStyle = 'rgba(255,255,255,.5)'; ctx.font = `600 20px ${FONT}`
  ctx.fillText('18+ only  ·  Betting involves risk  ·  Play responsibly', 540, 1018)
}

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')

/* ───────── one poster ───────── */
function PosterCard({ row }: { row: Row }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const [ready, setReady] = useState(false)
  const [caption, setCaption] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [copied, setCopied] = useState(false)
  const [ai, setAi] = useState(true)

  useEffect(() => {
    let live = true
    setReady(false)
    if (ref.current) drawPoster(ref.current, row).then(() => live && setReady(true)).catch(() => live && setReady(true))
    return () => { live = false }
  }, [row])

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

  const download = () => {
    ref.current?.toBlob((blob) => {
      if (!blob) return
      const a = document.createElement('a')
      a.href = URL.createObjectURL(blob)
      a.download = `oddsbora-${row.plan_level}-${slug(row.match.home.name)}-vs-${slug(row.match.away.name)}.png`
      a.click()
      setTimeout(() => URL.revokeObjectURL(a.href), 2000)
    }, 'image/png')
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
      <div className="mt-2 flex flex-wrap gap-2">
        <button onClick={download} disabled={!ready} className={bGreen}><Download size={13} /> Download PNG</button>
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
        <div className="flex gap-2">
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
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{list.map((r) => <PosterCard key={r.id} row={r} />)}</div>
          </section>
        )
      })}
    </div>
  )
}
