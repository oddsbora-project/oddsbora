import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '@/lib/supabase'
import { fmtDateTime } from '@/lib/news'
import { Notice, btnGhost, card } from './ui'

interface Job { id: string; article_id: string; status: string; stage: string | null; progress: number; error_message: string | null; retry_count: number; max_retries: number; created_at: string; completed_at: string | null; news_articles: { headline: string | null; workflow: string | null } | null }

export default function Queue() {
  const [jobs, setJobs] = useState<Job[]>([])
  const [msg, setMsg] = useState<string | null>(null)
  const load = useCallback(async () => {
    const { data, error } = await supabase.from('news_jobs').select('id, article_id, status, stage, progress, error_message, retry_count, max_retries, created_at, completed_at, news_articles(headline, workflow)').order('created_at', { ascending: false }).limit(50)
    if (error) setMsg(error.message); else setJobs((data as unknown as Job[]) ?? [])
  }, [])
  useEffect(() => { load(); const t = setInterval(load, 5000); return () => clearInterval(t) }, [load])
  async function retry(id: string) {
    setMsg(null)
    const r = await supabase.rpc('admin_news_retry_job', { p_id: id })
    if (r.error) { setMsg(r.error.message); return }
    const e = await supabase.functions.invoke('news-engine', { body: { action: 'run', job_id: id } })
    setMsg(e.error ? 'Job re-queued. It will start on the next automatic check.' : 'Job restarted.'); load()
  }
  const tone: Record<string, string> = { pending: 'bg-sky-50 text-sky-700', running: 'bg-sky-50 text-sky-700', completed: 'bg-emerald-50 text-emerald-700', failed: 'bg-red-50 text-red-700' }
  return (
    <div className="space-y-3">
      <Notice>Jobs run in the background and retry automatically up to 3 times on temporary errors. Stuck jobs are picked up again by a check that runs every minute.</Notice>
      {msg && <Notice kind="warn">{msg}</Notice>}
      {jobs.length === 0 ? <div className={card}><p className="text-sm text-slate-500">No AI jobs yet.</p></div> : jobs.map((j) => (
        <div key={j.id} className={`${card} space-y-2`}>
          <div className="flex items-start justify-between gap-3">
            <Link to={`/admin/newsroom/articles/${j.article_id}`} className="min-w-0 text-sm font-bold text-slate-800 hover:underline">{j.news_articles?.headline || `New ${j.news_articles?.workflow ?? ''} story`}</Link>
            <span className={`shrink-0 rounded-full px-2.5 py-1 text-[10px] font-bold ${tone[j.status] ?? 'bg-slate-100 text-slate-600'}`}>{j.status}</span>
          </div>
          <div className="h-1.5 overflow-hidden rounded bg-slate-100"><div className="h-full bg-emerald-500" style={{ width: `${j.status === 'completed' ? 100 : j.progress}%` }} /></div>
          <p className="text-[11px] text-slate-400">{j.stage ? `Stage: ${j.stage} · ` : ''}started {fmtDateTime(j.created_at)} · attempts {j.retry_count}/{j.max_retries}</p>
          {j.error_message && <Notice kind="error">{j.error_message}</Notice>}
          {j.status === 'failed' && <button className={btnGhost} onClick={() => retry(j.id)}>Retry</button>}
        </div>
      ))}
    </div>
  )
}
