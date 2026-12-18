import { useEffect } from 'react'
import { useLocation } from 'react-router-dom'
import { PUBLIC_PAGES, SITE_URL, isNoindex, normalisePath } from '@/lib/seoRoutes'

function upsert(sel: string, make: () => HTMLElement, set: (el: HTMLElement) => void) {
  let el = document.head.querySelector<HTMLElement>(sel)
  if (!el) { el = make(); document.head.appendChild(el) }
  set(el)
}
const meta = (attr: 'name' | 'property', key: string, value: string) =>
  upsert(`meta[${attr}="${key}"]`, () => { const m = document.createElement('meta'); m.setAttribute(attr, key); return m }, (m) => m.setAttribute('content', value))

/**
 * Keeps title, description, canonical and robots correct while visitors move between pages.
 * Article pages manage their own tags (NewsDetail); everything else is driven by seoRoutes.
 */
export function useSeo() {
  const { pathname } = useLocation()
  useEffect(() => {
    const path = normalisePath(pathname)
    if (path.startsWith('/news/')) return
    const page = PUBLIC_PAGES[path]
    const url = `${SITE_URL}${path === '/' ? '/' : path}`
    if (page) {
      document.title = page.title
      meta('name', 'description', page.description)
      meta('property', 'og:title', page.title)
      meta('property', 'og:description', page.description)
      meta('property', 'og:url', url)
      meta('property', 'og:type', 'website')
      meta('name', 'twitter:title', page.title)
      meta('name', 'twitter:description', page.description)
      upsert('link[rel="canonical"]', () => { const l = document.createElement('link'); l.rel = 'canonical'; return l }, (l) => l.setAttribute('href', url))
      meta('name', 'robots', 'index,follow,max-image-preview:large')
    } else {
      meta('name', 'robots', 'noindex,nofollow')
      if (isNoindex(path)) document.title = 'OddsBora'
    }
  }, [pathname])
}
