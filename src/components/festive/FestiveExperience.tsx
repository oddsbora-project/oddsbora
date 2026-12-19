import { useEffect, useRef, useState } from 'react'
import { useSeason } from '@/lib/season'
import { INTRO_KEY } from '@/lib/seasonCore'
import { startFestive } from '@/components/festive/festiveEngine'
import { createFestiveAudio, type FestiveAudio } from '@/components/festive/festiveAudio'

// The whole Christmas experience: two canvases (behind and above the page), the one-time greeting
// and the sound button. Mounted once in Layout, so it carries on unbroken while visitors move between pages.
// It adds no section, banner or card to any page, and it never blocks a click or a scroll.

const reducedNow = () => typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

export default function FestiveExperience() {
  const { greeting, theme } = useSeason()
  const backRef = useRef<HTMLCanvasElement>(null)
  const frontRef = useRef<HTMLCanvasElement>(null)
  const audioRef = useRef<FestiveAudio | null>(null)
  const [reduced, setReduced] = useState(reducedNow)
  const [sound, setSound] = useState(false)

  // Play the entrance once per visit (browser session), not on every page change.
  const firstVisit = useRef<boolean | null>(null)
  if (firstVisit.current === null) {
    let seen = false
    try { seen = sessionStorage.getItem(INTRO_KEY) === '1'; if (!seen) sessionStorage.setItem(INTRO_KEY, '1') } catch { /* private mode: play it */ }
    firstVisit.current = !seen
  }
  const [showGreet, setShowGreet] = useState(firstVisit.current && greeting)
  useEffect(() => {
    if (!showGreet) return
    const id = window.setTimeout(() => setShowGreet(false), 5200)
    return () => window.clearTimeout(id)
  }, [showGreet])

  useEffect(() => {
    const mq = window.matchMedia?.('(prefers-reduced-motion: reduce)')
    if (!mq) return
    const on = () => setReduced(mq.matches)
    mq.addEventListener?.('change', on)
    return () => mq.removeEventListener?.('change', on)
  }, [])

  useEffect(() => {
    const back = backRef.current, front = frontRef.current
    if (!back || !front) return
    const eng = startFestive({ back, front, reduced, intro: !!firstVisit.current })
    return () => eng.destroy()
  }, [reduced])

  // sound: off until the visitor asks for it (autoplay is never attempted)
  useEffect(() => () => { audioRef.current?.destroy(); audioRef.current = null }, [])
  const toggleSound = async () => {
    if (!audioRef.current) audioRef.current = createFestiveAudio()
    const a = audioRef.current
    if (a.playing()) { a.stop(); setSound(false) } else { await a.start(); setSound(a.playing()) }
  }

  return (
    <>
      <canvas ref={backRef} className="fx-canvas fx-back" aria-hidden="true" />
      <canvas ref={frontRef} className="fx-canvas fx-front" aria-hidden="true" />
      {showGreet && theme && (
        <div className="fx-greet" role="status" aria-live="polite">
          <div className="fx-greet-in">
            <p className="fx-greet-title">{theme.title}</p>
            <p className="fx-greet-sub">{theme.subtitle}</p>
          </div>
        </div>
      )}
      <button type="button" onClick={toggleSound} aria-pressed={sound}
        aria-label={sound ? 'Turn festive music off' : 'Turn festive music on'} title={sound ? 'Festive music: on' : 'Festive music: off'}
        className="fx-sound">
        {sound ? (
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M11 5 6 9H2v6h4l5 4V5z" /><path d="M15.5 8.5a5 5 0 0 1 0 7" /><path d="M18.5 5.5a9 9 0 0 1 0 13" /></svg>
        ) : (
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M11 5 6 9H2v6h4l5 4V5z" /><path d="m22 9-6 6" /><path d="m16 9 6 6" /></svg>
        )}
      </button>
    </>
  )
}
