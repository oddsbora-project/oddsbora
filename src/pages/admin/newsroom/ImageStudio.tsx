import { useEffect, useRef, useState } from 'react'
import { Upload } from 'lucide-react'
import { useAuth } from '@/lib/auth-context'
import { ASPECTS, type Aspect, type Crop, DEFAULT_WM, type Rights, type WmConfig, type WmPosition, loadImageFromUrl, renderStudio, saveStudioImage } from './imageStudio'

const POS: { v: WmPosition; l: string }[] = [
  { v: 'bottom-bar', l: 'Bottom band' }, { v: 'bottom-right', l: 'Bottom right' }, { v: 'bottom-left', l: 'Bottom left' }, { v: 'top-right', l: 'Top right' }, { v: 'center', l: 'Centre' },
]
const PERM = [
  { v: 'owned', l: 'Owned by OddsBora' }, { v: 'licensed', l: 'Licensed' }, { v: 'permission_granted', l: 'Permission granted' }, { v: 'editorial_use', l: 'Editorial use' }, { v: 'unverified', l: 'Unverified (cannot be published)' },
]
const inp = 'w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800'

export default function ImageStudio({ articleId, initialWm, onSaved }: { articleId: string | null; initialWm?: Partial<WmConfig>; onSaved: (r: { mediaId: string; url: string }) => void }) {
  const { user } = useAuth()
  const [file, setFile] = useState<File | null>(null)
  const [img, setImg] = useState<HTMLImageElement | null>(null)
  const [crop, setCrop] = useState<Crop>({ zoom: 1, x: 0, y: 0 })
  const [aspect, setAspect] = useState<Aspect>('16:9')
  const [wm, setWm] = useState<WmConfig>({ ...DEFAULT_WM, ...initialWm, text: initialWm?.text ?? DEFAULT_WM.text })
  const [rights, setRights] = useState<Rights>({ creator: '', source_url: '', source_platform: '', permission_status: 'unverified', attribution: '' })
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<string | null>(null)
  const cv = useRef<HTMLCanvasElement>(null)

  useEffect(() => { if (initialWm) setWm((w) => ({ ...w, ...initialWm })) }, [initialWm?.position, initialWm?.style]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (img && cv.current) renderStudio(cv.current, img, crop, wm, 800, ASPECTS[aspect]).catch(() => undefined) }, [img, crop, wm, aspect])

  async function pick(f: File | null) {
    setMsg(null); setFile(f); setImg(null)
    if (!f) return
    if (!/^image\/(jpeg|png|webp)$/.test(f.type)) { setMsg('Use a JPG, PNG or WebP image.'); return }
    if (f.size > 12 * 1024 * 1024) { setMsg('Image is over 12 MB. Resize it first.'); return }
    const url = URL.createObjectURL(f)
    try { setImg(await loadImageFromUrl(url)); setCrop({ zoom: 1, x: 0, y: 0 }) } catch { setMsg('Could not read that image.') }
  }
  async function save() {
    if (!file || !img) return
    if (rights.permission_status === 'unverified') { setMsg('Set the rights status. Unverified images cannot be used on a published story. Choose the option that matches your permission.'); return }
    if (!rights.creator.trim() && rights.permission_status !== 'owned') { setMsg('Add the creator or source name for this image.'); return }
    setBusy(true); setMsg(null)
    try { const r = await saveStudioImage({ file, img, crop, wm, rights, articleId, userId: user?.id ?? null, aspect }); setMsg('Saved. Original stored privately, processed copy attached.'); onSaved(r) }
    catch (e) { setMsg(e instanceof Error ? e.message : 'Save failed') }
    setBusy(false)
  }
  const set = <K extends keyof WmConfig>(k: K, v: WmConfig[K]) => setWm((p) => ({ ...p, [k]: v }))

  return (
    <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-4">
      <label className="flex cursor-pointer items-center justify-center gap-2 rounded-lg border-2 border-dashed border-slate-300 p-5 text-sm font-semibold text-slate-600 hover:bg-slate-50">
        <Upload size={16} /> {file ? file.name : 'Choose an image (JPG, PNG, WebP)'}
        <input type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={(e) => pick(e.target.files?.[0] ?? null)} />
      </label>
      <p className="text-[11px] text-slate-500">Only upload images you own or have permission to use. Do not copy images from other websites without a licence.</p>
      {img && (
        <>
          <canvas ref={cv} className="w-full rounded-lg border border-slate-200" />
          <div className="flex flex-wrap items-end gap-3">
            <label className="text-xs font-semibold text-slate-600">Shape
              <select className={inp} value={aspect} onChange={(e) => { setAspect(e.target.value as Aspect); setCrop({ zoom: 1, x: 0, y: 0 }) }}><option value="16:9">16:9 (standard, recommended)</option><option value="4:3">4:3</option><option value="1:1">Square 1:1</option></select></label>
            <button type="button" onClick={() => setCrop({ zoom: 1, x: 0, y: 0 })} className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50">Reset crop</button>
            <p className="text-[11px] text-slate-500">News cards always show a 16:9 window. A 4:3 or square image is shown using the focus point you set after saving.</p>
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <label className="text-xs font-semibold text-slate-600">Zoom<input type="range" min={1} max={3} step={0.05} value={crop.zoom} onChange={(e) => setCrop({ ...crop, zoom: +e.target.value })} className="w-full" /></label>
            <label className="text-xs font-semibold text-slate-600">Move left / right<input type="range" min={-1} max={1} step={0.05} value={crop.x} onChange={(e) => setCrop({ ...crop, x: +e.target.value })} className="w-full" /></label>
            <label className="text-xs font-semibold text-slate-600">Move up / down<input type="range" min={-1} max={1} step={0.05} value={crop.y} onChange={(e) => setCrop({ ...crop, y: +e.target.value })} className="w-full" /></label>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="text-xs font-semibold text-slate-600">Watermark
              <select className={inp} value={wm.style} onChange={(e) => set('style', e.target.value as WmConfig['style'])}><option value="logo">OddsBora logo</option><option value="text">Text</option><option value="none">None</option></select></label>
            <label className="text-xs font-semibold text-slate-600">Position
              <select className={inp} value={wm.position} onChange={(e) => set('position', e.target.value as WmPosition)}>{POS.map((p) => <option key={p.v} value={p.v}>{p.l}</option>)}</select></label>
            {wm.style === 'text' && <label className="text-xs font-semibold text-slate-600 sm:col-span-2">Text<input className={inp} value={wm.text} maxLength={40} onChange={(e) => set('text', e.target.value)} /></label>}
            <label className="text-xs font-semibold text-slate-600">Opacity {Math.round(wm.opacity * 100)}%<input type="range" min={0.2} max={1} step={0.05} value={wm.opacity} onChange={(e) => set('opacity', +e.target.value)} className="w-full" /></label>
            <label className="text-xs font-semibold text-slate-600">Size {Math.round(wm.size * 100)}%<input type="range" min={0.1} max={0.5} step={0.02} value={wm.size} onChange={(e) => set('size', +e.target.value)} className="w-full" /></label>
            <label className="text-xs font-semibold text-slate-600">Padding {wm.padding}px<input type="range" min={4} max={48} step={2} value={wm.padding} onChange={(e) => set('padding', +e.target.value)} className="w-full" /></label>
            <label className="flex items-center gap-2 text-xs font-semibold text-slate-600"><input type="checkbox" checked={wm.backdrop} onChange={(e) => set('backdrop', e.target.checked)} /> Dark backdrop behind watermark</label>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="text-xs font-semibold text-slate-600">Rights status<select className={inp} value={rights.permission_status} onChange={(e) => setRights({ ...rights, permission_status: e.target.value })}>{PERM.map((p) => <option key={p.v} value={p.v}>{p.l}</option>)}</select></label>
            <label className="text-xs font-semibold text-slate-600">Creator / photographer<input className={inp} value={rights.creator} onChange={(e) => setRights({ ...rights, creator: e.target.value })} /></label>
            <label className="text-xs font-semibold text-slate-600">Source platform<input className={inp} value={rights.source_platform} onChange={(e) => setRights({ ...rights, source_platform: e.target.value })} /></label>
            <label className="text-xs font-semibold text-slate-600">Source link (optional)<input className={inp} value={rights.source_url} onChange={(e) => setRights({ ...rights, source_url: e.target.value })} /></label>
            <label className="text-xs font-semibold text-slate-600 sm:col-span-2">Attribution line<input className={inp} value={rights.attribution} onChange={(e) => setRights({ ...rights, attribution: e.target.value })} /></label>
          </div>
          <button disabled={busy} onClick={save} className="rounded-lg bg-emerald-600 px-5 py-2.5 text-sm font-bold text-white disabled:opacity-50">{busy ? 'Saving…' : 'Save image'}</button>
        </>
      )}
      {msg && <p className="rounded-lg bg-slate-100 px-3 py-2 text-xs text-slate-700">{msg}</p>}
    </div>
  )
}
