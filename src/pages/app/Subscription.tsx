import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/lib/auth-context'
import { Check, Crown, Mail, Sparkles } from 'lucide-react'

interface Membership { tier: 'BORA_OPEN' | 'BORA_EDGE'; expires_at: string | null; price_kes: number; period_days: number }

const OPEN_FEATURES = [
  'Up to 3 public match analyses a day',
  'Model probability against market probability',
  'Confidence, risk and edge on every analysis',
]
const EDGE_FEATURES = [
  'Every published match, up to 6 a day',
  'Full reports: reasoning, key factors and sources',
  'What could make each analysis wrong',
  'Members-only analyses and archive',
]

const fmt = (iso: string) => new Date(iso).toLocaleString('en-KE', { timeZone: 'Africa/Nairobi', day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' })

export default function Subscription() {
  const { user } = useAuth()
  const [m, setM] = useState<Membership | null>(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    supabase.rpc('my_membership').then(({ data, error }) => {
      if (error || !data) setFailed(true); else setM(data as Membership)
    })
  }, [])

  const price = m?.price_kes ?? 59
  const period = m?.period_days ?? 7
  const isEdge = m?.tier === 'BORA_EDGE'
  const daysLeft = m?.expires_at ? Math.max(0, Math.ceil((new Date(m.expires_at).getTime() - Date.now()) / 86_400_000)) : 0

  const subject = encodeURIComponent('BORA EDGE access request')
  const body = encodeURIComponent(`Hello OddsBora,\n\nI would like BORA EDGE (KSh ${price} for ${period} days).\nAccount email: ${user?.email ?? ''}\n\nPlease send me the payment steps.\n`)

  return (
    <div className="max-w-2xl mx-auto px-4 py-6 space-y-5">
      {/* Current plan */}
      <div className="rounded-2xl bg-navy-950 text-white p-5">
        <p className="text-xs font-display font-semibold uppercase tracking-[0.16em] text-white/40 mb-1">Your plan</p>
        {m === null && !failed ? (
          <div className="h-12 rounded-lg bg-white/5 animate-pulse" />
        ) : failed ? (
          <p className="text-sm text-white/60">We couldn't load your plan right now. Please try again shortly.</p>
        ) : (
          <>
            <p className="font-display text-2xl font-bold flex items-center gap-2">
              {isEdge && <Crown size={22} className="text-signal-green" />}
              <span className={isEdge ? 'text-signal-green' : 'text-white'}>{isEdge ? 'BORA EDGE' : 'BORA OPEN'}</span>
            </p>
            <p className="text-sm text-white/60 mt-1">
              {isEdge && m?.expires_at
                ? `Active until ${fmt(m.expires_at)} (${daysLeft} ${daysLeft === 1 ? 'day' : 'days'} left). It returns to BORA OPEN automatically after that.`
                : 'Free, with up to 3 public analyses a day.'}
            </p>
          </>
        )}
      </div>

      {/* Plans */}
      <div className="grid gap-4 sm:grid-cols-2">
        <div className={`rounded-2xl border p-5 bg-white ${!isEdge && m ? 'border-signal-green' : 'border-black/10'}`}>
          <p className="font-display font-bold text-lg text-navy-950">BORA OPEN</p>
          <p className="text-slate-500 text-sm mb-3">Free</p>
          <p className="font-display text-3xl font-bold text-navy-950 mb-4">KSh 0</p>
          <ul className="space-y-2 text-sm text-slate-600">
            {OPEN_FEATURES.map((f) => <li key={f} className="flex gap-2"><Check size={16} className="text-signal-green shrink-0 mt-0.5" />{f}</li>)}
          </ul>
        </div>

        <div className={`rounded-2xl p-5 bg-navy-950 text-white border ${isEdge ? 'border-signal-green' : 'border-navy-700'}`}>
          <p className="font-display font-bold text-lg flex items-center gap-2"><span className="text-signal-green">BORA EDGE</span><Sparkles size={15} className="text-signal-yellow" /></p>
          <p className="text-white/50 text-sm mb-3">{period} days of access</p>
          <p className="font-display text-3xl font-bold mb-4">KSh {price}<span className="text-sm font-medium text-white/40"> / {period} days</span></p>
          <ul className="space-y-2 text-sm text-white/70">
            {EDGE_FEATURES.map((f) => <li key={f} className="flex gap-2"><Check size={16} className="text-signal-green shrink-0 mt-0.5" />{f}</li>)}
          </ul>
        </div>
      </div>

      {/* How to get EDGE */}
      {!isEdge && (
        <div className="rounded-2xl border border-black/10 bg-white p-5">
          <p className="font-display font-bold text-navy-950 mb-1">Get BORA EDGE</p>
          <p className="text-sm text-slate-600 mb-4">
            Online checkout isn't switched on yet. Send us a request and we'll reply with the payment steps, then activate your access on this account once payment is confirmed.
          </p>
          <a href={`mailto:support@oddsbora.co.ke?subject=${subject}&body=${body}`} className="inline-flex items-center gap-2 rounded-full bg-signal-green text-navy-950 text-sm font-semibold px-5 py-2.5">
            <Mail size={15} /> Request BORA EDGE
          </a>
          <p className="text-xs text-slate-400 mt-3">Payments are final and non-refundable, as set out in the Terms of Service.</p>
        </div>
      )}

      <p className="text-xs text-slate-400 text-center">
        Analyses are AI-assisted, reviewed by us, and never a guarantee. OddsBora is not a bookmaker. 18+ only.
      </p>
    </div>
  )
}
