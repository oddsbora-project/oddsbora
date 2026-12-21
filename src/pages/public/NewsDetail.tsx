import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, Clock, MessageCircle } from 'lucide-react'
import { supabase } from '@/lib/supabase'
import MediaFigure from '@/components/news/MediaFigure'
import { ARTICLE_COLS, type Article, type Source, articlePath, fmtDate, useCategories, viewerSession } from '@/lib/news'
import { ArticleBody, Comments, LikeButton, NewsCard, ShareBar, SourceList } from '@/components/news/NewsParts'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

function setMeta(sel: string, attr: string, key: string, value: string) {
  let el = document.head.querySelector<HTMLMetaElement>(sel)
  if (!el) { el = document.createElement('meta'); el.setAttribute(attr, key); document.head.appendChild(el) }
  el.setAttribute('content', value)
}

export default function NewsDetail() {
  const { slug = '' } = useParams()
  const cats = useCategories()
  const [a, setA] = useState<Article | null>(null)
  const [sources, setSources] = useState<Source[]>([])
  const [related, setRelated] = useState<Article[]>([])
  const [state, setState] = useState<'loading' | 'ok' | 'missing'>('loading')
  const counted = useRef<string | null>(null)

  useEffect(() => {
    let on = true
    setState('loading'); window.scrollTo(0, 0)
    const col = UUID.test(slug) ? 'id' : 'slug'
    supabase.from('news_articles').select(ARTICLE_COLS).eq(col, slug).maybeSingle().then(({ data }) => {
      if (!on) return
      if (!data) { setState('missing'); return }
      setA(data as Article); setState('ok')
    })
    return () => { on = false }
  }, [slug])

  useEffect(() => {
    if (!a) return
    supabase.from('news_sources').select('id, publisher, source_title, source_url, published_at').eq('article_id', a.id).order('created_at').then(({ data }) => setSources((data as Source[]) ?? []))
    if (a.category_id) supabase.from('news_articles').select(ARTICLE_COLS).eq('category_id', a.category_id).neq('id', a.id).order('published_at', { ascending: false }).limit(3).then(({ data }) => setRelated((data as Article[]) ?? []))
    if (counted.current !== a.id) {
      counted.current = a.id
      supabase.rpc('news_record_view', { p_article: a.id, p_session: viewerSession() }).then(() => undefined)
    }
  }, [a?.id]) // eslint-disable-line react-hooks/exhaustive-deps

  const cat = useMemo(() => cats.find((c) => c.id === a?.category_id), [cats, a?.category_id])

  // SEO: title, description, canonical, Open Graph, Twitter, JSON-LD
  useEffect(() => {
    if (!a) return
    const url = `${window.location.origin}${articlePath(a)}`
    const title = `${a.seo_title || a.headline} | OddsBora`
    const desc = a.seo_description || a.excerpt || ''
    const img = a.featured_image_url || `${window.location.origin}/og-image.png`
    const prev = document.title
    document.title = title
    setMeta('meta[name="description"]', 'name', 'description', desc)
    setMeta('meta[property="og:title"]', 'property', 'og:title', a.og_title || a.seo_title || a.headline)
    setMeta('meta[property="og:description"]', 'property', 'og:description', a.og_description || desc)
    setMeta('meta[property="og:image"]', 'property', 'og:image', a.og_image_url || img)
    setMeta('meta[name="robots"]', 'name', 'robots', a.noindex ? 'noindex,follow' : 'index,follow,max-image-preview:large')
    setMeta('meta[property="og:url"]', 'property', 'og:url', url)
    setMeta('meta[property="og:type"]', 'property', 'og:type', 'article')
    setMeta('meta[name="twitter:card"]', 'name', 'twitter:card', 'summary_large_image')
    let link = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]')
    if (!link) { link = document.createElement('link'); link.rel = 'canonical'; document.head.appendChild(link) }
    link.href = url
    document.head.querySelectorAll('script[data-ssr]').forEach((n) => n.remove())
    const ld = document.createElement('script')
    ld.type = 'application/ld+json'; ld.id = 'news-jsonld'
    ld.text = JSON.stringify({
      '@context': 'https://schema.org', '@type': 'NewsArticle', headline: a.headline, description: desc, image: [img],
      datePublished: a.published_at, dateModified: a.last_material_update_at || a.published_at,
      author: { '@type': 'Organization', name: a.author_name || 'OddsBora Editorial' },
      publisher: { '@type': 'Organization', name: 'OddsBora', logo: { '@type': 'ImageObject', url: `${window.location.origin}/oddsbora-logo.png` } },
      mainEntityOfPage: url,
      ...(a.tags?.length ? { keywords: [a.seo_keyword, ...a.tags].filter(Boolean).join(', ') } : a.seo_keyword ? { keywords: a.seo_keyword } : {}),
      ...(cat?.name ? { articleSection: cat.name } : {}),
      ...(a.correction_note ? { correction: a.correction_note } : {}),
      ...(a.media_type === 'youtube' && a.youtube_video_id ? { video: { '@type': 'VideoObject', name: a.video_title || a.headline, description: a.video_caption || desc, thumbnailUrl: [img], uploadDate: a.video_published_at || a.published_at, embedUrl: `https://www.youtube.com/embed/${a.youtube_video_id}`, ...(a.video_source_url ? { url: a.video_source_url } : {}), ...(a.video_creator ? { author: { '@type': 'Organization', name: a.video_creator, ...(a.video_creator_url ? { url: a.video_creator_url } : {}) } } : {}) } } : {}),
    })
    document.head.appendChild(ld)
    return () => { document.title = prev; ld.remove() }
  }, [a, cat?.name])

  if (state === 'loading') return <div className="mx-auto max-w-3xl px-4 py-10"><div className="h-8 w-2/3 animate-pulse rounded bg-black/5" /><div className="mt-6 aspect-video animate-pulse rounded-2xl bg-black/5" /></div>
  if (state === 'missing' || !a) return (
    <div className="mx-auto max-w-xl px-4 py-20 text-center">
      <h1 className="font-display text-2xl font-extrabold text-navy-950">Story not found</h1>
      <p className="mt-2 text-sm text-slate-500">It may have been moved or is no longer available.</p>
      <Link to="/news" className="mt-5 inline-block rounded-full bg-navy-950 px-5 py-2.5 text-sm font-bold text-white">Back to news</Link>
    </div>
  )

  const updated = a.last_material_update_at && a.published_at && new Date(a.last_material_update_at) > new Date(a.published_at)
  return (
    <article className="mx-auto max-w-3xl px-4 py-6 md:py-10">
      {a.status !== 'PUBLISHED' && <p className="mb-4 rounded-xl bg-amber-50 px-4 py-3 text-xs font-semibold text-amber-800">Admin preview. This story is {a.status.toLowerCase().replace(/_/g, ' ')} and is not visible to readers.</p>}
      <Link to="/news" className="mb-4 inline-flex items-center gap-1.5 text-xs font-bold text-slate-500 hover:text-navy-950"><ArrowLeft size={14} /> All news</Link>
      <div className="h-1 w-14 bg-signal-green" />
      <p className="mt-3 text-[11px] font-extrabold uppercase tracking-[0.18em] text-emerald-700">{cat?.name}{a.competition ? <span className="text-slate-400"> &nbsp;/&nbsp; {a.competition}</span> : null}</p>
      <h1 className="mt-2 font-serif text-[32px] font-extrabold leading-[1.08] tracking-[-0.02em] text-navy-950 md:text-[52px] md:leading-[1.05]">{a.headline || 'Untitled draft'}</h1>
      {a.subtitle && <p className="mt-4 font-serif text-[19px] leading-[1.4] text-slate-600 md:text-[23px]">{a.subtitle}</p>}

      <div className="mt-6 flex flex-wrap items-center gap-x-4 gap-y-1 border-y-2 border-navy-950 py-3 text-[12px] text-slate-500">
        <span className="font-extrabold uppercase tracking-wider text-navy-950">By {a.author_name || 'OddsBora Sports Desk'}</span>
        {a.published_at && <span>{fmtDate(a.published_at)}</span>}
        {updated && <span>Updated {fmtDate(a.last_material_update_at)}</span>}
        <span className="flex items-center gap-1"><Clock size={12} />{a.reading_time} min read</span>
        <a href="#comments" className="flex items-center gap-1 hover:text-navy-950"><MessageCircle size={12} />{a.comment_count}</a>
      </div>

      <div className="mt-6">
        <MediaFigure a={a} />
      </div>

      <div className="mt-8"><ArticleBody content={a.content} /></div>
      {a.correction_note && (
        <aside className="mx-auto mt-6 max-w-[68ch] rounded-lg border-l-4 border-amber-500 bg-amber-50 px-4 py-3 text-[13px] leading-relaxed text-amber-900">
          <p className="text-[11px] font-extrabold uppercase tracking-wider">Correction{a.corrected_at ? ` · ${fmtDate(a.corrected_at)}` : ''}</p>
          <p className="mt-1">{a.correction_note}</p>
        </aside>
      )}
      <SourceList sources={sources} />

      {a.tags?.length > 0 && <div className="mx-auto mt-6 flex max-w-[68ch] flex-wrap gap-2">{a.tags.map((t) => <span key={t} className="rounded-full bg-black/5 px-3 py-1 text-[11px] font-semibold text-slate-600">#{t}</span>)}</div>}

      <div className="mx-auto mt-8 flex max-w-[68ch] flex-col gap-4 border-t border-black/10 pt-6">
        <LikeButton article={a} />
        <ShareBar title={a.headline} path={articlePath(a)} />
      </div>

      <Comments articleId={a.id} />

      {related.length > 0 && (
        <section className="mt-14">
          <h2 className="mb-4 border-t-2 border-navy-950 pt-3 font-serif text-2xl font-extrabold text-navy-950">More from the newsroom</h2>
          <div className="grid gap-4 sm:grid-cols-3">{related.map((r) => <NewsCard key={r.id} a={r} cat={cat} />)}</div>
        </section>
      )}
      <p className="mt-10 text-center text-[11px] text-slate-400">Written with AI assistance and reviewed by OddsBora editors. 18+ only. Play responsibly.</p>
    </article>
  )
}
