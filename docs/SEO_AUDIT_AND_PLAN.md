# OddsBora SEO: audit, implementation status and keyword map

Production domain (taken from the repo's canonical, Open Graph tags and email addresses): **https://oddsbora.co.ke**
Stack: Vite + React SPA on Cloudflare (static assets, SPA fallback), data in Supabase.
Audit date: 18 Dec 2026. Search Console, Analytics and live page-speed data were not accessible to me, so nothing below claims rankings, indexing or traffic.

## 1. Audit findings

| # | Priority | Problem | Where | Impact | Fix |
|---|---|---|---|---|---|
| 1 | Critical | `index.html` hard-codes `<link rel="canonical" href="https://oddsbora.co.ke/">`. Every URL (articles, markets, about...) declares the homepage as canonical. | All routes | Google can treat every page as a duplicate of the homepage and drop it. | Worker writes the correct canonical per URL (done). |
| 2 | Critical | No `robots.txt` and no sitemap. Requests to them return the app's HTML with status 200. | /robots.txt, /sitemap.xml | Crawlers get HTML instead of rules; new articles are found slowly. | Worker serves real files (done). |
| 3 | Critical | One title/description for every URL in the HTML crawlers first receive; only the article page sets tags, and only after JavaScript runs. | All routes | Weak snippets, slow or incomplete indexing, poor link previews on WhatsApp/Facebook/X. | Worker injects per-page title, description, Open Graph, Twitter tags (done). |
| 4 | High | Article text exists only after JavaScript and a database call. | /news/:slug | Bing, AI crawlers and social scrapers see an empty page. | Worker writes headline, text and image into the HTML (done). |
| 5 | High | Unknown URLs return HTTP 200 with the app shell (soft 404). Unpublished/missing articles too. | /anything | Thin/duplicate pages indexed. | Real 404 + noindex (done). |
| 6 | High | Icons referenced as `/apple-touch-icon.png`, `/icon-192.png`, `/icon-512.png`, `/icon-maskable-512.png`, but the files in `public/` are named with " (1)". They currently return the app HTML. | head, manifest | Broken home-screen icon, PWA install, brand icon in results. | Worker aliases the names (done). Renaming the files is the clean fix. |
| 7 | High | Private pages (admin, profile, subscription, login) are crawlable and indexable. | /admin, /profile... | Private/thin pages in the index. | `noindex` meta + `X-Robots-Tag` + robots Disallow (done). |
| 8 | Medium | Retired routes (/matches, /signals, /analysis, /dashboard, /favorites) redirect only in the browser. | those paths | Soft duplicates. | 301 to /markets (done). |
| 9 | Medium | No Organization/WebSite structured data; article JSON-LD only added by JavaScript. | / , /news/:slug | No entity information for Google/AI search. | Organization + WebSite on home; NewsArticle + BreadcrumbList on articles (done). |
| 10 | Medium | www and trailing-slash variants are not redirected. | all | Duplicate URLs. | 301 in Worker (done). `www` also needs a DNS record, see owner actions. |
| 11 | Medium | No public methodology, editorial or corrections page. | n/a | Trust signal for sports/prediction content (YMYL-adjacent). | /methodology and /editorial-policy added. |
| 12 | Improvement | Match analyses live inside /markets only. There are no public per-match URLs. | Markets | No match-level search entry points. | Not built, see section 4. |
| 13 | Improvement | No category, league or team pages; category is a filter only. | News | Missed topical pages. | Not built, see section 4. |
| 14 | Improvement | Fonts load from Google Fonts with a render-blocking stylesheet. | index.html | Slower LCP on mobile. | Not changed (needs speed data first). |

## 2. Implementation status

**Implemented, tested locally (logic only)** — I ran the Worker's routing, sitemap and redirect code against mocked data; I could not run the real Cloudflare runtime or `npm run build` here.
- `worker/index.ts`: canonical host/slash redirects, robots.txt, sitemap index + pages + articles + Google News sitemap (last 2 days), per-page head tags, article prerender, JSON-LD, 404/noindex rules, icon aliases.
- `src/lib/seoRoutes.ts` (single source for page metadata), `src/lib/useSeo.ts` (keeps tags correct during in-app navigation), `Layout.tsx` hook + footer links.
- Trust pages: `/methodology`, `/editorial-policy`; linked from the footer and both mobile menus.
- `wrangler.jsonc`: runs the Worker first for page requests.

**Implemented but awaiting external confirmation** — needs a real deploy: view-source on a page, Google's Rich Results Test, Search Console sitemap submission.

**Requires owner action** — section 3.

**Not implemented, and why**
- Newsroom SEO panel and Google preview: the article table already has `seo_title`, `seo_description`, `featured_image_alt`, `slug`, `tags`; a panel needs the admin newsroom files, which I did not change in this round.
- Public per-match pages and SportsEvent schema: matches have no public URL today, and premium analysis must stay behind the subscription. Needs a design decision.
- League/team/category pages and internal-link suggestions: need enough content first; avoiding thin pages.
- Image resizing/WebP pipeline and Core Web Vitals work: no measurements available to me. Run PageSpeed Insights on /, /news and one article first.
- Search Console API dashboard in Admin: needs Google OAuth set up by the owner.
- GA4: not added; needs a Measurement ID and a cookie-consent decision (the site has a consent banner).
- Backlinks/digital PR: strategy only, no actions possible from code.

## 3. Owner actions
1. Deploy (`npm run build`, `npx wrangler deploy`). Open `https://oddsbora.co.ke/robots.txt` and `/sitemap.xml` and confirm they show text/XML, not the app.
2. In Cloudflare: turn on "Always Use HTTPS"; add a `www` DNS record (proxied) pointing at the site so the www redirect works.
3. Google Search Console: add the property (Domain property via DNS TXT is easiest), then Sitemaps -> submit `https://oddsbora.co.ke/sitemap.xml`. Then URL Inspection -> Request indexing for `/`, `/markets`, `/news`, `/about`, `/methodology`, and your newest article.
4. Check the pages with Google's Rich Results Test (NewsArticle, Organization).
5. Confirm `support@oddsbora.co.ke` is a real mailbox (the new pages publish it).
6. Rename the four icon files in `public/` to remove " (1)" (the Worker covers it meanwhile).
7. Keep article `seo_title` under ~60 characters, `seo_description` ~140-160, and always fill image alt text. Publish fewer, original, well-sourced stories.
8. Apply to Google News Publisher Center only after checking Google's current requirements; nothing here guarantees inclusion.

## 4. Keyword-to-page map
No search volumes or difficulty scores are given: I have no keyword tool access and will not invent them. "Intent" is my own judgement.

| Cluster | Main term | Related | Intent | Target page | Status |
|---|---|---|---|---|---|
| Brand | oddsbora | odds bora, oddsbora football analysis, oddsbora sports news | Navigational | `/` | Live (title/description/Organization schema) |
| Analysis | football match analysis today | match analysis, football probabilities, model vs market | Informational/transactional | `/markets` | Live |
| Method | how football predictions are calculated | model probability, edge, implied probability | Informational | `/methodology`, `/how-it-works` | Live |
| News | football news Kenya | latest football news, Premier League news, transfer news | News | `/news` + articles | Live; depends on article quality |
| Trust | OddsBora editorial policy | corrections, AI use | Navigational | `/editorial-policy` | Live |
| Match | Team A vs Team B analysis | head to head, team form | Informational | future `/matches/team-a-vs-team-b` | Not built (see 2) |
| League/team | Premier League analysis | standings, form | Informational | future `/leagues/...`, `/teams/...` | Not built |

Rule: one intent, one page. `/markets` owns "match analysis today"; articles own news terms; `/methodology` owns "how it works" terms.
