// Run: node --experimental-strip-types worker/smoke.mjs   (Node 22+, no install needed)
// Runs the real worker code against a mocked Supabase and a minimal HTMLRewriter stand-in.
// It checks routing, status codes, robots, sitemaps and the head tags written for each URL.
// It does NOT test the real Cloudflare runtime: that is what a deploy preview is for.
const DAY = 86400_000, now = Date.now()
const KEY = 'sb_publishable_TESTKEY_should_never_appear_in_output'
const row = (o) => ({ id: crypto.randomUUID(), slug: null, headline: 'H', excerpt: 'Ex', content: 'Para one.\n\n## Sub\n\nPara <two> & more.', author_name: null, featured_image_url: null, featured_image_alt: null, last_material_update_at: null, updated_at: new Date(now).toISOString(), seo_title: null, seo_description: null, tags: [], category_id: null, ...o })
const DB = [
  row({ slug: 'fresh-story', headline: 'Fresh story', seo_title: 'Fresh SEO title', seo_description: 'Fresh description', status: 'PUBLISHED', published_at: new Date(now - 3600e3).toISOString(), featured_image_url: 'https://x/y-1600.jpg', featured_image_alt: 'A pitch' }),
  row({ slug: 'old-story', headline: 'Old story', status: 'PUBLISHED', published_at: new Date(now - 5 * DAY).toISOString() }),
  row({ slug: 'secret-draft', headline: 'SECRET DRAFT', status: 'DRAFT', published_at: new Date(now - 3600e3).toISOString() }),
  row({ slug: 'scheduled-future', headline: 'SECRET FUTURE', status: 'PUBLISHED', published_at: new Date(now + 5 * DAY).toISOString() }),
]
let outage = false, calls = []
globalThis.fetch = async (u, init) => {
  calls.push({ u: String(u), headers: init?.headers })
  if (outage) return new Response('boom', { status: 500 })
  const q = new URL(u).searchParams
  let rows = DB.filter((r) => {
    for (const [k, v] of q) {
      if (['select', 'order', 'limit'].includes(k)) continue
      const [op, val] = [v.slice(0, v.indexOf('.')), v.slice(v.indexOf('.') + 1)]
      if (op === 'eq' && String(r[k]) !== val) return false
      if (op === 'lte' && !(new Date(r[k]) <= new Date(val))) return false
      if (op === 'gte' && !(new Date(r[k]) >= new Date(val))) return false
    }
    return true
  })
  return new Response(JSON.stringify(rows), { status: 200 })
}
let last
globalThis.HTMLRewriter = class {
  constructor() { this.h = [] } on(s, h) { this.h.push([s, h]); return this }
  transform(res) {
    last = { head: '', root: '' }
    for (const [s, h] of this.h) {
      if (s === 'head') h.element({ onEndTag: (cb) => cb({ before: (x) => (last.head += x) }) })
      if (s === 'div#root') h.element({ append: (x) => (last.root += x) })
    }
    return res
  }
}
const { default: w } = await import('./index.ts')
const env = { SUPABASE_URL: 'https://proj.supabase.co', SUPABASE_ANON_KEY: KEY, ASSETS: { fetch: async (r) => {
  const p = new URL(r.url).pathname
  return /\.(png|ico|jpg|webmanifest)$/.test(p) ? new Response('bin', { headers: { 'content-type': 'image/png' } }) : new Response('<html><head><title>x</title></head><body><div id="root"></div></body></html>', { headers: { 'content-type': 'text/html' } })
} } }
let fails = 0
const ck = (name, ok, extra = '') => { if (!ok) fails++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${ok ? '' : '  ' + extra}`) }
const get = async (p, host = 'oddsbora.co.ke') => { last = null; const r = await w.fetch(new Request(`https://${host}${p}`), env); const t = await r.clone().text(); return { r, t, head: last?.head ?? '', root: last?.root ?? '' } }
const tag = (h, re) => (h.match(re) || [])[1]
const title = (h) => tag(h, /<title>(.*?)<\/title>/), canon = (h) => tag(h, /rel="canonical" href="([^"]*)"/), robots = (h) => tag(h, /name="robots" content="([^"]*)"/), desc = (h) => tag(h, /name="description" content="([^"]*)"/)

for (const [p, t] of [['/', 'OddsBora | AI Football'], ['/markets', 'Football Match Analysis Today'], ['/news', 'Football and Sports News'], ['/methodology', 'Methodology'], ['/editorial-policy', 'Editorial Policy']]) {
  const x = await get(p)
  ck(`${p} 200, title, desc, canonical, index`, x.r.status === 200 && title(x.head).includes(t) && desc(x.head).length > 40 && canon(x.head) === `https://oddsbora.co.ke${p}` && robots(x.head).startsWith('index') && !x.r.headers.get('x-robots-tag'), JSON.stringify([x.r.status, title(x.head), canon(x.head), robots(x.head)]))
}
const home = await get('/'); ck('/ has Organization + WebSite JSON-LD', home.head.includes('"@type":"Organization"') && home.head.includes('"@type":"WebSite"'))
for (const p of ['/admin', '/admin/desk', '/profile', '/login', '/subscription', '/register']) {
  const x = await get(p); ck(`${p} 200, noindex meta + X-Robots-Tag`, x.r.status === 200 && robots(x.head) === 'noindex,nofollow' && /noindex/.test(x.r.headers.get('x-robots-tag') || ''))
}
let x = await get('/this-page-does-not-exist'); ck('unknown route -> 404 + noindex', x.r.status === 404 && /noindex/.test(x.r.headers.get('x-robots-tag')))
x = await get('/news/fresh-story'); ck('published article 200, own title/desc/canonical, NewsArticle, text in HTML', x.r.status === 200 && title(x.head) === 'Fresh SEO title | OddsBora' && desc(x.head) === 'Fresh description' && canon(x.head) === 'https://oddsbora.co.ke/news/fresh-story' && x.head.includes('"NewsArticle"') && x.head.includes('BreadcrumbList') && x.root.includes('<h1>Fresh story</h1>') && x.root.includes('alt="A pitch"') && x.root.includes('Para &lt;two&gt; &amp; more.') && !x.root.includes('<two>'), JSON.stringify([x.r.status, title(x.head)]))
for (const s of ['secret-draft', 'scheduled-future', 'no-such-story']) { x = await get('/news/' + s); ck(`/news/${s} -> real 404 + noindex, no content leak`, x.r.status === 404 && /noindex/.test(x.r.headers.get('x-robots-tag')) && !/SECRET/.test(x.t + x.head + x.root)) }
x = await get(`/news/${DB[0].id}`); ck('article opened by id -> 301 to slug URL', x.r.status === 301 && x.r.headers.get('location') === 'https://oddsbora.co.ke/news/fresh-story', x.r.headers.get('location'))
x = await get('/robots.txt'); ck('robots.txt text, allows site, blocks only /admin, lists sitemap', x.r.status === 200 && x.r.headers.get('content-type').startsWith('text/plain') && /Allow: \//.test(x.t) && /Disallow: \/admin/.test(x.t) && !/Disallow: \/news/.test(x.t) && x.t.includes('Sitemap: https://oddsbora.co.ke/sitemap.xml'))
x = await get('/sitemap.xml'); ck('sitemap index lists 3 child sitemaps', x.r.status === 200 && (x.t.match(/<sitemap>/g) || []).length === 3)
x = await get('/sitemap-pages.xml'); ck('pages sitemap: public pages only', !/admin|login|register|profile|subscription|welcome/.test(x.t) && x.t.includes('/methodology') && x.t.includes('/markets'))
x = await get('/sitemap-articles.xml'); ck('articles sitemap: both published stories, no draft/future', x.t.includes('fresh-story') && x.t.includes('old-story') && !x.t.includes('secret-draft') && !x.t.includes('scheduled-future'))
x = await get('/sitemap-news.xml'); ck('news sitemap: only story from last 2 days', x.t.includes('fresh-story') && !x.t.includes('old-story') && !x.t.includes('secret') && x.t.includes('<news:publication_date>'))
for (const [p, h, to] of [['/news/', 'oddsbora.co.ke', 'https://oddsbora.co.ke/news'], ['/markets', 'www.oddsbora.co.ke', 'https://oddsbora.co.ke/markets'], ['/matches', 'oddsbora.co.ke', 'https://oddsbora.co.ke/markets'], ['/signals', 'oddsbora.co.ke', 'https://oddsbora.co.ke/markets']]) {
  x = await get(p, h); ck(`${h}${p} -> 301 ${to}`, x.r.status === 301 && x.r.headers.get('location') === to, x.r.headers.get('location'))
}
x = await get('/favicon.ico'); ck('static asset passes through untouched', x.r.status === 200 && x.t === 'bin')
x = await get('/icon-192.png'); ck('icon served directly (no alias needed after rename)', x.r.status === 200 && x.t === 'bin')
const post = await w.fetch(new Request('https://oddsbora.co.ke/login', { method: 'POST' }), env); ck('POST passes through', post.status === 200)
outage = true
x = await get('/news/fresh-story'); ck('Supabase outage on article -> app served (200), not a false 404', x.r.status === 200 && !x.head)
x = await get('/sitemap-articles.xml'); ck('Supabase outage on sitemap -> 503 + Retry-After, no error detail', x.r.status === 503 && x.r.headers.get('retry-after') && !/supabase|boom|500/i.test(x.t))
outage = false
ck('publishable key sent only in apikey header (not Bearer)', calls.every((c) => c.headers.apikey === KEY && !c.headers.Authorization))
ck('every Supabase request filters status=PUBLISHED and published_at<=now', calls.every((c) => c.u.includes('status=eq.PUBLISHED') && c.u.includes('published_at=lte.')))
ck('only the project REST URL is called', calls.every((c) => c.u.startsWith('https://proj.supabase.co/rest/v1/news_articles?')))
const everything = (await Promise.all(['/', '/news/fresh-story', '/sitemap.xml', '/robots.txt', '/news/nope'].map((p) => get(p).then((y) => y.t + y.head + y.root + [...y.r.headers].join(' '))))).join('')
ck('API key never appears in any response body or header', !everything.includes('TESTKEY'))
console.log(fails ? `\n${fails} FAILED` : '\nAll checks passed'); process.exit(fails ? 1 : 0)
