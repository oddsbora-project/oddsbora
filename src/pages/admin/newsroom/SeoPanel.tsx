import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { AlertCircle, Check, ChevronDown, Minus, Sparkles } from 'lucide-react'
import { supabase } from '@/lib/supabase'
import { SITE_URL } from '@/lib/seoRoutes'
import { type LinkCandidate, type SeoDraft, DESC_RANGE, LEN_LABEL, LEN_TONE, TITLE_RANGE, applyLink, buildChecklist, checkSummary, cleanSlug, lenState, slugify, suggestLinks } from '@/lib/seoEditor'
import { Field, Notice, btnGhost, btnPrimary, card, inp } from './ui'

interface Suggestions { seo_title: string; meta_description: string; slug: string; primary_topic: string; related_terms: string[]; search_intent: string; image_alt: string; social_title: string; social_description: string; notes: string }
type SKey = keyof Omit<Suggestions, 'notes'>

interface Props {
  d: SeoDraft; set: <K extends keyof SeoDraft>(k: K, v: SeoDraft[K]) => void
  articleId: string; savedSlug: string | null; wasPublished: boolean; categoryName: string
  sourcesCount: number; sourceNames: string[]; workflow: string | null; mediaType: string
}

const INTENTS = [['', 'Not set'], ['informational', 'Informational (explains something)'], ['news', 'News (what just happened)'], ['navigational', 'Navigational (looking for a page)'], ['transactional', 'Transactional (wants to act)']]
const cut = (s: string, n: number) => (s.length > n ? s.slice(0, n - 1).trimEnd() + '…' : s)

function Counter({ n, min, max }: { n: number; min: number; max: number }) {
  const st = lenState(n, min, max)
  return <span className={`text-[11px] font-semibold ${LEN_TONE[st]}`}>{n} characters · {LEN_LABEL[st]} <span className="font-normal text-slate-400">(aim for about {min}-{max})</span></span>
}

function Section({ title, hint, open, children }: { title: string; hint?: string; open?: boolean; children: ReactNode }) {
  return (
    <details open={open} className="group rounded-xl border border-slate-200 bg-white">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3">
        <span><span className="text-sm font-bold text-slate-800">{title}</span>{hint && <span className="mt-0.5 block text-[11px] font-normal text-slate-400">{hint}</span>}</span>
        <ChevronDown size={16} className="shrink-0 text-slate-400 transition group-open:rotate-180" />
      </summary>
      <div className="space-y-3 border-t border-slate-100 p-4">{children}</div>
    </details>
  )
}

export default function SeoPanel({ d, set, articleId, savedSlug, wasPublished, categoryName, sourcesCount, sourceNames, workflow, mediaType }: Props) {
  const [sugg, setSugg] = useState<Suggestions | null>(null)
  const [ai, setAi] = useState<{ busy: boolean; err: string | null }>({ busy: false, err: null })
  const [taken, setTaken] = useState<boolean | null>(null)
  const [device, setDevice] = useState<'desktop' | 'mobile'>('desktop')
  const [net, setNet] = useState<'facebook' | 'whatsapp' | 'x'>('facebook')
  const [cands, setCands] = useState<LinkCandidate[] | null>(null)
  const [skip, setSkip] = useState<string[]>([])

  const slug = cleanSlug(d.slug)
  useEffect(() => {
    if (!slug || slug === savedSlug) { setTaken(slug ? false : null); return }
    setTaken(null)
    const t = setTimeout(async () => {
      const [a, r] = await Promise.all([
        supabase.from('news_articles').select('id').eq('slug', slug).neq('id', articleId).limit(1),
        supabase.from('news_slug_redirects').select('old_slug').eq('old_slug', slug).neq('article_id', articleId).limit(1),
      ])
      setTaken(((a.data?.length ?? 0) + (r.data?.length ?? 0)) > 0)
    }, 450)
    return () => clearTimeout(t)
  }, [slug, savedSlug, articleId])

  const linkCount = (d.content.match(/\]\(\/[^)]*\)/g) ?? []).length
  const checks = useMemo(() => buildChecklist({ d, slugTaken: taken, sourcesCount, workflow, mediaType, hasPublishedDate: wasPublished, linkCount }), [d, taken, sourcesCount, workflow, mediaType, wasPublished, linkCount])
  const sum = checkSummary(checks)

  const FIELDS: { k: SKey; label: string; cur: string; val: string; apply: (v: string) => void }[] = sugg ? [
    { k: 'seo_title', label: 'SEO title', cur: d.seo_title, val: sugg.seo_title, apply: (v) => set('seo_title', v) },
    { k: 'meta_description', label: 'Meta description', cur: d.seo_description, val: sugg.meta_description, apply: (v) => set('seo_description', v) },
    { k: 'slug', label: 'URL', cur: d.slug, val: sugg.slug, apply: (v) => set('slug', v) },
    { k: 'primary_topic', label: 'Main search topic', cur: d.seo_keyword, val: sugg.primary_topic, apply: (v) => set('seo_keyword', v) },
    { k: 'related_terms', label: 'Related terms', cur: d.seo_related, val: sugg.related_terms.join(', '), apply: (v) => set('seo_related', v) },
    { k: 'search_intent', label: 'Search intent', cur: d.seo_intent, val: sugg.search_intent, apply: (v) => set('seo_intent', v) },
    { k: 'image_alt', label: 'Image alt text', cur: d.featured_image_alt, val: sugg.image_alt, apply: (v) => set('featured_image_alt', v) },
    { k: 'social_title', label: 'Social title', cur: d.og_title, val: sugg.social_title, apply: (v) => set('og_title', v) },
    { k: 'social_description', label: 'Social description', cur: d.og_description, val: sugg.social_description, apply: (v) => set('og_description', v) },
  ] : []

  async function generate(only?: SKey) {
    setAi({ busy: true, err: null })
    const { data, error } = await supabase.functions.invoke('news-seo', { body: {
      headline: d.headline, subtitle: d.subtitle, content: d.content, category: categoryName, competition: d.competition,
      tags: d.tags.split(',').map((t) => t.trim()).filter(Boolean), sources: sourceNames, image_alt: d.featured_image_alt,
    } })
    if (error || !data?.ok) {
      let m = data?.error as string | undefined
      if (!m && error && 'context' in error) { try { m = (await (error as unknown as { context: Response }).context.json()).error } catch { /* no body */ } }
      setAi({ busy: false, err: m || 'The SEO assistant could not be reached. Try again.' }); return
    }
    const s = data.suggestions as Suggestions
    setSugg(only ? { ...(sugg ?? s), [only]: s[only] } as Suggestions : s)
    setAi({ busy: false, err: null })
  }
  function acceptAll() {
    const rows = FIELDS.filter((f) => f.val.trim())
    const clash = rows.filter((f) => f.cur.trim() && f.cur.trim() !== f.val.trim())
    if (clash.length && !window.confirm(`These fields already have text you wrote or accepted and will be replaced:\n\n${clash.map((f) => `• ${f.label}`).join('\n')}\n\nReplace them?`)) return
    rows.forEach((f) => f.apply(f.val)); setSugg(null)
  }

  const title = d.seo_title.trim() || d.headline.trim() || 'Your headline appears here'
  const desc = d.seo_description.trim() || d.excerpt.trim() || 'Your meta description appears here. Write one sentence that tells a reader what the story covers.'
  const shownSlug = slug || 'your-story-url'
  const ogTitle = d.og_title.trim() || d.seo_title.trim() || d.headline.trim()
  const ogDesc = d.og_description.trim() || d.seo_description.trim() || d.excerpt.trim()
  const ogImg = d.og_image_url.trim() || d.featured_image_url || `${SITE_URL}/og-image.png`

  useEffect(() => {
    if (cands) return
    const el = document.getElementById('seo-links')
    if (!el) return
    const on = () => { if ((el as HTMLDetailsElement).open && !cands) supabase.from('news_articles').select('id, slug, headline, category_id, competition, tags').eq('status', 'PUBLISHED').order('published_at', { ascending: false }).limit(80).then(({ data }) => setCands((data as LinkCandidate[]) ?? [])) }
    el.addEventListener('toggle', on); return () => el.removeEventListener('toggle', on)
  }, [cands])
  const links = useMemo(() => (cands ? suggestLinks(d, articleId, cands).filter((s) => !skip.includes(s.key)) : []), [cands, d, articleId, skip])

  const tab = (on: boolean) => `rounded-full px-3 py-1 text-[11px] font-bold ${on ? 'bg-slate-800 text-white' : 'bg-slate-100 text-slate-600'}`

  return (
    <div className="space-y-3">
      <section className={`${card} space-y-3`}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div><h3 className="text-sm font-bold text-slate-800">Search and social (SEO)</h3><p className="text-[11px] text-slate-400">{sum.done} of {sum.total} checks complete. Advisory only: nothing here guarantees a Google position.</p></div>
          <button className={btnPrimary} disabled={ai.busy} onClick={() => generate()}><Sparkles size={14} /> {ai.busy ? 'Reading the article…' : 'Generate SEO with AI'}</button>
        </div>
        <div className="h-1.5 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-emerald-500 transition-all" style={{ width: `${sum.total ? (sum.done / sum.total) * 100 : 0}%` }} /></div>
        {ai.err && <Notice kind="error">{ai.err}</Notice>}
        {sugg && (
          <div className="space-y-2 rounded-lg border border-emerald-200 bg-emerald-50/40 p-3">
            <div className="flex flex-wrap items-center justify-between gap-2"><p className="text-xs font-bold text-emerald-800">AI suggestions. Nothing is saved or published until you choose.</p>
              <div className="flex gap-2"><button className={btnPrimary} onClick={acceptAll}>Accept all</button><button className={btnGhost} onClick={() => setSugg(null)}>Reject</button></div></div>
            {sugg.notes && <Notice kind="warn">{sugg.notes}</Notice>}
            {FIELDS.map((f) => (
              <div key={f.k} className="rounded-lg bg-white p-2.5 text-xs">
                <p className="font-bold text-slate-500">{f.label}</p>
                <p className={`mt-0.5 ${f.val ? 'text-slate-800' : 'italic text-slate-400'}`}>{f.val || 'No suggestion (not enough information in the article)'}</p>
                {f.cur.trim() && f.cur.trim() !== f.val.trim() && <p className="mt-0.5 text-slate-400">Now: {cut(f.cur, 120)}</p>}
                <div className="mt-1.5 flex gap-2">
                  <button className="font-bold text-emerald-700 disabled:text-slate-300" disabled={!f.val.trim()} onClick={() => f.apply(f.val)}>Use this</button>
                  <button className="font-bold text-slate-500" disabled={ai.busy} onClick={() => generate(f.k)}>Regenerate</button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <Section title="Search appearance" hint="Title, description, URL and topic" open>
        <Field label="SEO title"><input className={inp} maxLength={120} value={d.seo_title} onChange={(e) => set('seo_title', e.target.value)} placeholder={d.headline} /></Field>
        <Counter n={d.seo_title.length} min={TITLE_RANGE[0]} max={TITLE_RANGE[1]} />
        <Field label="Meta description"><textarea className={inp} rows={3} maxLength={200} value={d.seo_description} onChange={(e) => set('seo_description', e.target.value)} /></Field>
        <Counter n={d.seo_description.length} min={DESC_RANGE[0]} max={DESC_RANGE[1]} />
        <Field label="URL" hint={`${SITE_URL}/news/${shownSlug}`}>
          <div className="flex gap-2"><input className={inp} value={d.slug} onChange={(e) => set('slug', e.target.value.toLowerCase().replace(/\s+/g, '-'))} placeholder="Created automatically when you publish" />
            <button type="button" className={btnGhost} onClick={() => set('slug', slugify(d.headline))} disabled={!d.headline.trim()}>Suggest</button></div>
        </Field>
        {taken === true && <Notice kind="error">That URL is already used by another story. Choose a different one.</Notice>}
        {taken === false && slug && <p className="text-[11px] font-semibold text-emerald-700">URL is available.</p>}
        {wasPublished && slug && savedSlug && slug !== savedSlug && <Notice kind="warn">This story is already published. When you save, the old link keeps working: it will redirect permanently to the new one.</Notice>}
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Main search topic" hint="What would a reader type to find this?"><input className={inp} maxLength={120} value={d.seo_keyword} onChange={(e) => set('seo_keyword', e.target.value)} placeholder="e.g. Premier League match results" /></Field>
          <Field label="Search intent"><select className={inp} value={d.seo_intent} onChange={(e) => set('seo_intent', e.target.value)}>{INTENTS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></Field>
        </div>
        <Field label="Related terms (comma separated, up to 10)" hint="Only terms that genuinely belong in the story. Do not repeat them to rank."><input className={inp} value={d.seo_related} onChange={(e) => set('seo_related', e.target.value)} /></Field>
      </Section>

      <Section title="Google preview" hint="Approximate. Google may rewrite titles and descriptions." open>
        <div className="flex gap-2"><button className={tab(device === 'desktop')} onClick={() => setDevice('desktop')}>Desktop</button><button className={tab(device === 'mobile')} onClick={() => setDevice('mobile')}>Mobile</button></div>
        <div className={`rounded-lg border border-slate-200 bg-white p-3 ${device === 'mobile' ? 'max-w-[360px]' : 'max-w-[600px]'}`}>
          <div className="flex items-center gap-2"><span className="flex h-6 w-6 items-center justify-center rounded-full bg-slate-100 text-[10px] font-bold text-slate-600">OB</span>
            <div className="min-w-0 leading-tight"><p className="text-xs text-slate-800">OddsBora</p><p className="truncate text-[11px] text-slate-500">oddsbora.co.ke › news › {shownSlug}</p></div></div>
          <p className={`mt-1.5 font-medium leading-snug text-[#1a0dab] ${device === 'mobile' ? 'line-clamp-2 text-[17px]' : 'text-xl'}`}>{device === 'mobile' ? title : cut(title, 62)}</p>
          <p className={`mt-1 text-slate-600 ${device === 'mobile' ? 'line-clamp-3 text-[13px]' : 'text-sm'}`}>{device === 'mobile' ? desc : cut(desc, 160)}</p>
        </div>
        {!d.seo_title.trim() && <p className="text-[11px] text-slate-500">No SEO title yet: search results would use the headline.</p>}
        {!d.seo_description.trim() && <p className="text-[11px] text-slate-500">No meta description yet: search results would use the excerpt or the start of the article.</p>}
        {d.featured_image_url && d.featured_image_alt.trim().length < 10 && <p className="text-[11px] font-semibold text-amber-700">The image has no useful description (alt text).</p>}
      </Section>

      <Section title="Social sharing" hint="How the story looks when shared. Leave blank to reuse the SEO fields.">
        <Field label="Social title"><input className={inp} maxLength={120} value={d.og_title} onChange={(e) => set('og_title', e.target.value)} placeholder={d.seo_title || d.headline} /></Field>
        <Field label="Social description"><textarea className={inp} rows={2} maxLength={200} value={d.og_description} onChange={(e) => set('og_description', e.target.value)} placeholder={d.seo_description || d.excerpt} /></Field>
        <Field label="Social image link (optional)" hint="A public https:// link. Leave blank to use the featured image (already processed with the OddsBora branding)."><input className={inp} value={d.og_image_url} onChange={(e) => set('og_image_url', e.target.value)} placeholder="https://" /></Field>
        <div className="flex gap-2">{(['facebook', 'whatsapp', 'x'] as const).map((n) => <button key={n} className={tab(net === n)} onClick={() => setNet(n)}>{n === 'x' ? 'X' : n[0].toUpperCase() + n.slice(1)}</button>)}</div>
        {net === 'whatsapp' ? (
          <div className="flex max-w-[360px] overflow-hidden rounded-lg bg-[#e7f8d9]"><img src={ogImg} alt="" className="h-20 w-20 shrink-0 object-cover" /><div className="min-w-0 p-2"><p className="line-clamp-1 text-xs font-bold text-slate-800">{ogTitle || 'Title'}</p><p className="line-clamp-2 text-[11px] text-slate-600">{ogDesc}</p><p className="text-[10px] text-slate-400">oddsbora.co.ke</p></div></div>
        ) : (
          <div className={`max-w-[420px] overflow-hidden ${net === 'x' ? 'rounded-2xl border border-slate-200' : 'border border-slate-300 bg-slate-50'}`}>
            <img src={ogImg} alt="" className="aspect-[1.91/1] w-full object-cover" />
            <div className="p-2.5">{net === 'facebook' && <p className="text-[10px] uppercase text-slate-500">oddsbora.co.ke</p>}<p className="line-clamp-2 text-sm font-bold text-slate-900">{ogTitle || 'Title'}</p><p className="line-clamp-2 text-xs text-slate-600">{ogDesc}</p>{net === 'x' && <p className="mt-0.5 text-[11px] text-slate-400">oddsbora.co.ke</p>}</div>
          </div>
        )}
        <p className="text-[11px] text-slate-400">Facebook, WhatsApp and X read the same social tags. Platforms cache previews, so a change may take a while to appear.</p>
      </Section>

      <Section title="Indexing" hint="Whether search engines may list this story">
        <label className="flex items-start gap-2 text-sm text-slate-700"><input type="radio" name="idx" className="mt-1" checked={!d.noindex} onChange={() => set('noindex', false)} /><span><b>Index this article</b> (recommended for stories that meet our editorial standards)</span></label>
        <label className="flex items-start gap-2 text-sm text-slate-700"><input type="radio" name="idx" className="mt-1" checked={d.noindex} onChange={() => set('noindex', true)} /><span><b>Do not index</b>. The story stays readable by anyone with the link, but it is left out of the sitemaps and marked noindex.</span></label>
        {d.noindex && <Notice kind="warn">Noindex asks search engines to drop the page. It is a request, not a guarantee, and removal is not immediate. Drafts are never indexed whatever you choose here.</Notice>}
        <p className="text-[11px] text-slate-500">Canonical URL: {SITE_URL}/news/{shownSlug}</p>
      </Section>

      <Section title={`Readiness checklist (${sum.done}/${sum.total})`} hint="Save drafts any time. Fix what matters before publishing.">
        <ul className="space-y-1.5">
          {checks.map((c) => (
            <li key={c.id} className="flex items-start gap-2 text-xs">
              {c.state === 'ok' ? <Check size={15} className="mt-px shrink-0 text-emerald-600" /> : c.state === 'attention' ? <AlertCircle size={15} className="mt-px shrink-0 text-amber-600" /> : <Minus size={15} className="mt-px shrink-0 text-slate-300" />}
              <span><span className={c.state === 'na' ? 'text-slate-400' : 'font-semibold text-slate-700'}>{c.label}</span>{c.state !== 'ok' && c.hint && <span className="block text-[11px] text-slate-400">{c.state === 'na' ? 'Not applicable. ' : ''}{c.hint}</span>}</span>
            </li>
          ))}
        </ul>
        <p className="text-[11px] text-slate-400">A complete checklist does not guarantee rankings, and it never replaces the fact-check results and editorial review above.</p>
      </Section>

      <details id="seo-links" className="group rounded-xl border border-slate-200 bg-white">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3"><span><span className="text-sm font-bold text-slate-800">Internal links</span><span className="mt-0.5 block text-[11px] text-slate-400">Suggestions from published OddsBora pages only</span></span><ChevronDown size={16} className="text-slate-400 transition group-open:rotate-180" /></summary>
        <div className="space-y-2 border-t border-slate-100 p-4">
          {!cands ? <p className="text-xs text-slate-400">Looking at published stories…</p> : links.length === 0 ? <p className="text-xs text-slate-500">No strong matches yet. Links are only suggested when they are genuinely related.</p> : links.map((s) => (
            <div key={s.key} className="rounded-lg border border-slate-200 p-2.5 text-xs">
              <p className="font-bold text-slate-800">{s.title}</p><p className="text-slate-400">{s.path}</p>
              <p className="mt-1 text-slate-600">Anchor text: <b>{s.anchor}</b> {s.inText ? '(found in your text)' : '(added as a "Related reading" line)'}</p><p className="text-slate-500">{s.reason}</p>
              <div className="mt-1.5 flex gap-3"><button className="font-bold text-emerald-700" onClick={() => { set('content', applyLink(d.content, s)); setSkip((x) => [...x, s.key]) }}>Insert</button><button className="font-bold text-slate-500" onClick={() => setSkip((x) => [...x, s.key])}>Reject</button></div>
            </div>
          ))}
          <p className="text-[11px] text-slate-400">Links are written into the body as [anchor](/path). Admin pages and members-only content are never suggested.</p>
        </div>
      </details>
    </div>
  )
}
