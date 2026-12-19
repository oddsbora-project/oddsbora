import { useEffect, useMemo, useState } from 'react'
import { Sparkles, Loader2, Save, RotateCcw } from 'lucide-react'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/lib/auth-context'
import { useSeason } from '@/lib/season'
import { SEASON_KEY, THEMES, daysUntil, defaultConfig, isValidDate, parseConfig, seasonStatus, type SeasonConfig, type SeasonStatus } from '@/lib/seasonCore'

const inp = 'rounded-lg bg-navy-950 border border-navy-700 px-3 py-1.5 text-sm text-white focus:outline-none focus:border-signal-green'
const PILL: Record<SeasonStatus, { t: string; c: string }> = {
  active: { t: 'Showing now', c: 'bg-emerald-500/15 text-emerald-400' },
  scheduled: { t: 'Scheduled', c: 'bg-sky-500/15 text-sky-300' },
  expired: { t: 'Expired (nothing shows)', c: 'bg-white/10 text-white/60' },
  disabled: { t: 'Switched off', c: 'bg-amber-500/15 text-amber-400' },
}

function Switch({ on, onChange, label, hint }: { on: boolean; onChange: (v: boolean) => void; label: string; hint?: string }) {
  return (
    <label className="flex cursor-pointer items-start justify-between gap-4 py-2.5">
      <span className="min-w-0"><span className="block text-sm font-semibold">{label}</span>{hint && <span className="block text-xs text-white/50">{hint}</span>}</span>
      <input type="checkbox" role="switch" checked={on} onChange={(e) => onChange(e.target.checked)} className="mt-1 h-5 w-5 shrink-0 accent-emerald-500" />
    </label>
  )
}

export default function Seasonal() {
  const { user } = useAuth()
  const season = useSeason()
  const [cfg, setCfg] = useState<SeasonConfig>(() => defaultConfig())
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)

  useEffect(() => {
    let live = true
    supabase.from('app_settings').select('value').eq('key', SEASON_KEY).maybeSingle().then(({ data, error }) => {
      if (!live) return
      if (error) setMsg({ ok: false, text: 'Could not load the current setting: ' + error.message })
      else if (data) setCfg(parseConfig(data.value))
      setLoading(false)
    })
    return () => { live = false }
  }, [])

  const set = <K extends keyof SeasonConfig>(k: K, v: SeasonConfig[K]) => { setMsg(null); setCfg((c) => ({ ...c, [k]: v })) }
  const status: SeasonStatus = useMemo(() => seasonStatus(cfg), [cfg])
  const theme = THEMES[cfg.theme]
  const problem = !isValidDate(cfg.start) || !isValidDate(cfg.end) ? 'Enter both dates.' : cfg.end < cfg.start ? 'The end date must be on or after the start date.' : null

  const save = async () => {
    if (problem) { setMsg({ ok: false, text: problem }); return }
    setBusy(true); setMsg(null)
    const { error } = await supabase.from('app_settings').upsert({
      key: SEASON_KEY, value: cfg, description: 'Seasonal appearance (decoration only). Dates are Africa/Nairobi, end date inclusive.',
      updated_by: user?.id ?? null, updated_at: new Date().toISOString(),
    })
    setBusy(false)
    if (error) { setMsg({ ok: false, text: error.message }); return }
    season.reload()
    setMsg({ ok: true, text: 'Saved. Visitors see the change on their next page load or within a few minutes.' })
  }

  const when = status === 'scheduled' ? `Starts in ${daysUntil(cfg.start)} day(s), on ${cfg.start}.`
    : status === 'active' ? `Ends after ${cfg.end} (${Math.max(0, daysUntil(cfg.end))} day(s) left, Nairobi time).`
    : status === 'expired' ? `The window ended on ${cfg.end}. Nothing is shown.`
    : 'Nothing is shown while this is off, whatever the dates.'

  if (loading) return <div className="flex items-center gap-2 text-sm text-white/60"><Loader2 size={16} className="animate-spin" /> Loading…</div>

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <div>
        <h1 className="flex items-center gap-2 text-xl font-bold"><Sparkles size={18} className="text-amber-400" /> Seasonal appearance</h1>
        <p className="mt-1 text-sm text-white/60">Decoration only. It never changes analyses, probabilities, pricing, payments or sign-in.</p>
      </div>

      <div className="card space-y-1">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2">
          <p className="text-sm font-semibold">{theme?.label ?? 'Theme'} mode</p>
          <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wide ${PILL[status].c}`}>{PILL[status].t}</span>
        </div>
        <p className="pb-2 text-xs text-white/55">{when}</p>

        <div className="divide-y divide-white/10 border-t border-white/10">
          <Switch on={cfg.enabled} onChange={(v) => set('enabled', v)} label="Christmas mode" hint="Master switch. Turn off to remove every decoration straight away." />
          <div className="grid grid-cols-2 gap-3 py-3">
            <label className="block text-xs text-white/60">Starts (first day)
              <input type="date" value={cfg.start} onChange={(e) => set('start', e.target.value)} className={inp + ' mt-1 w-full'} />
            </label>
            <label className="block text-xs text-white/60">Ends (last day shown)
              <input type="date" value={cfg.end} onChange={(e) => set('end', e.target.value)} className={inp + ' mt-1 w-full'} />
            </label>
            <p className="col-span-2 text-[11px] text-white/45">Nairobi time. It switches on at 00:00 on the first day and off at the end of the last day, by itself.</p>
          </div>
          <Switch on={cfg.lights} onChange={(v) => set('lights', v)} label="String of lights" hint="A thin, gently glowing strip along the top edge." />
          <Switch on={cfg.greeting} onChange={(v) => set('greeting', v)} label="Greeting banner" hint="The homepage banner, small heading stars and greetings on a few empty screens." />
          <Switch on={cfg.particles} onChange={(v) => set('particles', v)} label="Sparkles" hint="Slow floating sparkles inside the homepage banner (needs the greeting banner on)." />
        </div>

        {msg && <p role="status" className={`pt-2 text-sm ${msg.ok ? 'text-emerald-400' : 'text-red-400'}`}>{msg.text}</p>}
        {problem && !msg && <p className="pt-2 text-sm text-red-400">{problem}</p>}

        <div className="flex flex-wrap gap-2 pt-3">
          <button onClick={save} disabled={busy || !!problem} className="inline-flex items-center gap-1.5 rounded-lg bg-signal-green px-4 py-2 text-sm font-semibold text-navy-950 disabled:opacity-50">
            {busy ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />} Save
          </button>
          <button onClick={() => { setMsg(null); setCfg(defaultConfig(cfg.theme)) }} className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 px-4 py-2 text-sm font-semibold text-white/80">
            <RotateCcw size={14} /> Reset to 1 Dec – 2 Jan
          </button>
        </div>
      </div>
      <p className="text-xs text-white/45">Visitors can also pause the animation themselves. Devices set to “reduce motion” never see moving decoration.</p>
    </div>
  )
}
