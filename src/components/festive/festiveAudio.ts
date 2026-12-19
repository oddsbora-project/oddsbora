// An original festive instrumental, composed for OddsBora and synthesised live with the Web Audio API.
// No audio files, no recordings, no existing carol. A warm music-box lead over a soft arpeggio and bass,
// in G major, about 40 seconds, looping. It only starts after the visitor presses the sound button.

type Note = [number, number]   // [midi note (0 = rest), length in eighth notes]

// 16 bars, 8 eighth-notes per bar.
const MELODY: Note[][] = [
  [[74, 2], [79, 2], [78, 1], [76, 1], [74, 2]],
  [[71, 2], [76, 2], [74, 1], [71, 1], [69, 2]],
  [[72, 2], [76, 2], [79, 2], [76, 2]],
  [[74, 3], [72, 1], [69, 2], [66, 2]],
  [[71, 2], [74, 2], [79, 2], [78, 1], [76, 1]],
  [[74, 2], [78, 2], [74, 1], [71, 1], [66, 2]],
  [[72, 1], [74, 1], [76, 2], [79, 2], [76, 2]],
  [[74, 4], [0, 2], [69, 1], [71, 1]],
  [[79, 3], [78, 1], [76, 2], [74, 2]],
  [[76, 2], [79, 2], [83, 2], [79, 2]],
  [[81, 2], [79, 2], [76, 2], [72, 2]],
  [[74, 2], [78, 2], [81, 2], [78, 2]],
  [[79, 2], [74, 2], [71, 2], [74, 2]],
  [[76, 2], [72, 2], [79, 2], [76, 2]],
  [[78, 2], [74, 1], [78, 1], [81, 2], [78, 2]],
  [[79, 6], [0, 2]],
]
// chord per bar: root (bass) and three chord tones (arpeggio)
const G = [43, [55, 59, 62]], EM = [40, [55, 59, 64]], C = [48, [55, 60, 64]], D = [50, [57, 62, 66]], BM = [47, [54, 59, 62]]
const CHORDS = [G, EM, C, D, G, BM, C, D, G, EM, C, D, G, C, D, G] as [number, number[]][]

const BPM = 96
const STEP = 60 / BPM / 2          // one eighth note, in seconds
const STEPS = MELODY.length * 8
const hz = (m: number) => 440 * Math.pow(2, (m - 69) / 12)

interface Ev { lead?: [number, number]; bass?: number; arp?: number }
function buildEvents(): Ev[] {
  const ev: Ev[] = Array.from({ length: STEPS }, () => ({}))
  MELODY.forEach((bar, b) => {
    let s = b * 8
    for (const [m, len] of bar) { if (m) ev[s].lead = [m, len]; s += len }
    const [root, tones] = CHORDS[b]
    ev[b * 8].bass = root
    ev[b * 8 + 4].bass = root + 7
    ;[1, 3, 5, 7].forEach((o, i) => { ev[b * 8 + o].arp = tones[i % tones.length] })
  })
  return ev
}

export interface FestiveAudio { start: () => Promise<void>; stop: () => void; destroy: () => void; playing: () => boolean; level: () => number }

export function createFestiveAudio(): FestiveAudio {
  const events = buildEvents()
  let ctx: AudioContext | null = null
  let master: GainNode | null = null
  let analyser: AnalyserNode | null = null
  let timer = 0
  let step = 0, nextT = 0
  let on = false
  const buf = new Uint8Array(256)

  function tone(freq: number, at: number, dur: number, gain: number, type: OscillatorType, out: AudioNode) {
    const c = ctx!
    const o = c.createOscillator(), g = c.createGain()
    o.type = type; o.frequency.value = freq
    g.gain.setValueAtTime(0.0001, at)
    g.gain.exponentialRampToValueAtTime(gain, at + 0.012)
    g.gain.exponentialRampToValueAtTime(0.0001, at + dur)
    o.connect(g); g.connect(out)
    o.start(at); o.stop(at + dur + 0.05)
  }
  function lead(m: number, len: number, at: number, out: AudioNode) {
    const f = hz(m), d = Math.min(2.4, len * STEP * 1.5 + 0.5)
    tone(f, at, d, 0.30, 'sine', out)          // music-box body
    tone(f * 2, at, d * 0.5, 0.09, 'sine', out)
    tone(f * 3.01, at, d * 0.25, 0.04, 'sine', out)   // bright glint
  }

  function schedule() {
    if (!ctx || !master) return
    while (nextT < ctx.currentTime + 1.2) {
      const e = events[step % STEPS]
      if (e.lead) lead(e.lead[0], e.lead[1], nextT, master)
      if (e.arp) tone(hz(e.arp + 12), nextT, 0.7, 0.07, 'triangle', master)
      if (e.bass) tone(hz(e.bass), nextT, 1.3, 0.2, 'sine', master)
      step++; nextT += STEP
    }
  }

  async function start() {
    if (on) return
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
    if (!AC) return
    if (!ctx) {
      ctx = new AC()
      master = ctx.createGain(); master.gain.value = 0
      // a soft echo gives the music box some space
      const dly = ctx.createDelay(1); dly.delayTime.value = STEP * 3
      const fb = ctx.createGain(); fb.gain.value = 0.3
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2600
      const wet = ctx.createGain(); wet.gain.value = 0.35
      const comp = ctx.createDynamicsCompressor()
      analyser = ctx.createAnalyser(); analyser.fftSize = 256
      master.connect(comp)
      master.connect(dly); dly.connect(lp); lp.connect(fb); fb.connect(dly); lp.connect(wet); wet.connect(comp)
      comp.connect(analyser); analyser.connect(ctx.destination)
    }
    await ctx.resume()
    step = 0; nextT = ctx.currentTime + 0.1
    master!.gain.cancelScheduledValues(ctx.currentTime)
    master!.gain.setValueAtTime(master!.gain.value, ctx.currentTime)
    master!.gain.linearRampToValueAtTime(0.6, ctx.currentTime + 1.5)   // fade in, never a sudden start
    on = true
    schedule()
    timer = window.setInterval(schedule, 250)
  }

  function stop() {
    if (!on || !ctx || !master) return
    on = false
    window.clearInterval(timer)
    const t0 = ctx.currentTime
    master.gain.cancelScheduledValues(t0)
    master.gain.setValueAtTime(master.gain.value, t0)
    master.gain.linearRampToValueAtTime(0, t0 + 0.5)
    const c = ctx
    window.setTimeout(() => { if (!on) void c.suspend() }, 700)
  }

  return {
    start, stop,
    playing: () => on,
    level: () => {
      if (!analyser) return 0
      analyser.getByteTimeDomainData(buf)
      let s = 0
      for (let i = 0; i < buf.length; i++) { const v = (buf[i] - 128) / 128; s += v * v }
      return Math.sqrt(s / buf.length)
    },
    destroy() {
      on = false
      window.clearInterval(timer)
      if (ctx) void ctx.close()
      ctx = null; master = null; analyser = null
    },
  }
}
