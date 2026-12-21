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
export default function MenuLegal({ onClose, onDark = false, roomy = false }: { onClose: () => void; onDark?: boolean; roomy?: boolean }) {
  return (
    <div className="px-5">
      <p className={`pb-1 text-[10px] font-bold uppercase tracking-[0.18em] ${onDark ? 'text-white/40' : 'text-navy-950/40'}`}>Legal and policies</p>
      <ul className={`divide-y border-y ${onDark ? 'divide-white/10 border-white/10' : 'divide-black/10 border-black/10'}`}>
        {LEGAL_LINKS.map((l) => (
          <li key={l.to}>
            <Link to={l.to} onClick={onClose} className={`flex items-center justify-between ${roomy ? 'py-1.5' : 'py-1'} ${onDark ? '[@media(max-height:771px)]:py-0.5' : '[@media(max-height:831px)]:py-0.5'} text-[13px] font-medium transition-colors ${onDark ? 'text-white/70 hover:text-white' : 'text-navy-950/70 hover:text-navy-950'}`}>
              {l.label}
              <ChevronRight size={14} className={onDark ? 'text-white/25' : 'text-navy-950/25'} />
            </Link>
          </li>
        ))}
      </ul>
    </div>
  )
}
