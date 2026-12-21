import { useCallback, useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import { supabase } from '@/lib/supabase'
import { type Article, ARTICLE_COLS, type MediaRights, RIGHTS_LABEL, STATUS_LABEL, STATUS_TONE, type Source, articlePath, fmtDateTime, useCategories, wordCount } from '@/lib/news'
import { ArticleBody, NewsCard } from '@/components/news/NewsParts'
import { Field, Notice, btnDanger, btnGhost, btnPrimary, card, eatToIso, inp } from './ui'
import ImageStudio from './ImageStudio'
import SeoPanel from './SeoPanel'
import { type SeoDraft, buildChecklist, checkSummary } from '@/lib/seoEditor'

interface Claim { claim: string; refs?: string[]; independent?: number }
interface Admin { model: string | null; input: Record<string, unknown> | null; research: { notes?: string; score_check?: string | null; confidence?: string; independent_sources?: number; degraded?: boolean; confirmed?: Claim[]; unconfirmed?: Claim[]; conflicts?: { topic: string; versions: { claim: string }[] }[]; outstanding?: string[]; providers?: { discovery?: string[]; football?: string[]; failed?: { id: string; error: string }[] }; sources?: { ref: string; publisher: string; source_url: string; published_at: string | null; provider: string; group: string }[]; video?: { status?: string; note?: string }; media?: { notes?: string[] } | string[] } | null; validation: { issues?: { level: string; code: string; msg: string }[]; critical_resolved?: boolean } | null; ai_generated: boolean; needs_review_reason: string | null; rejected_note: string | null }
interface Rev { id: string; headline_snapshot: string; content_snapshot: string; subtitle_snapshot: string | null; excerpt_snapshot: string | null; revision_reason: string | null; created_at: string }
interface Draft extends SeoDraft {
  author_name: string; is_featured: boolean; is_trending: boolean; image_focal_x: number; image_focal_y: number
  media_rights: MediaRights; video_title: string; video_creator: string; video_creator_url: string; video_platform: string; video_source_url: string; video_caption: string; correction_note: string
}

const toDraft = (a: Article): Draft => ({ headline: a.headline ?? '', subtitle: a.subtitle ?? '', excerpt: a.excerpt ?? '', content: a.content ?? '', category_id: a.category_id ?? '', competition: a.competition ?? '', author_name: a.author_name ?? '', tags: (a.tags ?? []).join(', '), featured_image_url: a.featured_image_url ?? '', featured_image_alt: a.featured_image_alt ?? '', image_focal_x: a.image_focal_x ?? 50, image_focal_y: a.image_focal_y ?? 50, seo_title: a.seo_title ?? '', seo_description: a.seo_description ?? '', slug: a.slug ?? '', seo_keyword: a.seo_keyword ?? '', seo_related: (a.seo_related ?? []).join(', '), seo_intent: a.seo_intent ?? '', og_title: a.og_title ?? '', og_description: a.og_description ?? '', og_image_url: a.og_image_url ?? '', noindex: !!a.noindex, image_caption: a.image_caption ?? '', image_credit: a.image_credit ?? '', is_featured: a.is_featured, is_trending: a.is_trending, media_rights: a.media_rights ?? 'awaiting_verification', video_title: a.video_title ?? '', video_creator: a.video_creator ?? '', video_creator_url: a.video_creator_url ?? '', video_platform: a.video_platform ?? '', video_source_url: a.video_source_url ?? '', video_caption: a.video_caption ?? '', correction_note: a.correction_note ?? '' })

export default function ArticleEditor() {
  const { id = '' } = useParams()
  const cats = useCategories()
  const [a, setA] = useState<Article | null>(null)
  const [adm, setAdm] = useState<Admin | null>(null)
  const [src, setSrc] = useState<Source[]>([])
  const [revs, setRevs] = useState<Rev[]>([])
  const [d, setD] = useState<Draft | null>(null)
  const [dirty, setDirty] = useState(false)
  const [msg, setMsg] = useState<{ k: 'ok' | 'error' | 'warn'; t: string } | null>(null)
  const [busy, setBusy] = useState(false)
  const [reason, setReason] = useState('')
  const [resolve, setResolve] = useState('')
  const [when, setWhen] = useState('')
  const [studio, setStudio] = useState(false)
  const [preview, setPreview] = useState(false)
  const [newSrc, setNewSrc] = useState('')

  const load = useCallback(async () => {
    const [x, y, s, r] = await Promise.all([
      supabase.from('news_articles').select(ARTICLE_COLS).eq('id', id).maybeSingle(),
      supabase.from('news_article_admin').select('model, input, research, validation, ai_generated, needs_review_reason, rejected_note').eq('article_id', id).maybeSingle(),
      supabase.from('news_sources').select('id, publisher, source_title, source_url, published_at').eq('article_id', id).order('created_at'),
      supabase.from('news_article_revisions').select('id, headline_snapshot, content_snapshot, subtitle_snapshot, excerpt_snapshot, revision_reason, created_at').eq('article_id', id).order('created_at', { ascending: false }),
    ])
    if (x.data) { setA(x.data as Article); setD(toDraft(x.data as Article)); setDirty(false) }
    setAdm((y.data as Admin) ?? null); setSrc((s.data as Source[]) ?? []); setRevs((r.data as Rev[]) ?? [])
  }, [id])
  useEffect(() => { load() }, [load])
  useEffect(() => { const h = (e: BeforeUnloadEvent) => { if (dirty) e.preventDefault() }; window.addEventListener('beforeunload', h); return () => window.removeEventListener('beforeunload', h) }, [dirty])

  if (!a || !d) return <p className="text-sm text-slate-500">Loading…</p>
  const live = a.status === 'PUBLISHED'
  const upd = <K extends keyof Draft>(k: K, v: Draft[K]) => { setD({ ...d, [k]: v }); setDirty(true) }
  const setSeo = <K extends keyof SeoDraft>(k: K, v: SeoDraft[K]) => upd(k, v as Draft[K])
  const issues = adm?.validation?.issues ?? []
  const critical = issues.filter((i) => i.level === 'critical')
  const resolved = !!adm?.validation?.critical_resolved
  const isVideo = ['youtube', 'external_video', 'video'].includes(a.media_type)
  const mediaNotes = Array.isArray(adm?.research?.media) ? adm!.research!.media as string[] : (adm?.research?.media as { notes?: string[] } | undefined)?.notes ?? []
  const words = wordCount(d.content)
  const attribution = !isVideo ? (d.featured_image_url ? (a.credit_status === 'verified' || d.image_credit ? 'ok' : 'review') : 'none') : (d.video_creator && d.video_source_url ? 'ok' : 'review')

  async function run<T>(fn: () => PromiseLike<{ data?: T; error: { message: string } | null }>, ok: string) {
    setBusy(true); setMsg(null)
    const r = await fn()
    setBusy(false)
    if (r.error) { setMsg({ k: 'error', t: r.error.message }); return false }
    setMsg({ k: 'ok', t: ok }); await load(); return true
  }
  const save = () => {
    if (live && reason.trim().length < 3) { setMsg({ k: 'warn', t: 'Add a short reason for this edit. It is kept in the revision history.' }); return Promise.resolve(false) }
    const patch = { ...d, tags: d.tags.split(',').map((t) => t.trim()).filter(Boolean).slice(0, 12), seo_related: d.seo_related.split(',').map((t) => t.trim()).filter(Boolean).slice(0, 10), video_platform: d.video_platform || null, video_title: d.video_title || null, video_creator: d.video_creator || null, video_creator_url: d.video_creator_url || null, video_source_url: d.video_source_url || null, video_caption: d.video_caption || null, category_id: d.category_id || null, media_type: a.media_type === 'none' && d.featured_image_url ? 'image' : a.media_type }
    return run(() => supabase.rpc('admin_news_save_article', { p_id: id, p_patch: patch, p_reason: reason || null }), 'Saved').then((ok) => { if (ok) setReason(''); return ok })
  }
  const act = async (action: string, extra: { at?: string; note?: string } = {}, label = 'Done') => {
    if (['publish', 'schedule', 'approve'].includes(action)) {
      const cs = buildChecklist({ d, slugTaken: null, sourcesCount: src.length, workflow: a.workflow, mediaType: a.media_type, hasPublishedDate: !!a.published_at, linkCount: (d.content.match(/\]\(\/[^)]*\)/g) ?? []).length })
      const todo = cs.filter((c) => c.state === 'attention' && ['seo_title', 'seo_desc', 'topic', 'alt', 'image', 'slug'].includes(c.id))
      if (todo.length && !window.confirm(`SEO checklist: ${checkSummary(cs).done} of ${checkSummary(cs).total} complete.\n\nStill open:\n${todo.map((c) => '• ' + c.label).join('\n')}\n\nContinue anyway? (The story itself is still fact-checked separately.)`)) return
    }
    if (dirty && !(await save())) return
    await run(() => supabase.rpc('admin_news_set_status', { p_article: id, p_action: action, p_at: extra.at ?? null, p_note: extra.note ?? null }), label)
  }
  const addSource = async () => {
    const list = [...src.map((s) => ({ publisher: s.publisher, source_title: s.source_title, source_url: s.source_url })), { publisher: null, source_title: null, source_url: newSrc.trim() }]
    if (await run(() => supabase.rpc('admin_news_set_sources', { p_article: id, p_sources: list }), 'Source added')) setNewSrc('')
  }
  const removeSource = (sid: string) => run(() => supabase.rpc('admin_news_set_sources', { p_article: id, p_sources: src.filter((s) => s.id !== sid).map((s) => ({ publisher: s.publisher, source_title: s.source_title, source_url: s.source_url })) }), 'Source removed')

  const reject = () => { const n = window.prompt('Why is this being rejected? (kept in the log)'); if (n !== null) act('reject', { note: n }, 'Rejected and archived') }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link to="/admin/newsroom/articles" className="flex items-center gap-1 text-xs font-bold text-slate-500"><ArrowLeft size={14} /> Articles</Link>
        <div className="flex items-center gap-2"><span className={`rounded-full px-2.5 py-1 text-[10px] font-bold ${STATUS_TONE[a.status]}`}>{STATUS_LABEL[a.status]}</span>{live && <Link to={articlePath(a)} target="_blank" className="text-xs font-bold text-emerald-700">View live</Link>}</div>
      </div>

      {['RESEARCH_QUEUED', 'RESEARCHING', 'GENERATING', 'MEDIA_PROCESSING', 'VALIDATING'].includes(a.status) && <Notice>The AI is still working on this draft. <button className="font-bold underline" onClick={load}>Refresh</button></Notice>}
      {a.status === 'FAILED' && <Notice kind="error">Generation failed. Open AI queue to retry.</Notice>}
      {adm?.needs_review_reason && <Notice kind="warn">Review needed: {adm.needs_review_reason}</Notice>}
      {adm?.research?.video && adm.research.video.status && !['none', 'analysed'].includes(adm.research.video.status) && <Notice kind="warn">Video was not analysed ({adm.research.video.status.replace(/_/g, ' ')}). Anything about the footage must be checked by you.</Notice>}
      {adm?.rejected_note && <Notice>Rejected: {adm.rejected_note}</Notice>}

      {issues.length > 0 && (
        <section className={`${card} space-y-2`}>
          <h3 className="text-sm font-bold text-slate-800">Fact-check results {resolved && <span className="ml-1 rounded bg-emerald-50 px-2 py-0.5 text-[10px] text-emerald-700">critical issues marked resolved</span>}</h3>
          {issues.map((i, n) => <p key={n} className={`rounded-lg px-3 py-2 text-xs ${i.level === 'critical' ? 'bg-red-50 text-red-700' : 'bg-amber-50 text-amber-800'}`}><b>{i.level === 'critical' ? 'Critical' : 'Warning'}:</b> {i.msg}</p>)}
          {critical.length > 0 && !resolved && (
            <div className="flex flex-col gap-2 sm:flex-row"><input className={inp} placeholder="What did you check or fix? (min 5 characters)" value={resolve} onChange={(e) => setResolve(e.target.value)} />
              <button className={btnGhost} disabled={busy || resolve.trim().length < 5} onClick={() => run(() => supabase.rpc('admin_news_resolve_issues', { p_article: id, p_note: resolve }), 'Marked resolved').then(() => setResolve(''))}>Mark resolved</button></div>
          )}
        </section>
      )}

      <section className={`${card} space-y-3`}>
        <Field label="Headline"><input className={inp} value={d.headline} maxLength={220} onChange={(e) => upd('headline', e.target.value)} /></Field>
        <Field label="Subtitle"><input className={inp} value={d.subtitle} maxLength={400} onChange={(e) => upd('subtitle', e.target.value)} /></Field>
        <Field label="Excerpt (shown on cards)"><textarea className={inp} rows={2} maxLength={400} value={d.excerpt} onChange={(e) => upd('excerpt', e.target.value)} /></Field>
        <div className="grid gap-3 sm:grid-cols-3">
          <Field label="Sport"><select className={inp} value={d.category_id} onChange={(e) => upd('category_id', e.target.value)}><option value="">Choose…</option>{cats.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></Field>
          <Field label="Competition"><input className={inp} value={d.competition} onChange={(e) => upd('competition', e.target.value)} /></Field>
          <Field label="Byline"><input className={inp} value={d.author_name} onChange={(e) => upd('author_name', e.target.value)} /></Field>
        </div>
        <Field label="Body" hint="Use a line starting with ## for a subheading. Leave a blank line between paragraphs."><textarea className={`${inp} font-mono`} rows={16} value={d.content} onChange={(e) => upd('content', e.target.value)} /></Field>
        <Field label="Tags (comma separated)"><input className={inp} value={d.tags} onChange={(e) => upd('tags', e.target.value)} /></Field>
        <div className="flex gap-5 text-xs font-semibold text-slate-600">
          <label className="flex items-center gap-2"><input type="checkbox" checked={d.is_featured} onChange={(e) => upd('is_featured', e.target.checked)} /> Featured story</label>
          <label className="flex items-center gap-2"><input type="checkbox" checked={d.is_trending} onChange={(e) => upd('is_trending', e.target.checked)} /> Pin as trending</label>
        </div>
      </section>

      <section className={`${card} space-y-3`}>
        <h3 className="text-sm font-bold text-slate-800">Image</h3>
        <div>
          <p className="mb-1 text-xs font-semibold text-slate-500">How this story's card looks on the News page (the real card, 16:9 cover)</p>
          <div className="max-w-sm">
            <NewsCard preview a={{ ...a, headline: d.headline || 'Headline', excerpt: d.excerpt || null, competition: d.competition || null, featured_image_url: d.featured_image_url || null, featured_image_alt: d.featured_image_alt || null, image_focal_x: d.image_focal_x, image_focal_y: d.image_focal_y, published_at: a.published_at ?? new Date().toISOString() }} cat={cats.find((c) => c.id === d.category_id)} />
          </div>
        </div>
        {d.featured_image_url && (
          <div className="grid max-w-sm gap-2 sm:grid-cols-2">
            <label className="text-xs font-semibold text-slate-600">Focus left / right ({d.image_focal_x}%)<input type="range" min={0} max={100} value={d.image_focal_x} onChange={(e) => upd('image_focal_x', +e.target.value)} className="w-full" /></label>
            <label className="text-xs font-semibold text-slate-600">Focus up / down ({d.image_focal_y}%)<input type="range" min={0} max={100} value={d.image_focal_y} onChange={(e) => upd('image_focal_y', +e.target.value)} className="w-full" /></label>
            <p className="text-[11px] text-slate-500 sm:col-span-2">The focus point decides which part of the photo stays visible when a screen shows it in a different shape. The original upload is never changed.</p>
          </div>
        )}
        <Field label="Alt text (describe the picture)"><input className={inp} value={d.featured_image_alt} onChange={(e) => upd('featured_image_alt', e.target.value)} /></Field>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Caption (shown under the picture)"><input className={inp} maxLength={300} value={d.image_caption} onChange={(e) => upd('image_caption', e.target.value)} /></Field>
          <Field label="Photo credit / source"><input className={inp} maxLength={150} value={d.image_credit} onChange={(e) => upd('image_credit', e.target.value)} /></Field>
        </div>
        <button className={btnGhost} onClick={() => setStudio((s) => !s)}>{studio ? 'Close Image Studio' : d.featured_image_url ? 'Replace image' : 'Add image'}</button>
        {studio && <ImageStudio articleId={id} onSaved={(r) => { setD((x) => (x ? { ...x, featured_image_url: r.url, image_focal_x: 50, image_focal_y: 50 } : x)); setDirty(true); setStudio(false) }} />}
      </section>

      <section className={`${card} space-y-3`}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-slate-800">Media rights and attribution</h3>
          <span className={`rounded-full px-2.5 py-1 text-[10px] font-bold ${attribution === 'ok' ? 'bg-emerald-50 text-emerald-700' : attribution === 'none' ? 'bg-slate-100 text-slate-500' : 'bg-amber-50 text-amber-800'}`}>{attribution === 'ok' ? 'Attribution complete' : attribution === 'none' ? 'No media' : 'Attribution needs review'}</span>
        </div>
        <div className="grid gap-2 text-[11px] text-slate-500 sm:grid-cols-3">
          <span>Words: <b className="text-slate-700">{words}</b></span>
          <span>Sources: <b className="text-slate-700">{src.length}</b></span>
          <span>Credit: <b className={a.credit_status === 'verified' ? 'text-emerald-700' : 'text-amber-700'}>{a.credit_status === 'verified' ? 'verified' : a.credit_status === 'needs_review' ? 'needs review' : 'not set'}</b></span>
        </div>
        {mediaNotes.length > 0 && <Notice kind="warn">{mediaNotes.join(' ')}</Notice>}
        <Field label="Media rights" hint="Only you can decide this. Embedding a YouTube player is allowed by YouTube's terms. Nothing here downloads or re-hosts someone else's video."><select className={inp} value={d.media_rights} onChange={(e) => upd('media_rights', e.target.value as MediaRights)}>{(Object.keys(RIGHTS_LABEL) as MediaRights[]).map((k) => <option key={k} value={k}>{RIGHTS_LABEL[k]}</option>)}</select></Field>
        {isVideo && (
          <div className="space-y-3 border-t border-slate-100 pt-3">
            <p className="text-xs font-semibold text-slate-600">Video attribution (shown under the player)</p>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Original video title"><input className={inp} maxLength={300} value={d.video_title} onChange={(e) => upd('video_title', e.target.value)} /></Field>
              <Field label="Video source (creator or publisher)" hint="The channel or publisher that made it, such as SportyTV. Leave empty if unknown."><input className={inp} maxLength={150} value={d.video_creator} onChange={(e) => upd('video_creator', e.target.value)} /></Field>
              <Field label="Creator page link (optional)"><input className={inp} value={d.video_creator_url} onChange={(e) => upd('video_creator_url', e.target.value)} placeholder="https://" /></Field>
              <Field label="Original video link"><input className={inp} value={d.video_source_url} onChange={(e) => upd('video_source_url', e.target.value)} placeholder="https://" /></Field>
              <Field label="Hosted on"><select className={inp} value={d.video_platform} onChange={(e) => upd('video_platform', e.target.value)}><option value="">Not set</option><option value="youtube">YouTube</option><option value="sportytv">SportyTV site</option><option value="upload">Uploaded to OddsBora</option><option value="other">Other site</option></select></Field>
            </div>
            <Field label="Video caption (what the viewer is about to see)"><input className={inp} maxLength={300} value={d.video_caption} onChange={(e) => upd('video_caption', e.target.value)} /></Field>
          </div>
        )}
        <div className="border-t border-slate-100 pt-3">
          <Field label="Public correction note" hint="If a published fact was wrong, say what changed. It appears under the story with today's date and in the page data. Leave empty if nothing was corrected."><textarea className={inp} rows={2} maxLength={600} value={d.correction_note} onChange={(e) => upd('correction_note', e.target.value)} /></Field>
          {a.corrected_at && a.correction_note && <p className="mt-1 text-[11px] text-slate-400">Correction published {fmtDateTime(a.corrected_at)}</p>}
        </div>
      </section>

      <SeoPanel d={d} set={setSeo} articleId={id} savedSlug={a.slug} wasPublished={!!a.published_at} categoryName={cats.find((c) => c.id === d.category_id)?.name ?? ''}
        sourcesCount={src.length} sourceNames={src.map((x) => x.publisher || x.source_url)} workflow={a.workflow} mediaType={a.media_type} />

      <section className={`${card} space-y-2`}>
        <h3 className="text-sm font-bold text-slate-800">Sources</h3>
        {src.length === 0 && <Notice kind="warn">No sources. Match and general stories need at least one before they can be published.</Notice>}
        {src.map((s) => <div key={s.id} className="flex items-center justify-between gap-3 border-t border-slate-100 py-1.5 text-xs"><a className="truncate text-emerald-700 hover:underline" href={s.source_url} target="_blank" rel="noopener noreferrer">{s.publisher || s.source_url}</a><button className="text-red-600" onClick={() => removeSource(s.id)}>Remove</button></div>)}
        <div className="flex gap-2"><input className={inp} placeholder="https://… (a page you have checked)" value={newSrc} onChange={(e) => setNewSrc(e.target.value)} /><button className={btnGhost} disabled={!/^https?:\/\//i.test(newSrc.trim()) || busy} onClick={addSource}>Add</button></div>
      </section>

      {adm?.research && (adm.research.confirmed || adm.research.unconfirmed || adm.research.conflicts) && (
        <details className={card}><summary className="cursor-pointer text-sm font-bold text-slate-800">Evidence and verification ({adm.research.confidence ?? 'unknown'} confidence)</summary>
          <div className="mt-3 space-y-3 text-xs text-slate-600">
            <p>Written by <b>{adm.model ?? 'unknown'}</b>. {adm.research.independent_sources ?? 0} independent source group{(adm.research.independent_sources ?? 0) === 1 ? '' : 's'}. Copies of one report count once.{adm.research.providers?.discovery?.length ? ` Research by ${adm.research.providers.discovery.join(', ')}.` : ''}{adm.research.providers?.football?.length ? ` Football data by ${adm.research.providers.football.join(', ')}.` : ''}</p>
            {(adm.research.providers?.failed ?? []).length > 0 && <Notice kind="warn">Some providers failed and were skipped: {adm.research.providers!.failed!.map((f) => `${f.id} (${f.error})`).join('; ')}</Notice>}
            {adm.research.degraded && <Notice kind="warn">Automated source comparison did not run. Treat every fact as unconfirmed.</Notice>}
            {(adm.research.conflicts ?? []).length > 0 && <div><p className="font-bold text-red-700">Sources disagree</p>{adm.research.conflicts!.map((c, i) => <p key={i}>{c.topic}: {c.versions.map((v) => v.claim).join(' / ')}</p>)}</div>}
            <div><p className="font-bold text-emerald-700">Confirmed ({(adm.research.confirmed ?? []).length})</p>{(adm.research.confirmed ?? []).map((c, i) => <p key={i}>- {c.claim} <span className="text-slate-400">[{(c.refs ?? []).join(', ')}]</span></p>)}</div>
            <div><p className="font-bold text-amber-700">Reported, not confirmed ({(adm.research.unconfirmed ?? []).length})</p>{(adm.research.unconfirmed ?? []).map((c, i) => <p key={i}>- {c.claim} <span className="text-slate-400">[{(c.refs ?? []).join(', ')}]</span></p>)}</div>
            {(adm.research.outstanding ?? []).length > 0 && <div><p className="font-bold text-slate-700">Still to verify</p>{adm.research.outstanding!.map((o, i) => <p key={i}>- {o}</p>)}</div>}
            <div><p className="font-bold text-slate-700">Sources used</p>{(adm.research.sources ?? []).map((x) => <p key={x.ref}><span className="text-slate-400">[{x.ref}]</span> <a className="text-emerald-700 hover:underline" href={x.source_url} target="_blank" rel="noopener noreferrer">{x.publisher}</a> <span className="text-slate-400">{x.published_at ? x.published_at.slice(0, 10) : 'date unknown'} · via {x.provider}</span></p>)}</div>
          </div></details>
      )}

      {adm?.research?.notes && (
        <details className={card}><summary className="cursor-pointer text-sm font-bold text-slate-800">AI research notes</summary>
          <pre className="mt-2 whitespace-pre-wrap text-xs text-slate-600">{adm.research.notes}</pre></details>
      )}

      <section className={`${card} space-y-3`}>
        {live && <Field label="Reason for this edit (kept in revision history)"><input className={inp} value={reason} onChange={(e) => setReason(e.target.value)} /></Field>}
        {msg && <Notice kind={msg.k}>{msg.t}</Notice>}
        <div className="flex flex-wrap gap-2">
          <button className={btnPrimary} disabled={busy || !dirty} onClick={save}>Save{dirty ? '' : 'd'}</button>
          <button className={btnGhost} onClick={() => setPreview((p) => !p)}>{preview ? 'Hide preview' : 'Preview on phone'}</button>
          {!live && a.status !== 'ARCHIVED' && <>
            <button className={btnGhost} disabled={busy} onClick={() => act('approve', {}, 'Approved')}>Approve</button>
            <button className={btnPrimary} disabled={busy} onClick={() => act('publish', {}, 'Published')}>Publish now</button>
            <button className={btnDanger} disabled={busy} onClick={reject}>Reject</button>
          </>}
          {live && <button className={btnGhost} disabled={busy} onClick={() => act('unpublish', {}, 'Moved back to drafts')}>Unpublish</button>}
          {a.status !== 'ARCHIVED' ? <button className={btnGhost} disabled={busy} onClick={() => act('archive', {}, 'Archived')}>Archive</button> : <button className={btnGhost} disabled={busy} onClick={() => act('restore', {}, 'Restored to drafts')}>Restore</button>}
        </div>
        {!live && a.status !== 'ARCHIVED' && (
          <div className="flex flex-col gap-2 border-t border-slate-100 pt-3 sm:flex-row sm:items-end">
            <Field label="Schedule (Nairobi time)"><input type="datetime-local" className={inp} value={when} onChange={(e) => setWhen(e.target.value)} /></Field>
            <button className={btnGhost} disabled={busy || !when} onClick={() => act('schedule', { at: eatToIso(when) }, 'Scheduled')}>Schedule</button>
            {a.status === 'SCHEDULED' && <span className="text-xs text-slate-500">Live {fmtDateTime(a.scheduled_at)}</span>}
          </div>
        )}
      </section>

      {preview && (
        <section className="mx-auto w-[360px] max-w-full overflow-hidden rounded-[28px] border-[6px] border-slate-800 bg-white">
          <div className="max-h-[640px] overflow-y-auto p-4">
            <h1 className="border-l-4 border-emerald-500 pl-3 font-display text-2xl font-extrabold leading-tight text-navy-950">{d.headline || 'Headline'}</h1>
            {d.subtitle && <p className="mt-2 text-sm text-slate-600">{d.subtitle}</p>}
            {d.featured_image_url && <img src={d.featured_image_url} alt="" className="mt-3 w-full rounded-lg" />}
            <div className="mt-4 text-sm"><ArticleBody content={d.content} /></div>
          </div>
        </section>
      )}

      {revs.length > 0 && (
        <section className={`${card} space-y-2`}>
          <h3 className="text-sm font-bold text-slate-800">Revision history</h3>
          {revs.map((r) => (
            <div key={r.id} className="flex items-center justify-between gap-3 border-t border-slate-100 py-2 text-xs">
              <div className="min-w-0"><p className="truncate font-semibold text-slate-700">{r.headline_snapshot}</p><p className="text-slate-400">{fmtDateTime(r.created_at)}{r.revision_reason ? ` · ${r.revision_reason}` : ''}</p></div>
              <button className={btnGhost} onClick={() => { setD({ ...d, headline: r.headline_snapshot, content: r.content_snapshot, subtitle: r.subtitle_snapshot ?? '', excerpt: r.excerpt_snapshot ?? '' }); setDirty(true); setMsg({ k: 'warn', t: 'Old version loaded into the form. Review it and save to restore.' }); window.scrollTo(0, 0) }}>Load</button>
            </div>
          ))}
        </section>
      )}
    </div>
  )
}
