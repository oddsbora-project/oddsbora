import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Download, Copy, Check, RefreshCw, Image as ImageIcon, Loader2, Film, AlertTriangle, ShieldCheck, XCircle, History } from 'lucide-react'
import { supabase } from '@/lib/supabase'
import { TEMPLATE_VERSION, RADA_DAILY_LIMIT, buildData, buildCaption, validate, type ReportRow, type QA, type RenderReport } from '@/lib/creative/data'
import { loadAssets, type Assets } from '@/lib/creative/assets'
import { renderPoster, recordVideo } from '@/lib/creative/render'

/**
 * Poster Studio: the OddsBora Match Intelligence creative template (match-intel-v1).
 * One landscape PNG, one vertical MP4 and one caption per published RADA match.
 * Everything is drawn from the approved match record. Nothing is invented.
 */

const panel = 'rounded-2xl border border-slate-200 bg-white p-4 shadow-sm md:p-5'
const b = 'inline-flex items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition active:scale-95 disabled:opacity-50'
const bGhost = `${b} border border-slate-200 bg-white text-slate-700 hover:bg-slate-50`
const bGreen = `${b} bg-emerald-600 text-[#fff] hover:bg-emerald-700`

const eatDay = (iso: string) => new Intl.DateTimeFormat('en-GB', { timeZone: 'Africa/Nairobi', weekday: 'long', day: 'numeric', month: 'long' }).format(new Date(iso))
const eatKey = (iso: string) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Nairobi' }).format(new Date(iso))
const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')

const save = (blob: Blob, name: string) => {
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 4000)
}

interface Ver { version: number; kind: string; created_at: string }

function PosterCard({ row, dayRank }: { row: ReportRow; dayRank: number }) {
  const d = useMemo(() => buildData(row), [row])
  const ref = useRef<HTMLCanvasElement>(null)
  const assets = useRef<Assets | null>(null)
  const [ready, setReady] = useState(false)
  const [qa, setQa] = useState<QA | null>(null)
  const [caption, setCaption] = useState(() => buildCaption(d))
  const [copied, setCopied] = useState(false)
  const [vidUrl, setVidUrl] = useState<string | null>(null)
  const [vidExt, setVidExt] = useState<'mp4' | 'webm'>('mp4')
  const [vidBusy, setVidBusy] = useState<number | null>(null)
  const [versions, setVersions] = useState<Ver[]>([])
  const [err, setErr] = useState<string | null>(null)

  const loadVersions = useCallback(async () => {
    const { data } = await supabase.from('creative_versions').select('version, kind, created_at').eq('report_id', row.id).order('created_at', { ascending: false }).limit(6)
    setVersions((data as Ver[]) ?? [])
  }, [row.id])

  useEffect(() => { void loadVersions() }, [loadVersions])

  useEffect(() => {
    let live = true
    setReady(false); setCaption(buildCaption(d))
    loadAssets(d).then((a) => {
      if (!live || !ref.current) return
      assets.current = a
      const rep: RenderReport = { overflow: [] }
      renderPoster(ref.current, d, a, rep)
      setQa(validate(d, { brand: !!a.brand, home: !!a.home, away: !!a.away }, rep, dayRank))
      setReady(true)
    })
    return () => { live = false }
  }, [d, dayRank])

  useEffect(() => () => { if (vidUrl) URL.revokeObjectURL(vidUrl) }, [vidUrl])

  const log = async (kind: 'poster' | 'video' | 'caption') => {
    if (!qa) return
    const { error } = await supabase.from('creative_versions').insert({ report_id: row.id, template_version: TEMPLATE_VERSION, kind, data: d, qa, caption: kind === 'caption' ? caption : null })
    if (!error) void loadVersions()
  }

  const blocked = !ready || !qa || qa.errors.length > 0
  const okToRelease = () => !qa?.warnings.length || window.confirm(`Review before release:\n\n• ${qa.warnings.join('\n• ')}\n\nDownload anyway?`)

  const downloadPng = () => {
    if (blocked || !okToRelease()) return
    ref.current?.toBlob((blob) => { if (blob) { save(blob, `oddsbora-rada-${slug(d.homeName)}-vs-${slug(d.awayName)}-1920x1080.png`); void log('poster') } }, 'image/png')
  }
  const makeVideo = async () => {
    if (blocked || !assets.current) return
    setErr(null); setVidBusy(0)
    try {
      const r = await recordVideo(d, assets.current, (p) => setVidBusy(p))
      if (!r) { setErr('This browser cannot record video. Use Chrome.'); return }
      setVidExt(r.ext); setVidUrl(URL.createObjectURL(r.blob))
    } finally { setVidBusy(null) }
  }
  const downloadVideo = async () => {
    if (!vidUrl || !okToRelease()) return
    const blob = await (await fetch(vidUrl)).blob()
    save(blob, `oddsbora-rada-${slug(d.homeName)}-vs-${slug(d.awayName)}-1920x1080.${vidExt}`); void log('video')
  }
  const copy = async () => {
    try { await navigator.clipboard.writeText(caption); setCopied(true); setTimeout(() => setCopied(false), 1800); void log('caption') } catch { /* ignore */ }
  }

  return (
    <div className={panel}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm font-semibold text-slate-900">{d.homeName} vs {d.awayName}</p>
        {qa && (qa.errors.length ? <span className="inline-flex items-center gap-1 rounded-full bg-red-50 px-2.5 py-1 text-[11px] font-semibold text-red-700"><XCircle size={12} /> Blocked</span>
          : qa.warnings.length ? <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-1 text-[11px] font-semibold text-amber-700"><AlertTriangle size={12} /> Needs review</span>
          : <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700"><ShieldCheck size={12} /> All checks passed</span>)}
      </div>
      <p className="text-xs text-slate-500">{d.country} · {d.league} · {d.shortDate} · {d.timeLabel} EAT · pick: <b className="text-slate-700">{d.selection || 'none'}</b></p>

      <div className="relative mt-3 overflow-hidden rounded-xl bg-slate-900">
        <canvas ref={ref} className="block h-auto w-full" style={{ aspectRatio: '16 / 10' }} />
        {!ready && <div className="absolute inset-0 flex items-center justify-center bg-slate-900 text-slate-400"><Loader2 className="animate-spin" size={22} /></div>}
      </div>

      {qa && (qa.errors.length > 0 || qa.warnings.length > 0) && (
        <ul className="mt-3 space-y-1">
          {qa.errors.map((m) => <li key={m} className="flex gap-2 rounded-lg bg-red-50 px-2.5 py-1.5 text-xs text-red-700"><XCircle size={13} className="mt-0.5 shrink-0" />{m}</li>)}
          {qa.warnings.map((m) => <li key={m} className="flex gap-2 rounded-lg bg-amber-50 px-2.5 py-1.5 text-xs text-amber-800"><AlertTriangle size={13} className="mt-0.5 shrink-0" />{m}</li>)}
        </ul>
      )}
      {qa && (
        <details className="mt-2 text-xs text-slate-500">
          <summary className="cursor-pointer font-semibold text-slate-600">Quality checks ({qa.checks.filter((c) => c.ok).length}/{qa.checks.length})</summary>
          <ul className="mt-1 grid grid-cols-1 gap-x-4 sm:grid-cols-2">{qa.checks.map((c) => <li key={c.label} className={c.ok ? 'text-emerald-700' : 'text-red-600'}>{c.ok ? '✓' : '✗'} {c.label}</li>)}</ul>
        </details>
      )}

      <div className="mt-3 flex flex-wrap gap-2">
        <button onClick={downloadPng} disabled={blocked} className={bGreen}><Download size={13} /> Poster PNG (1920×1200)</button>
        <button onClick={makeVideo} disabled={blocked || vidBusy !== null} className={bGhost}>
          {vidBusy !== null ? <Loader2 size={13} className="animate-spin" /> : <Film size={13} />} {vidBusy !== null ? `Rendering ${Math.round(vidBusy * 100)}%` : vidUrl ? 'Re-render video' : 'Preview video (1920×1080, 20s, with sound)'}
        </button>
      </div>
      {err && <p className="mt-2 text-xs text-red-600">{err}</p>}

      {vidUrl && (
        <div className="mt-3 flex flex-col gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3 sm:flex-row sm:items-start">
          <video src={vidUrl} controls playsInline className="w-full max-w-md rounded-lg bg-black" />
          <div className="space-y-2">
            <p className="text-xs text-slate-500">Check the video, then download.</p>
            <button onClick={downloadVideo} className={bGreen}><Download size={13} /> Video {vidExt.toUpperCase()}</button>
          </div>
        </div>
      )}

      <label className="mt-4 block text-xs font-semibold text-slate-500">Caption</label>
      <textarea value={caption} onChange={(e) => setCaption(e.target.value)} rows={11} className="mt-1 w-full resize-y rounded-xl border border-slate-200 bg-white p-3 text-sm text-slate-800" />
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <button onClick={copy} className={bGhost}>{copied ? <Check size={13} /> : <Copy size={13} />} {copied ? 'Copied' : 'Copy caption'}</button>
        <button onClick={() => setCaption(buildCaption(d))} className={bGhost}><RefreshCw size={12} /> Reset caption</button>
      </div>

      {versions.length > 0 && (
        <p className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-400">
          <History size={12} /> {TEMPLATE_VERSION}:
          {versions.map((v, i) => <span key={i}>{v.kind} v{v.version} · {new Intl.DateTimeFormat('en-GB', { timeZone: 'Africa/Nairobi', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date(v.created_at))}</span>)}
        </p>
      )}
    </div>
  )
}

export default function Posters() {
  const [rows, setRows] = useState<ReportRow[]>([])
  const [loading, setLoading] = useState(true)
  const [err, setErr] = useState<string | null>(null)
  const [scope, setScope] = useState<'today' | 'upcoming'>('upcoming')

  const load = useCallback(async () => {
    setLoading(true); setErr(null)
    const { data, error } = await supabase
      .from('analysis_reports')
      .select('id, plan_level, visibility, published_at, featured_selection, match:matches!inner(id, kickoff_at, desk_state, home:teams!matches_home_team_id_fkey(name, logo_url), away:teams!matches_away_team_id_fkey(name, logo_url), league:leagues(name, country))')
      .eq('is_current', true).eq('visibility', 'PUBLIC').not('published_at', 'is', null)
      .limit(300)
    if (error) setErr(error.message)
    setRows(((data as unknown as ReportRow[]) ?? []).filter((r) => r.match.desk_state === 'active' && r.plan_level === 'rada'))
    setLoading(false)
  }, [])
  useEffect(() => { void load() }, [load])

  const now = Date.now()
  const todayKey = eatKey(new Date().toISOString())
  const days = useMemo(() => {
    const vis = rows
      .filter((r) => new Date(r.match.kickoff_at).getTime() > now - 3 * 3600_000)
      .filter((r) => scope === 'upcoming' || eatKey(r.match.kickoff_at) === todayKey)
    const map = new Map<string, ReportRow[]>()
    for (const r of vis) { const k = eatKey(r.match.kickoff_at); map.set(k, [...(map.get(k) ?? []), r]) }
    return [...map.entries()].sort(([a], [c]) => a.localeCompare(c)).map(([k, list]) => ({
      key: k, label: eatDay(list[0].match.kickoff_at),
      list: [...list].sort((a, c) => (a.published_at ?? '').localeCompare(c.published_at ?? '')).map((r, i) => ({ r, rank: i + 1 })),
    }))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rows, scope, todayKey])

  return (
    <div className="mx-auto max-w-6xl space-y-6 p-4 md:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900">Poster Studio</h1>
          <p className="text-sm text-slate-500">Match Intelligence creatives for published RADA (free) matches: a 16:10 poster, a landscape video with sound and a caption. Template {TEMPLATE_VERSION}.</p>
        </div>
        <div className="flex gap-2">
          <select value={scope} onChange={(e) => setScope(e.target.value as 'today' | 'upcoming')} className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700">
            <option value="upcoming">All upcoming</option><option value="today">Today only</option>
          </select>
          <button onClick={load} className={bGhost}><RefreshCw size={13} /> Refresh</button>
        </div>
      </div>

      {err && <p className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{err}</p>}
      {loading && <p className="text-sm text-slate-400">Loading…</p>}
      {!loading && !days.length && (
        <div className={`${panel} text-center text-sm text-slate-500`}><ImageIcon className="mx-auto mb-2 text-slate-300" /> No published RADA matches yet. Publish a match to RADA on the Analysis Desk and its creatives will appear here. SHIKA and MZITO selections never get public graphics.</div>
      )}

      {days.map((day) => (
        <section key={day.key}>
          <h2 className="mb-3 text-[11px] font-bold uppercase tracking-[0.14em] text-slate-500">{day.label} · {day.list.length} free match{day.list.length > 1 ? 'es' : ''}{day.list.length > RADA_DAILY_LIMIT ? ` (allowance is ${RADA_DAILY_LIMIT})` : ''}</h2>
          <div className="grid gap-4 lg:grid-cols-2">{day.list.map(({ r, rank }) => <PosterCard key={r.id} row={r} dayRank={rank} />)}</div>
        </section>
      ))}
    </div>
  )
}
