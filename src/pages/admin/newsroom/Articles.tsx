import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '@/lib/supabase'
import { STATUS_LABEL, STATUS_TONE, fmtDateTime, useCategories } from '@/lib/news'
import { Notice, card, inp } from './ui'

interface Row { id: string; headline: string; status: string; workflow: string | null; category_id: string | null; created_at: string; published_at: string | null; scheduled_at: string | null; view_count: number; featured_image_url: string | null }
const FILTERS = ['ALL', 'REVIEW_REQUIRED', 'DRAFT', 'APPROVED', 'SCHEDULED', 'PUBLISHED', 'FAILED', 'ARCHIVED']

export default function Articles() {
  const cats = useCategories()
  const [rows, setRows] = useState<Row[]>([])
  const [f, setF] = useState('ALL')
  const [q, setQ] = useState('')
  const [err, setErr] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  useEffect(() => {
    setLoading(true)
    let r = supabase.from('news_articles').select('id, headline, status, workflow, category_id, created_at, published_at, scheduled_at, view_count, featured_image_url').order('created_at', { ascending: false }).limit(200)
    if (f !== 'ALL') r = r.eq('status', f)
    r.then(({ data, error }) => { if (error) setErr(error.message); setRows((data as Row[]) ?? []); setLoading(false) })
  }, [f])
  const shown = useMemo(() => rows.filter((r) => !q || (r.headline || '').toLowerCase().includes(q.toLowerCase())), [rows, q])
  const cn = (id: string | null) => cats.find((c) => c.id === id)?.name ?? ''
  return (
    <div className="space-y-3">
      <div className="flex flex-col gap-2 sm:flex-row">
        <input className={inp} placeholder="Search headlines" value={q} onChange={(e) => setQ(e.target.value)} />
        <select className={`${inp} sm:w-56`} value={f} onChange={(e) => setF(e.target.value)}>{FILTERS.map((s) => <option key={s} value={s}>{s === 'ALL' ? 'All statuses' : STATUS_LABEL[s]}</option>)}</select>
      </div>
      {err && <Notice kind="error">{err}</Notice>}
      {loading ? <p className="text-sm text-slate-500">Loading…</p> : shown.length === 0 ? <div className={card}><p className="text-sm text-slate-500">No articles here yet.</p></div> : (
        <ul className="space-y-2">
          {shown.map((r) => (
            <li key={r.id}><Link to={`/admin/newsroom/articles/${r.id}`} className={`${card} flex items-center gap-3 hover:bg-slate-50`}>
              {r.featured_image_url ? <img src={r.featured_image_url.replace(/-1600\.jpg/, '-400.jpg')} alt="" className="h-14 w-24 shrink-0 rounded object-cover" /> : <div className="h-14 w-24 shrink-0 rounded bg-slate-100" />}
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-bold text-slate-800">{r.headline || 'Untitled draft'}</p>
                <p className="mt-0.5 text-[11px] text-slate-400">{cn(r.category_id)}{r.workflow ? ` · ${r.workflow}` : ''} · {r.scheduled_at && r.status === 'SCHEDULED' ? `goes live ${fmtDateTime(r.scheduled_at)}` : fmtDateTime(r.published_at ?? r.created_at)}{r.status === 'PUBLISHED' ? ` · ${r.view_count} views` : ''}</p>
              </div>
              <span className={`shrink-0 rounded-full px-2.5 py-1 text-[10px] font-bold ${STATUS_TONE[r.status]}`}>{STATUS_LABEL[r.status]}</span>
            </Link></li>
          ))}
        </ul>
      )}
    </div>
  )
}
