import { supabase } from '@/lib/supabase'
import type { CreativeData } from './data'

/** Official assets: the OddsBora logo from /public and the club crests from the match record. */
export interface Assets {
  brand: HTMLImageElement | null
  home: HTMLImageElement | null
  away: HTMLImageElement | null
  /** Optional real stadium photo at /public/stadium-bg.jpg. When absent the drawn night-stadium background is used. */
  stadium: HTMLImageElement | null
}

const cache = new Map<string, Promise<HTMLImageElement | null>>()

const loadEl = (src: string, cors = false) => new Promise<HTMLImageElement | null>((res) => {
  const i = new Image()
  if (cors) i.crossOrigin = 'anonymous'
  i.onload = () => res(i)
  i.onerror = () => res(null)
  i.src = src
})

/**
 * Crests live on another origin. They are fetched through the admin-only `poster-tools` function, which returns
 * them as embedded data so the canvas stays exportable. A direct load is the fallback.
 */
function loadCrest(url: string | null): Promise<HTMLImageElement | null> {
  if (!url) return Promise.resolve(null)
  let p = cache.get(url)
  if (!p) {
    p = (async () => {
      for (let n = 0; n < 2; n++) {
        try {
          const { data } = await supabase.functions.invoke('poster-tools', { body: { action: 'logo', url } })
          if (data?.data_url) { const img = await loadEl(data.data_url); if (img) return img }
        } catch { /* retry */ }
      }
      return await loadEl(url, true)
    })()
    cache.set(url, p)
  }
  return p
}

let brandP: Promise<HTMLImageElement | null> | null = null
const loadBrand = () => (brandP ??= loadEl('/email-logo.png').then((i) => i ?? loadEl('/oddsbora-logo.png')))

let stadiumP: Promise<HTMLImageElement | null> | null = null
const loadStadium = () => (stadiumP ??= loadEl('/stadium-bg.jpg'))

export async function loadAssets(d: CreativeData): Promise<Assets> {
  const [brand, home, away, stadium] = await Promise.all([loadBrand(), loadCrest(d.homeLogo), loadCrest(d.awayLogo), loadStadium()])
  try { await document.fonts.ready } catch { /* ignore */ }
  return { brand, home, away, stadium }
}
