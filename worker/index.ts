/**
 * OddsBora edge worker.
 *
 * The app is a single-page React app, so every URL used to return the same HTML (same title, same
 * canonical pointing at the homepage). This worker keeps the app untouched and, per request:
 *   - redirects www and trailing-slash variants to one canonical URL (301)
 *   - serves /robots.txt and the XML sitemaps, built live from Supabase
 *   - writes the correct title, description, canonical, robots, Open Graph and JSON-LD into the HTML
 *   - puts the article text into the HTML so crawlers and link previews can read it without JavaScript
 *   - marks private pages noindex and returns 404 for unknown URLs and unpublished articles
 * It only reads published data through the public Supabase API (the same access any visitor has).
 */
import { DEFAULT_OG_IMAGE, PUBLIC_PAGES, RETIRED, SITE_NAME, SITE_URL, isNoindex, normalisePath, organizationJsonLd, pageJsonLd } from '../src/lib/seoRoutes.ts'

interface Env { ASSETS: { fetch(r: Request): Promise<Response> }; SUPABASE_URL: string; SUPABASE_ANON_KEY: string }

interface Art {
  id: string; slug: string | null; headline: string; excerpt: string | null; content: string; author_name: string | null
  featured_image_url: string | null; featured_image_alt: string | null; published_at: string; last_material_update_at: string | null
  updated_at: string; seo_title: string | null; seo_description: string | null; tags: string[] | null; category_id: string | null
  seo_keyword: string | null; seo_related: string[] | null; og_title: string | null; og_description: string | null; og_image_url: string | null
  noindex: boolean; image_caption: string | null; image_credit: string | null
}
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
const clip = (s: string, n: number) => (s.length <= n ? s : s.slice(0, n - 1).replace(/\s+\S*$/, '') + '…')
const jsonLd = (o: unknown) => `<script type="application/ld+json" data-ssr="1">${JSON.stringify(o).replace(/</g, '\\u003c')}</script>`

async function sb<T>(env: Env, query: string): Promise<T[]> {
  const r = await fetch(`${env.SUPABASE_URL}/rest/v1/${query}`, {
    // Legacy anon keys are JWTs and may also be sent as Bearer; new sb_publishable_ keys are not JWTs and go in `apikey` only.
    headers: env.SUPABASE_ANON_KEY.startsWith('eyJ') ? { apikey: env.SUPABASE_ANON_KEY, Authorization: `Bearer ${env.SUPABASE_ANON_KEY}` } : { apikey: env.SUPABASE_ANON_KEY },
    cf: { cacheTtl: 60, cacheEverything: true },
  } as RequestInit)
  if (!r.ok) throw new Error(`supabase ${r.status}`)
  return (await r.json()) as T[]
}
/** Rounded down to the minute so identical queries share one cached response. */
const nowIso = () => new Date(Math.floor(Date.now() / 60_000) * 60_000).toISOString()
const ART_COLS = 'id,slug,headline,excerpt,content,author_name,featured_image_url,featured_image_alt,published_at,last_material_update_at,updated_at,seo_title,seo_description,tags,category_id,seo_keyword,seo_related,og_title,og_description,og_image_url,noindex,image_caption,image_credit'

async function getArticle(env: Env, key: string): Promise<Art | null> {
  const col = UUID.test(key) ? 'id' : 'slug'
  const rows = await sb<Art>(env, `news_articles?select=${ART_COLS}&${col}=eq.${encodeURIComponent(key)}&status=eq.PUBLISHED&published_at=lte.${nowIso()}&limit=1`)
  return rows[0] ?? null
}
/** Old URL of a story whose slug was changed: returns the current public slug, or null. */
async function getRedirect(env: Env, oldSlug: string): Promise<string | null> {
  const rows = await sb<{ news_articles: { slug: string | null; id: string } | null }>(env, `news_slug_redirects?select=news_articles(slug,id)&old_slug=eq.${encodeURIComponent(oldSlug)}&limit=1`)
  const a = rows[0]?.news_articles
  return a ? a.slug ?? a.id : null
}
const articleUrl = (a: { slug: string | null; id: string }) => `${SITE_URL}/news/${a.slug ?? a.id}`

function robotsTxt() {
  return `User-agent: *
Allow: /
Disallow: /admin

Sitemap: ${SITE_URL}/sitemap.xml
`
}
const xml = (body: string) => new Response(body, { headers: { 'content-type': 'application/xml; charset=utf-8', 'cache-control': 'public, max-age=300' } })
const urlset = (inner: string, extraNs = '') => `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"${extraNs}>\n${inner}</urlset>\n`

async function sitemap(env: Env, kind: string): Promise<Response> {
  if (kind === 'index') {
    return xml(`<?xml version="1.0" encoding="UTF-8"?>\n<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
      ['pages', 'articles', 'news'].map((k) => `  <sitemap><loc>${SITE_URL}/sitemap-${k}.xml</loc></sitemap>\n`).join('') + `</sitemapindex>\n`)
  }
  if (kind === 'pages') return xml(urlset(Object.entries(PUBLIC_PAGES).map(([p, pg]) => `  <url><loc>${SITE_URL}${p === '/' ? '/' : p}</loc>${pg.modified ? `<lastmod>${pg.modified}</lastmod>` : ''}</url>\n`).join('')))
  const sinceNews = new Date(Math.floor(Date.now() / 60_000) * 60_000 - 2 * 86400_000).toISOString()
  const rows = await sb<Art>(env, `news_articles?select=id,slug,headline,published_at,last_material_update_at,updated_at&status=eq.PUBLISHED&published_at=lte.${nowIso()}&noindex=eq.false${kind === 'news' ? `&published_at=gte.${sinceNews}` : ''}&order=published_at.desc&limit=1000`)
  if (kind === 'news') {
    return xml(urlset(rows.map((a) => `  <url><loc>${articleUrl(a)}</loc><news:news><news:publication><news:name>${SITE_NAME}</news:name><news:language>en</news:language></news:publication><news:publication_date>${new Date(a.published_at).toISOString()}</news:publication_date><news:title>${esc(a.headline)}</news:title></news:news></url>\n`).join(''), ' xmlns:news="http://www.google.com/schemas/sitemap-news/0.9"'))
  }
  return xml(urlset(rows.map((a) => `  <url><loc>${articleUrl(a)}</loc><lastmod>${new Date(a.last_material_update_at || a.published_at).toISOString()}</lastmod></url>\n`).join('')))
}

interface Head { title: string; description: string; ogTitle?: string; ogDescription?: string; canonical: string; robots: string; type: string; image: string; imageAlt?: string; ld: unknown[]; body?: string; published?: string; modified?: string }

function headFor(a: Art): Head {
  const title = a.seo_title || a.headline
  const description = clip(a.seo_description || a.excerpt || a.content.replace(/[#*_>\n]+/g, ' ').trim(), 200)
  const url = articleUrl(a)
  const image = a.og_image_url || a.featured_image_url || DEFAULT_OG_IMAGE
  const modified = a.last_material_update_at || a.published_at
  const paras = a.content.split(/\n{2,}/).map((b) => b.trim()).filter(Boolean)
  const inline = (t: string) => esc(t).replace(/\[([^\]]{1,120})\]\((\/(?!\/)[^)\s]*)\)/g, (_m, a1, a2) => `<a href="${SITE_URL}${a2}">${a1}</a>`)
  const body = `<main style="max-width:720px;margin:0 auto;padding:24px 16px;font-family:system-ui,sans-serif;color:#e6edf5;line-height:1.6"><h1>${esc(a.headline)}</h1><p>${esc(a.author_name || 'OddsBora Editorial')} · <time datetime="${a.published_at}">${a.published_at.slice(0, 10)}</time></p>${a.featured_image_url ? `<figure style="margin:0"><img src="${esc(a.featured_image_url)}" alt="${esc(a.featured_image_alt || a.headline)}" style="max-width:100%;height:auto">${a.image_caption || a.image_credit ? `<figcaption>${esc([a.image_caption, a.image_credit ? 'Photo: ' + a.image_credit : ''].filter(Boolean).join(' · '))}</figcaption>` : ''}</figure>` : ''}${paras.map((p) => (p.startsWith('## ') ? `<h2>${esc(p.slice(3))}</h2>` : `<p>${inline(p.replace(/\n+/g, ' '))}</p>`)).join('')}</main>`
  return {
    title: `${title} | OddsBora`, description, ogTitle: a.og_title || title, ogDescription: a.og_description || description, canonical: url, robots: a.noindex ? 'noindex,follow' : 'index,follow,max-image-preview:large', type: 'article', image, imageAlt: a.featured_image_alt || a.headline, body,
    published: a.published_at, modified,
    ld: [
      {
        '@context': 'https://schema.org', '@type': 'NewsArticle', headline: clip(a.headline, 110), description, image: [image], datePublished: a.published_at, dateModified: modified,
        author: { '@type': 'Organization', name: a.author_name || 'OddsBora Editorial', url: `${SITE_URL}/about` },
        publisher: { '@type': 'Organization', name: SITE_NAME, logo: { '@type': 'ImageObject', url: `${SITE_URL}/oddsbora-logo.png` } },
        mainEntityOfPage: { '@type': 'WebPage', '@id': url }, keywords: [...(a.tags ?? []), ...(a.seo_keyword ? [a.seo_keyword] : []), ...(a.seo_related ?? [])].join(', ') || undefined, inLanguage: 'en',
      },
      { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Home', item: `${SITE_URL}/` }, { '@type': 'ListItem', position: 2, name: 'News', item: `${SITE_URL}/news` }, { '@type': 'ListItem', position: 3, name: a.headline, item: url }] },
    ],
  }
}

function render(res: Response, h: Head, status: number): Response {
  const tags = `<title>${esc(h.title)}</title>
<meta name="description" content="${esc(h.description)}">
<link rel="canonical" href="${h.canonical}">
<meta name="robots" content="${h.robots}">
<meta property="og:site_name" content="${SITE_NAME}"><meta property="og:locale" content="en_KE"><meta property="og:type" content="${h.type}">
<meta property="og:title" content="${esc(h.ogTitle ?? h.title)}"><meta property="og:description" content="${esc(h.ogDescription ?? h.description)}"><meta property="og:url" content="${h.canonical}">
<meta property="og:image" content="${esc(h.image)}">${h.imageAlt ? `<meta property="og:image:alt" content="${esc(h.imageAlt)}">` : ''}
${h.published ? `<meta property="article:published_time" content="${h.published}"><meta property="article:modified_time" content="${h.modified}">` : ''}
<meta name="twitter:card" content="summary_large_image"><meta name="twitter:site" content="@oddsbora_ke"><meta name="twitter:title" content="${esc(h.ogTitle ?? h.title)}"><meta name="twitter:description" content="${esc(h.ogDescription ?? h.description)}"><meta name="twitter:image" content="${esc(h.image)}">
${h.ld.map(jsonLd).join('\n')}`
  const out = new HTMLRewriter()
    .on('title', { element: (e) => e.remove() })
    .on('meta[name="description"], meta[name="robots"], link[rel="canonical"], meta[property^="og:"], meta[name^="twitter:"]', { element: (e) => e.remove() })
    .on('head', { element: (e) => e.onEndTag((t) => t.before(tags, { html: true })) })
    .on('div#root', { element: (e) => { if (h.body) e.append(h.body, { html: true }) } })
    .transform(new Response(res.body, res))
  const r = new Response(out.body, { status, headers: out.headers })
  r.headers.set('cache-control', h.robots.startsWith('noindex') ? 'no-store' : 'public, max-age=60, s-maxage=60')
  if (h.robots.startsWith('noindex')) r.headers.set('x-robots-tag', h.robots.replace(',', ', '))
  return r
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url)
    if (url.hostname === `www.${new URL(SITE_URL).hostname}`) return Response.redirect(`${SITE_URL}${url.pathname}${url.search}`, 301)
    const raw = url.pathname
    const path = normalisePath(raw)
    if (raw !== path && request.method === 'GET') return Response.redirect(`${SITE_URL}${path}${url.search}`, 301)

    if (path === '/robots.txt') return new Response(robotsTxt(), { headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'public, max-age=3600' } })
    const sm = path.match(/^\/sitemap(?:-(pages|articles|news))?\.xml$/)
    if (sm) { try { return await sitemap(env, sm[1] ?? 'index') } catch { return new Response('Sitemap temporarily unavailable', { status: 503, headers: { 'retry-after': '300' } }) } }

    const res = await env.ASSETS.fetch(request)
    const isHtml = (res.headers.get('content-type') || '').includes('text/html')
    if (!isHtml || request.method !== 'GET') return res

    // retired routes the app redirects client-side: make it a real redirect for crawlers
    if (RETIRED.has(path) || /^\/matches\/[^/]+$/.test(path)) return Response.redirect(`${SITE_URL}/markets`, 301)

    const articleMatch = path.match(/^\/news\/([^/]+)$/)
    if (articleMatch) {
      let a: Art | null = null
      try { a = await getArticle(env, decodeURIComponent(articleMatch[1])) } catch { return res } // data outage: serve the app untouched, never a false 404
      if (!a) {
        const key = decodeURIComponent(articleMatch[1])
        let to: string | null = null
        try { to = UUID.test(key) ? null : await getRedirect(env, key) } catch { return res }
        if (to) return Response.redirect(`${SITE_URL}/news/${to}`, 301)
      }
      if (!a) return render(res, { title: 'Story not found | OddsBora', description: 'This story is not available.', canonical: `${SITE_URL}/news`, robots: 'noindex,nofollow', type: 'website', image: DEFAULT_OG_IMAGE, ld: [] }, 404)
      // one URL per story: if it was opened by id but has a slug, send crawlers to the slug URL
      if (a.slug && UUID.test(articleMatch[1])) return Response.redirect(articleUrl(a), 301)
      return render(res, headFor(a), 200)
    }

    const page = PUBLIC_PAGES[path]
    if (page) {
      return render(res, { title: page.title, description: page.description, canonical: `${SITE_URL}${path === '/' ? '/' : path}`, robots: 'index,follow,max-image-preview:large', type: 'website', image: DEFAULT_OG_IMAGE, ld: path === '/' ? organizationJsonLd() : pageJsonLd(path, page) }, 200)
    }
    if (isNoindex(path)) return render(res, { title: 'OddsBora', description: PUBLIC_PAGES['/'].description, canonical: `${SITE_URL}/`, robots: 'noindex,nofollow', type: 'website', image: DEFAULT_OG_IMAGE, ld: [] }, 200)
    return render(res, { title: 'Page not found | OddsBora', description: 'This page does not exist.', canonical: `${SITE_URL}/`, robots: 'noindex,nofollow', type: 'website', image: DEFAULT_OG_IMAGE, ld: [] }, 404)
  },
}
