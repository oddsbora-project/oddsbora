import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { Notice, Stat, card, inp } from './ui'

interface Top { id: string; headline: string; n: number }
interface An { published: number; views: number; unique_readers: number; likes: number; comments: number; top_read: Top[]; top_liked: Top[]; top_commented: Top[]; by_category: { category: string; articles: number; views: number }[]; daily: { day: string; views: number; likes: number; comments: number; published: number }[] }
const ymd = (d: Date) => new Date(d.getTime() + 3 * 3600_000).toISOString().slice(0, 10)

export default function NewsAnalytics() {
  const [to, setTo] = useState(ymd(new Date()))
  const [from, setFrom] = useState(ymd(new Date(Date.now() - 29 * 86400_000)))
  const [d, setD] = useState<An | null>(null)
  const [err, setErr] = useState<string | null>(null)
  useEffect(() => {
    if (from > to) return
    supabase.rpc('admin_news_analytics', { p_from: from, p_to: to }).then(({ data, error }) => { if (error) setErr(error.message); else { setErr(null); setD(data as An) } })
  }, [from, to])
  const List = ({ t, rows }: { t: string; rows: Top[] }) => <section className={card}><h3 className="mb-2 text-sm font-bold text-slate-800">{t}</h3>{rows.length ? rows.map((r) => <p key={r.id} className="flex justify-between gap-3 border-t border-slate-100 py-1.5 text-sm"><span className="truncate">{r.headline}</span><b className="text-slate-500">{r.n}</b></p>) : <p className="text-xs text-slate-400">No data in this range.</p>}</section>
  const max = Math.max(1, ...(d?.daily.map((x) => x.views) ?? [1]))
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-3"><label className="text-xs font-semibold text-slate-600">From<input type="date" className={inp} value={from} onChange={(e) => setFrom(e.target.value)} /></label><label className="text-xs font-semibold text-slate-600">To<input type="date" className={inp} value={to} onChange={(e) => setTo(e.target.value)} /></label></div>
      {from > to && <Notice kind="warn">Start date must be before the end date.</Notice>}
      {err && <Notice kind="error">{err}</Notice>}
      {d && <>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-5"><Stat label="Published" value={d.published} /><Stat label="Views" value={d.views} /><Stat label="Unique readers (est.)" value={d.unique_readers} /><Stat label="Likes" value={d.likes} /><Stat label="Comments" value={d.comments} /></div>
        <section className={card}><h3 className="mb-3 text-sm font-bold text-slate-800">Views per day</h3>
          <div className="flex h-28 items-end gap-0.5">{d.daily.map((x) => <div key={x.day} title={`${x.day}: ${x.views} views`} className="flex-1 rounded-t bg-emerald-500" style={{ height: `${Math.max(2, (x.views / max) * 100)}%` }} />)}</div></section>
        <div className="grid gap-4 md:grid-cols-3"><List t="Most read" rows={d.top_read} /><List t="Most liked" rows={d.top_liked} /><List t="Most commented" rows={d.top_commented} /></div>
        <section className={card}><h3 className="mb-2 text-sm font-bold text-slate-800">By sport</h3>{d.by_category.map((c) => <p key={c.category} className="flex justify-between border-t border-slate-100 py-1.5 text-sm"><span>{c.category}</span><span className="text-slate-500">{c.articles} stories · {c.views} views</span></p>)}</section>
        <p className="text-[11px] text-slate-400">Views are counted once per reader every 30 minutes. Unique readers is an estimate based on signed-in users and anonymous browser sessions.</p>
      </>}
    </div>
  )
}
