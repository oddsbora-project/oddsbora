import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'

export interface Category { id: string; slug: string; name: string; kind: string; display_order: number; is_active: boolean }

export interface Article {
  id: string; slug: string | null; headline: string; subtitle: string | null; excerpt: string | null; content: string
  category_id: string | null; competition: string | null; author_name: string; status: string; workflow: string | null
  featured_image_url: string | null; featured_image_alt: string | null; media_type: 'none' | 'image' | 'video' | 'youtube' | 'external_video'
  video_url: string | null; youtube_video_id: string | null; tags: string[]
  published_at: string | null; scheduled_at: string | null; created_at: string; updated_at: string; last_material_update_at: string | null
  view_count: number; unique_readers: number; like_count: number; comment_count: number
  is_featured: boolean; is_trending: boolean; reading_time: number; seo_title: string | null; seo_description: string | null
  seo_keyword: string | null; seo_related: string[]; seo_intent: string | null; og_title: string | null; og_description: string | null; og_image_url: string | null
  noindex: boolean; image_caption: string | null; image_credit: string | null
  image_focal_x?: number; image_focal_y?: number
  media_rights?: MediaRights; credit_status?: 'none' | 'verified' | 'needs_review'
  video_title?: string | null; video_creator?: string | null; video_creator_url?: string | null; video_platform?: 'youtube' | 'sportytv' | 'upload' | 'other' | null
  video_source_url?: string | null; video_published_at?: string | null; video_caption?: string | null
  correction_note?: string | null; corrected_at?: string | null
}
export type MediaRights = 'owned' | 'licensed' | 'permission_granted' | 'embedded_platform_terms' | 'awaiting_verification'
export const RIGHTS_LABEL: Record<MediaRights, string> = {
  owned: 'Owned by OddsBora', licensed: 'Licensed', permission_granted: 'Permission granted',
  embedded_platform_terms: 'Embedded under platform terms', awaiting_verification: 'Awaiting verification',
}
export interface Source { id: string; publisher: string | null; source_title: string | null; source_url: string; published_at: string | null }

export const ARTICLE_COLS = 'id, slug, headline, subtitle, excerpt, content, category_id, competition, author_name, status, workflow, featured_image_url, featured_image_alt, media_type, video_url, youtube_video_id, tags, published_at, scheduled_at, created_at, updated_at, last_material_update_at, view_count, unique_readers, like_count, comment_count, is_featured, is_trending, reading_time, seo_title, seo_description, seo_keyword, seo_related, seo_intent, og_title, og_description, og_image_url, noindex, image_caption, image_credit, image_focal_x, image_focal_y, media_rights, credit_status, video_title, video_creator, video_creator_url, video_platform, video_source_url, video_published_at, video_caption, correction_note, corrected_at'

const TZ = 'Africa/Nairobi'
export const fmtDate = (iso?: string | null) => iso ? new Intl.DateTimeFormat('en-GB', { timeZone: TZ, day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(iso)) : ''
export const fmtDateTime = (iso?: string | null) => iso ? new Intl.DateTimeFormat('en-GB', { timeZone: TZ, day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date(iso)) + ' EAT' : ''
export function timeAgo(iso?: string | null) {
  if (!iso) return ''
  const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000)
  if (s < 3600) return `${Math.max(1, Math.floor(s / 60))} min ago`
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`
  if (s < 86400 * 7) return `${Math.floor(s / 86400)} d ago`
  return fmtDate(iso)
}
export const compact = (n: number) => n >= 1000 ? `${(n / 1000).toFixed(n >= 10000 ? 0 : 1)}k` : String(n)

export const articlePath = (a: { slug: string | null; id: string }) => `/news/${a.slug ?? a.id}`
/** Card images use the 800px variant when the 1600px processed file follows the studio naming convention. */
export const cardImage = (url: string | null) => url ? url.replace(/-1600\.jpg(\?.*)?$/, '-800.jpg$1') : null

export type Block = { type: 'h' | 'p' | 'q'; text: string } | { type: 'ul'; items: string[] }
export function parseContent(content: string): Block[] {
  return content.replace(/^(## .+)\n(?!\n)/gm, '$1\n\n').split(/\n{2,}/).map((b) => b.trim()).filter(Boolean).map((b): Block => {
    if (b.startsWith('## ')) return { type: 'h', text: b.replace(/^##\s+/, '') }
    if (b.startsWith('> ')) return { type: 'q', text: b.replace(/^>\s*/gm, '').replace(/\n+/g, ' ') }
    if (/^[-*•]\s+/.test(b)) return { type: 'ul', items: b.split('\n').map((l) => l.replace(/^[-*•]\s+/, '').trim()).filter(Boolean) }
    return { type: 'p', text: b.replace(/\n+/g, ' ') }
  })
}

let cats: Category[] | null = null
export function useCategories() {
  const [list, setList] = useState<Category[]>(cats ?? [])
  useEffect(() => {
    let on = true
    supabase.from('news_categories').select('id, slug, name, kind, display_order, is_active').order('display_order').then(({ data }) => {
      if (!on || !data) return
      cats = data as Category[]; setList(cats)
    })
    return () => { on = false }
  }, [])
  return list
}
export const resetCategoryCache = () => { cats = null }

export function viewerSession(): string {
  try {
    let s = localStorage.getItem('oddsbora-sid')
    if (!s) { s = (crypto.randomUUID?.() ?? Math.random().toString(36).slice(2) + Date.now().toString(36)).replace(/-/g, ''); localStorage.setItem('oddsbora-sid', s) }
    return s
  } catch { return 'mem' + Math.random().toString(36).slice(2, 12) }
}

export function shareLinks(url: string, title: string) {
  const u = encodeURIComponent(url), t = encodeURIComponent(title)
  return {
    whatsapp: `https://wa.me/?text=${t}%20${u}`,
    facebook: `https://www.facebook.com/sharer/sharer.php?u=${u}`,
    x: `https://twitter.com/intent/tweet?text=${t}&url=${u}`,
    telegram: `https://t.me/share/url?url=${u}&text=${t}`,
  }
}

export const STATUS_LABEL: Record<string, string> = {
  DRAFT: 'Draft', MEDIA_PROCESSING: 'Processing media', RESEARCH_QUEUED: 'Queued', RESEARCHING: 'Researching', GENERATING: 'Writing',
  VALIDATING: 'Fact-checking', REVIEW_REQUIRED: 'Needs review', APPROVED: 'Approved', SCHEDULED: 'Scheduled', PUBLISHED: 'Published', FAILED: 'Failed', ARCHIVED: 'Archived',
}
export const STATUS_TONE: Record<string, string> = {
  DRAFT: 'bg-slate-100 text-slate-600', MEDIA_PROCESSING: 'bg-sky-50 text-sky-700', RESEARCH_QUEUED: 'bg-sky-50 text-sky-700', RESEARCHING: 'bg-sky-50 text-sky-700',
  GENERATING: 'bg-sky-50 text-sky-700', VALIDATING: 'bg-sky-50 text-sky-700', REVIEW_REQUIRED: 'bg-amber-50 text-amber-700', APPROVED: 'bg-violet-50 text-violet-700',
  SCHEDULED: 'bg-violet-50 text-violet-700', PUBLISHED: 'bg-emerald-50 text-emerald-700', FAILED: 'bg-red-50 text-red-700', ARCHIVED: 'bg-slate-100 text-slate-500',
}

/** Job stages shown to editors, in pipeline order. */
export const STAGE_LABEL: Record<string, string> = {
  queued: 'Queued', research: 'Researching', write: 'Writing', media: 'Processing media', validate: 'Verifying sources', done: 'Awaiting editorial review',
}
export const PLATFORM_LABEL: Record<string, string> = { youtube: 'YouTube', sportytv: 'SportyTV', upload: 'Uploaded to OddsBora', other: 'the original site' }
/** "Photo: X" without doubling a prefix the editor already typed. */
export const creditLine = (credit: string, kind = 'Photo') => /^(photo|image|video|source|credit|footage)\b/i.test(credit.trim()) ? credit.trim() : `${kind}: ${credit.trim()}`
export const wordCount = (text: string) => (text.trim().match(/\S+/g) ?? []).length
