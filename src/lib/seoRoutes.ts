/**
 * One source of truth for page metadata. The Cloudflare Worker (worker/index.ts) uses it to
 * write the right <title>, description, canonical and robots into the HTML that crawlers receive,
 * and `useSeo` uses it to keep the same tags correct while a visitor navigates inside the app.
 * Keep this file free of imports so the Worker bundle stays small.
 */
export const SITE_URL = 'https://oddsbora.co.ke'
export const SITE_NAME = 'OddsBora'
export const DEFAULT_OG_IMAGE = `${SITE_URL}/og-image.png`

export interface PageSeo { title: string; description: string; robots?: 'index' | 'noindex'; type?: 'website' | 'article'; modified?: string }

/** Public, indexable pages. */
export const PUBLIC_PAGES: Record<string, PageSeo> = {
  '/': {
    title: 'OddsBora | AI Football Analysis, Probabilities and Sports News',
    description: 'OddsBora is an AI sports intelligence platform from Kenya. Researched football match analysis that sets the model\'s probability against the market\'s, plus verified sports news.',
  },
  '/markets': {
    title: 'Football Match Analysis Today | OddsBora Markets',
    description: 'Daily football match analysis with model probabilities, market comparison, team form and a verified track record. Free daily analyses, with more on paid plans.',
  },
  '/news': {
    title: 'Football and Sports News | OddsBora Newsroom',
    description: 'Football, basketball, rugby and more. Every OddsBora story lists its sources and is reviewed by editors before it is published.',
  },
  '/features': {
    title: 'Features | OddsBora Sports Intelligence',
    description: 'What OddsBora offers: researched match analysis, model versus market probabilities, a verified performance record and a sports newsroom.',
  },
  '/how-it-works': {
    title: 'How OddsBora Football Analysis Works',
    description: 'How OddsBora researches a match, turns data into probabilities, removes the bookmaker margin from odds and measures the result.',
  },
  '/about': {
    title: 'About OddsBora | AI Sports Intelligence from Kenya',
    description: 'Who OddsBora is, what we publish, how we keep our record honest and how to contact us.',
  },
  '/methodology': {
    title: 'Football Analysis Methodology | How OddsBora Calculates Probabilities',
    description: 'How OddsBora researches football matches, what model probability and edge mean, how results are settled and what the limits of any prediction are.',
    modified: '2026-12-21',
  },
  '/editorial-policy': {
    title: 'Editorial Policy, Corrections and AI Use | OddsBora',
    description: 'How OddsBora newsroom stories are researched, sourced, reviewed and corrected, and how AI is used under human editorial oversight.',
    modified: '2026-12-21',
  },
  '/responsible-use': {
    title: 'Responsible Use and 18+ Notice | OddsBora',
    description: 'OddsBora is for adults aged 18 and over. Information on responsible use and where to get help.',
  },
  '/privacy-policy': { title: 'Privacy Policy | OddsBora', description: 'How OddsBora, owned and operated by S-Sports Ventures Capital, collects, uses and protects your personal data under Kenya\'s Data Protection Act.', modified: '2026-12-21' },
  '/terms-of-service': { title: 'Terms of Service | OddsBora', description: 'The terms that apply when you use OddsBora: eligibility, plans and payments, acceptable use, and how your account can be closed.', modified: '2026-12-21' },
  '/cookie-policy': { title: 'Cookie Policy | OddsBora', description: 'The cookies and similar technologies OddsBora uses, why we use them, and how to manage your cookie choices.', modified: '2026-12-21' },
}

/** Pages that exist but must not be indexed (sign-in flows, member and admin areas). */
export const NOINDEX_EXACT = new Set(['/login', '/register', '/forgot-password', '/account-deleted', '/welcome', '/performance', '/notifications', '/profile', '/subscription', '/delete-account'])
export const NOINDEX_PREFIX = ['/admin']
/** Retired routes that the app redirects to /markets. */
export const RETIRED = new Set(['/dashboard', '/matches', '/signals', '/analysis', '/favorites'])

export const normalisePath = (p: string) => (p.length > 1 ? p.replace(/\/+$/, '') : p) || '/'

export function isNoindex(path: string) {
  return NOINDEX_EXACT.has(path) || NOINDEX_PREFIX.some((x) => path === x || path.startsWith(x + '/'))
}

export const SOCIAL_PROFILES = [
  'https://www.facebook.com/profile.php?id=61595552684809',
  'https://x.com/oddsbora_ke',
  'https://whatsapp.com/channel/0029Vb98u8m11ulUK60wOz2y',
  'https://youtube.com/@oddsbora_ke',
]

export function organizationJsonLd() {
  return [
    {
      '@context': 'https://schema.org', '@type': 'Organization', '@id': `${SITE_URL}/#organization`, name: SITE_NAME, url: SITE_URL,
      logo: { '@type': 'ImageObject', url: `${SITE_URL}/oddsbora-logo.png` }, sameAs: SOCIAL_PROFILES,
      parentOrganization: { '@type': 'Organization', name: 'S-Sports Ventures Capital' },
      description: 'AI sports intelligence platform publishing football match analysis and sports news from Kenya.',
    },
    { '@context': 'https://schema.org', '@type': 'WebSite', '@id': `${SITE_URL}/#website`, url: SITE_URL, name: SITE_NAME, inLanguage: 'en-KE', publisher: { '@id': `${SITE_URL}/#organization` } },
  ]
}

/** Structured data for a plain page: tells search engines what the page is, who publishes it and when it last changed. */
export function pageJsonLd(path: string, page: PageSeo) {
  const url = `${SITE_URL}${path === '/' ? '/' : path}`
  return [{
    '@context': 'https://schema.org', '@type': 'WebPage', '@id': `${url}#webpage`, url, name: page.title, description: page.description, inLanguage: 'en-KE',
    isPartOf: { '@id': `${SITE_URL}/#website` }, publisher: { '@id': `${SITE_URL}/#organization` },
    ...(page.modified ? { dateModified: page.modified } : {}),
  }]
}
