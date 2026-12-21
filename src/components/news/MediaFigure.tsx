import { ExternalLink, Play } from 'lucide-react'
import YouTubePlayer from '@/components/YouTubePlayer'
import { type Article, PLATFORM_LABEL, RIGHTS_LABEL, creditLine, fmtDate } from '@/lib/news'
import { Thumb } from './NewsParts'

type A = Article

/** "Video source / Original video / Source | Watch original video", shown under every video. */
export function VideoAttribution({ a }: { a: A }) {
  const creator = a.video_creator?.trim()
  const title = a.video_title?.trim()
  const url = a.video_source_url || (a.youtube_video_id ? `https://www.youtube.com/watch?v=${a.youtube_video_id}` : null)
  const platform = a.video_platform ? PLATFORM_LABEL[a.video_platform] : null
  if (!creator && !title && !url) return null
  const hosted = platform && a.video_platform !== 'upload' && a.video_platform !== 'other' && platform !== creator
  return (
    <div className="mt-2 rounded-lg border border-black/10 bg-slate-50 px-3 py-2.5 text-[12.5px] leading-relaxed text-slate-600">
      {creator && (
        <p>
          <span className="font-bold text-navy-950">Video source: </span>
          {a.video_creator_url ? <a href={a.video_creator_url} target="_blank" rel="noopener noreferrer" className="font-semibold text-emerald-700 hover:underline">{creator}</a> : <span className="font-semibold text-navy-950">{creator}</span>}
          {hosted && <span className="text-slate-400"> · hosted on {platform}</span>}
        </p>
      )}
      {title && <p className="mt-0.5"><span className="font-bold text-navy-950">Original video: </span>{title}</p>}
      {(creator || url) && (
        <p className="mt-0.5 flex flex-wrap items-center gap-x-2">
          {creator && <span><span className="font-bold text-navy-950">Source: </span>{creator}</span>}
          {creator && url && <span className="text-slate-300">|</span>}
          {url && <a href={url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 font-bold text-emerald-700 hover:underline">Watch original video <ExternalLink size={12} /></a>}
        </p>
      )}
      {a.video_published_at && <p className="mt-0.5 text-slate-400">Originally published {fmtDate(a.video_published_at)}</p>}
      {a.video_platform === 'upload' && <p className="mt-0.5 text-slate-400">{a.media_rights ? RIGHTS_LABEL[a.media_rights] : ''}</p>}
    </div>
  )
}

/** Cover photo, embedded video, linked video or uploaded video, each with caption and credit visible on mobile. */
export default function MediaFigure({ a }: { a: A }) {
  const caption = a.media_type === 'image' || a.media_type === 'none' ? a.image_caption : (a.video_caption || a.image_caption)
  if (a.media_type === 'youtube' && a.youtube_video_id) {
    return (
      <figure>
        <YouTubePlayer videoUrl={`https://www.youtube.com/watch?v=${a.youtube_video_id}`} title={a.video_title || a.headline} />
        {caption && <figcaption className="mt-2 text-[13px] leading-snug text-slate-600">{caption}</figcaption>}
        <VideoAttribution a={a} />
      </figure>
    )
  }
  if (a.media_type === 'video' && a.video_url) {
    return (
      <figure>
        <div className="relative overflow-hidden rounded-2xl bg-black">
          <video src={a.video_url} poster={a.featured_image_url ?? undefined} controls playsInline preload="metadata" className="aspect-video w-full" />
          <img src="/email-logo.png" alt="" onError={(e) => { (e.currentTarget as HTMLImageElement).src = '/oddsbora-logo.png' }} className="pointer-events-none absolute right-3 top-3 h-7 w-auto opacity-80" />
        </div>
        {caption && <figcaption className="mt-2 text-[13px] leading-snug text-slate-600">{caption}</figcaption>}
        {a.video_creator || a.video_title ? <VideoAttribution a={a} /> : a.image_credit ? <p className="mt-1.5 text-xs text-slate-500">{creditLine(a.image_credit, 'Video')}</p> : null}
      </figure>
    )
  }
  if (a.media_type === 'external_video' && a.video_source_url) {
    return (
      <figure>
        <a href={a.video_source_url} target="_blank" rel="noopener noreferrer" className="group relative block overflow-hidden rounded-2xl bg-navy-950">
          {a.featured_image_url ? <img src={a.featured_image_url} alt={a.featured_image_alt || a.video_title || a.headline} className="aspect-video w-full object-cover" style={{ objectPosition: `${a.image_focal_x ?? 50}% ${a.image_focal_y ?? 50}%` }} /> : <Thumb a={a} className="aspect-video" />}
          <span className="absolute inset-0 flex items-center justify-center bg-black/25 transition group-hover:bg-black/35"><span className="flex h-14 w-14 items-center justify-center rounded-full bg-white/95 text-navy-950"><Play size={24} fill="currentColor" /></span></span>
        </a>
        {caption && <figcaption className="mt-2 text-[13px] leading-snug text-slate-600">{caption}</figcaption>}
        <VideoAttribution a={a} />
        {a.image_credit && <p className="mt-1.5 text-xs text-slate-500">{creditLine(a.image_credit)}</p>}
      </figure>
    )
  }
  if (a.featured_image_url) {
    return (
      <figure>
        <img src={a.featured_image_url} alt={a.featured_image_alt || a.headline} className="w-full rounded-xl object-cover" />
        {(a.image_caption || a.image_credit) && (
          <figcaption className="mt-2 text-[13px] leading-snug text-slate-600">
            {a.image_caption}
            {a.image_credit && <span className={`block text-xs text-slate-500 ${a.image_caption ? 'mt-0.5' : ''}`}>{creditLine(a.image_credit)}</span>}
          </figcaption>
        )}
      </figure>
    )
  }
  return <Thumb a={a} className="aspect-video rounded-2xl" />
}
