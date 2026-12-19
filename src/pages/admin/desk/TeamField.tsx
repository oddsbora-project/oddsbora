import { useState } from 'react'
import { Check, Loader2, ShieldAlert } from 'lucide-react'
import { callFn, inp } from './ui'

interface Cand { provider: string; id: number; name: string; crest: string | null; country: string | null }
interface Reg { id: string; canonical_name: string; crest_url: string | null; crest_status: string; crest_source: string | null }
interface Resp { status: 'resolved' | 'candidates' | 'unknown'; via: string | null; team: Reg | null; candidates: Cand[]; notes?: string[] }

const SRC: Record<string, string> = { platform: 'already on OddsBora', 'football-data': 'football-data.org', 'football-api': 'the Football API', admin: 'admin' }

/** Team name input with recognition. Looks up the OddsBora registry first, then the two football providers. Weak matches are never applied automatically. */
export default function TeamField({ value, onChange, placeholder, country }: { value: string; onChange: (v: string) => void; placeholder: string; country?: string }) {
  const [state, setState] = useState<Resp | null>(null)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const [last, setLast] = useState('')

  async function check() {
    const name = value.trim()
    if (name.length < 3 || name === last) return
    setLast(name); setBusy(true); setErr(null); setState(null)
    try { setState(await callFn<Resp>('fixture-sources', { action: 'resolve_team', name, country: country || null })) }
    catch (e) { setErr((e as Error).message) }
    setBusy(false)
  }
  async function pick(c: Cand) {
    setBusy(true)
    try {
      await callFn('fixture-sources', { action: 'confirm_team', name: value.trim(), candidate: c })
      setState({ status: 'resolved', via: c.provider, team: { id: '', canonical_name: c.name, crest_url: c.crest, crest_status: 'verified', crest_source: c.provider }, candidates: [] })
    } catch (e) { setErr((e as Error).message) }
    setBusy(false)
  }

  return (
    <div>
      <input required placeholder={placeholder} value={value} onChange={(e) => { onChange(e.target.value); setState(null); setLast('') }} onBlur={check} className={inp} />
      <div className="mt-1 min-h-[18px] text-[11px]">
        {busy && <span className="inline-flex items-center gap-1 text-slate-400"><Loader2 size={11} className="animate-spin" /> Recognising the team…</span>}
        {err && <span className="text-slate-400">Could not check this team now ({err}). You can still add the match.</span>}
        {state?.status === 'resolved' && state.team && (
          <span className="inline-flex items-center gap-1.5 text-emerald-700">
            {state.team.crest_url && <img src={state.team.crest_url} alt="" className="h-4 w-4 object-contain" />}
            <Check size={11} /> Recognised as {state.team.canonical_name} · crest from {SRC[state.via ?? state.team.crest_source ?? ''] ?? 'the registry'}
          </span>
        )}
        {state && state.status !== 'resolved' && (
          <div className="rounded-lg border border-amber-200 bg-amber-50 p-2">
            <p className="flex items-center gap-1 text-amber-800"><ShieldAlert size={11} /> {state.candidates.length ? 'Not certain which club this is. Pick the right one, or add the match and set the crest later.' : 'No crest found yet. You can add the match and set the crest later.'}</p>
            {state.candidates.map((c) => (
              <button type="button" key={c.provider + c.id} onClick={() => pick(c)} className="mt-1 flex w-full items-center gap-2 rounded-md bg-white px-2 py-1 text-left text-slate-700 hover:bg-slate-50">
                {c.crest ? <img src={c.crest} alt="" className="h-5 w-5 object-contain" /> : <span className="h-5 w-5 rounded bg-slate-100" />}
                <span className="font-medium">{c.name}</span><span className="text-slate-400">{c.country ?? ''} · {SRC[c.provider]}</span>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
