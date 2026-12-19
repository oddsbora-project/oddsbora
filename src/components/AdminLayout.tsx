import { useEffect, useRef, useState } from 'react'
import { Link, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '@/lib/auth-context'
import { Palette, Check, LayoutDashboard, CalendarClock, LineChart, Target, Users, ScrollText, Lightbulb, Radar, Crown, BadgeCheck, Flag, ArrowLeft, LogOut, Search, Wallet, Image, Newspaper, Trophy, Sparkles, Banknote } from 'lucide-react'
import { supabase } from '@/lib/supabase'

const ADMIN_NAV = [
  { to: '/admin', label: 'Overview', icon: LayoutDashboard, exact: true },
  { to: '/admin/desk', label: 'Analysis Desk', icon: Radar },
  { to: '/admin/posters', label: 'Poster Studio', icon: Image },
  { to: '/admin/win-posters', label: 'Win Posters', icon: Trophy },
  { to: '/admin/newsroom', label: 'Newsroom', icon: Newspaper },
  { to: '/admin/results', label: 'Results', icon: Flag },
  { to: '/admin/matches', label: 'Matches', icon: CalendarClock },
  { to: '/admin/tips', label: 'Tips', icon: Lightbulb },
  { to: '/admin/odds', label: 'Odds', icon: LineChart },
  { to: '/admin/odds-finder', label: 'Odds finder', icon: Search },
  { to: '/admin/subscriptions', label: 'Subscriptions', icon: Wallet },
  { to: '/admin/predictions', label: 'Predictions', icon: Target },
  { to: '/admin/members', label: 'Memberships', icon: BadgeCheck },
  { to: '/admin/users', label: 'Users', icon: Users },
  { to: '/admin/seasonal', label: 'Seasonal', icon: Sparkles },
  { to: '/admin/audit', label: 'Audit Logs', icon: ScrollText },
]

// Admin-only themes. Colours come from variables; older admin pages (written for a dark look) are re-coloured
// for the light themes so every page stays readable.
const THEMES = [
  { id: 'light', label: 'Light', sw: ['#f6f8fb', '#ffffff', '#059669'] },
  { id: 'dark', label: 'Dark', sw: ['#0b0f17', '#141a26', '#10b981'] },
  { id: 'midnight', label: 'Midnight', sw: ['#060d1f', '#0d1830', '#38bdf8'] },
  { id: 'sand', label: 'Sand', sw: ['#faf6ee', '#fffdf8', '#b45309'] },
] as const
type ThemeId = (typeof THEMES)[number]['id']
const STORE = 'oddsbora-admin-theme'

const V = (bg: string, surf: string, surf2: string, border: string, text: string, text2: string, muted: string, btn: string) =>
  `--bg:${bg};--surface:${surf};--surface2:${surf2};--border:${border};--text:${text};--text2:${text2};--muted:${muted};--btn:${btn};`
const CSS = `
.admin-root { background:var(--bg); color:var(--text); }
.admin-root[data-theme="light"] { ${V('#f6f8fb', '#ffffff', '#f1f5f9', '#e2e8f0', '#0f172a', '#334155', '#64748b', '#0f172a')} }
.admin-root[data-theme="dark"] { ${V('#0b0f17', '#141a26', '#1c2433', '#273044', '#f1f5f9', '#cbd5e1', '#8795ad', '#059669')} color-scheme:dark; }
.admin-root[data-theme="midnight"] { ${V('#060d1f', '#0d1830', '#14213f', '#1f2f52', '#e8eefc', '#b6c3e0', '#7587ad', '#0284c7')} color-scheme:dark; }
.admin-root[data-theme="sand"] { ${V('#faf6ee', '#fffdf8', '#f3ece0', '#e6dccb', '#2b2418', '#5c5240', '#8b7f69', '#3b3226')} }

/* generic remap for every theme except the default light one */
.admin-root:not([data-theme="light"]) .bg-white { background:var(--surface) !important; }
.admin-root:not([data-theme="light"]) .bg-slate-50, .admin-root:not([data-theme="light"]) [class*="bg-slate-50/"],
.admin-root:not([data-theme="light"]) .bg-slate-100, .admin-root:not([data-theme="light"]) [class*="bg-slate-200/"] { background:var(--surface2) !important; }
.admin-root:not([data-theme="light"]) .bg-slate-900 { background:var(--btn) !important; }
.admin-root:not([data-theme="light"]) .border-slate-200 { border-color:var(--border) !important; }
.admin-root:not([data-theme="light"]) .text-slate-900, .admin-root:not([data-theme="light"]) .text-slate-800 { color:var(--text) !important; }
.admin-root:not([data-theme="light"]) .text-slate-700, .admin-root:not([data-theme="light"]) .text-slate-600 { color:var(--text2) !important; }
.admin-root:not([data-theme="light"]) .text-slate-500, .admin-root:not([data-theme="light"]) .text-slate-400, .admin-root:not([data-theme="light"]) .text-slate-300 { color:var(--muted) !important; }
.admin-root:not([data-theme="light"]) .hover\:bg-slate-50:hover, .admin-root:not([data-theme="light"]) .hover\:bg-slate-100:hover { background:var(--surface2) !important; }
.admin-root:not([data-theme="light"]) input, .admin-root:not([data-theme="light"]) select, .admin-root:not([data-theme="light"]) textarea { background:var(--surface) !important; color:var(--text) !important; border-color:var(--border) !important; }

/* tinted status colours on dark themes */
.admin-root[data-theme="dark"] .bg-emerald-50, .admin-root[data-theme="midnight"] .bg-emerald-50, .admin-root[data-theme="dark"] .bg-emerald-100, .admin-root[data-theme="midnight"] .bg-emerald-100 { background:rgba(16,185,129,.16) !important; }
.admin-root[data-theme="dark"] .bg-amber-50, .admin-root[data-theme="midnight"] .bg-amber-50 { background:rgba(245,158,11,.16) !important; }
.admin-root[data-theme="dark"] .bg-red-50, .admin-root[data-theme="midnight"] .bg-red-50 { background:rgba(239,68,68,.16) !important; }
.admin-root[data-theme="dark"] .bg-violet-50, .admin-root[data-theme="midnight"] .bg-violet-50 { background:rgba(139,92,246,.18) !important; }
.admin-root[data-theme="dark"] .bg-sky-50, .admin-root[data-theme="midnight"] .bg-sky-50 { background:rgba(14,165,233,.16) !important; }
.admin-root[data-theme="dark"] .text-emerald-700, .admin-root[data-theme="midnight"] .text-emerald-700, .admin-root[data-theme="dark"] .text-emerald-800, .admin-root[data-theme="midnight"] .text-emerald-800 { color:#6ee7b7 !important; }
.admin-root[data-theme="dark"] .text-amber-700, .admin-root[data-theme="midnight"] .text-amber-700, .admin-root[data-theme="dark"] .text-amber-800, .admin-root[data-theme="midnight"] .text-amber-800 { color:#fcd34d !important; }
.admin-root[data-theme="dark"] .text-red-700, .admin-root[data-theme="midnight"] .text-red-700, .admin-root[data-theme="dark"] .text-red-600, .admin-root[data-theme="midnight"] .text-red-600 { color:#fca5a5 !important; }
.admin-root[data-theme="dark"] .text-violet-700, .admin-root[data-theme="midnight"] .text-violet-700 { color:#c4b5fd !important; }
.admin-root[data-theme="dark"] .text-sky-700, .admin-root[data-theme="midnight"] .text-sky-700 { color:#7dd3fc !important; }
.admin-root[data-theme="dark"] [class*="border-emerald-2"], .admin-root[data-theme="midnight"] [class*="border-emerald-2"], .admin-root[data-theme="dark"] [class*="border-amber-2"], .admin-root[data-theme="midnight"] [class*="border-amber-2"], .admin-root[data-theme="dark"] [class*="border-red-2"], .admin-root[data-theme="midnight"] [class*="border-red-2"] { border-color:var(--border) !important; }
.admin-root[data-theme="dark"] .text-emerald-600, .admin-root[data-theme="midnight"] .text-emerald-600 { color:#34d399 !important; }
.admin-root[data-theme="dark"] .bg-slate-100.rounded-2xl, .admin-root[data-theme="midnight"] .bg-slate-100.rounded-2xl { background:var(--surface2) !important; }

/* older admin pages: re-coloured on the light themes only */
.admin-root[data-theme="light"] .text-white, .admin-root[data-theme="sand"] .text-white { color:var(--text) !important; }
.admin-root[data-theme="light"] [class*="text-white/"], .admin-root[data-theme="sand"] [class*="text-white/"] { color:var(--muted) !important; }
.admin-root[data-theme="light"] .bg-navy-950, .admin-root[data-theme="sand"] .bg-navy-950, .admin-root[data-theme="light"] .bg-navy-700, .admin-root[data-theme="sand"] .bg-navy-700 { background:var(--surface2) !important; }
.admin-root[data-theme="light"] .bg-navy-900, .admin-root[data-theme="sand"] .bg-navy-900, .admin-root[data-theme="light"] .bg-navy-800, .admin-root[data-theme="sand"] .bg-navy-800, .admin-root[data-theme="light"] .card, .admin-root[data-theme="sand"] .card { background:var(--surface) !important; border-color:var(--border) !important; }
.admin-root[data-theme="light"] .border-navy-700, .admin-root[data-theme="sand"] .border-navy-700, .admin-root[data-theme="light"] .border-navy-600, .admin-root[data-theme="sand"] .border-navy-600 { border-color:var(--border) !important; }
.admin-root[data-theme="light"] .bg-white\/10, .admin-root[data-theme="sand"] .bg-white\/10, .admin-root[data-theme="light"] .bg-white\/5, .admin-root[data-theme="sand"] .bg-white\/5 { background:var(--surface2) !important; }
.admin-root[data-theme="light"] .text-signal-yellow, .admin-root[data-theme="sand"] .text-signal-yellow { color:#b45309 !important; }
.admin-root[data-theme="light"] .bg-signal-yellow\/15, .admin-root[data-theme="sand"] .bg-signal-yellow\/15, .admin-root[data-theme="light"] .bg-signal-yellow\/10, .admin-root[data-theme="sand"] .bg-signal-yellow\/10 { background:#fef3c7 !important; }
.admin-root[data-theme="light"] .text-signal-green, .admin-root[data-theme="sand"] .text-signal-green { color:#059669 !important; }
.admin-root[data-theme="light"] .bg-signal-green\/15, .admin-root[data-theme="sand"] .bg-signal-green\/15, .admin-root[data-theme="light"] .bg-signal-green\/10, .admin-root[data-theme="sand"] .bg-signal-green\/10 { background:#d1fae5 !important; }
.admin-root[data-theme="light"] .text-red-300, .admin-root[data-theme="sand"] .text-red-300 { color:#dc2626 !important; }
.admin-root[data-theme="light"] .btn-secondary, .admin-root[data-theme="sand"] .btn-secondary { background:var(--surface2) !important; color:var(--text) !important; border-color:var(--border) !important; }
.admin-root[data-theme="light"] .bg-signal-green, .admin-root[data-theme="sand"] .bg-signal-green { color:#052e16 !important; }
.admin-root[data-theme="light"] input, .admin-root[data-theme="sand"] input, .admin-root[data-theme="light"] select, .admin-root[data-theme="sand"] select, .admin-root[data-theme="light"] textarea, .admin-root[data-theme="sand"] textarea { color:var(--text); }
.admin-root h1, .admin-root h2, .admin-root h3 { color:var(--text); }
.admin-root input::placeholder, .admin-root textarea::placeholder { color:var(--muted); }
@keyframes adm-rise { from { opacity:0; transform:translateY(10px); } to { opacity:1; transform:none; } }
.admin-root main > * { animation: adm-rise .45s cubic-bezier(.22,1,.36,1) both; }
.admin-root, .admin-root * { transition: background-color .25s ease, border-color .25s ease, color .2s ease; }
@media (prefers-reduced-motion: reduce) { .admin-root main > * { animation:none; } .admin-root, .admin-root * { transition:none; } }
`

export default function AdminLayout() {
  const location = useLocation()
  const { user, signOut } = useAuth()
  const [isSuper, setIsSuper] = useState(false)
  const [theme, setTheme] = useState<ThemeId>(() => {
    try { const t = localStorage.getItem(STORE) as ThemeId | null; if (t && THEMES.some((x) => x.id === t)) return t } catch { /* storage unavailable */ }
    return 'light'
  })
  const [pick, setPick] = useState(false)
  const menu = useRef<HTMLDivElement>(null)
  const choose = (t: ThemeId) => { setTheme(t); setPick(false); try { localStorage.setItem(STORE, t) } catch { /* storage unavailable */ } }
  useEffect(() => {
    if (!pick) return
    const off = (e: MouseEvent) => { if (menu.current && !menu.current.contains(e.target as Node)) setPick(false) }
    document.addEventListener('mousedown', off); return () => document.removeEventListener('mousedown', off)
  }, [pick])

  // Only shows the Team link; the database enforces the real permission on every call.
  useEffect(() => { supabase.rpc('is_super_admin').then(({ data }) => setIsSuper(data === true)) }, [])

  const nav = isSuper ? [...ADMIN_NAV, { to: '/admin/withdrawals', label: 'Withdraw', icon: Banknote }, { to: '/admin/team', label: 'Admin Team', icon: Crown }] : ADMIN_NAV
  const isActive = (item: { to: string; exact?: boolean }) => (item.exact ? location.pathname === item.to : location.pathname === item.to || location.pathname.startsWith(item.to + '/'))

  return (
    <div className="admin-root min-h-screen" data-theme={theme}>
      <style>{CSS}</style>
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-900"><Radar size={18} className="keep text-emerald-400" /></div>
            <div className="min-w-0">
              <p className="font-display text-sm font-bold leading-tight text-slate-900">Odds Bora <span className="text-emerald-600">Admin</span></p>
              <p className="truncate text-[11px] text-slate-500">{isSuper ? 'Super admin' : 'Admin'}{user?.email ? ` · ${user.email}` : ''}</p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <div className="relative" ref={menu}>
              <button onClick={() => setPick((p) => !p)} aria-label="Change theme" aria-expanded={pick} className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 transition hover:bg-slate-50"><Palette size={16} /></button>
              {pick && (
                <div className="absolute right-0 top-11 z-40 w-48 overflow-hidden rounded-2xl border border-slate-200 bg-white p-1.5 shadow-xl" style={{ animation: 'adm-rise .2s ease both' }}>
                  <p className="px-2.5 pb-1 pt-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">Admin theme</p>
                  {THEMES.map((t) => (
                    <button key={t.id} onClick={() => choose(t.id)} className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-sm font-medium text-slate-700 transition hover:bg-slate-100">
                      <span className="flex h-5 w-8 overflow-hidden rounded-md border border-black/10">{t.sw.map((c) => <span key={c} className="flex-1" style={{ background: c }} />)}</span>
                      <span className="flex-1">{t.label}</span>{theme === t.id && <Check size={14} className="text-emerald-600" />}
                    </button>
                  ))}
                </div>
              )}
            </div>
            <Link to="/markets" className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 transition hover:bg-slate-50"><ArrowLeft size={14} /> Site</Link>
            <button onClick={signOut} className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-600 transition hover:bg-slate-50"><LogOut size={14} /> Log out</button>
          </div>
        </div>
        <nav className="mx-auto flex max-w-7xl gap-1 overflow-x-auto px-3 pb-2 [scrollbar-width:none]">
          {nav.map((item) => {
            const Icon = item.icon; const active = isActive(item)
            return (
              <Link key={item.to} to={item.to}
                className={`flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[13px] font-medium transition-all ${active ? 'bg-slate-900 text-[#fff] shadow-sm' : 'text-slate-600 hover:bg-slate-100'}`}>
                <Icon size={14} className={active ? 'keep text-emerald-400' : ''} /> <span className={active ? 'text-[#fff]' : ''}>{item.label}</span>
              </Link>
            )
          })}
        </nav>
      </header>
      <main className="mx-auto max-w-7xl space-y-6 p-4 pb-16 md:p-6"><Outlet /></main>
    </div>
  )
}
