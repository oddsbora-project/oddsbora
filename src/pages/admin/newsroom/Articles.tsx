import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '@/lib/supabase'
import { STATUS_LABEL, STATUS_TONE, fmtDateTime, useCategories } from '@/lib/news'
import { quickChecks } from '@/lib/seoEditor'
import { Notice, btnDanger, btnGhost, card, inp } from './ui'

interface Row {
  id: string; slug: string | null; headline: string; status: string; workflow: string | null; category_id: string | null; author_name: string | null; created_at: string; updated_at: string
  published_at: string | null; scheduled_at: string | null; view_count: number; featured_image_url: string | null; featured_image_alt: string | null
  seo_title: string | null; seo_description: string | null; seo_keyword: string | null; noindex: boolean
  trashed_at: string | null; trashed_from: string | null
}
const COLS = 'id, slug, headline, status, workflow, category_id, author_name, created_at, updated_at, published_at, scheduled_at, view_count, featured_image_url, featured_image_alt, seo_title, seo_description, seo_keyword, noindex, trashed_at, trashed_from'
const FILTERS: [string, string][] = [['ALL', 'All articles'], ['PUBLISHED', 'Published'], ['DRAFTS', 'Drafts'], ['SCHEDULED', 'Scheduled'], ['UNPUBLISHED', 'Unpublished'], ['NEEDS_SEO', 'Needs SEO attention'], ['REVIEW_REQUIRED', 'Needs review'], ['FAILED', 'Failed'], ['ARCHIVED', 'Archived'], ['TRASH', 'Trash']]

export default function Articles() {
  const cats = useCategories()
  const [rows, setRows] = useState<Row[]>([])
  const [f, setF] = useState('ALL')
  const [q, setQ] = useState('')
  const [err, setErr] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [ask, setAsk] = useState<{ row: Row; kind: 'trash' | 'purge' } | null>(null)
  const [typed, setTyped] = useState('')
  const [busy, setBusy] = useState(false)
  const [ok, setOk] = useState<string | null>(null)
  const load = () => {
    setLoading(true)
    supabase.from('news_articles').select(COLS).order('created_at', { ascending: false }).limit(300)
      .then(({ data, error }) => { if (error) setErr(error.message); setRows((data as Row[]) ?? []); setLoading(false) })
  }
  useEffect(load, [])
  useEffect(() => {
    if (!ask) return
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape' && !busy) { setAsk(null); setTyped('') } }
    window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k)
  }, [ask, busy])
  async function run(fn: 'admin_news_trash' | 'admin_news_untrash' | 'admin_news_purge', row: Row, done: string) {
    setBusy(true); setErr(null); setOk(null)
    const { error } = await supabase.rpc(fn, { p_article: row.id })
    setBusy(false)
    if (error) { setErr(error.message); return }
    setAsk(null); setTyped(''); setOk(done); load()
  }
  const cn = (id: string | null) => cats.find((c) => c.id === id)?.name ?? ''
  const shown = useMemo(() => {
    const t = q.trim().toLowerCase()
    return rows.filter((r) => {
      if (f === 'TRASH') return r.status === 'TRASHED' && (!t || r.headline.toLowerCase().includes(t))
      if (r.status === 'TRASHED') return false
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
      {ok && <Notice kind="ok">{ok}</Notice>}
      {f === 'TRASH' && <Notice>Stories in the Trash are hidden everywhere on the site. Restore one to bring it back exactly as it was, or delete it forever. Pictures in your media library are never deleted with a story.</Notice>}
      {loading ? <p className="text-sm text-slate-500">Loading…</p> : shown.length === 0 ? <div className={card}><p className="text-sm text-slate-500">{f === 'TRASH' ? 'The Trash is empty.' : 'No articles here yet.'}</p></div> : (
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
                  {r.status === 'TRASHED' ? (
                    <>
                      <span className="text-slate-400">Trashed {fmtDateTime(r.trashed_at ?? r.updated_at)}</span>
                      <button type="button" disabled={busy} onClick={() => run('admin_news_untrash', r, 'Restored. It is back exactly as it was.')} className="font-bold text-emerald-700">Restore</button>
                      <button type="button" disabled={busy} onClick={() => { setAsk({ row: r, kind: 'purge' }); setTyped('') }} className="font-bold text-red-600">Delete forever</button>
                    </>
                  ) : (
                    <>
                      <Link to={`/admin/newsroom/articles/${r.id}`} className="font-bold text-emerald-700">Edit</Link>
                      <a href={`/news/${r.slug ?? r.id}`} target="_blank" rel="noopener noreferrer" className="font-bold text-slate-600">Preview</a>
                      <button type="button" onClick={() => { setAsk({ row: r, kind: 'trash' }); setTyped('') }} className="font-bold text-red-600">Delete</button>
                    </>
                  )}
                </div>
              </li>
            )
          })}
        </ul>
      )}
      {ask && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/50 p-3 sm:items-center" onClick={() => { if (!busy) { setAsk(null); setTyped('') } }}>
          <div role="dialog" aria-modal="true" aria-labelledby="del-title" onClick={(e) => e.stopPropagation()} className="w-full max-w-md space-y-3 rounded-2xl bg-white p-5 shadow-xl">
            <h2 id="del-title" className="text-base font-extrabold text-slate-900">{ask.kind === 'trash' ? 'Move this story to the Trash?' : 'Delete this story forever?'}</h2>
            <div className="rounded-lg bg-slate-50 px-3 py-2">
              <p className="text-sm font-bold text-slate-800">{ask.row.headline || 'Untitled draft'}</p>
              <p className="mt-0.5 text-[11px] text-slate-500">{STATUS_LABEL[ask.row.status === 'TRASHED' ? ask.row.trashed_from ?? 'DRAFT' : ask.row.status] ?? ask.row.status}{ask.row.published_at ? ` · published ${fmtDateTime(ask.row.published_at)}` : ''}{ask.row.view_count ? ` · ${ask.row.view_count} views` : ''}</p>
            </div>
            {ask.kind === 'trash' ? (
              <p className="text-sm text-slate-600">{ask.row.status === 'PUBLISHED' ? 'This story is live. It will leave the News page, search, trending and related stories straight away (cached copies clear within about a minute). ' : ''}You can restore it from the Trash at any time.</p>
            ) : (
              <>
                <p className="text-sm text-slate-600">This removes the story, its comments, views and revisions for good. It cannot be undone. Pictures and videos stay in your media library, so other stories that use them are not affected.</p>
                <label className="block text-xs font-semibold text-slate-600">Type DELETE to confirm<input value={typed} onChange={(e) => setTyped(e.target.value)} className={`${inp} mt-1`} autoCapitalize="characters" autoComplete="off" /></label>
              </>
            )}
            <div className="flex flex-wrap justify-end gap-2">
              <button type="button" disabled={busy} onClick={() => { setAsk(null); setTyped('') }} className={btnGhost}>Cancel</button>
              {ask.kind === 'trash'
                ? <button type="button" disabled={busy} onClick={() => run('admin_news_trash', ask.row, 'Moved to the Trash. It is no longer on the site.')} className={btnDanger}>{busy ? 'Working…' : 'Move to Trash'}</button>
                : <button type="button" disabled={busy || typed.trim() !== 'DELETE'} onClick={() => run('admin_news_purge', ask.row, 'Deleted forever.')} className={btnDanger}>{busy ? 'Working…' : 'Delete forever'}</button>}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
