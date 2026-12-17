import { useCallback, useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { type Category, resetCategoryCache } from '@/lib/news'
import { Field, Notice, btnGhost, btnPrimary, card, inp } from './ui'
import { type WmConfig, DEFAULT_WM } from './imageStudio'

const slugify = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')

export default function NewsSettings() {
  const [cats, setCats] = useState<Category[]>([])
  const [mode, setMode] = useState('manual')
  const [auto, setAuto] = useState<string[]>([])
  const [wm, setWm] = useState<WmConfig>(DEFAULT_WM)
  const [name, setName] = useState('')
  const [msg, setMsg] = useState<{ k: 'ok' | 'error'; t: string } | null>(null)

  const load = useCallback(async () => {
    const [c, s] = await Promise.all([supabase.from('news_categories').select('id, slug, name, kind, display_order, is_active').order('display_order'), supabase.rpc('admin_news_settings')])
    setCats((c.data as Category[]) ?? [])
    const v = (s.data ?? {}) as Record<string, unknown>
    if (typeof v.news_publish_mode === 'string') setMode(v.news_publish_mode)
    if (Array.isArray(v.news_auto_workflows)) setAuto(v.news_auto_workflows as string[])
    if (v.news_watermark_default && typeof v.news_watermark_default === 'object') setWm({ ...DEFAULT_WM, ...(v.news_watermark_default as Partial<WmConfig>) })
  }, [])
  useEffect(() => { load() }, [load])

  const ok = (t: string) => setMsg({ k: 'ok', t }), bad = (t: string) => setMsg({ k: 'error', t })
  async function setting(key: string, value: unknown) {
    const { error } = await supabase.rpc('admin_news_set_setting', { p_key: key, p_value: value })
    if (error) bad(error.message); else ok('Saved')
  }
  async function addCat() {
    const n = name.trim(); if (n.length < 2) return
    const { error } = await supabase.from('news_categories').insert({ name: n, slug: slugify(n), kind: 'sport', display_order: (cats.at(-1)?.display_order ?? 0) + 10, is_active: true })
    if (error) bad(error.message); else { setName(''); resetCategoryCache(); ok('Category added'); load() }
  }
  async function patchCat(id: string, p: Partial<Category>) {
    const { error } = await supabase.from('news_categories').update(p).eq('id', id)
    if (error) bad(error.message); else { resetCategoryCache(); load() }
  }
  const toggleAuto = (w: string) => setAuto((a) => a.includes(w) ? a.filter((x) => x !== w) : [...a, w])

  return (
    <div className="space-y-4">
      {msg && <Notice kind={msg.k}>{msg.t}</Notice>}
      <section className={`${card} space-y-3`}>
        <h3 className="text-sm font-bold text-slate-800">Publishing mode</h3>
        {[['manual', 'Manual', 'Every story waits for your approval. Recommended.'], ['hybrid', 'Hybrid', 'Selected story types publish by themselves only if every check passes with no warnings. Everything else waits.'], ['automatic', 'Automatic', 'Any story that passes every check publishes by itself. Stories with issues still wait for you.']].map(([v, t, d]) => (
          <label key={v} className="flex items-start gap-2 text-sm"><input type="radio" className="mt-1" checked={mode === v} onChange={() => setMode(v)} /><span><b className="text-slate-800">{t}</b><span className="block text-xs text-slate-500">{d}</span></span></label>
        ))}
        {mode === 'hybrid' && <div className="flex gap-4 text-xs font-semibold text-slate-600">{['match', 'general', 'video'].map((w) => <label key={w} className="flex items-center gap-1.5"><input type="checkbox" checked={auto.includes(w)} onChange={() => toggleAuto(w)} />{w}</label>)}</div>}
        <button className={btnPrimary} onClick={async () => { await setting('news_publish_mode', mode); if (mode === 'hybrid') await setting('news_auto_workflows', auto) }}>Save mode</button>
      </section>

      <section className={`${card} space-y-3`}>
        <h3 className="text-sm font-bold text-slate-800">Default watermark</h3>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Style"><select className={inp} value={wm.style} onChange={(e) => setWm({ ...wm, style: e.target.value as WmConfig['style'] })}><option value="logo">OddsBora logo</option><option value="text">Text</option><option value="none">None</option></select></Field>
          <Field label="Position"><select className={inp} value={wm.position} onChange={(e) => setWm({ ...wm, position: e.target.value as WmConfig['position'] })}><option value="bottom-bar">Bottom band</option><option value="bottom-right">Bottom right</option><option value="bottom-left">Bottom left</option><option value="top-right">Top right</option><option value="center">Centre</option></select></Field>
          <Field label={`Opacity ${Math.round(wm.opacity * 100)}%`}><input type="range" min={0.2} max={1} step={0.05} className="w-full" value={wm.opacity} onChange={(e) => setWm({ ...wm, opacity: +e.target.value })} /></Field>
          <Field label={`Size ${Math.round(wm.size * 100)}%`}><input type="range" min={0.1} max={0.5} step={0.02} className="w-full" value={wm.size} onChange={(e) => setWm({ ...wm, size: +e.target.value })} /></Field>
        </div>
        <button className={btnPrimary} onClick={() => setting('news_watermark_default', wm)}>Save watermark default</button>
      </section>

      <section className={`${card} space-y-3`}>
        <h3 className="text-sm font-bold text-slate-800">Sport categories</h3>
        {cats.map((c) => (
          <div key={c.id} className="flex items-center gap-2 border-t border-slate-100 pt-2">
            <input className={inp} defaultValue={c.name} onBlur={(e) => e.target.value.trim() && e.target.value !== c.name && patchCat(c.id, { name: e.target.value.trim() })} />
            <input className={`${inp} !w-20`} type="number" defaultValue={c.display_order} onBlur={(e) => +e.target.value !== c.display_order && patchCat(c.id, { display_order: +e.target.value })} aria-label="Order" />
            <button className={btnGhost} onClick={() => patchCat(c.id, { is_active: !c.is_active })}>{c.is_active ? 'Hide' : 'Show'}</button>
          </div>
        ))}
        <div className="flex gap-2"><input className={inp} placeholder="New category, e.g. Cricket" value={name} onChange={(e) => setName(e.target.value)} /><button className={btnPrimary} onClick={addCat}>Add</button></div>
      </section>
    </div>
  )
}
