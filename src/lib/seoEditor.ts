/** Pure helpers for the Newsroom SEO panel: slug, length states, readiness checklist, internal-link suggestions. */

export interface SeoDraft {
  headline: string; subtitle: string; excerpt: string; content: string; category_id: string; competition: string; tags: string
  featured_image_url: string; featured_image_alt: string; image_caption: string; image_credit: string
  seo_title: string; seo_description: string; slug: string; seo_keyword: string; seo_related: string; seo_intent: string
  og_title: string; og_description: string; og_image_url: string; noindex: boolean
}

const STOP = new Set(['the', 'a', 'an', 'of', 'in', 'on', 'at', 'to', 'and', 'for', 'as', 'is', 'are', 'with', 'by', 'from', 'after', 'its', 'his', 'her'])

/** Lowercase, hyphen-separated, readable. Drops filler words, keeps at most 8 words and 70 characters. */
export function slugify(text: string): string {
  const words = text.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim().split(' ').filter(Boolean)
  const kept = words.filter((w) => !STOP.has(w))
  const use = (kept.length >= 3 ? kept : words).slice(0, 8)
  return use.join('-').slice(0, 70).replace(/-+$/g, '')
}
export const cleanSlug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')

export type LenState = 'missing' | 'short' | 'good' | 'long'
export const lenState = (n: number, min: number, max: number): LenState => (n === 0 ? 'missing' : n < min ? 'short' : n > max ? 'long' : 'good')
export const LEN_LABEL: Record<LenState, string> = { missing: 'Missing', short: 'A little short', good: 'Good length', long: 'May be cut off' }
export const LEN_TONE: Record<LenState, string> = { missing: 'text-slate-500', short: 'text-slate-500', good: 'text-emerald-700', long: 'text-amber-700' }

export const TITLE_RANGE = [45, 60] as const
export const DESC_RANGE = [120, 160] as const

export interface Check { id: string; label: string; state: 'ok' | 'attention' | 'na'; hint?: string }
export interface CheckInput {
  d: SeoDraft; slugTaken: boolean | null; sourcesCount: number; workflow: string | null; mediaType: string; hasPublishedDate: boolean; linkCount: number
}
const words = (s: string) => s.trim().split(/\s+/).filter(Boolean).length

/** Advisory checklist. It is not a ranking score and never blocks saving a draft. */
export function buildChecklist({ d, slugTaken, sourcesCount, workflow, mediaType, hasPublishedDate, linkCount }: CheckInput): Check[] {
  const t = d.seo_title.trim(), m = d.seo_description.trim()
  const sourced = workflow === 'match' || workflow === 'general'
  const c = (id: string, label: string, ok: boolean, hint?: string, na = false): Check => ({ id, label, state: na ? 'na' : ok ? 'ok' : 'attention', hint })
  return [
    c('headline', 'Headline written', d.headline.trim().length >= 8, 'A clear headline of at least 8 characters.'),
    c('content', 'Original article body', words(d.content) >= 120, 'Add more reporting or analysis. Short stories rarely help readers or search.'),
    c('seo_title', 'SEO title', t.length > 0, 'Add a title for search results, or use Generate SEO with AI.'),
    c('seo_desc', 'Meta description', m.length > 0, 'Add a short summary for search results.'),
    c('slug', 'Readable URL, not used by another story', d.slug.trim() ? slugTaken !== true : true, slugTaken ? 'This URL belongs to another story.' : 'A URL is created automatically when you publish, or set one here.'),
    c('topic', 'Main search topic identified', d.seo_keyword.trim().length > 0, 'Name the topic readers would search for.'),
    c('category', 'Sport category chosen', !!d.category_id, 'Required before publishing.'),
    c('image', 'Featured image added', !!d.featured_image_url || mediaType === 'video', 'Stories with a picture share better.'),
    c('alt', 'Image has descriptive alt text', d.featured_image_alt.trim().length >= 10, 'Describe what the picture shows, in one sentence.', !d.featured_image_url),
    c('sources', 'Sources listed', sourcesCount > 0, 'Match and general stories need at least one source.', !sourced),
    c('links', 'Internal links considered', linkCount > 0, 'Optional. Link to related OddsBora stories or pages where it helps the reader.'),
    c('date', 'Publication details', true, 'The publication date is set when you publish and is never changed afterwards.', !hasPublishedDate),
  ]
}
export const checkSummary = (cs: Check[]) => { const app = cs.filter((x) => x.state !== 'na'); return { done: app.filter((x) => x.state === 'ok').length, total: app.length } }

/** Lightweight readiness for list rows (needs only the columns a list loads). */
export function quickChecks(a: { headline: string; seo_title: string | null; seo_description: string | null; seo_keyword: string | null; category_id: string | null; featured_image_url: string | null; featured_image_alt: string | null }) {
  const items = [
    { id: 'SEO title', ok: !!a.seo_title?.trim() }, { id: 'Meta description', ok: !!a.seo_description?.trim() }, { id: 'Main topic', ok: !!a.seo_keyword?.trim() },
    { id: 'Category', ok: !!a.category_id }, { id: 'Image', ok: !!a.featured_image_url },
    ...(a.featured_image_url ? [{ id: 'Image alt text', ok: (a.featured_image_alt?.trim().length ?? 0) >= 10 }] : []),
  ]
  return { done: items.filter((i) => i.ok).length, total: items.length, missing: items.filter((i) => !i.ok).map((i) => i.id) }
}

export interface LinkCandidate { id: string; slug: string | null; headline: string; category_id: string | null; competition: string | null; tags: string[] | null }
export interface LinkSuggestion { key: string; title: string; path: string; anchor: string; inText: boolean; reason: string }

const STATIC_PAGES = [
  { path: '/methodology', title: 'How OddsBora analyses football matches', terms: ['probability', 'probabilities', 'model', 'edge', 'implied'], reason: 'Explains the probabilities mentioned in this story.' },
  { path: '/markets', title: 'Match analysis on OddsBora Markets', terms: ['match analysis', 'prediction', 'predictions', 'odds'], reason: 'Readers can see the full analysis for upcoming matches.' },
  { path: '/editorial-policy', title: 'OddsBora editorial policy', terms: ['reported', 'rumour', 'rumours', 'unconfirmed'], reason: 'Explains how reports and rumours are handled.' },
]

/** Suggests links to published public pages only (never admin or members-only routes). */
export function suggestLinks(d: SeoDraft, selfId: string, cands: LinkCandidate[], max = 6): LinkSuggestion[] {
  const body = d.content, low = body.toLowerCase(), out: (LinkSuggestion & { score: number })[] = []
  const myTags = d.tags.split(',').map((t) => t.trim().toLowerCase()).filter(Boolean)
  for (const c of cands) {
    if (c.id === selfId || !c.slug) continue
    const path = `/news/${c.slug}`
    if (body.includes(`](${path})`)) continue
    const phrases = [...(c.tags ?? []), c.competition ?? ''].map((p) => p.trim()).filter((p) => p.length >= 4)
    let anchor = '', reason = '', score = 0
    for (const p of phrases) { const i = low.indexOf(p.toLowerCase()); if (i >= 0 && !body.slice(Math.max(0, i - 1), i).includes('[')) { anchor = body.slice(i, i + p.length); reason = `Your text mentions "${anchor}", the subject of this related story.`; score += 3; break } }
    const shared = (c.tags ?? []).filter((t) => myTags.includes(t.toLowerCase()))
    if (shared.length) { score += 2 * shared.length; reason ||= `Shares the tag "${shared[0]}".` }
    if (c.competition && d.competition && c.competition.toLowerCase() === d.competition.toLowerCase()) { score += 2; reason ||= `Same competition (${c.competition}).` }
    if (c.category_id && c.category_id === d.category_id) score += 1
    if (score < 3) continue
    out.push({ key: c.id, title: c.headline, path, anchor: anchor || c.headline, inText: !!anchor, reason: reason || 'Related story in the same sport.', score })
  }
  for (const p of STATIC_PAGES) {
    if (body.includes(`](${p.path})`)) continue
    const hit = p.terms.find((t) => new RegExp(`\\b${t}\\b`, 'i').test(body)); if (!hit) continue
    const i = low.indexOf(hit.toLowerCase())
    out.push({ key: p.path, title: p.title, path: p.path, anchor: body.slice(i, i + hit.length), inText: true, reason: p.reason, score: 2 })
  }
  return out.sort((a, b) => b.score - a.score).slice(0, max).map(({ score: _s, ...r }) => r)
}

/** Inserts the link into the article text: around the matching words, or as a closing "Related reading" line. */
export function applyLink(content: string, s: LinkSuggestion): string {
  const link = `[${s.anchor}](${s.path})`
  if (s.inText) { const i = content.toLowerCase().indexOf(s.anchor.toLowerCase()); if (i >= 0) return content.slice(0, i) + link + content.slice(i + s.anchor.length) }
  return `${content.trimEnd()}\n\nRelated reading: ${link}`
}
