import { supabase } from '@/lib/supabase'

export type WmPosition = 'bottom-bar' | 'bottom-right' | 'bottom-left' | 'top-right' | 'center'
export interface WmConfig { style: 'logo' | 'text' | 'none'; text: string; position: WmPosition; opacity: number; size: number; padding: number; backdrop: boolean }
export interface Crop { zoom: number; x: number; y: number } // x,y in -1..1 pan inside the overflow
export const DEFAULT_WM: WmConfig = { style: 'logo', text: 'oddsbora.co.ke', position: 'bottom-bar', opacity: 0.9, size: 0.28, padding: 16, backdrop: true }
export type Aspect = '16:9' | '4:3' | '1:1'
export const ASPECTS: Record<Aspect, number> = { '16:9': 16 / 9, '4:3': 4 / 3, '1:1': 1 }
export const OUT_W = 1600
export const OUT_H = 900

export function loadImageFromUrl(url: string): Promise<HTMLImageElement> {
  return new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('image failed to load')); i.src = url })
}
let logoCache: HTMLImageElement | null = null
export async function loadLogo(): Promise<HTMLImageElement | null> {
  if (logoCache) return logoCache
  for (const u of ['/email-logo.png', '/oddsbora-logo.png']) { try { logoCache = await loadImageFromUrl(u); return logoCache } catch { /* try next */ } }
  return null
}

/** Draws the cropped 16:9 image and the watermark on a canvas of the given width. */
export async function renderStudio(canvas: HTMLCanvasElement, img: HTMLImageElement, crop: Crop, wm: WmConfig, width = OUT_W, ratio = 16 / 9) {
  const W = width, H = Math.round(width / ratio)
  canvas.width = W; canvas.height = H
  const ctx = canvas.getContext('2d'); if (!ctx) return
  const cover = Math.max(W / img.naturalWidth, H / img.naturalHeight) * Math.max(1, crop.zoom)
  const dw = img.naturalWidth * cover, dh = img.naturalHeight * cover
  const dx = (W - dw) / 2 + crop.x * (dw - W) / 2, dy = (H - dh) / 2 + crop.y * (dh - H) / 2
  ctx.fillStyle = '#0b1220'; ctx.fillRect(0, 0, W, H)
  ctx.drawImage(img, dx, dy, dw, dh)
  if (wm.style === 'none') return
  const k = W / OUT_W, pad = wm.padding * k
  const logo = wm.style === 'logo' ? await loadLogo() : null
  const useText = wm.style === 'text' || !logo
  let mw: number, mh: number
  if (!useText && logo) { mw = W * wm.size; mh = mw * logo.naturalHeight / logo.naturalWidth } else {
    const fs = Math.max(12, W * wm.size * 0.16); ctx.font = `800 ${fs}px "Plus Jakarta Sans", Arial, sans-serif`
    mw = ctx.measureText(wm.text || 'oddsbora.co.ke').width; mh = fs
  }
  let x = pad, y = H - pad - mh
  switch (wm.position) {
    case 'bottom-bar': x = W - pad - mw; break
    case 'bottom-right': x = W - pad - mw; break
    case 'bottom-left': x = pad; break
    case 'top-right': x = W - pad - mw; y = pad; break
    case 'center': x = (W - mw) / 2; y = (H - mh) / 2; break
  }
  if (wm.backdrop || wm.position === 'bottom-bar') {
    ctx.save(); ctx.globalAlpha = 0.6; ctx.fillStyle = '#050b16'
    if (wm.position === 'bottom-bar') ctx.fillRect(0, H - mh - pad * 2, W, mh + pad * 2)
    else { const r = 10 * k; const bx = x - pad / 2, by = y - pad / 2, bw = mw + pad, bh = mh + pad; ctx.beginPath(); ctx.roundRect(bx, by, bw, bh, r); ctx.fill() }
    ctx.restore()
  }
  ctx.save(); ctx.globalAlpha = wm.opacity
  if (!useText && logo) ctx.drawImage(logo, x, y, mw, mh)
  else { ctx.fillStyle = '#ffffff'; ctx.textBaseline = 'top'; ctx.fillText(wm.text || 'oddsbora.co.ke', x, y) }
  ctx.restore()
}

const toBlob = (c: HTMLCanvasElement, q = 0.86) => new Promise<Blob>((res, rej) => c.toBlob((b) => b ? res(b) : rej(new Error('encode failed')), 'image/jpeg', q))

export interface Rights { creator: string; source_url: string; source_platform: string; permission_status: string; attribution: string }

/** Uploads original (private) + 3 processed variants (public) and records a news_media row. */
export async function saveStudioImage(opts: { file: File; img: HTMLImageElement; crop: Crop; wm: WmConfig; rights: Rights; articleId: string | null; userId: string | null; aspect?: Aspect }) {
  const aspect = opts.aspect ?? '16:9'
  const id = crypto.randomUUID()
  const base = `${new Date().getUTCFullYear()}/${id}`
  const ext = (opts.file.name.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 5) || 'jpg'
  const origPath = `${base}-original.${ext}`
  const up0 = await supabase.storage.from('news-originals').upload(origPath, opts.file, { contentType: opts.file.type || 'image/jpeg', upsert: false })
  if (up0.error) throw new Error('Original upload failed: ' + up0.error.message)
  const urls: Record<number, string> = {}
  for (const w of [1600, 800, 400]) {
    const c = document.createElement('canvas')
    await renderStudio(c, opts.img, opts.crop, opts.wm, w, ASPECTS[aspect])
    const blob = await toBlob(c)
    const path = `${base}-${w}.jpg`
    const up = await supabase.storage.from('news-media').upload(path, blob, { contentType: 'image/jpeg', cacheControl: '31536000', upsert: false })
    if (up.error) throw new Error(`Variant ${w}px upload failed: ` + up.error.message)
    urls[w] = supabase.storage.from('news-media').getPublicUrl(path).data.publicUrl
  }
  const { data, error } = await supabase.from('news_media').insert({
    article_id: opts.articleId, media_type: 'image', original_path: origPath, processed_path: `${base}-1600.jpg`, thumbnail_path: `${base}-400.jpg`,
    processed_url: urls[1600], thumbnail_url: urls[400], source_url: opts.rights.source_url || null, creator: opts.rights.creator || null,
    source_platform: opts.rights.source_platform || null, permission_status: opts.rights.permission_status, attribution: opts.rights.attribution || null,
    watermark_applied: opts.wm.style !== 'none', watermark_config: opts.wm, processing_status: 'ready', crop: opts.crop, aspect, size_bytes: opts.file.size, uploaded_by: opts.userId,
  }).select('id, processed_url').single()
  if (error) throw new Error('Saving media record failed: ' + error.message)
  return { mediaId: data.id as string, url: data.processed_url as string }
}
