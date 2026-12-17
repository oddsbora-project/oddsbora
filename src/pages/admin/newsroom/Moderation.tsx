import { useCallback, useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { fmtDateTime } from '@/lib/news'
import { Notice, btnDanger, btnGhost, card, inp } from './ui'

interface C { id: string; article_id: string; headline: string; email: string; display_name: string; content: string; status: string; report_count: number; created_at: string }

export default function Moderation() {
  const [status, setStatus] = useState('flagged')
  const [rows, setRows] = useState<C[]>([])
  const [msg, setMsg] = useState<string | null>(null)
  const load = useCallback(async () => {
    const { data, error } = await supabase.rpc('admin_news_comments', { p_status: status === 'all' ? null : status, p_limit: 100 })
    if (error) setMsg(error.message); else setRows((data as C[]) ?? [])
  }, [status])
  useEffect(() => { load() }, [load])
  async function act(id: string, action: string) {
    if (action === 'delete' && !window.confirm('Delete this comment?')) return
    const { error } = await supabase.rpc('admin_news_moderate_comment', { p_id: id, p_action: action })
    if (error) setMsg(error.message); else { setMsg(null); load() }
  }
  return (
    <div className="space-y-3">
      <select className={`${inp} sm:w-56`} value={status} onChange={(e) => setStatus(e.target.value)}>
        <option value="flagged">Flagged / reported</option><option value="visible">Visible</option><option value="hidden">Hidden</option><option value="deleted">Deleted</option><option value="all">All</option>
      </select>
      {msg && <Notice kind="error">{msg}</Notice>}
      {rows.length === 0 ? <div className={card}><p className="text-sm text-slate-500">Nothing here.</p></div> : rows.map((c) => (
        <div key={c.id} className={`${card} space-y-2`}>
          <p className="text-xs text-slate-400"><b className="text-slate-700">{c.display_name}</b> ({c.email}) on “{c.headline}” · {fmtDateTime(c.created_at)} · {c.status}{c.report_count ? ` · ${c.report_count} reports` : ''}</p>
          <p className="whitespace-pre-wrap break-words text-sm text-slate-700">{c.content}</p>
          <div className="flex flex-wrap gap-2">
            <button className={btnGhost} onClick={() => act(c.id, 'approve')}>Approve</button>
            <button className={btnGhost} onClick={() => act(c.id, 'hide')}>Hide</button>
            <button className={btnGhost} onClick={() => act(c.id, 'flag')}>Flag</button>
            <button className={btnDanger} onClick={() => act(c.id, 'delete')}>Delete</button>
          </div>
        </div>
      ))}
    </div>
  )
}
