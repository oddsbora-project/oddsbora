import { useCallback, useEffect, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Clock, Eye, Heart, MessageCircle, Play, Share2, Link2, Flag, Send, Trash2, Pencil } from 'lucide-react'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/lib/auth-context'
import { type Article, type Category, articlePath, cardImage, compact, fmtDate, parseContent, shareLinks, timeAgo } from '@/lib/news'

/** OddsBora's own default cover, used when a story has no verified image. Same 16:9 box as a real photo, never an empty dark panel. */
function DefaultCover({ label }: { label?: string }) {
  return (
    <svg viewBox="0 0 1280 720" preserveAspectRatio="xMidYMid slice" role="img" aria-label="OddsBora" className="absolute inset-0 h-full w-full">
      <defs>
        <linearGradient id="ob-bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#0b1220" /><stop offset="0.6" stopColor="#0f1d33" /><stop offset="1" stopColor="#0c3b2e" /></linearGradient>
        <radialGradient id="ob-glow" cx="0.82" cy="0.18" r="0.6"><stop offset="0" stopColor="#22c55e" stopOpacity="0.28" /><stop offset="1" stopColor="#22c55e" stopOpacity="0" /></radialGradient>
      </defs>
      <rect width="1280" height="720" fill="url(#ob-bg)" /><rect width="1280" height="720" fill="url(#ob-glow)" />
      <g fill="none" stroke="#ffffff" strokeOpacity="0.07" strokeWidth="3"><rect x="90" y="70" width="1100" height="580" rx="6" /><line x1="640" y1="70" x2="640" y2="650" /><circle cx="640" cy="360" r="110" /><rect x="90" y="215" width="170" height="290" /><rect x="1020" y="215" width="170" height="290" /></g>
      <g transform="translate(640 330)" textAnchor="middle">
        <rect x="-44" y="-96" width="88" height="88" rx="22" fill="#22c55e" fillOpacity="0.16" stroke="#22c55e" strokeOpacity="0.5" strokeWidth="3" />
        <path d="M-26 -52 H-12 L-4 -76 L8 -30 L16 -52 H26" fill="none" stroke="#22c55e" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
        <text y="62" fontFamily="'Plus Jakarta Sans', system-ui, sans-serif" fontWeight="800" fontSize="64" fill="#ffffff">Odds <tspan fill="#22c55e">Bora</tspan></text>
        <text y="108" fontFamily="'Plus Jakarta Sans', system-ui, sans-serif" fontWeight="600" fontSize="22" letterSpacing="6" fill="#67e8f9" fillOpacity="0.85">{(label || 'AI SPORTS INTELLIGENCE').toUpperCase()}</text>
      </g>
    </svg>
  )
}

export function Thumb({ a, className = '', eager = false, label, sizes }: { a: Pick<Article, 'featured_image_url' | 'featured_image_alt' | 'headline' | 'media_type'> & { image_focal_x?: number; image_focal_y?: number }; className?: string; eager?: boolean; label?: string; sizes?: string }) {
  const [bad, setBad] = useState(false)
  const src = cardImage(a.featured_image_url)
  const m = a.featured_image_url?.match(/^(.*)-1600\.jpg(\?.*)?$/)
  const srcSet = m ? [400, 800, 1600].map((w) => `${m[1]}-${w}.jpg${m[2] ?? ''} ${w}w`).join(', ') : undefined
  const video = a.media_type === 'youtube' || a.media_type === 'video'
  if (!src || bad) {
    return (
      <div className={`relative overflow-hidden bg-navy-950 ${className}`}>
        <DefaultCover label={label} />
        {video && <PlayBadge />}
      </div>
    )
  }
  return (
    <div className={`relative overflow-hidden bg-slate-100 ${className}`}>
      <img src={src} srcSet={srcSet} sizes={srcSet ? sizes ?? '(min-width: 1024px) 400px, (min-width: 640px) 50vw, 100vw' : undefined} alt={a.featured_image_alt || a.headline} loading={eager ? 'eager' : 'lazy'} decoding="async" onError={() => setBad(true)}
        style={{ objectPosition: `${a.image_focal_x ?? 50}% ${a.image_focal_y ?? 50}%` }} className="h-full w-full object-cover" />
      {video && <PlayBadge />}
    </div>
  )
}
const PlayBadge = () => <span className="absolute inset-0 flex items-center justify-center"><span className="flex h-11 w-11 items-center justify-center rounded-full bg-black/55 text-white backdrop-blur"><Play size={18} fill="currentColor" /></span></span>

export const CatPill = ({ name, dark = false }: { name?: string; dark?: boolean }) => name ? (
  <span className={`inline-block rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider ${dark ? 'bg-signal-green text-navy-950' : 'bg-signal-green/10 text-emerald-700'}`}>{name}</span>
) : null

export function Meta({ a, dark = false }: { a: Article; dark?: boolean }) {
  const c = dark ? 'text-white/70' : 'text-slate-400'
  return (
    <div className={`flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] ${c}`}>
      <span>{timeAgo(a.published_at)}</span>
      <span className="flex items-center gap-1"><Clock size={11} />{a.reading_time} min</span>
      <span className="flex items-center gap-1"><Eye size={11} />{compact(a.view_count)}</span>
      <span className="flex items-center gap-1"><Heart size={11} />{compact(a.like_count)}</span>
    </div>
  )
}

/** The one news card used everywhere: cover image on top, text underneath, nothing laid over the photo.
 *  `featured` only makes the type larger. `preview` renders the identical card without a link, for the admin preview. */
export function NewsCard({ a, cat, featured = false, eager = false, preview = false }: { a: Article; cat?: Category; featured?: boolean; eager?: boolean; preview?: boolean }) {
  const body = (
    <>
      <Thumb a={a} eager={eager} label={cat?.name} sizes={featured ? '(min-width: 1024px) 768px, 100vw' : undefined} className="aspect-[16/9] w-full" />
      <div className={featured ? 'p-5 md:p-6' : 'p-4'}>
        <div className="flex items-center gap-2"><CatPill name={cat?.name} />{a.competition && <span className="truncate text-[11px] font-medium text-slate-400">{a.competition}</span>}</div>
        <h3 className={`mt-2 font-serif font-bold tracking-[-0.005em] text-navy-950 group-hover:text-emerald-700 ${featured ? 'line-clamp-4 text-[26px] leading-[1.12] md:text-[34px]' : 'line-clamp-3 text-[19px] leading-[1.22]'}`}>{a.headline}</h3>
        {a.excerpt && <p className={`mt-1.5 font-serif leading-snug text-slate-500 ${featured ? 'line-clamp-3 text-[17px]' : 'line-clamp-2 text-[15px]'}`}>{a.excerpt}</p>}
        <div className="mt-3"><Meta a={a} /></div>
      </div>
    </>
  )
  const cls = 'group block overflow-hidden rounded-2xl border border-black/10 bg-white shadow-sm transition hover:-translate-y-0.5 hover:shadow-md'
  return preview ? <div className={cls}>{body}</div> : <Link to={articlePath(a)} className={cls}>{body}</Link>
}

/** Turns [anchor](/internal-path) into a router link. Only paths on this site (start with a single /) are linked. */
export function renderInline(text: string) {
  const out: ReactNode[] = []
  const re = /\[([^\]]{1,120})\]\((\/(?!\/)[^)\s]*)\)/g
  let last = 0, m: RegExpExecArray | null, i = 0
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(text.slice(last, m.index))
    out.push(<Link key={i++} to={m[2]} className="font-semibold text-emerald-700 underline decoration-emerald-300 underline-offset-2 hover:text-emerald-800">{m[1]}</Link>)
    last = m.index + m[0].length
  }
  if (last < text.length) out.push(text.slice(last))
  return out
}

export function ArticleBody({ content }: { content: string }) {
  const blocks = parseContent(content)
  const firstP = blocks.findIndex((b) => b.type === 'p')
  return (
    <div className="mx-auto max-w-[68ch] font-serif">
      {blocks.map((b, i) => {
        if (b.type === 'h') return <h2 key={i} className="mb-3 mt-10 border-t-2 border-navy-950 pt-3 font-serif text-[22px] font-extrabold leading-tight tracking-[-0.01em] text-navy-950 md:text-[26px]">{b.text}</h2>
        if (b.type === 'q') return <blockquote key={i} className="my-8 border-l-4 border-signal-green pl-5 font-serif text-[22px] font-semibold italic leading-snug text-navy-950 md:text-[26px]">{b.text}</blockquote>
        if (b.type === 'ul') return (
          <ul key={i} className="my-6 space-y-2 rounded-xl border border-black/10 bg-slate-50 p-5 font-display text-[15px] leading-relaxed text-slate-700">
            {b.items.map((t, j) => <li key={j} className="flex gap-2.5"><span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-signal-green" />{t}</li>)}
          </ul>
        )
        return <p key={i} className={`mb-5 text-[18px] leading-[1.72] text-slate-800 md:text-[20px] md:leading-[1.7] ${i === firstP ? 'first-letter:float-left first-letter:mr-3 first-letter:mt-1 first-letter:font-serif first-letter:text-[4.2rem] first-letter:font-extrabold first-letter:leading-[0.8] first-letter:text-navy-950' : ''}`}>{b.text}</p>
      })}
    </div>
  )
}

export function ShareBar({ title, path }: { title: string; path: string }) {
  const [copied, setCopied] = useState(false)
  const url = typeof window !== 'undefined' ? window.location.origin + path : path
  const l = shareLinks(url, title)
  const native = typeof navigator !== 'undefined' && 'share' in navigator
  const pill = 'inline-flex items-center gap-1.5 rounded-full border border-black/10 bg-white px-3.5 py-2 text-xs font-semibold text-navy-950 transition hover:bg-black/5'
  async function copy() { try { await navigator.clipboard.writeText(url); setCopied(true); setTimeout(() => setCopied(false), 1800) } catch { /* clipboard blocked */ } }
  return (
    <div className="flex flex-wrap items-center gap-2">
      {native && <button onClick={() => navigator.share({ title, url }).catch(() => undefined)} className={pill}><Share2 size={13} /> Share</button>}
      <a href={l.whatsapp} target="_blank" rel="noopener noreferrer" className={pill}>WhatsApp</a>
      <a href={l.facebook} target="_blank" rel="noopener noreferrer" className={pill}>Facebook</a>
      <a href={l.x} target="_blank" rel="noopener noreferrer" className={pill}>X</a>
      <a href={l.telegram} target="_blank" rel="noopener noreferrer" className={pill}>Telegram</a>
      <button onClick={copy} className={pill}><Link2 size={13} /> {copied ? 'Copied' : 'Copy link'}</button>
    </div>
  )
}

export function LikeButton({ article, onCount }: { article: Pick<Article, 'id' | 'like_count'>; onCount?: (n: number) => void }) {
  const { user } = useAuth()
  const [liked, setLiked] = useState(false)
  const [count, setCount] = useState(article.like_count)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<string | null>(null)
  useEffect(() => { setCount(article.like_count) }, [article.like_count])
  useEffect(() => {
    if (!user) { setLiked(false); return }
    supabase.from('news_reactions').select('article_id').eq('article_id', article.id).eq('user_id', user.id).maybeSingle().then(({ data }) => setLiked(!!data))
  }, [user, article.id])
  async function toggle() {
    if (!user) { setMsg('Sign in to like articles'); return }
    setBusy(true); setMsg(null)
    const was = liked, prev = count
    setLiked(!was); setCount(prev + (was ? -1 : 1)) // optimistic; the server count replaces it
    const { data, error } = await supabase.rpc('news_toggle_like', { p_article: article.id })
    if (error) { setLiked(was); setCount(prev); setMsg(error.message) }
    else { const r = data as { liked: boolean; count: number }; setLiked(r.liked); setCount(r.count); onCount?.(r.count) }
    setBusy(false)
  }
  return (
    <div>
      <button disabled={busy} onClick={toggle} aria-pressed={liked} className={`inline-flex items-center gap-2 rounded-full border px-4 py-2 text-sm font-bold transition active:scale-95 ${liked ? 'border-signal-green bg-signal-green/10 text-emerald-700' : 'border-black/10 bg-white text-navy-950 hover:bg-black/5'}`}>
        <Heart size={16} className={liked ? 'fill-signal-green text-signal-green' : ''} /> {count}
      </button>
      {msg && <p className="mt-1 text-xs text-slate-500">{msg}{!user && <> · <Link to="/login" className="font-semibold text-emerald-700">Sign in</Link></>}</p>}
    </div>
  )
}

interface Cm { id: string; parent_id: string | null; user_id: string; display_name: string; avatar_url: string | null; content: string; created_at: string; edited: boolean; mine: boolean; is_staff: boolean }

function Avatar({ c }: { c: Cm }) {
  return c.avatar_url
    ? <img src={c.avatar_url} alt="" className="h-8 w-8 shrink-0 rounded-full object-cover" />
    : <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-navy-950 text-xs font-bold text-signal-green">{c.display_name.slice(0, 1).toUpperCase()}</span>
}

export function Comments({ articleId, onCount }: { articleId: string; onCount?: () => void }) {
  const { user } = useAuth()
  const [rows, setRows] = useState<Cm[]>([])
  const [more, setMore] = useState(false)
  const [text, setText] = useState('')
  const [reply, setReply] = useState<string | null>(null)
  const [edit, setEdit] = useState<{ id: string; text: string } | null>(null)
  const [msg, setMsg] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const PAGE = 12

  const load = useCallback(async (before?: string) => {
    const { data } = await supabase.rpc('news_comments_list', { p_article: articleId, p_limit: PAGE, p_before: before ?? null })
    const got = (data as Cm[]) ?? []
    setRows((prev) => before ? [...prev, ...got.filter((g) => !prev.some((p) => p.id === g.id))] : got)
    setMore(got.filter((g) => !g.parent_id).length >= PAGE)
  }, [articleId])
  useEffect(() => { load() }, [load])

  const tops = rows.filter((r) => !r.parent_id).sort((a, b) => +new Date(b.created_at) - +new Date(a.created_at))
  async function send(parent: string | null) {
    setBusy(true); setMsg(null)
    const { error } = await supabase.rpc('news_add_comment', { p_article: articleId, p_content: text, p_parent: parent })
    setBusy(false)
    if (error) { setMsg(error.message); return }
    setText(''); setReply(null); await load(); onCount?.()
  }
  async function saveEdit() {
    if (!edit) return
    const { error } = await supabase.rpc('news_edit_comment', { p_id: edit.id, p_content: edit.text })
    if (error) { setMsg(error.message); return }
    setEdit(null); load()
  }
  async function del(id: string) {
    if (!window.confirm('Delete your comment?')) return
    const { error } = await supabase.rpc('news_delete_comment', { p_id: id })
    if (error) setMsg(error.message); else { await load(); onCount?.() }
  }
  async function report(id: string) {
    const { error } = await supabase.rpc('news_report_comment', { p_id: id, p_reason: 'reported by reader' })
    setMsg(error ? error.message : 'Thanks. A moderator will take a look.')
  }

  const Item = ({ c, child = false }: { c: Cm; child?: boolean }) => (
    <li className={`flex gap-3 ${child ? 'mt-3' : ''}`}>
      <Avatar c={c} />
      <div className="min-w-0 flex-1">
        <p className="text-sm font-bold text-navy-950">{c.display_name}{c.is_staff && <span className="ml-1.5 rounded bg-signal-green/15 px-1.5 py-0.5 align-middle text-[9px] font-bold uppercase text-emerald-700">OddsBora</span>} <span className="ml-1 text-xs font-normal text-slate-400">{timeAgo(c.created_at)}{c.edited ? ' · edited' : ''}</span></p>
        {edit?.id === c.id ? (
          <div className="mt-1">
            <textarea value={edit.text} onChange={(e) => setEdit({ id: c.id, text: e.target.value })} rows={2} maxLength={1000} className="w-full rounded-xl border border-black/10 p-2 text-sm" />
            <div className="mt-1 flex gap-2 text-xs"><button onClick={saveEdit} className="font-bold text-emerald-700">Save</button><button onClick={() => setEdit(null)} className="text-slate-500">Cancel</button></div>
          </div>
        ) : <p className="mt-0.5 whitespace-pre-wrap break-words text-sm text-slate-700">{c.content}</p>}
        <div className="mt-1 flex flex-wrap gap-3 text-[11px] font-semibold text-slate-400">
          {!child && user && <button onClick={() => { setReply(reply === c.id ? null : c.id); setText('') }} className="hover:text-navy-950">Reply</button>}
          {c.mine && Date.now() - +new Date(c.created_at) < 30 * 60_000 && <button onClick={() => setEdit({ id: c.id, text: c.content })} className="flex items-center gap-1 hover:text-navy-950"><Pencil size={10} />Edit</button>}
          {c.mine && <button onClick={() => del(c.id)} className="flex items-center gap-1 hover:text-red-600"><Trash2 size={10} />Delete</button>}
          {!c.mine && user && <button onClick={() => report(c.id)} className="flex items-center gap-1 hover:text-red-600"><Flag size={10} />Report</button>}
        </div>
        {reply === c.id && <Form parent={c.id} />}
        {!child && rows.filter((r) => r.parent_id === c.id).sort((a, b) => +new Date(a.created_at) - +new Date(b.created_at)).map((r) => <ul key={r.id}><Item c={r} child /></ul>)}
      </div>
    </li>
  )
  const Form = ({ parent }: { parent: string | null }) => (
    <div className="mt-2">
      <textarea value={text} onChange={(e) => setText(e.target.value)} rows={parent ? 2 : 3} maxLength={1000} placeholder={parent ? 'Write a reply…' : 'Join the conversation. Keep it respectful.'}
        className="w-full rounded-xl border border-black/10 bg-white p-3 text-sm text-navy-950 outline-none focus:border-signal-green focus:ring-2 focus:ring-signal-green/20" />
      <div className="mt-1.5 flex items-center justify-between"><span className="text-[11px] text-slate-400">{text.length}/1000</span>
        <button disabled={busy || text.trim().length < 2} onClick={() => send(parent)} className="inline-flex items-center gap-1.5 rounded-full bg-navy-950 px-4 py-2 text-xs font-bold text-white disabled:opacity-40"><Send size={12} /> {parent ? 'Reply' : 'Post comment'}</button></div>
    </div>
  )

  return (
    <section id="comments" className="mx-auto mt-10 max-w-[68ch]">
      <h2 className="flex items-center gap-2 font-display text-xl font-extrabold text-navy-950"><MessageCircle size={20} className="text-signal-green" /> Comments</h2>
      {user ? <Form parent={null} /> : <p className="mt-3 rounded-xl bg-black/[0.03] p-4 text-sm text-slate-600"><Link to="/login" className="font-bold text-emerald-700">Sign in</Link> to join the conversation.</p>}
      {msg && <p className="mt-2 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800">{msg}</p>}
      <ul className="mt-5 space-y-5">{tops.map((c) => <Item key={c.id} c={c} />)}</ul>
      {tops.length === 0 && <p className="mt-4 text-sm text-slate-400">No comments yet. Be the first.</p>}
      {more && <button onClick={() => load(tops[tops.length - 1]?.created_at)} className="mt-5 rounded-full border border-black/10 px-4 py-2 text-xs font-bold text-navy-950">Load more comments</button>}
    </section>
  )
}

export function SourceList({ sources }: { sources: { id: string; publisher: string | null; source_title: string | null; source_url: string; published_at: string | null }[] }) {
  if (!sources.length) return null
  return (
    <section className="mx-auto mt-10 max-w-[68ch] rounded-2xl border border-black/10 bg-black/[0.02] p-5">
      <h2 className="font-display text-sm font-extrabold uppercase tracking-wider text-navy-950">Sources</h2>
      <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm text-slate-600">
        {sources.map((s) => (
          <li key={s.id}><a href={s.source_url} target="_blank" rel="noopener noreferrer nofollow" className="font-semibold text-emerald-700 hover:underline">{s.publisher || new URL(s.source_url).hostname}</a>
            {s.source_title && s.source_title !== s.publisher ? <span className="text-slate-500"> · {s.source_title}</span> : null}
            {s.published_at ? <span className="text-slate-400"> · {fmtDate(s.published_at)}</span> : null}</li>
        ))}
      </ol>
    </section>
  )
}
