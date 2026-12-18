/**
 * OddsBora social accounts: one place for the links, the official brand marks and colours,
 * and the three layouts used around the site (icon row, follow card, menu row).
 */
export interface Social { key: 'whatsapp' | 'facebook' | 'x' | 'youtube'; name: string; handle: string; url: string; color: string; cta: string; path: string }

export const SOCIALS: Social[] = [
  {
    key: 'whatsapp', name: 'WhatsApp Channel', handle: 'OddsBora Channel', color: '#25D366', cta: 'Join our WhatsApp Channel',
    url: 'https://whatsapp.com/channel/0029Vb98u8m11ulUK60wOz2y',
    path: 'M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z',
  },
  {
    key: 'facebook', name: 'Facebook', handle: 'OddsBora', color: '#1877F2', cta: 'Follow on Facebook',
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

const by = (k: Social['key']) => SOCIALS.find((s) => s.key === k) as Social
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
 * Follow card: WhatsApp Channel as the main action (free daily picks reach people fastest there),
 * then Facebook, X and YouTube. `tone="dark"` for dark pages, `tone="light"` for white cards.
 */
export function FollowCard({ tone = 'dark', title = 'Follow OddsBora', sub = 'Free daily analysis, results and updates, where you already are.', className = '' }: { tone?: 'dark' | 'light'; title?: string; sub?: string; className?: string }) {
  const wa = by('whatsapp')
  const dark = tone === 'dark'
  return (
    <section className={`relative overflow-hidden rounded-2xl p-4 ${dark ? 'bg-gradient-to-br from-[#0a2036] to-[#06121f] text-white shadow-md' : 'border border-black/10 bg-white text-navy-950 shadow-sm'} ${className}`} aria-label="OddsBora on social media">
      {dark && <div className="pointer-events-none absolute -right-10 -top-12 h-32 w-32 rounded-full bg-[#25D366]/20 blur-[50px]" />}
      <div className="relative">
        <p className={`text-[10px] font-bold uppercase tracking-[0.2em] ${dark ? 'text-emerald-300' : 'text-emerald-600'}`}>Community</p>
        <h3 className="font-display text-lg font-bold leading-tight">{title}</h3>
        <p className={`mt-0.5 text-xs ${dark ? 'text-white/60' : 'text-slate-500'}`}>{sub}</p>

        <a href={wa.url} {...ext} className="mt-3 flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-white shadow-[0_8px_20px_-8px_rgba(37,211,102,.7)] transition duration-200 hover:-translate-y-0.5 active:scale-[.99]" style={{ backgroundColor: wa.color }}>
          <Glyph s={wa} size={26} />
          <span className="min-w-0 flex-1 leading-tight">
            <span className="block text-sm font-bold">{wa.cta}</span>
            <span className="block text-[11px] font-medium text-white/85">Picks and results, straight to your phone</span>
          </span>
          <span aria-hidden className="text-lg font-bold">›</span>
        </a>

        <div className="mt-2 grid grid-cols-3 gap-2">
          {SOCIALS.filter((s) => s.key !== 'whatsapp').map((s) => (
            <a key={s.key} href={s.url} {...ext} aria-label={`OddsBora on ${s.name}`}
              className={`flex flex-col items-center gap-1 rounded-xl border px-2 py-2.5 text-center transition duration-200 hover:-translate-y-0.5 active:scale-95 ${dark ? 'border-white/10 bg-white/[.06] hover:bg-white/10' : 'border-black/10 bg-slate-50 hover:bg-white'}`}>
              <span className={`inline-flex h-8 w-8 items-center justify-center rounded-full text-white ${dark && s.key === 'x' ? 'ring-1 ring-white/30' : ''}`} style={{ backgroundColor: s.color }}><Glyph s={s} size={16} /></span>
              <span className="text-[11px] font-semibold leading-none">{s.name}</span>
              <span className={`text-[9.5px] leading-none ${dark ? 'text-white/45' : 'text-slate-400'}`}>{s.key === 'facebook' ? 'Follow' : s.key === 'youtube' ? 'Subscribe' : s.handle}</span>
            </a>
          ))}
        </div>
      </div>
    </section>
  )
}
