import { useEffect, useState } from 'react'
import { NavLink, Route, Routes } from 'react-router-dom'
import { supabase } from '@/lib/supabase'
import { fmtDateTime } from '@/lib/news'
import { Notice, Stat, card } from './ui'
import CreateNews from './CreateNews'
import Articles from './Articles'
import ArticleEditor from './ArticleEditor'
import Queue from './Queue'
import MediaLibrary from './MediaLibrary'
import Moderation from './Moderation'
import NewsSettings from './NewsSettings'
import Providers from './Providers'
import NewsAnalytics from './NewsAnalytics'

const TABS = [
  { to: '/admin/newsroom', label: 'Dashboard', end: true }, { to: '/admin/newsroom/create', label: 'Create' }, { to: '/admin/newsroom/articles', label: 'Articles' }, { to: '/admin/newsroom/queue', label: 'AI queue' }, { to: '/admin/newsroom/providers', label: 'Providers' },
  { to: '/admin/newsroom/media', label: 'Media' }, { to: '/admin/newsroom/comments', label: 'Comments' }, { to: '/admin/newsroom/analytics', label: 'Analytics' }, { to: '/admin/newsroom/settings', label: 'Settings' },
]

interface Overview {
  total: number; published: number; draft: number; review: number; scheduled: number; processing: number; failed_jobs: number; views: number; likes: number; comments: number; flagged_comments: number
  most_read: { id: string; headline: string; view_count: number }[]; most_engaged: { id: string; headline: string; like_count: number; comment_count: number }[]
  recent: { action: string; created_at: string; metadata: Record<string, unknown> | null }[]
}

function Dashboard() {
  const [o, setO] = useState<Overview | null>(null)
  const [health, setHealth] = useState<{ llm_ready?: number; search_ready?: number; football_ready?: number; error?: string } | null>(null)
  const [err, setErr] = useState<string | null>(null)
  useEffect(() => {
    supabase.rpc('admin_news_overview').then(({ data, error }) => { if (error) setErr(error.message); else setO(data as Overview) })
    supabase.functions.invoke('news-engine', { body: { action: 'health' } }).then(({ data, error }) => setHealth(error ? { error: 'Engine unreachable' } : data))
  }, [])
  if (err) return <Notice kind="error">{err}</Notice>
  if (!o) return <p className="text-sm text-slate-500">Loading…</p>
  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat label="Published" value={o.published} /><Stat label="Needs review" value={o.review} tone={o.review ? 'text-amber-600' : ''} />
        <Stat label="Scheduled" value={o.scheduled} /><Stat label="AI working" value={o.processing} />
        <Stat label="Drafts / approved" value={o.draft} /><Stat label="Failed jobs" value={o.failed_jobs} tone={o.failed_jobs ? 'text-red-600' : ''} />
        <Stat label="Total views" value={o.views.toLocaleString()} /><Stat label="Flagged comments" value={o.flagged_comments} tone={o.flagged_comments ? 'text-red-600' : ''} />
      </div>
      {health && (health.error ? <Notice kind="warn">{health.error}</Notice> : <Notice kind={health.llm_ready && health.search_ready ? 'ok' : 'warn'}>{`Ready providers: ${health.llm_ready ?? 0} writing, ${health.search_ready ?? 0} research, ${health.football_ready ?? 0} football data.`}{!(health.llm_ready && health.search_ready) ? ' New stories will wait until a provider is available. See Providers.' : ''}</Notice>)}
      <div className="grid gap-4 md:grid-cols-2">
        <section className={card}><h3 className="mb-2 text-sm font-bold text-slate-800">Most read</h3>{o.most_read.length ? o.most_read.map((r) => <p key={r.id} className="flex justify-between gap-3 border-t border-slate-100 py-1.5 text-sm"><span className="truncate">{r.headline}</span><span className="text-slate-400">{r.view_count}</span></p>) : <p className="text-xs text-slate-400">Nothing published yet.</p>}</section>
        <section className={card}><h3 className="mb-2 text-sm font-bold text-slate-800">Most engaged</h3>{o.most_engaged.length ? o.most_engaged.map((r) => <p key={r.id} className="flex justify-between gap-3 border-t border-slate-100 py-1.5 text-sm"><span className="truncate">{r.headline}</span><span className="text-slate-400">{r.like_count} likes · {r.comment_count} comments</span></p>) : <p className="text-xs text-slate-400">No engagement yet.</p>}</section>
      </div>
      <section className={card}><h3 className="mb-2 text-sm font-bold text-slate-800">Recent activity</h3>{o.recent.length ? o.recent.map((r, i) => <p key={i} className="flex justify-between gap-3 border-t border-slate-100 py-1.5 text-xs text-slate-600"><span>{r.action.replace(/^news_/, '').replace(/_/g, ' ')}</span><span className="text-slate-400">{fmtDateTime(r.created_at)}</span></p>) : <p className="text-xs text-slate-400">No activity yet.</p>}</section>
    </div>
  )
}

export default function Newsroom() {
  return (
    <div className="space-y-5">
      <div><h1 className="text-xl font-extrabold text-slate-800">Newsroom</h1><p className="text-sm text-slate-500">Create, review and publish sports news. Nothing goes live without your approval unless you switch on automatic publishing.</p></div>
      <nav className="-mx-1 flex gap-1 overflow-x-auto px-1 pb-1 [scrollbar-width:none]">
        {TABS.map((t) => <NavLink key={t.to} to={t.to} end={t.end} className={({ isActive }) => `shrink-0 rounded-full px-4 py-2 text-xs font-bold ${isActive ? 'bg-slate-800 text-white' : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'}`}>{t.label}</NavLink>)}
      </nav>
      <Routes>
        <Route index element={<Dashboard />} />
        <Route path="create" element={<CreateNews />} />
        <Route path="articles" element={<Articles />} />
        <Route path="articles/:id" element={<ArticleEditor />} />
        <Route path="queue" element={<Queue />} />
        <Route path="providers" element={<Providers />} />
        <Route path="media" element={<MediaLibrary />} />
        <Route path="comments" element={<Moderation />} />
        <Route path="analytics" element={<NewsAnalytics />} />
        <Route path="settings" element={<NewsSettings />} />
      </Routes>
    </div>
  )
}
