import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { fmtDateTime } from '@/lib/news'
import { Notice, btnDanger, card } from './ui'
import ImageStudio from './ImageStudio'

interface M { id: string; media_type: string; processed_url: string | null; thumbnail_url: string | null; creator: string | null; permission_status: string; attribution: string | null; watermark_applied: boolean; created_at: string; article_id: string | null }

export default function MediaLibrary() {
  const [rows, setRows] = useState<M[]>([])
  const [msg, setMsg] = useState<string | null>(null)
  const load = () => supabase.from('news_media').select('id, media_type, processed_url, thumbnail_url, creator, permission_status, attribution, watermark_applied, created_at, article_id').order('created_at', { ascending: false }).limit(100).then(({ data, error }) => { if (error) setMsg(error.message); setRows((data as M[]) ?? []) })
  useEffect(() => { load() }, [])
  async function del(m: M) {
    if (!window.confirm('Delete this media record? Published stories that use the image URL are not changed.')) return
    const { error } = await supabase.from('news_media').delete().eq('id', m.id)
    if (error) setMsg(error.message); else load()
  }
  return (
    <div className="space-y-4">
      <details className={card}><summary className="cursor-pointer text-sm font-bold text-slate-800">Add an image</summary><div className="mt-3"><ImageStudio articleId={null} onSaved={() => load()} /></div></details>
      {msg && <Notice kind="error">{msg}</Notice>}
      {rows.length === 0 ? <div className={card}><p className="text-sm text-slate-500">No media yet. Originals are stored privately. Only processed copies are public.</p></div> : (
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {rows.map((m) => (
            <div key={m.id} className={`${card} space-y-1 !p-2`}>
              {m.thumbnail_url && <img src={m.thumbnail_url} alt="" className="aspect-video w-full rounded object-cover" />}
              <p className="truncate text-[11px] font-semibold text-slate-700">{m.creator || 'No creator listed'}</p>
              <p className="text-[10px] text-slate-400">{m.permission_status.replace(/_/g, ' ')}{m.watermark_applied ? ' · watermarked' : ''} · {fmtDateTime(m.created_at)}</p>
              <div className="flex gap-2 pt-1">{m.processed_url && <button className="text-[11px] font-bold text-emerald-700" onClick={() => navigator.clipboard?.writeText(m.processed_url!)}>Copy link</button>}<button className={`${btnDanger} !px-2 !py-0.5 text-[11px]`} onClick={() => del(m)}>Delete</button></div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
