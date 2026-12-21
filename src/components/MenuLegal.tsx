import { Link } from 'react-router-dom'
import { ChevronRight } from 'lucide-react'

export const LEGAL_LINKS = [
  { to: '/privacy-policy', label: 'Privacy Policy' },
  { to: '/terms-of-service', label: 'Terms of Service' },
  { to: '/cookie-policy', label: 'Cookie Policy' },
  { to: '/editorial-policy', label: 'Editorial Policy' },
  { to: '/methodology', label: 'Methodology' },
]

/** The policy links as one tidy vertical list, used at the bottom of both mobile menus. */
export default function MenuLegal({ onClose, onDark = false }: { onClose: () => void; onDark?: boolean }) {
  return (
    <div className="px-5 pt-3">
      <p className={`mb-1 text-[10px] font-bold uppercase tracking-[0.18em] ${onDark ? 'text-white/40' : 'text-navy-950/40'}`}>Legal and policies</p>
      <ul className={`divide-y overflow-hidden rounded-xl border ${onDark ? 'divide-white/5 border-white/10 bg-white/[0.03]' : 'divide-black/5 border-black/5 bg-black/[0.02]'}`}>
        {LEGAL_LINKS.map((l) => (
          <li key={l.to}>
            <Link to={l.to} onClick={onClose} className={`flex items-center justify-between px-3.5 py-1.5 text-[13px] font-semibold transition-colors ${onDark ? 'text-emerald-300/90 hover:bg-white/5' : 'text-emerald-700 hover:bg-black/[0.03]'}`}>
              {l.label}
              <ChevronRight size={14} className={onDark ? 'text-white/25' : 'text-navy-950/25'} />
            </Link>
          </li>
        ))}
      </ul>
    </div>
  )
}
