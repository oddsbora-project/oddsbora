import { useState, useEffect, useRef, FormEvent } from 'react'
import { supabase } from '@/lib/supabase'
import { MailCheck, AlertCircle, CheckCircle2 } from 'lucide-react'

interface Props {
  email: string
  /** Called after the code is accepted and the user has a session. */
  onVerified: () => void
  /** Called when the user asks for another code. Return an error message, or null on success. */
  onResend: () => Promise<string | null>
}

const COOLDOWN_SECONDS = 60

// Shared "enter the code we emailed you" step used after sign-up and when
// a user tries to log in before verifying their email.
export default function EmailCodeStep({ email, onVerified, onResend }: Props) {
  const [code, setCode] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [resending, setResending] = useState(false)
  const [cooldown, setCooldown] = useState(COOLDOWN_SECONDS)
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    inputRef.current?.focus()
  }, [])

  useEffect(() => {
    if (cooldown <= 0) return
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000)
    return () => clearTimeout(t)
  }, [cooldown])

  async function handleVerify(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setNotice(null)
    const token = code.trim()
    if (!/^\d{6,8}$/.test(token)) {
      setError('Enter the 6-digit code from your email.')
      return
    }
    setLoading(true)
    // Codes from the sign-up email and from a re-sent code are different token types.
    let lastError = 'That code is invalid or has expired.'
    for (const type of ['signup', 'magiclink'] as const) {
      const { data, error: verifyError } = await supabase.auth.verifyOtp({ email, token, type })
      if (!verifyError && data.session) {
        setLoading(false)
        onVerified()
        return
      }
      if (verifyError) lastError = verifyError.message
    }
    setLoading(false)
    setError(/expired|invalid/i.test(lastError) ? 'That code is invalid or has expired. Check it or request a new one.' : lastError)
  }

  async function handleResend() {
    setError(null)
    setNotice(null)
    setResending(true)
    const err = await onResend()
    setResending(false)
    if (err) {
      setError(err)
      return
    }
    setCode('')
    setCooldown(COOLDOWN_SECONDS)
    setNotice('A new code is on its way.')
  }

  return (
    <div className="w-full max-w-sm">
      <div className="flex flex-col items-center mb-8 text-center">
        <div className="w-12 h-12 rounded-2xl bg-signal-green/10 flex items-center justify-center mb-4">
          <MailCheck size={22} className="text-signal-green" />
        </div>
        <h1 className="text-2xl font-display font-bold text-navy-950">Check your email</h1>
        <p className="text-slate-500 text-sm mt-1">
          We sent a 6-digit code to <span className="font-semibold text-navy-950 break-all">{email}</span>
        </p>
      </div>

      <div className="glass-panel-light rounded-3xl shadow-sm border border-black/5 p-6">
        <form onSubmit={handleVerify} className="space-y-4">
          {error && (
            <div className="flex items-start gap-2 p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm">
              <AlertCircle size={16} className="shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}
          {notice && (
            <div className="flex items-start gap-2 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-sm">
              <CheckCircle2 size={16} className="shrink-0 mt-0.5" />
              <span>{notice}</span>
            </div>
          )}

          <div>
            <label htmlFor="email-code" className="text-xs font-semibold text-slate-500 block mb-1.5">
              Verification code
            </label>
            <input
              id="email-code"
              ref={inputRef}
              required
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={8}
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
              placeholder="······"
              className="w-full bg-white border border-black/10 rounded-xl px-3.5 py-3 text-center text-2xl font-display font-bold tracking-[0.5em] text-navy-950 placeholder:text-slate-300 outline-none transition-colors focus:border-signal-green focus:ring-2 focus:ring-signal-green/20"
            />
          </div>

          <button type="submit" disabled={loading || code.length < 6} className="btn-primary w-full disabled:opacity-50 disabled:cursor-not-allowed">
            {loading ? 'Verifying…' : 'Verify and continue'}
          </button>

          <button
            type="button"
            onClick={handleResend}
            disabled={resending || cooldown > 0}
            className="w-full text-center text-xs text-slate-500 hover:text-signal-green transition-colors disabled:opacity-60 disabled:hover:text-slate-500"
          >
            {resending ? 'Sending…' : cooldown > 0 ? `Resend code in ${cooldown}s` : "Didn't get a code? Resend"}
          </button>
        </form>
      </div>

      <p className="text-center text-xs text-slate-400 mt-4">Check your spam folder if it doesn’t arrive within a minute.</p>
    </div>
  )
}
