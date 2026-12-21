import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/lib/auth-context'
import { RIGHTS_LABEL, STAGE_LABEL, type MediaRights, useCategories } from '@/lib/news'
import { Field, Notice, btnGhost, btnPrimary, card, inp } from './ui'
import ImageStudio from './ImageStudio'

type Wf = 'match' | 'general' | 'video'
const WF: { id: Wf; t: string; d: string }[] = [
  { id: 'match', t: 'Match result', d: 'Enter the score. The AI checks it against live sources before writing.' },
  { id: 'general', t: 'General news', d: 'Give a topic. The AI researches and writes a sourced story.' },
  { id: 'video', t: 'Video', d: 'Paste a YouTube, SportyTV or other video link, or upload a clip.' },
]
const MAX_ANALYSE = 14 * 1024 * 1024

export default function CreateNews() {
  const nav = useNavigate()
  const { user } = useAuth()
  const cats = useCategories().filter((c) => c.is_active)
  const [wf, setWf] = useState<Wf>('match')
  const [f, setF] = useState<Record<string, string>>({})
  const [image, setImage] = useState<string | null>(null)
  const [showStudio, setShowStudio] = useState(false)
  const [vid, setVid] = useState<File | null>(null)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<{ k: 'error' | 'ok' | 'warn'; t: string } | null>(null)
  const [track, setTrack] = useState<{ articleId: string; jobId: string } | null>(null)
  const [job, setJob] = useState<{ status: string; stage: string | null; progress: number; error_message: string | null; waiting_reason: string | null; next_run_at: string | null; current_provider: string | null } | null>(null)
  const [dupe, setDupe] = useState<string | null>(null)
  const timer = useRef<number | null>(null)
  const set = (k: string, v: string) => setF((p) => ({ ...p, [k]: v }))

  useEffect(() => {
    if (!track) return
    const poll = async () => {
      const { data } = await supabase.from('news_jobs').select('status, stage, progress, error_message, waiting_reason, next_run_at, current_provider').eq('id', track.jobId).maybeSingle()
      if (data) setJob(data)
      if (data && ['completed', 'failed'].includes(data.status) && timer.current) { window.clearInterval(timer.current); timer.current = null }
    }
    poll(); timer.current = window.setInterval(poll, 3000)
    return () => { if (timer.current) window.clearInterval(timer.current) }
  }, [track])

  async function submit(force = false) {
    setMsg(null); setDupe(null)
    if (!f.category_id) { setMsg({ k: 'error', t: 'Choose a sport.' }); return }
    const input: Record<string, unknown> = { category_id: f.category_id, competition: f.competition || null, instructions: f.instructions || null, featured_image_url: image }
    if (wf === 'match') Object.assign(input, { home: f.home?.trim(), away: f.away?.trim(), score: f.score, match_date: f.match_date || null, stats: f.stats || null })
    if (wf === 'general') Object.assign(input, { topic: f.topic, headline_hint: f.headline_hint || null, source_url: f.source_url || null })
    if (f.media_rights) input.media_rights = f.media_rights
    if (f.image_credit?.trim()) input.image_credit = f.image_credit.trim()
    setBusy(true)
    try {
      if (wf === 'video') {
        if (f.video_url?.trim()) input.video_url = f.video_url.trim()
        else if (vid) {
          if (!/^video\/(mp4|webm|quicktime)$/.test(vid.type)) throw new Error('Use an MP4, WebM or MOV video.')
          if (vid.size > 50 * 1024 * 1024) throw new Error('Video is over 50 MB.')
          const id = crypto.randomUUID(), ext = vid.name.split('.').pop()?.toLowerCase().replace(/[^a-z0-9]/g, '') || 'mp4'
          const orig = await supabase.storage.from('news-originals').upload(`video/${id}.${ext}`, vid, { contentType: vid.type })
          if (orig.error) throw new Error('Upload failed: ' + orig.error.message)
          const pub = await supabase.storage.from('news-media').upload(`video/${id}.${ext}`, vid, { contentType: vid.type, cacheControl: '31536000' })
          if (pub.error) throw new Error('Upload failed: ' + pub.error.message)
          input.video = { path: `video/${id}.${ext}`, bucket: 'news-originals', size: vid.size, mime: vid.type, url: supabase.storage.from('news-media').getPublicUrl(`video/${id}.${ext}`).data.publicUrl }
        } else throw new Error('Upload a video or paste a video link.')
      }
      const { data, error } = await supabase.functions.invoke('news-engine', { body: { action: 'create', workflow: wf, input, force } })
      if (error) { let t = error.message; try { const b = await (error as unknown as { context: Response }).context.json(); if (b?.error) t = b.error; if (b?.duplicate_story) setDupe(b.article_id) } catch { /* keep */ } throw new Error(t) }
      if (!data?.ok) throw new Error(data?.error || 'Could not start')
      setTrack({ articleId: data.article_id, jobId: data.job_id })
      if (data.duplicate) setMsg({ k: 'warn', t: 'An identical request was started in the last 15 minutes, so no new one was created.' })
    } catch (e) { setMsg({ k: 'error', t: e instanceof Error ? e.message : 'Failed' }) }
    setBusy(false)
  }

  if (track) {
    const done = job?.status === 'completed', failed = job?.status === 'failed'
    return (
      <div className={`${card} space-y-3`}>
        <h2 className="text-base font-bold text-slate-800">{done ? 'Draft ready for review' : failed ? 'Generation failed' : 'Working on it…'}</h2>
        <div className="h-2 overflow-hidden rounded bg-slate-100"><div className="h-full bg-emerald-500 transition-all" style={{ width: `${done ? 100 : job?.progress ?? 5}%` }} /></div>
        {job?.waiting_reason && job.status === 'pending' && <Notice kind="warn">Saved and waiting for an available provider. It resumes by itself{job.next_run_at ? ` (next try ${new Date(job.next_run_at).toLocaleTimeString('en-GB', { timeZone: 'Africa/Nairobi', hour: '2-digit', minute: '2-digit' })} EAT)` : ''}. Nothing is lost.</Notice>}
        <p className="text-xs text-slate-500">{job ? `Stage: ${STAGE_LABEL[job.stage ?? ''] ?? job.stage ?? job.status}` : 'Starting'}. You can leave this page. The job keeps running and appears in AI queue.</p>
        {failed && <Notice kind="error">{job?.error_message || 'Unknown error'}</Notice>}
        <div className="flex gap-2">
          <button className={btnPrimary} onClick={() => nav(`/admin/newsroom/articles/${track.articleId}`)}>Open article</button>
          <button className={btnGhost} onClick={() => { setTrack(null); setJob(null); setF({}); setImage(null); setVid(null) }}>Create another</button>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      <div className="grid gap-3 md:grid-cols-3">
        {WF.map((w) => <button key={w.id} onClick={() => setWf(w.id)} className={`rounded-xl border p-4 text-left ${wf === w.id ? 'border-emerald-500 bg-emerald-50' : 'border-slate-200 bg-white hover:bg-slate-50'}`}><p className="text-sm font-bold text-slate-800">{w.t}</p><p className="mt-1 text-xs text-slate-500">{w.d}</p></button>)}
      </div>
      <div className={`${card} space-y-3`}>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Sport"><select className={inp} value={f.category_id ?? ''} onChange={(e) => set('category_id', e.target.value)}><option value="">Choose…</option>{cats.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></Field>
          <Field label="Competition (optional)"><input className={inp} value={f.competition ?? ''} onChange={(e) => set('competition', e.target.value)} placeholder="e.g. Premier League" /></Field>
        </div>
        {wf === 'match' && (
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Home team"><input className={inp} value={f.home ?? ''} onChange={(e) => set('home', e.target.value)} /></Field>
            <Field label="Away team"><input className={inp} value={f.away ?? ''} onChange={(e) => set('away', e.target.value)} /></Field>
            <Field label="Score (home-away)" hint="For example 2-1. The AI will check it."><input className={inp} value={f.score ?? ''} onChange={(e) => set('score', e.target.value)} inputMode="numeric" /></Field>
            <Field label="Match date"><input type="date" className={inp} value={f.match_date ?? ''} onChange={(e) => set('match_date', e.target.value)} /></Field>
            <div className="sm:col-span-2"><Field label="Stats you can vouch for (optional)" hint="Only add figures you know are correct."><textarea className={inp} rows={2} value={f.stats ?? ''} onChange={(e) => set('stats', e.target.value)} /></Field></div>
          </div>
        )}
        {wf === 'general' && (
          <div className="grid gap-3">
            <Field label="Topic"><textarea className={inp} rows={3} value={f.topic ?? ''} onChange={(e) => set('topic', e.target.value)} placeholder="What should the story cover?" /></Field>
            <Field label="Headline idea (optional)"><input className={inp} value={f.headline_hint ?? ''} onChange={(e) => set('headline_hint', e.target.value)} /></Field>
            <Field label="Source link (optional)"><input className={inp} value={f.source_url ?? ''} onChange={(e) => set('source_url', e.target.value)} placeholder="https://" /></Field>
          </div>
        )}
        {wf === 'video' && (
          <div className="grid gap-3">
            <Field label="Video link (YouTube, SportyTV or another site)" hint="YouTube links are embedded with YouTube's official player. Other links are shown as a link card to the original. The video is never downloaded or copied. The original publisher is read from the page and credited under the video."><input className={inp} value={f.video_url ?? ''} onChange={(e) => set('video_url', e.target.value)} placeholder="https://" /></Field>
            <p className="text-center text-[11px] font-semibold uppercase text-slate-400">or</p>
            <Field label="Upload a video (MP4, WebM, MOV, up to 50 MB)"><input type="file" accept="video/mp4,video/webm,video/quicktime" onChange={(e) => setVid(e.target.files?.[0] ?? null)} /></Field>
            {vid && vid.size > MAX_ANALYSE && <Notice kind="warn">Files over 14 MB cannot be analysed by the AI. The article will be written from your instructions and flagged for review. No claims about the footage will be made.</Notice>}
            {vid && <Notice>Videos are not re-encoded or watermarked here. The OddsBora logo is shown as an overlay on the player.</Notice>}
          </div>
        )}
        <Field label="Instructions for the writer (optional)"><textarea className={inp} rows={2} value={f.instructions ?? ''} onChange={(e) => set('instructions', e.target.value)} placeholder="Angle, tone, what to emphasise" /></Field>

        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Image or video credit (optional)" hint="Leave empty to let the system fill it from the source. It is flagged for review when the source is unclear."><input className={inp} maxLength={150} value={f.image_credit ?? ''} onChange={(e) => set('image_credit', e.target.value)} placeholder="e.g. Club handout, or your own photographer" /></Field>
          <Field label="Media rights (optional)" hint="Only choose one you can confirm."><select className={inp} value={f.media_rights ?? ''} onChange={(e) => set('media_rights', e.target.value)}><option value="">Decide at review</option>{(Object.keys(RIGHTS_LABEL) as MediaRights[]).filter((k) => k !== 'awaiting_verification').map((k) => <option key={k} value={k}>{RIGHTS_LABEL[k]}</option>)}</select></Field>
        </div>
        <div>
          <p className="text-xs font-semibold text-slate-600">Featured image {wf === 'video' && f.video_url ? '(the YouTube thumbnail is used if you skip this)' : '(optional now, required before publishing)'}</p>
          {image ? (
            <div className="mt-2 flex items-center gap-3"><img src={image} alt="" className="h-16 w-28 rounded object-cover" /><button className={btnGhost} onClick={() => setImage(null)}>Remove</button></div>
          ) : (
            <button className={`${btnGhost} mt-2`} onClick={() => setShowStudio((s) => !s)}>{showStudio ? 'Hide Image Studio' : 'Open Image Studio'}</button>
          )}
          {showStudio && !image && <div className="mt-3"><ImageStudio articleId={null} onSaved={(r) => { setImage(r.url); setShowStudio(false) }} /></div>}
        </div>
        {msg && <Notice kind={msg.k}>{msg.t}</Notice>}
        <button disabled={busy || !user} className={btnPrimary} onClick={() => submit()}>{busy ? 'Starting…' : 'Generate draft'}</button>
        {dupe && <div className="flex gap-2"><button className={btnGhost} onClick={() => nav(`/admin/newsroom/articles/${dupe}`)}>Open existing story</button><button className={btnGhost} onClick={() => submit(true)}>Create anyway</button></div>}
        <p className="text-[11px] text-slate-400">The draft goes to review first. The AI only writes what it can source. Anything it cannot verify is left out or flagged.</p>
      </div>
    </div>
  )
}
