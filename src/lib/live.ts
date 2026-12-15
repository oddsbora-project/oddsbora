import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'

// Re-renders a page when the given tables change in the database, so admin actions
// (publish, settle, trash, delete) show up across the site without a refresh.
export function useLiveTick(tables: string[]): number {
  const [tick, setTick] = useState(0)
  const key = tables.join(',')
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined
    const bump = () => { clearTimeout(timer); timer = setTimeout(() => setTick((t) => t + 1), 700) }
    const ch = supabase.channel('live-' + key.replace(/,/g, '-') + '-' + Math.random().toString(36).slice(2, 8))
    for (const table of key.split(',')) ch.on('postgres_changes', { event: '*', schema: 'public', table }, bump)
    ch.subscribe()
    const onVisible = () => { if (!document.hidden) bump() }
    document.addEventListener('visibilitychange', onVisible)
    return () => { clearTimeout(timer); document.removeEventListener('visibilitychange', onVisible); supabase.removeChannel(ch) }
  }, [key])
  return tick
}

// Visitors online now: every open page joins one presence channel, and the admin screen counts the keys.
// It stores nothing and identifies nobody.
type Ch = ReturnType<typeof supabase.channel>
let presence: Ch | null = null
let online = 0
const listeners = new Set<(n: number) => void>()
function ensurePresence() {
  if (presence) return
  const key = Math.random().toString(36).slice(2, 12)
  const ch = supabase.channel('site-presence', { config: { presence: { key } } })
  ch.on('presence', { event: 'sync' }, () => { online = Object.keys(ch.presenceState()).length; listeners.forEach((f) => f(online)) })
  ch.subscribe((s) => { if (s === 'SUBSCRIBED') void ch.track({ t: Date.now() }) })
  presence = ch
}
export function usePresenceBeacon() { useEffect(() => { ensurePresence() }, []) }
export function useOnlineCount(): number {
  const [n, setN] = useState(online)
  useEffect(() => { ensurePresence(); setN(online); listeners.add(setN); return () => { listeners.delete(setN) } }, [])
  return n
}
