import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '@/lib/supabase'
import { STATUS_LABEL, STATUS_TONE, fmtDateTime, useCategories } from '@/lib/news'
import { quickChecks } from '@/lib/seoEditor'
import { Notice, card, inp } from './ui'

interface Row {
  id: string; slug: string | null; headline: string; status: string; workflow: string | null; category_id: string | null; author_name: string | null; created_at: string; updated_at: string
  published_at: string | null; scheduled_at: string | null; view_count: number; featured_image_url: string | null; featured_image_alt: string | null
  seo_title: string | null; seo_description: string | null; seo_keyword: string | null; noindex: boolean
}
const COLS = 'id, slug, headline, status, workflow, category_id, author_name, created_at, updated_at, published_at, scheduled_at, view_count, featured_image_url, featured_image_alt, seo_title, seo_description, seo_keyword, noindex'
const FILTERS: [string, string][] = [['ALL', 'All articles'], ['PUBLISHED', 'Published'], ['DRAFTS', 'Drafts'], ['SCHEDULED', 'Scheduled'], ['UNPUBLISHED', 'Unpublished'], ['NEEDS_SEO', 'Needs SEO attention'], ['REVIEW_REQUIRED', 'Needs review'], ['FAILED', 'Failed'], ['ARCHIVED', 'Archived']]

export default function Articles() {
  const cats = useCategories()
  const [rows, setRows] = useState<Row[]>([])
  const [f, setF] = useState('ALL')
  const [q, setQ] = useState('')
  const [err, setErr] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  useEffect(() => {
    setLoading(true)
    supabase.from('news_articles').select(COLS).order('created_at', { ascending: false }).limit(300)
      .then(({ data, error }) => { if (error) setErr(error.message); setRows((data as Row[]) ?? []); setLoading(false) })
  }, [])
  const cn = (id: string | null) => cats.find((c) => c.id === id)?.name ?? ''
  const shown = useMemo(() => {
    const t = q.trim().toLowerCase()
    return rows.filter((r) => {
      if (f === 'PUBLISHED' && r.status !== 'PUBLISHED') return false
      if (f === 'DRAFTS' && !['DRAFT', 'APPROVED', 'REVIEW_REQUIRED'].includes(r.status)) return false
      if (f === 'UNPUBLISHED' && !(r.status === 'DRAFT' && r.published_at)) return false
      if (f === 'NEEDS_SEO' && (r.status === 'ARCHIVED' || quickChecks(r).missing.length === 0)) return false
      if (['SCHEDULED', 'REVIEW_REQUIRED', 'FAILED', 'ARCHIVED'].includes(f) && r.status !== f) return false
      return !t || r.headline.toLowerCase().includes(t) || (r.slug ?? '').toLowerCase().includes(t) || cn(r.category_id).toLowerCase().includes(t)
    })
  }, [rows, f, q, cats]) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="space-y-3">
      <div className="flex flex-col gap-2 sm:flex-row">
        <input className={inp} placeholder="Search headline, category or URL" value={q} onChange={(e) => setQ(e.target.value)} />
        <select className={`${inp} sm:w-56`} value={f} onChange={(e) => setF(e.target.value)}>{FILTERS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
      </div>
      {err && <Notice kind="error">{err}</Notice>}
      {loading ? <p className="text-sm text-slate-500">Loading…</p> : shown.length === 0 ? <div className={card}><p className="text-sm text-slate-500">No articles here yet.</p></div> : (
        <ul className="space-y-2">
          {shown.map((r) => {
            const seo = quickChecks(r), full = seo.missing.length === 0
            return (
              <li key={r.id} className={`${card} space-y-2`}>
                <div className="flex items-center gap-3">
                  {r.featured_image_url ? <img src={r.featured_image_url.replace(/-1600\.jpg/, '-400.jpg')} alt="" className="h-14 w-24 shrink-0 rounded object-cover" /> : <div className="h-14 w-24 shrink-0 rounded bg-slate-100" />}
                  <div className="min-w-0 flex-1">
                    <Link to={`/admin/newsroom/articles/${r.id}`} className="block truncate text-sm font-bold text-slate-800 hover:text-emerald-700">{r.headline || 'Untitled draft'}</Link>
                    <p className="mt-0.5 text-[11px] text-slate-400">{[cn(r.category_id), r.author_name, r.workflow].filter(Boolean).join(' · ')}</p>
                    <p className="text-[11px] text-slate-400">{r.scheduled_at && r.status === 'SCHEDULED' ? `Goes live ${fmtDateTime(r.scheduled_at)}` : r.published_at ? `Published ${fmtDateTime(r.published_at)}` : `Created ${fmtDateTime(r.created_at)}`} · Updated {fmtDateTime(r.updated_at)}{r.status === 'PUBLISHED' ? ` · ${r.view_count} views` : ''}</p>
                  </div>
                  <span className={`shrink-0 rounded-full px-2.5 py-1 text-[10px] font-bold ${STATUS_TONE[r.status]}`}>{STATUS_LABEL[r.status]}</span>
                </div>
                <div className="flex flex-wrap items-center gap-2 text-[11px]">
                  <span title={full ? 'All basic SEO fields filled' : `Missing: ${seo.missing.join(', ')}`} className={`rounded-full px-2.5 py-1 font-bold ${full ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-800'}`}>SEO {seo.done}/{seo.total}{full ? '' : ` · needs ${seo.missing[0].toLowerCase()}${seo.missing.length > 1 ? ` +${seo.missing.length - 1}` : ''}`}</span>
                  <span className={`rounded-full px-2.5 py-1 font-bold ${r.noindex ? 'bg-slate-800 text-white' : 'bg-slate-100 text-slate-600'}`}>{r.noindex ? 'Noindex' : r.status === 'PUBLISHED' ? 'Indexed' : 'Index when live'}</span>
                  <span className="flex-1" />
                  <Link to={`/admin/newsroom/articles/${r.id}`} className="font-bold text-emerald-700">Edit</Link>
                  <a href={`/news/${r.slug ?? r.id}`} target="_blank" rel="noopener noreferrer" className="font-bold text-slate-600">Preview</a>
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
