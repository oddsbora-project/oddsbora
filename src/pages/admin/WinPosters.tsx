import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Download, Copy, Check, RefreshCw, Trophy, Loader2, Film, AlertTriangle, ShieldCheck, XCircle, History, Flame } from 'lucide-react'
import { supabase } from '@/lib/supabase'
import { type QA, type RenderReport } from '@/lib/creative/data'
import { loadAssets, type Assets } from '@/lib/creative/assets'
import { WIN_TEMPLATE_VERSION, STREAK_BADGE_MIN, buildWinData, buildWinCaption, runningRecord, validateWin, type WinRow, type PlanLevel } from '@/lib/creative/winData'
import { renderWinPoster, recordWinVideo } from '@/lib/creative/winRender'

/**
 * Win Posters: proof creatives for picks that the system has settled as WON.
 * As soon as a published pick is settled against the real final score, it appears here with a poster
 * (APPROVED stamp), a 15 s video with sound and a caption. Lost, void and unsettled picks never appear.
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

function WinCard({ row }: { row: WinRow }) {
  const d = useMemo(() => buildWinData(row), [row])
  const ref = useRef<HTMLCanvasElement>(null)
  const assets = useRef<Assets | null>(null)
  const [ready, setReady] = useState(false)
  const [qa, setQa] = useState<QA | null>(null)
  const [caption, setCaption] = useState(() => buildWinCaption(d))
  const [copied, setCopied] = useState(false)
  const [vidUrl, setVidUrl] = useState<string | null>(null)
  const [vidExt, setVidExt] = useState<'mp4' | 'webm'>('mp4')
  const [vidBusy, setVidBusy] = useState<number | null>(null)
  const [versions, setVersions] = useState<Ver[]>([])
  const [err, setErr] = useState<string | null>(null)

  const loadVersions = useCallback(async () => {
    const { data } = await supabase.from('creative_versions').select('version, kind, created_at').eq('report_id', row.reportId).eq('template_version', WIN_TEMPLATE_VERSION).order('created_at', { ascending: false }).limit(6)
    setVersions((data as Ver[]) ?? [])
  }, [row.reportId])
  useEffect(() => { void loadVersions() }, [loadVersions])

  useEffect(() => {
    let live = true
    setReady(false); setCaption(buildWinCaption(d))
    loadAssets(d).then((a) => {
      if (!live || !ref.current) return
      assets.current = a
      const rep: RenderReport = { overflow: [] }
      renderWinPoster(ref.current, d, a, rep)
      setQa(validateWin(d, { brand: !!a.brand, home: !!a.home, away: !!a.away }, rep))
      setReady(true)
    })
    return () => { live = false }
  }, [d])

  useEffect(() => () => { if (vidUrl) URL.revokeObjectURL(vidUrl) }, [vidUrl])

  const log = async (kind: 'poster' | 'video' | 'caption') => {
    if (!qa) return
    const { error } = await supabase.from('creative_versions').insert({ report_id: row.reportId, template_version: WIN_TEMPLATE_VERSION, kind, data: d, qa, caption: kind === 'caption' ? caption : null })
    if (!error) void loadVersions()
  }

  const blocked = !ready || !qa || qa.errors.length > 0
  const okToRelease = () => !qa?.warnings.length || window.confirm(`Review before release:\n\n• ${qa.warnings.join('\n• ')}\n\nDownload anyway?`)
  const base = `oddsbora-won-${slug(d.homeName)}-vs-${slug(d.awayName)}`

  const downloadPng = () => {
    if (blocked || !okToRelease()) return
    ref.current?.toBlob((blob) => { if (blob) { save(blob, `${base}-1920x1200.png`); void log('poster') } }, 'image/png')
  }
  const makeVideo = async () => {
    if (blocked || !assets.current) return
    setErr(null); setVidBusy(0)
    try {
      const r = await recordWinVideo(d, assets.current, (p) => setVidBusy(p))
      if (!r) { setErr('This browser cannot record video. Use Chrome.'); return }
      setVidExt(r.ext); setVidUrl(URL.createObjectURL(r.blob))
    } finally { setVidBusy(null) }
  }
  const downloadVideo = async () => {
    if (!vidUrl || !okToRelease()) return
    save(await (await fetch(vidUrl)).blob(), `${base}-1920x1080.${vidExt}`); void log('video')
  }
  const copy = async () => {
    try { await navigator.clipboard.writeText(caption); setCopied(true); setTimeout(() => setCopied(false), 1800); void log('caption') } catch { /* ignore */ }
  }

  const fresh = row.settledAt && Date.now() - new Date(row.settledAt).getTime() < 24 * 3600_000
  return (
    <div className={panel}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="flex flex-wrap items-center gap-2 text-sm font-semibold text-slate-900">
          {d.homeName} {d.homeScore}–{d.awayScore} {d.awayName}
          <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold uppercase text-emerald-700">Won</span>
          {fresh && <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-bold uppercase text-amber-700">New</span>}
          {d.streak >= STREAK_BADGE_MIN && <span className="inline-flex items-center gap-0.5 rounded-full bg-orange-50 px-2 py-0.5 text-[10px] font-bold uppercase text-orange-600"><Flame size={11} /> {d.streak} in a row</span>}
        </p>
        {qa && (qa.errors.length ? <span className="inline-flex items-center gap-1 rounded-full bg-red-50 px-2.5 py-1 text-[11px] font-semibold text-red-700"><XCircle size={12} /> Blocked</span>
          : qa.warnings.length ? <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-1 text-[11px] font-semibold text-amber-700"><AlertTriangle size={12} /> Needs review</span>
          : <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700"><ShieldCheck size={12} /> All checks passed</span>)}
      </div>
      <p className="text-xs text-slate-500">{d.country} · {d.league} · {d.shortDate} · pick: <b className="text-slate-700">{d.selection}</b>{d.odds ? ` @ ${d.odds.toFixed(2)}` : ''} · {d.packageLabel}</p>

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
          {vidBusy !== null ? <Loader2 size={13} className="animate-spin" /> : <Film size={13} />} {vidBusy !== null ? `Rendering ${Math.round(vidBusy * 100)}%` : vidUrl ? 'Re-render video' : 'Preview video (1920×1080, 15s, with sound)'}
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
      <textarea value={caption} onChange={(e) => setCaption(e.target.value)} rows={12} className="mt-1 w-full resize-y rounded-xl border border-slate-200 bg-white p-3 text-sm text-slate-800" />
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <button onClick={copy} className={bGhost}>{copied ? <Check size={13} /> : <Copy size={13} />} {copied ? 'Copied' : 'Copy caption'}</button>
        <button onClick={() => setCaption(buildWinCaption(d))} className={bGhost}><RefreshCw size={12} /> Reset caption</button>
      </div>

      {versions.length > 0 && (
        <p className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-400">
          <History size={12} /> {WIN_TEMPLATE_VERSION}:
          {versions.map((v, i) => <span key={i}>{v.kind} v{v.version} · {new Intl.DateTimeFormat('en-GB', { timeZone: 'Africa/Nairobi', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date(v.created_at))}</span>)}
        </p>
      )}
    </div>
  )
}

interface PredRow {
  id: string; report_id: string; selection: string | null; odds_at_publication: number | null; settlement_result: 'WON' | 'LOST'; settled_at: string | null
  match: { id: string; kickoff_at: string; desk_state: string; home_score: number | null; away_score: number | null; home: { name: string; logo_url: string | null }; away: { name: string; logo_url: string | null }; league: { name: string; country: string | null } | null }
}
interface RepRow { id: string; plan_level: PlanLevel; visibility: string; featured_selection: string | null }

export default function WinPosters() {
  const [wins, setWins] = useState<WinRow[]>([])
  const [loading, setLoading] = useState(true)
  const [err, setErr] = useState<string | null>(null)
  const [plan, setPlan] = useState<'rada' | 'all'>('rada')
  const [shown, setShown] = useState(6)

  const load = useCallback(async () => {
    setLoading(true); setErr(null)
    const { data, error } = await supabase
      .from('predictions')
      .select('id, report_id, selection, odds_at_publication, settlement_result, settled_at, match:matches!inner(id, kickoff_at, desk_state, home_score, away_score, home:teams!matches_home_team_id_fkey(name, logo_url), away:teams!matches_away_team_id_fkey(name, logo_url), league:leagues(name, country))')
      .not('report_id', 'is', null).in('settlement_result', ['WON', 'LOST']).limit(1000)
    if (error) { setErr(error.message); setLoading(false); return }
    const preds = ((data as unknown as PredRow[]) ?? []).filter((p) => p.match.desk_state !== 'trashed')
    const ids = [...new Set(preds.map((p) => p.report_id))]
    const reps = new Map<string, RepRow>()
    for (let i = 0; i < ids.length; i += 100) {
      const { data: rd } = await supabase.from('analysis_reports').select('id, plan_level, visibility, featured_selection').in('id', ids.slice(i, i + 100))
      for (const r of (rd as RepRow[]) ?? []) reps.set(r.id, r)
    }
    const rec = runningRecord(preds.map((p) => ({ id: p.id, kickoff: p.match.kickoff_at, result: p.settlement_result })))
    const out: WinRow[] = []
    for (const p of preds) {
      if (p.settlement_result !== 'WON') continue
      const rp = reps.get(p.report_id); const rc = rec.get(p.id)
      if (!rp || !rc) continue
      out.push({
        predictionId: p.id, reportId: p.report_id, selection: (p.selection ?? rp.featured_selection ?? '').trim(),
        odds: p.odds_at_publication != null ? Number(p.odds_at_publication) : null, planLevel: rp.plan_level, visibility: rp.visibility,
        settledAt: p.settled_at, homeScore: p.match.home_score, awayScore: p.match.away_score, match: p.match,
        streak: rc.streak, wonSoFar: rc.won, settledSoFar: rc.settled,
      })
    }
    out.sort((a, c) => c.match.kickoff_at.localeCompare(a.match.kickoff_at))
    setWins(out); setLoading(false)
  }, [])
  useEffect(() => { void load() }, [load])

  const list = useMemo(() => wins.filter((w) => plan === 'all' || w.planLevel === 'rada'), [wins, plan])
  const days = useMemo(() => {
    const map = new Map<string, WinRow[]>()
    for (const w of list.slice(0, shown)) { const k = eatKey(w.match.kickoff_at); map.set(k, [...(map.get(k) ?? []), w]) }
    return [...map.entries()].sort(([a], [c]) => c.localeCompare(a)).map(([k, l]) => ({ key: k, label: eatDay(l[0].match.kickoff_at), list: l }))
  }, [list, shown])

  return (
    <div className="mx-auto max-w-6xl space-y-6 p-4 md:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900">Win Posters</h1>
          <p className="text-sm text-slate-500">Proof creatives for picks that were settled as WON against the real final score: a poster with the APPROVED stamp, a 15 s video with sound and a caption. Template {WIN_TEMPLATE_VERSION}.</p>
        </div>
        <div className="flex gap-2">
          <select value={plan} onChange={(e) => { setPlan(e.target.value as 'rada' | 'all'); setShown(6) }} className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700">
            <option value="rada">Free (RADA) wins</option><option value="all">All plans</option>
          </select>
          <button onClick={load} className={bGhost}><RefreshCw size={13} /> Refresh</button>
        </div>
      </div>

      {err && <p className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{err}</p>}
      {loading && <p className="text-sm text-slate-400">Loading…</p>}
      {!loading && !days.length && (
        <div className={`${panel} text-center text-sm text-slate-500`}><Trophy className="mx-auto mb-2 text-slate-300" /> No settled wins to show yet. When a published pick finishes and is settled as WON, its poster, video and caption appear here automatically.</div>
      )}

      {days.map((day) => (
        <section key={day.key}>
          <h2 className="mb-3 text-[11px] font-bold uppercase tracking-[0.14em] text-slate-500">{day.label} · {day.list.length} win{day.list.length > 1 ? 's' : ''}</h2>
          <div className="grid gap-4 lg:grid-cols-2">{day.list.map((w) => <WinCard key={w.predictionId} row={w} />)}</div>
        </section>
      ))}
      {list.length > shown && <div className="text-center"><button onClick={() => setShown((n) => n + 6)} className={bGhost}>Show more ({list.length - shown} older)</button></div>}
    </div>
  )
}
