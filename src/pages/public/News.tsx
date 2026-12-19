import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Flame, Newspaper, Search, TrendingUp, Video } from 'lucide-react'
import { supabase } from '@/lib/supabase'
import { ARTICLE_COLS, type Article, articlePath, useCategories } from '@/lib/news'
import { SocialRow } from '@/components/SocialLinks'
import { CatPill, Meta, NewsCard, Thumb } from '@/components/news/NewsParts'

const PAGE = 12

export default function News() {
  const cats = useCategories()
  const catById = useMemo(() => new Map(cats.map((c) => [c.id, c])), [cats])
  const [items, setItems] = useState<Article[]>([])
  const [trending, setTrending] = useState<Article[]>([])
  const [popular, setPopular] = useState<Article[]>([])
  const [videos, setVideos] = useState<Article[]>([])
  const [loading, setLoading] = useState(true)
  const [more, setMore] = useState(false)
  const [cat, setCat] = useState<string>('all')
  const [comp, setComp] = useState<string>('all')
  const [q, setQ] = useState('')
  const [dq, setDq] = useState('')
  const [err, setErr] = useState<string | null>(null)

  useEffect(() => { const t = setTimeout(() => setDq(q.trim()), 300); return () => clearTimeout(t) }, [q])
  useEffect(() => { document.title = 'Sports News | OddsBora'; }, [])

  const query = useCallback((from: number) => {
    let r = supabase.from('news_articles').select(ARTICLE_COLS).order('published_at', { ascending: false }).range(from, from + PAGE - 1)
    if (cat !== 'all') r = r.eq('category_id', cat)
    if (comp !== 'all') r = r.eq('competition', comp)
    if (dq.length >= 2) { const s = dq.replace(/[%,()]/g, ' '); r = r.or(`headline.ilike.%${s}%,excerpt.ilike.%${s}%,competition.ilike.%${s}%`) }
    return r
  }, [cat, comp, dq])

  useEffect(() => {
    let on = true
    setLoading(true); setErr(null)
    query(0).then(({ data, error }) => {
      if (!on) return
      if (error) setErr('Could not load news right now.')
      const rows = (data as Article[]) ?? []
      setItems(rows); setMore(rows.length === PAGE); setLoading(false)
    })
    return () => { on = false }
  }, [query])

  useEffect(() => {
    supabase.rpc('news_trending', { p_limit: 5 }).then(({ data }) => setTrending((data as Article[]) ?? []))
    supabase.from('news_articles').select(ARTICLE_COLS).order('view_count', { ascending: false }).limit(5).then(({ data }) => setPopular((data as Article[]) ?? []))
    supabase.from('news_articles').select(ARTICLE_COLS).in('media_type', ['youtube', 'video']).order('published_at', { ascending: false }).limit(4).then(({ data }) => setVideos((data as Article[]) ?? []))
  }, [])

  async function loadMore() {
    const { data } = await query(items.length)
    const rows = (data as Article[]) ?? []
    setItems((p) => [...p, ...rows.filter((r) => !p.some((x) => x.id === r.id))]); setMore(rows.length === PAGE)
  }

  const filtering = cat !== 'all' || comp !== 'all' || dq.length >= 2
  const featured = !filtering ? (items.find((i) => i.is_featured) ?? items[0]) : undefined
  const rest = featured ? items.filter((i) => i.id !== featured.id) : items
  const competitions = useMemo(() => Array.from(new Set([...items, ...trending, ...popular].map((i) => i.competition).filter(Boolean) as string[])).sort(), [items, trending, popular])
  const activeCats = cats.filter((c) => c.is_active)

  const chip = (on: boolean) => `shrink-0 rounded-full px-4 py-2 text-xs font-bold transition ${on ? 'bg-navy-950 text-white' : 'bg-white text-navy-950 border border-black/10 hover:bg-black/5'}`

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 md:py-10">
      <header className="mb-6 border-b-4 border-double border-navy-950 pb-4">
        <div className="flex items-center justify-between gap-3 border-b border-black/10 pb-2 text-[11px] font-bold uppercase tracking-[0.18em] text-slate-500">
          <span className="text-emerald-700">The OddsBora Newsroom</span>
          <span>{new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</span>
        </div>
        <h1 className="mt-3 font-serif text-[34px] font-extrabold leading-[1.05] tracking-[-0.02em] text-navy-950 md:text-5xl">Sports news, checked before it is published</h1>
        <p className="mt-2 max-w-2xl font-serif text-[16px] leading-snug text-slate-600">Football, basketball, rugby and more. Every story lists its sources and is reviewed by our editors.</p>
        <SocialRow size={32} label="Follow" className="mt-3" />
      </header>

      <div className="relative mb-4">
        <Search size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search news, teams or competitions" aria-label="Search news"
          className="w-full rounded-full border border-black/10 bg-white py-3 pl-11 pr-4 text-sm text-navy-950 outline-none focus:border-signal-green focus:ring-2 focus:ring-signal-green/20" />
      </div>

      <div className="-mx-4 mb-3 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none]">
        <button className={chip(cat === 'all')} onClick={() => setCat('all')}>All</button>
        {activeCats.map((c) => <button key={c.id} className={chip(cat === c.id)} onClick={() => setCat(c.id)}>{c.name}</button>)}
      </div>
      {competitions.length > 0 && (
        <div className="-mx-4 mb-6 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none]">
          <button className={chip(comp === 'all')} onClick={() => setComp('all')}>All competitions</button>
          {competitions.map((c) => <button key={c} className={chip(comp === c)} onClick={() => setComp(c)}>{c}</button>)}
        </div>
      )}

      {err && <p className="rounded-xl bg-red-50 p-4 text-sm text-red-700">{err}</p>}

      {loading ? (
        <div className="grid gap-4 md:grid-cols-3">{[0, 1, 2].map((i) => <div key={i} className="h-64 animate-pulse rounded-2xl bg-black/5" />)}</div>
      ) : items.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-black/15 p-10 text-center">
          <Newspaper className="mx-auto text-slate-300" size={36} />
          <p className="mt-3 font-display text-lg font-bold text-navy-950">{filtering ? 'No stories match your filters' : 'No stories published yet'}</p>
          <p className="mt-1 text-sm text-slate-500">{filtering ? 'Try a different search or category.' : 'Check back soon. New stories appear here as soon as they are approved.'}</p>
          {filtering && <button onClick={() => { setCat('all'); setComp('all'); setQ('') }} className="mt-4 rounded-full bg-navy-950 px-5 py-2 text-xs font-bold text-white">Clear filters</button>}
        </div>
      ) : (
        <div className="grid gap-8 lg:grid-cols-[1fr_320px]">
          <div>
            {featured && (
              <Link to={articlePath(featured)} className="group relative mb-6 block overflow-hidden rounded-3xl bg-navy-950">
                <Thumb a={featured} eager className="aspect-[4/3] w-full sm:aspect-[16/9]" />
                <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/40 to-transparent" />
                <div className="absolute inset-x-0 bottom-0 p-5 md:p-8">
                  <CatPill name={catById.get(featured.category_id ?? '')?.name} dark />
                  <h2 className="mt-3 font-serif text-[28px] font-extrabold leading-[1.08] tracking-[-0.015em] text-white md:text-[44px]">{featured.headline}</h2>
                  {featured.excerpt && <p className="mt-2 line-clamp-2 max-w-2xl font-serif text-[16px] leading-snug text-white/85">{featured.excerpt}</p>}
                  <div className="mt-3"><Meta a={featured} dark /></div>
                </div>
              </Link>
            )}
            <div className="grid gap-4 sm:grid-cols-2">{rest.map((a) => <NewsCard key={a.id} a={a} cat={catById.get(a.category_id ?? '')} />)}</div>
            {more && <div className="mt-6 text-center"><button onClick={loadMore} className="rounded-full border border-black/15 bg-white px-6 py-2.5 text-sm font-bold text-navy-950 hover:bg-black/5">Load more</button></div>}
          </div>

          <aside className="space-y-8">
            {trending.length > 0 && <MiniList title="Trending" icon={<Flame size={16} className="text-orange-500" />} list={trending} />}
            {popular.length > 0 && <MiniList title="Most read" icon={<TrendingUp size={16} className="text-signal-green" />} list={popular} />}
          </aside>
        </div>
      )}

      {videos.length > 0 && !filtering && (
        <section className="mt-12">
          <h2 className="mb-4 flex items-center gap-2 font-display text-xl font-extrabold text-navy-950"><Video size={20} className="text-signal-green" /> Video highlights</h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{videos.map((a) => <NewsCard key={a.id} a={a} cat={catById.get(a.category_id ?? '')} />)}</div>
        </section>
      )}
      <p className="mt-12 text-center text-[11px] text-slate-400">18+ only. Sports content is for information, not a promise of any outcome. Play responsibly.</p>
    </div>
  )
}

function MiniList({ title, icon, list }: { title: string; icon: React.ReactNode; list: Article[] }) {
  return (
    <section>
      <h2 className="mb-3 flex items-center gap-2 border-t-2 border-navy-950 pt-2 font-serif text-xl font-extrabold text-navy-950">{icon}{title}</h2>
      <ol className="space-y-3">
        {list.map((a, i) => (
          <li key={a.id}><Link to={articlePath(a)} className="group flex gap-3">
            <span className="font-serif text-3xl font-extrabold text-slate-200">{i + 1}</span>
            <span className="min-w-0"><span className="line-clamp-3 font-serif text-[16px] font-bold leading-snug text-navy-950 group-hover:text-emerald-700">{a.headline}</span>
              <span className="mt-1 block"><Meta a={a} /></span></span>
          </Link></li>
        ))}
      </ol>
    </section>
  )
}
