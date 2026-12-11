import { supabase } from '@/lib/supabase'

export type AuthEmailAction = 'signup' | 'resend_signup' | 'recovery' | 'delete' | 'welcome'

// Calls the `auth-email` edge function (branded emails sent through Resend).
// Returns an error message to show the user, or null on success.
// supabase.functions.invoke hides the JSON body of non-2xx replies inside `error.context`.
export async function sendAuthEmail(
  action: AuthEmailAction,
  payload: Record<string, unknown> = {},
): Promise<string | null> {
  const { data, error } = await supabase.functions.invoke('auth-email', { body: { action, ...payload } })
  if (error) {
    const ctx = (error as { context?: Response }).context
    if (ctx && typeof ctx.json === 'function') {
      try {
        const body = await ctx.json()
        if (body?.error) return String(body.error)
      } catch {
        /* fall through */
      }
    }
    return 'Something went wrong. Please try again.'
  }
  const d = data as { error?: string } | null
  return d?.error ?? null
}
