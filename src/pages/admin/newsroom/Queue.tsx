import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '@/lib/supabase'
import { STAGE_LABEL, fmtDateTime, wordCount } from '@/lib/news'
import { Notice, btnGhost, card } from './ui'

interface Job {
  id: string; article_id: string; status: string; stage: string | null; progress: number; error_message: string | null; retry_count: number; max_retries: number
  created_at: string; completed_at: string | null; current_provider: string | null; current_model: string | null; fallback_count: number; source_count: number
  verification_status: string | null; next_run_at: string | null; dead_letter: boolean; provider_error: string | null; waiting_reason: string | null
  news_articles: { headline: string | null; workflow: string | null; content: string | null; status: string; media_type: string | null; credit_status: string | null; media_rights: string | null; video_creator: string | null; video_source_url: string | null; seo_title: string | null; seo_description: string | null; seo_keyword: string | null; slug: string | null; featured_image_alt: string | null; image_caption: string | null } | null
}
interface Attempt { id: number; stage: string | null; provider_id: string | null; model: string | null; outcome: string | null; error: string | null; latency_ms: number | null; fallback_from: string | null; note: string | null; created_at: string }

const STAGE = STAGE_LABEL
const PROV: Record<string, string> = { gemini: 'Gemini', groq: 'Groq', cloudflare_ai: 'Cloudflare AI', openrouter: 'OpenRouter', tavily: 'Tavily', brave: 'Brave', thenewsapi: 'TheNewsAPI', newsdata: 'NewsData', gnews: 'GNews', gemini_grounding: 'Gemini search', football_data_org: 'football-data.org', api_football: 'API-Football' }
const VER: Record<string, { t: string; c: string }> = { passed: { t: 'Checks passed', c: 'text-emerald-700' }, warnings: { t: 'Passed with warnings', c: 'text-amber-700' }, needs_review: { t: 'Needs review', c: 'text-red-700' }, unavailable: { t: 'Verifier unavailable', c: 'text-amber-700' } }

function Attempts({ jobId }: { jobId: string }) {
  const [rows, setRows] = useState<Attempt[] | null>(null)
  useEffect(() => { supabase.from('news_generation_attempts').select('id, stage, provider_id, model, outcome, error, latency_ms, fallback_from, note, created_at').eq('job_id', jobId).order('created_at', { ascending: false }).limit(40).then(({ data }) => setRows((data as Attempt[]) ?? [])) }, [jobId])
  if (!rows) return <p className="text-xs text-slate-400">Loading…</p>
  if (!rows.length) return <p className="text-xs text-slate-400">No attempts recorded yet.</p>
  return (
    <ul className="space-y-1">
      {rows.map((a) => (
        <li key={a.id} className="flex flex-wrap gap-x-2 text-[11px] text-slate-600">
          <span className="text-slate-400">{fmtDateTime(a.created_at)}</span>
          <b>{PROV[a.provider_id ?? ''] ?? a.provider_id ?? 'engine'}</b>
          <span>{a.stage}{a.note && a.note !== a.stage ? ` · ${a.note}` : ''}</span>
          <span className={a.outcome === 'ok' ? 'text-emerald-700' : 'text-red-600'}>{a.outcome}</span>
          {a.fallback_from && <span className="text-sky-700">fallback from {PROV[a.fallback_from] ?? a.fallback_from}</span>}
          {a.latency_ms != null && <span className="text-slate-400">{a.latency_ms} ms</span>}
          {a.error && <span className="w-full text-red-600">{a.error}</span>}
        </li>
      ))}
    </ul>
  )
}

export default function Queue() {
  const [jobs, setJobs] = useState<Job[]>([])
  const [msg, setMsg] = useState<string | null>(null)
  const [open, setOpen] = useState<string | null>(null)
  const load = useCallback(async () => {
    const { data, error } = await supabase.from('news_jobs')
      .select('id, article_id, status, stage, progress, error_message, retry_count, max_retries, created_at, completed_at, current_provider, current_model, fallback_count, source_count, verification_status, next_run_at, dead_letter, provider_error, waiting_reason, news_articles(headline, workflow, content, status, media_type, credit_status, media_rights, video_creator, video_source_url, seo_title, seo_description, seo_keyword, slug, featured_image_alt, image_caption)')
      .order('created_at', { ascending: false }).limit(50)
    if (error) setMsg(error.message); else setJobs((data as unknown as Job[]) ?? [])
  }, [])
  useEffect(() => { load(); const t = setInterval(load, 5000); return () => clearInterval(t) }, [load])
  async function retry(id: string) {
    setMsg(null)
    const r = await supabase.rpc('admin_news_retry_job', { p_id: id })
    if (r.error) { setMsg(r.error.message); return }
    const e = await supabase.functions.invoke('news-engine', { body: { action: 'run', job_id: id } })
    setMsg(e.error ? 'Job re-queued. It starts on the next automatic check.' : 'Job restarted.'); load()
  }
  const status = (j: Job) => j.status === 'completed' ? { t: 'Completed', c: 'bg-emerald-50 text-emerald-700' } : j.status === 'failed' ? { t: j.dead_letter ? 'Failed (dead letter)' : 'Failed', c: 'bg-red-50 text-red-700' }
    : j.next_run_at && +new Date(j.next_run_at) > Date.now() ? { t: j.waiting_reason ? 'Waiting for a provider' : 'Retry scheduled', c: 'bg-amber-50 text-amber-700' } : { t: j.status === 'running' ? 'Running' : 'Queued', c: 'bg-sky-50 text-sky-700' }
  const flow = (j: Job) => {
    const st = j.news_articles?.status
    if (j.status === 'failed') return { t: 'Failed', c: 'bg-red-50 text-red-700' }
    if (st === 'PUBLISHED') return { t: 'Published', c: 'bg-emerald-50 text-emerald-700' }
    if (st === 'APPROVED' || st === 'SCHEDULED') return { t: 'Approved', c: 'bg-violet-50 text-violet-700' }
    if (j.status === 'completed') return j.verification_status === 'passed' ? { t: 'Awaiting review', c: 'bg-amber-50 text-amber-700' } : { t: 'Requires attention', c: 'bg-red-50 text-red-700' }
    return { t: STAGE[j.stage ?? ''] ?? 'Working', c: 'bg-sky-50 text-sky-700' }
  }
  const attribution = (x: Job['news_articles']) => {
    if (!x) return null
    if (x.media_type === 'youtube' || x.media_type === 'external_video' || x.media_type === 'video') return x.video_creator && x.video_source_url ? { t: 'Video credited', ok: true } : { t: 'Video credit missing', ok: false }
    if (x.media_type === 'image') return x.credit_status === 'verified' ? { t: 'Credit verified', ok: true } : { t: 'Credit needs review', ok: false }
    return null
  }
  const seoDone = (x: Job['news_articles']) => x ? [x.seo_title, x.seo_description, x.seo_keyword, x.slug, x.featured_image_alt].filter(Boolean).length : 0
  return (
    <div className="space-y-3">
      <Notice>Requests are never dropped. If every provider is busy or out of quota, the job waits and resumes by itself. Temporary errors retry with growing delays, up to 3 times, then move to dead letter where you can retry them.</Notice>
      {msg && <Notice kind="warn">{msg}</Notice>}
      {jobs.length === 0 ? <div className={card}><p className="text-sm text-slate-500">No AI jobs yet.</p></div> : jobs.map((j) => {
        const s = status(j); const fl = flow(j); const at = attribution(j.news_articles); const v = j.verification_status ? VER[j.verification_status] : null
        return (
          <div key={j.id} className={`${card} space-y-2`}>
            <div className="flex items-start justify-between gap-3">
              <Link to={`/admin/newsroom/articles/${j.article_id}`} className="min-w-0 text-sm font-bold text-slate-800 hover:underline">{j.news_articles?.headline || `New ${j.news_articles?.workflow ?? ''} story`}</Link>
              <span className="flex shrink-0 flex-col items-end gap-1"><span className={`rounded-full px-2.5 py-1 text-[10px] font-bold ${fl.c}`}>{fl.t}</span><span className={`rounded-full px-2.5 py-1 text-[10px] font-bold ${s.c}`}>{s.t}</span></span>
            </div>
            <div className="h-1.5 overflow-hidden rounded bg-slate-100"><div className="h-full bg-emerald-500" style={{ width: `${j.status === 'completed' ? 100 : j.progress}%` }} /></div>
            <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-[11px] text-slate-500 sm:grid-cols-3">
              <span>Stage: <b className="text-slate-700">{STAGE[j.stage ?? ''] ?? j.stage}</b></span>
              <span>Provider: <b className="text-slate-700">{j.current_provider ? PROV[j.current_provider] ?? j.current_provider : '-'}</b></span>
              <span>Model: <b className="text-slate-700">{j.current_model ?? '-'}</b></span>
              <span>Attempts: <b className="text-slate-700">{j.retry_count}/{j.max_retries}</b></span>
              <span>Fallbacks: <b className="text-slate-700">{j.fallback_count}</b></span>
              <span>Sources: <b className="text-slate-700">{j.source_count}</b></span>
              <span>Words: <b className="text-slate-700">{j.news_articles?.content ? wordCount(j.news_articles.content) : '-'}</b></span>
              <span>SEO: <b className={seoDone(j.news_articles) === 5 ? 'text-emerald-700' : 'text-amber-700'}>{seoDone(j.news_articles)}/5</b></span>
              {at && <span>Attribution: <b className={at.ok ? 'text-emerald-700' : 'text-amber-700'}>{at.t}</b></span>}
              {j.news_articles?.media_rights && j.news_articles.media_type !== 'none' && <span>Rights: <b className="text-slate-700">{j.news_articles.media_rights.replace(/_/g, ' ')}</b></span>}
              {v && <span className="col-span-2">Verification: <b className={v.c}>{v.t}</b></span>}
              <span className="col-span-2 text-slate-400 sm:col-span-3">Updated {fmtDateTime(j.completed_at ?? j.created_at)} · Started {fmtDateTime(j.created_at)}{j.next_run_at && +new Date(j.next_run_at) > Date.now() ? ` · next try ${fmtDateTime(j.next_run_at)}` : ''}</span>
            </div>
            {j.waiting_reason && j.status === 'pending' && <Notice kind="warn">{j.waiting_reason}</Notice>}
            {(j.error_message || (j.provider_error && j.status !== 'completed' && !j.waiting_reason)) && <Notice kind="error">{j.error_message || j.provider_error}</Notice>}
            <div className="flex flex-wrap gap-2">
              {(j.status === 'failed' || (j.status === 'pending' && j.next_run_at)) && <button className={btnGhost} onClick={() => retry(j.id)}>{j.status === 'failed' ? 'Retry' : 'Try now'}</button>}
              <button className={btnGhost} onClick={() => setOpen(open === j.id ? null : j.id)}>{open === j.id ? 'Hide history' : 'History'}</button>
            </div>
            {open === j.id && <Attempts jobId={j.id} />}
          </div>
        )
      })}
    </div>
  )
}
