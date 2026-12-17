/* Chrome / Android record MP4 as "fragmented" MP4 with a zero duration in the header, so phone
   galleries and file managers show 0:00 (or 0.03 s) even though the whole video is inside.
   This converts it into a normal MP4 (full sample tables, real duration, moov first). No re-encoding. */

type Node = { type: string; data?: Uint8Array; kids?: Node[] }
const CONTAINERS = new Set(['moov', 'trak', 'mdia', 'minf', 'stbl', 'mvex', 'moof', 'traf', 'edts'])

const u32 = (v: DataView, o: number) => v.getUint32(o)
const tag = (b: Uint8Array, o: number) => String.fromCharCode(b[o], b[o + 1], b[o + 2], b[o + 3])

function parse(b: Uint8Array, start: number, end: number): Node[] {
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength)
  const out: Node[] = []
  let o = start
  while (o + 8 <= end) {
    let size = u32(v, o); const type = tag(b, o + 4); let hdr = 8
    if (size === 1) { size = Number(v.getBigUint64(o + 8)); hdr = 16 } else if (size === 0) size = end - o
    if (size < hdr || o + size > end) break
    if (CONTAINERS.has(type)) out.push({ type, kids: parse(b, o + hdr, o + size) })
    else out.push({ type, data: b.subarray(o + hdr, o + size) })
    o += size
  }
  return out
}
const find = (n: Node[] | undefined, t: string) => n?.find((x) => x.type === t)

function ser(n: Node): Uint8Array {
  const body = n.kids ? concat(n.kids.map(ser)) : (n.data as Uint8Array)
  const out = new Uint8Array(8 + body.length)
  new DataView(out.buffer).setUint32(0, out.length)
  for (let i = 0; i < 4; i++) out[4 + i] = n.type.charCodeAt(i)
  out.set(body, 8)
  return out
}
function concat(parts: Uint8Array[]): Uint8Array {
  const out = new Uint8Array(parts.reduce((a, p) => a + p.length, 0)); let o = 0
  for (const p of parts) { out.set(p, o); o += p.length }
  return out
}
function full(type: string, version: number, flags: number, words: number[]): Node {
  const d = new Uint8Array(4 + words.length * 4); const v = new DataView(d.buffer)
  v.setUint32(0, (version << 24) | flags); words.forEach((w, i) => v.setUint32(4 + i * 4, w >>> 0))
  return { type, data: d }
}

interface Sample { size: number; dur: number; flags: number; cts: number }
interface Chunk { samples: Sample[]; pos: number; len: number }
interface Track { id: number; ts: number; chunks: Chunk[]; trex: { dur: number; size: number; flags: number } }

export function defragmentMp4(input: Uint8Array): Uint8Array | null {
  try {
    const top = parse(input, 0, input.length)
    const ftyp = find(top, 'ftyp'); const moov = find(top, 'moov')
    if (!ftyp || !moov?.kids || !find(moov.kids, 'mvex')) return null // already a normal MP4
    const traks = moov.kids.filter((k) => k.type === 'trak')
    const tracks = new Map<number, Track>()
    const trexes = find(find(moov.kids, 'mvex')?.kids, 'trex') ? (find(moov.kids, 'mvex')!.kids as Node[]).filter((k) => k.type === 'trex') : []
    for (const t of traks) {
      const tkhd = find(t.kids, 'tkhd')!.data!; const tv = new DataView(tkhd.buffer, tkhd.byteOffset, tkhd.byteLength)
      const id = tv.getUint32(tkhd[0] === 1 ? 20 : 12)
      const mdhd = find(find(t.kids, 'mdia')!.kids, 'mdhd')!.data!; const mv = new DataView(mdhd.buffer, mdhd.byteOffset, mdhd.byteLength)
      const ts = mv.getUint32(mdhd[0] === 1 ? 20 : 12)
      const trex = trexes.find((x) => { const d = x.data!; return new DataView(d.buffer, d.byteOffset).getUint32(4) === id })
      const tx = trex ? new DataView(trex.data!.buffer, trex.data!.byteOffset) : null
      tracks.set(id, { id, ts, chunks: [], trex: { dur: tx?.getUint32(12) ?? 0, size: tx?.getUint32(16) ?? 0, flags: tx?.getUint32(20) ?? 0 } })
    }
    // walk every fragment
    let off = 0
    const v = new DataView(input.buffer, input.byteOffset, input.byteLength)
    while (off + 8 <= input.length) {
      let size = u32(v, off); const type = tag(input, off + 4)
      if (size === 1) size = Number(v.getBigUint64(off + 8)); else if (size === 0) size = input.length - off
      if (type === 'moof') {
        const moof = parse(input, off + 8, off + size)
        for (const traf of moof.filter((x) => x.type === 'traf')) {
          const tfhd = find(traf.kids, 'tfhd')!.data!; const fv = new DataView(tfhd.buffer, tfhd.byteOffset, tfhd.byteLength)
          const fl = fv.getUint32(0) & 0xffffff; const id = fv.getUint32(4); let p = 8
          const trk = tracks.get(id); if (!trk) continue
          let base = off
          if (fl & 1) { base = Number(fv.getBigUint64(p)); p += 8 }
          if (fl & 2) p += 4
          const dDur = fl & 8 ? fv.getUint32(p) : trk.trex.dur; if (fl & 8) p += 4
          const dSize = fl & 0x10 ? fv.getUint32(p) : trk.trex.size; if (fl & 0x10) p += 4
          const dFlags = fl & 0x20 ? fv.getUint32(p) : trk.trex.flags
          let cursor = base
          for (const trun of traf.kids!.filter((x) => x.type === 'trun')) {
            const d = trun.data!; const rv = new DataView(d.buffer, d.byteOffset, d.byteLength)
            const tf = rv.getUint32(0) & 0xffffff; const ver = d[0]; const n = rv.getUint32(4); let q = 8
            if (tf & 1) { cursor = base + rv.getInt32(q); q += 4 }
            let first = dFlags; if (tf & 4) { first = rv.getUint32(q); q += 4 }
            const samples: Sample[] = []; let len = 0
            for (let i = 0; i < n; i++) {
              let dur = dDur, sz = dSize, fg = i === 0 && tf & 4 ? first : dFlags, cts = 0
              if (tf & 0x100) { dur = rv.getUint32(q); q += 4 }
              if (tf & 0x200) { sz = rv.getUint32(q); q += 4 }
              if (tf & 0x400) { fg = rv.getUint32(q); q += 4 }
              if (tf & 0x800) { cts = ver ? rv.getInt32(q) : rv.getUint32(q); q += 4 }
              samples.push({ size: sz, dur, flags: fg, cts }); len += sz
            }
            trk.chunks.push({ samples, pos: cursor, len }); cursor += len
          }
        }
      }
      off += size
    }
    // build new sample tables
    const newBlobs: Uint8Array[] = []; let mdatLen = 0
    const stcoPatch: { stco: Node; chunks: Chunk[]; rel: number[] }[] = []
    let movieDur = 0
    const mvhd = find(moov.kids, 'mvhd')!; const mvd = mvhd.data!; const mvv = new DataView(mvd.buffer, mvd.byteOffset, mvd.byteLength)
    const mvTs = mvv.getUint32(mvd[0] === 1 ? 20 : 12)
    const chunkOrder: { trk: Track; chunk: Chunk }[] = []
    for (const t of tracks.values()) for (const c of t.chunks) chunkOrder.push({ trk: t, chunk: c })
    chunkOrder.sort((a, b) => a.chunk.pos - b.chunk.pos)
    const relOf = new Map<Chunk, number>()
    for (const { chunk } of chunkOrder) { relOf.set(chunk, mdatLen); newBlobs.push(input.subarray(chunk.pos, chunk.pos + chunk.len)); mdatLen += chunk.len }
    for (const t of traks) {
      const id = new DataView(find(t.kids, 'tkhd')!.data!.buffer, find(t.kids, 'tkhd')!.data!.byteOffset).getUint32(find(t.kids, 'tkhd')!.data![0] === 1 ? 20 : 12)
      const trk = tracks.get(id)!
      const all = trk.chunks.flatMap((c) => c.samples)
      const total = all.reduce((a, s) => a + s.dur, 0)
      movieDur = Math.max(movieDur, Math.round((total / trk.ts) * mvTs))
      const mdia = find(t.kids, 'mdia')!; const minf = find(mdia.kids, 'minf')!; const stbl = find(minf.kids, 'stbl')!
      const stsd = find(stbl.kids, 'stsd')!
      const isVideo = !!find(minf.kids, 'vmhd')
      // stts
      const stts: number[] = []; for (const s of all) { if (stts.length && stts[stts.length - 1] === s.dur) stts[stts.length - 2]++; else stts.push(1, s.dur) }
      const sttsN = full('stts', 0, 0, [stts.length / 2, ...stts])
      const stsz = full('stsz', 0, 0, [0, all.length, ...all.map((s) => s.size)])
      const stsc: number[] = []; let prev = -1
      trk.chunks.forEach((c, i) => { if (c.samples.length !== prev) { stsc.push(i + 1, c.samples.length, 1); prev = c.samples.length } })
      const stscN = full('stsc', 0, 0, [stsc.length / 3, ...stsc])
      const stco = full('stco', 0, 0, [trk.chunks.length, ...trk.chunks.map(() => 0)])
      const kids: Node[] = [stsd, sttsN, stscN, stsz, stco]
      if (isVideo) {
        const sync: number[] = []; all.forEach((s, i) => { if (!(s.flags & 0x10000)) sync.push(i + 1) })
        if (sync.length && sync.length < all.length) kids.splice(1, 0, full('stss', 0, 0, [sync.length, ...sync]))
      }
      if (all.some((s) => s.cts)) {
        const neg = all.some((s) => s.cts < 0); const run: number[] = []
        for (const s of all) { if (run.length && run[run.length - 1] === s.cts) run[run.length - 2]++; else run.push(1, s.cts) }
        kids.push(full('ctts', neg ? 1 : 0, 0, [run.length / 2, ...run]))
      }
      stbl.kids = kids
      stcoPatch.push({ stco, chunks: trk.chunks, rel: trk.chunks.map((c) => relOf.get(c)!) })
      // durations
      const tkhd = find(t.kids, 'tkhd')!.data!; const tv = new DataView(tkhd.buffer, tkhd.byteOffset, tkhd.byteLength)
      if (tkhd[0] === 1) tv.setBigUint64(28, BigInt(Math.round((total / trk.ts) * mvTs))); else tv.setUint32(20, Math.round((total / trk.ts) * mvTs))
      const mdhd = find(mdia.kids, 'mdhd')!.data!; const dv = new DataView(mdhd.buffer, mdhd.byteOffset, mdhd.byteLength)
      if (mdhd[0] === 1) dv.setBigUint64(24, BigInt(total)); else dv.setUint32(16, total)
    }
    if (mvhd.data![0] === 1) mvv.setBigUint64(24, BigInt(movieDur)); else mvv.setUint32(16, movieDur)
    moov.kids = moov.kids.filter((k) => k.type !== 'mvex')
    // layout: ftyp, moov, mdat
    const ftypB = ser(ftyp); const moovSize = ser(moov).length
    const mdatStart = ftypB.length + moovSize + 8
    for (const p of stcoPatch) {
      const dv = new DataView(p.stco.data!.buffer, p.stco.data!.byteOffset, p.stco.data!.byteLength)
      p.rel.forEach((r, i) => dv.setUint32(8 + i * 4, mdatStart + r))
    }
    const mdatHdr = new Uint8Array(8); new DataView(mdatHdr.buffer).setUint32(0, mdatLen + 8); mdatHdr.set([0x6d, 0x64, 0x61, 0x74], 4)
    return concat([ftypB, ser(moov), mdatHdr, ...newBlobs])
  } catch {
    return null
  }
}

/** Fix a freshly recorded MP4 blob; any other blob (WebM) or any failure returns the original. */
export async function fixMp4Duration(blob: Blob): Promise<Blob> {
  if (!blob.type.includes('mp4')) return blob
  try {
    const fixed = defragmentMp4(new Uint8Array(await blob.arrayBuffer()))
    return fixed ? new Blob([fixed as BlobPart], { type: 'video/mp4' }) : blob
  } catch { return blob }
}
