/**
 * OddsBora social accounts: one place for the links, the official brand marks and colours,
 * and the three layouts used around the site (icon row, follow card, menu row).
 */
export interface Social { key: 'whatsapp' | 'facebook' | 'x' | 'youtube'; name: string; handle: string; url: string; color: string; cta: string; path: string }

export const SOCIALS: Social[] = [
  {
    key: 'whatsapp', name: 'WhatsApp Channel', handle: '@oddsbora', color: '#25D366', cta: 'Follow our WhatsApp Channel',
    url: 'https://whatsapp.com/channel/0029Vb98u8m11ulUK60wOz2y',
    path: 'M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z',
  },
  {
    key: 'facebook', name: 'Facebook', handle: '@oddsbora_ke', color: '#1877F2', cta: 'Follow on Facebook',
    url: 'https://www.facebook.com/profile.php?id=61595552684809',
    path: 'M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z',
  },
  {
    key: 'x', name: 'X', handle: '@oddsbora_ke', color: '#000000', cta: 'Follow on X',
    url: 'https://x.com/oddsbora_ke',
    path: 'M18.901 1.153h3.68l-8.04 9.19L24 22.846h-7.406l-5.8-7.584-6.638 7.584H.474l8.6-9.83L0 1.154h7.594l5.243 6.932ZM17.61 20.644h2.039L6.486 3.24H4.298Z',
  },
  {
    key: 'youtube', name: 'YouTube', handle: '@oddsbora_ke', color: '#FF0000', cta: 'Subscribe on YouTube',
    url: 'https://youtube.com/@oddsbora_ke?si=nzrg5Im4UsZwyRTW',
    path: 'M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z',
  },
]

const ext = { target: '_blank', rel: 'noopener noreferrer' } as const

function Glyph({ s, size }: { s: Social; size: number }) {
  return <svg viewBox="0 0 24 24" width={size} height={size} fill="currentColor" aria-hidden="true"><path d={s.path} /></svg>
}

/** Round brand-colour buttons. `onDark` adds a thin light ring so the black X stays visible on dark backgrounds. */
export function SocialRow({ size = 40, onDark = false, label, className = '' }: { size?: number; onDark?: boolean; label?: string; className?: string }) {
  return (
    <div className={`flex items-center gap-2.5 ${className}`}>
      {label && <span className={`text-[11px] font-semibold uppercase tracking-[0.14em] ${onDark ? 'text-white/55' : 'text-slate-400'}`}>{label}</span>}
      {SOCIALS.map((s) => (
        <a key={s.key} href={s.url} {...ext} aria-label={`OddsBora on ${s.name}`} title={`OddsBora on ${s.name}`}
          className={`inline-flex shrink-0 items-center justify-center rounded-full text-white shadow-sm transition duration-200 hover:-translate-y-0.5 hover:shadow-md active:scale-95 focus:outline-none focus-visible:ring-2 focus-visible:ring-signal-green focus-visible:ring-offset-2 ${onDark ? 'ring-1 ring-white/25' : ''}`}
          style={{ width: size, height: size, backgroundColor: s.color }}>
          <Glyph s={s} size={Math.round(size * 0.5)} />
        </a>
      ))}
    </div>
  )
}

/**
 * Menu layout: each account as an icon with its platform and handle beside it, two to a row.
 * On shorter phone screens the text drops away and only the evenly spread icons remain,
 * so the menu never needs scrolling.
 */
export function SocialHandles({ onDark = false }: { onDark?: boolean }) {
  // Three steps by screen height: platform name plus handle, then handle only, then icons only.
  const tall = onDark ? '[@media(max-height:829px)]:hidden' : '[@media(max-height:879px)]:hidden'
  const short = onDark ? '[@media(max-height:719px)]:hidden' : '[@media(max-height:769px)]:hidden'
  const grid = onDark
    ? 'grid grid-cols-2 gap-x-3 gap-y-2.5 [@media(max-height:719px)]:flex [@media(max-height:719px)]:justify-between'
    : 'grid grid-cols-2 gap-x-3 gap-y-2.5 [@media(max-height:769px)]:flex [@media(max-height:769px)]:justify-between'
  // Menu order: WhatsApp, X, Facebook, YouTube (the other layouts keep the order of SOCIALS).
  const order: Social['key'][] = ['whatsapp', 'x', 'facebook', 'youtube']
  const ordered = order.map((k) => SOCIALS.find((x) => x.key === k)).filter((x): x is Social => !!x)
  return (
    <div className={grid}>
      {ordered.map((s) => (
        <a key={s.key} href={s.url} {...ext} aria-label={`OddsBora on ${s.name}: ${s.handle}`} className="group flex min-w-0 items-center gap-2.5">
          <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-white shadow-sm transition duration-200 group-hover:-translate-y-0.5 group-active:scale-95"
            style={{ backgroundColor: s.color, boxShadow: onDark && s.key === 'x' ? '0 0 0 1px rgba(255,255,255,.35)' : undefined }}>
            <Glyph s={s} size={18} />
          </span>
          <span className={`min-w-0 leading-tight ${short}`}>
            <span className={`block truncate text-[10px] font-semibold uppercase tracking-wider ${onDark ? 'text-white/45' : 'text-navy-950/45'} ${tall}`}>{s.key === 'whatsapp' ? 'WhatsApp' : s.name}</span>
            <span className={`block truncate text-[13px] font-semibold ${onDark ? 'text-white/85' : 'text-navy-950/85'}`}>{s.handle}</span>
          </span>
        </a>
      ))}
    </div>
  )
}

/** Quiet, flat "Follow" list for the Account page: four plain rows, no call-to-action styling. */
export function FollowList({ className = '' }: { className?: string }) {
  const label: Record<Social['key'], string> = { whatsapp: 'Follow WhatsApp Channel', facebook: 'Follow on Facebook', x: 'Follow on X', youtube: 'Subscribe on YouTube' }
  return (
    <section className={`rounded-2xl border border-black/10 bg-white p-4 shadow-sm ${className}`} aria-label="OddsBora on social media">
      <p className="text-xs font-bold uppercase tracking-wider text-slate-500">Follow OddsBora</p>
      <ul className="mt-2 divide-y divide-black/5">
        {SOCIALS.map((s) => (
          <li key={s.key}>
            <a href={s.url} {...ext} className="flex items-center gap-3 py-2.5 text-sm font-medium text-navy-950 transition hover:text-emerald-700">
              <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-white" style={{ backgroundColor: s.color }}><Glyph s={s} size={14} /></span>
              <span className="flex-1">{label[s.key]}</span>
              <span aria-hidden className="text-slate-300">›</span>
            </a>
          </li>
        ))}
      </ul>
    </section>
  )
}
