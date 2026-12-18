# SEO Phase 1.5: security review and deployment checklist (18 Dec 2026)

## A. Security findings
- **No private credential in the repo or its Git history.** I searched all 95 commits for service-role/secret keys (`service_role`, `sb_secret_`), JWT-shaped keys, the Smartpay key pattern and the old webhook token. Nothing found. (Pattern search, not a guarantee; GitHub secret scanning is the backstop.) No rotation needed for this reason.
- Worker output never contains a credential: tested (response bodies and headers).
- Article text is HTML-escaped; JSON-LD escapes `<`. Draft/future/missing articles return a real 404 with no content.
- Edge cache: article data is cached up to 60 s, so an unpublished story can stay visible for up to one minute. Accepted trade-off.
- Fixed: robots.txt previously blocked pages that also carry `noindex`. Google cannot read a noindex on a blocked page. Now only `/admin` is blocked; the other private pages are crawlable but `noindex` (meta + header).

## B. Supabase configuration
- Value in `wrangler.jsonc`: project URL `https://qzznjlsamqoizdjybdqs.supabase.co` and key `sb_publishable_s2DS...` = a **publishable (anon-equivalent) key**. It is not a service_role or secret key. It is the same key already in `.env.example` and shipped in the browser bundle. Public configuration, not a secret.
- The Worker needs it at runtime (the frontend gets its copy at build time via `VITE_*`), so it is not a duplicate that can be dropped.
- Fixed: the Worker used to send the key as `Authorization: Bearer`. Publishable keys are not JWTs, so that header can be rejected. It now sends `apikey` only (and Bearer only for legacy `eyJ...` keys).
- Fixed: the time used in the query changed every millisecond, so the 60 s cache never hit. Rounded to the minute.
- RLS tested in the live database (inside a transaction that was rolled back, nothing kept): with a draft article and a future-dated article inserted, the `anon` role saw only the published one. Existing policies unchanged; no new policy needed. The Worker selects only the columns it renders and filters `status=PUBLISHED` and `published_at<=now` itself as a second layer.
- Premium analysis, users, subscriptions and admin data are never queried by the Worker.
- `.env.example` still has `VITE_PUBLIC_APP_URL=https://oddsbora.oddsbora.workers.dev/`. It is only a template, but set the real value in Cloudflare build variables to `https://oddsbora.co.ke`.

## C. Cloudflare configuration
- `wrangler.jsonc`: valid JSONC (parsed). `main` = `worker/index.ts`; assets binding `ASSETS`; SPA fallback kept; `run_worker_first` runs the Worker for pages and skips `/assets`, `/hero`, `/sound`.
- Supabase auth, API and storage calls go straight from the browser to supabase.co; they never pass through the Worker. Only same-site GET page requests are touched; POST and static files pass straight through (tested).
- No separate preview/production environments are defined; both use the same vars. Preview URLs (`*.workers.dev`) will still declare `oddsbora.co.ke` as canonical, which is what you want.
- Not verifiable here: real Worker runtime, `HTMLRewriter` behaviour, `run_worker_first` negative patterns (need Wrangler 3.100+ / current 4.x; `npx wrangler deploy` uses the latest).
- Fixed: icons renamed (see F), alias code removed.

## D. Build and test results
| Check | Result |
|---|---|
| `npm install`, `npm run build`, `npm run lint`, `npm test` | **Not run.** This workspace has no network, so packages cannot be installed. Run them yourself (section G). |
| TypeScript strict + unused-code check on changed app files | Ran: no unused-code errors. (Import-alias/React type errors are expected without `node_modules`.) |
| Worker type check | Ran with a stub for `HTMLRewriter`: 1 error, a stub-typing artefact (`t` implicitly any), not a code defect. |
| `wrangler.jsonc` / `package.json` parse | Ran: valid. |
| Worker behaviour tests (`npm run test:seo`) | Ran: **36 of 36 checks passed** against the real Worker code with mocked Supabase data (published, old, draft and future-dated articles). |

## E. Route test results (worker code, mocked data; NOT the live site)
| URL | Result |
|---|---|
| `/`, `/markets`, `/news`, `/methodology`, `/editorial-policy` | 200, unique title, description, self-canonical `https://oddsbora.co.ke/...`, `index,follow`; `/` also has Organization + WebSite JSON-LD |
| `/news/<published slug>` | 200, own SEO title/description, canonical, NewsArticle + Breadcrumb JSON-LD, article text and image alt in the HTML |
| `/news/<draft>`, `/news/<future-dated>`, `/news/<missing>` | 404, noindex, no content leak |
| `/news/<uuid>` | 301 to the slug URL |
| `/admin`, `/admin/desk`, `/profile`, `/login`, `/register`, `/subscription` | 200 (the app handles sign-in), `noindex,nofollow` meta + `X-Robots-Tag` |
| unknown route | 404 + noindex |
| `/robots.txt` | text/plain, allows site, blocks `/admin`, lists the sitemap |
| `/sitemap.xml` | index of 3 sitemaps |
| `/sitemap-pages.xml` | public pages only |
| `/sitemap-articles.xml` | published stories only (no draft/future) |
| `/sitemap-news.xml` | only stories from the last 2 days |
| `www`, trailing slash, `/matches`, `/signals` | 301 to the canonical URL |
| Supabase outage | article page still served (no false 404); sitemap returns 503 + Retry-After with no detail |
Live-site testing was not possible: this workspace cannot reach oddsbora.co.ke.

## F. Remaining problems / icons
- Icons: the four files were 180/192/512/512 px PNGs named with " (1)". I renamed them to `apple-touch-icon.png`, `icon-192.png`, `icon-512.png`, `icon-maskable-512.png`. The manifest and `index.html` already used those names, so no reference edits were needed, and the Worker alias code is removed. **Commit the four new files and delete the four old ones in the same commit.**
- The Worker's `HTMLRewriter` output and the 404-status pages are untested on real Cloudflare.
- Core Web Vitals, GA4, Search Console API, Newsroom SEO panel: unchanged from Phase 1 (not done).
- `welcome` and unknown-path handling assumes the route list in `src/lib/seoRoutes.ts`; if you add a new public page, add it there or it will 404 for crawlers.

## G. Exact deployment commands (you run these)
```
git pull
npm install
npm run lint
npm test
npm run test:seo
npm run build
npx wrangler deploy --dry-run      # validates the config and bundles the Worker, deploys nothing
npx wrangler deploy                # only when you approve; I have not deployed anything
```
After deploying, check from your phone or computer:
```
curl -I https://oddsbora.co.ke/robots.txt
curl -s https://oddsbora.co.ke/sitemap.xml
curl -s https://oddsbora.co.ke/news/<your-article-slug> | grep -E "<title>|canonical|robots|NewsArticle"
curl -I https://oddsbora.co.ke/this-does-not-exist     # expect 404
curl -I https://www.oddsbora.co.ke/markets             # expect 301
```
Then log in, open Markets, an article, Profile and Admin in the browser to confirm nothing changed for users.

## H. Cloudflare dashboard actions (owner)
1. SSL/TLS -> Edge Certificates -> turn on **Always Use HTTPS**.
2. DNS: add a proxied `www` record (CNAME to `oddsbora.co.ke`) so the www -> apex redirect can run.
3. Workers -> oddsbora -> Settings -> Domains and routes: confirm `oddsbora.co.ke` points at this Worker.
4. Build variable `VITE_PUBLIC_APP_URL` = `https://oddsbora.co.ke`.
5. If you ever set dashboard variables for `SUPABASE_URL` / `SUPABASE_ANON_KEY`, keep them identical to `wrangler.jsonc`.

## I. Google Search Console (owner)
1. Add the property (Domain property + DNS TXT verification is the simplest).
2. Sitemaps -> submit `sitemap.xml`; also `sitemap-news.xml` (optional).
3. URL Inspection -> Request indexing for `/`, `/markets`, `/news`, `/methodology`, `/editorial-policy` and the newest article.
4. Rich Results Test on one article and the homepage.
5. Check back after a few days: Pages -> Indexing and Sitemaps status. No ranking or indexing is claimed until you see it there.

## Done by me vs needs the owner
- Done: key review, Git-history search, RLS test, Worker fixes, 36-check test script, icon rename, this report.
- Needs you: commit and deploy, Cloudflare and Google account steps above, running the npm commands.
