# Newsroom SEO management panel: report (18 Dec 2026)

## What exists now
Article editor (`Admin > Newsroom > Articles > open a story`) has a new **Search and social (SEO)** block:
- **Generate SEO with AI** (new edge function `news-seo`): reads the real headline and body, suggests SEO title, meta description, URL, main topic, related terms, search intent, image alt text, social title and description. Nothing is saved or published. Accept all, use one, regenerate one, or reject. Accept-all asks before replacing anything already filled in.
- Search fields with live character counters (guides: 45-60 title, 120-160 description; not Google rules), URL with duplicate check and auto-redirect warning, main topic, intent, related terms.
- Google preview, desktop and mobile (approximate).
- Social sharing: separate title/description/image, with Facebook / WhatsApp / X previews. Blank = reuse SEO fields.
- Indexing: Index (default) or Do not index. Drafts are never public regardless.
- Readiness checklist (Complete / Needs attention / Not applicable). Advisory, not a score; saving drafts is never blocked. Publish/approve/schedule asks for confirmation if key SEO items are open. Real fact-check blocks (existing) are untouched.
- Internal link suggestions from published stories and public pages only; Insert writes `[anchor](/path)` into the body, which the public page renders as a link (internal paths only).
- Image caption and credit fields (shown under the picture).
Articles list: filters (All, Published, Drafts, Scheduled, Unpublished, Needs SEO attention, ...), search by headline/category/URL, author, dates, SEO n/m badge, Indexed/Noindex badge, Edit and Preview buttons. View counts shown are the existing real counters.

## Database (applied to production, additive and reversible)
Migration `news_seo_phase2`: new nullable/default columns on `news_articles`: `seo_keyword`, `seo_related`, `seo_intent`, `og_title`, `og_description`, `og_image_url`, `noindex` (default false), `image_caption`, `image_credit`. Existing columns reused: `seo_title`, `seo_description`, `slug`, `tags`, `featured_image_alt`.
New table `news_slug_redirects` (old slug -> article) filled automatically by a trigger when a published story's slug changes. RLS: public can read only rows whose story is published; admins manage.
`admin_news_save_article` extended (same logic plus new fields, slug validation, https-only social image, audit-log entry for slug changes). No existing policy was changed or weakened. Verified in transactions that were rolled back: slug change creates one redirect, reverting removes it, public sees only redirects of published stories.

## Worker (worker/index.ts)
Noindex stories: 200 with noindex meta and `X-Robots-Tag`, excluded from both sitemaps. Social overrides in og:/twitter: tags. Old slug -> 301 to the current slug (only if the story is published). Unpublished/deleted: 404, absent from sitemaps (cache up to 60 s). Caption/credit, inline internal links, keywords added to the server-rendered article.

## Tests actually run (no network, so no npm build)
- `node --experimental-strip-types worker/smoke.mjs`: 46/46 passed (mocked data).
- `node --experimental-strip-types worker/editor.smoke.mjs`: 17/17 passed (slug, checklist, link suggestions).
- TypeScript check of the changed files: no unused-code errors; remaining output is only "package not installed here" noise.
- Not run: `npm install`, `npm run build`, `npm run lint`, `npm test`, a browser test of the editor, mobile layout test, and a live call of the new AI function (needs your admin sign-in). The `news-seo` function is deployed and active, but I could not call it as an admin here.

## Not built / deferred
Search Console and Analytics integration (needs your Google access; the columns and view counts needed are in place). Per-article impressions/clicks are not shown because no real data source exists. A "clear Cloudflare cache" button (60 s cache makes it unnecessary). 410 Gone for deleted stories (404 is returned).

## To deploy (after you approve)
Commit the files, then `npm install && npm run lint && npm test && npm run test:seo && npm run build && npx wrangler deploy --dry-run`, then `npx wrangler deploy`. The database migration and the `news-seo` function are already live; they do not change anything for readers until the new code is deployed.
