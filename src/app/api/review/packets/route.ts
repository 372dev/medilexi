import { NextResponse } from 'next/server'
import { canReview } from '@/lib/review-access'
import { buildPool, entryFor, isLiveLang } from '@/lib/review-pool'
import { planNextPacket } from '@/lib/review-packets'
import {
  completePacket,
  createPacket,
  DbNotConfiguredError,
  getPacket,
  getPacketResults,
  getReviewItems,
  isDbConfigured,
  listPackets,
  upsertResults,
  type ReviewResult,
} from '@/lib/server-db'

/**
 * Weekly review packets (REVIEW_STAGE.md). Gated per language exactly like
 * /api/submissions: a reviewer account's session, or the key, which rides in the
 * x-review-key header, never the URL.
 *
 *   { action: 'new',    lang }                                  -> next packet (or the open one)
 *   { action: 'submit', lang, packetId, payload, elapsedSec }   -> save verdicts
 */
export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const MAX_BYTES = 256 * 1024
const MAX_FIELD = 2000

function str(x: unknown): string | undefined {
  return typeof x === 'string' ? x.slice(0, MAX_FIELD) : undefined
}

export async function POST(req: Request) {
  if (!isDbConfigured()) return NextResponse.json({ error: 'not_configured' }, { status: 503 })

  const raw = await req.text()
  if (raw.length > MAX_BYTES) return NextResponse.json({ error: 'too_large' }, { status: 413 })
  let body: Record<string, unknown>
  try {
    const parsed: unknown = JSON.parse(raw)
    if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) throw new Error()
    body = parsed as Record<string, unknown>
  } catch {
    return NextResponse.json({ error: 'bad_json' }, { status: 400 })
  }

  const lang = typeof body.lang === 'string' ? body.lang : ''
  if (!isLiveLang(lang)) return NextResponse.json({ error: 'bad_lang' }, { status: 400 })
  if (!(await canReview(lang, req.headers.get('x-review-key')))) {
    return NextResponse.json({ error: 'unauthorized' }, { status: 401 })
  }

  try {
    if (body.action === 'new') {
      const packets = await listPackets(lang)
      const open = packets.find((p) => !p.completed_at)
      if (open) return NextResponse.json({ ok: true, id: open.id, no: open.no })

      const assigned = new Set<string>()
      packets.forEach((p) => p.en_hs.forEach((k) => assigned.add(k)))
      const concerns = new Map<string, string>()
      ;(await getReviewItems(lang)).forEach((r) => {
        if (r.concern) concerns.set(r.en_h, r.concern)
      })
      const plan = planNextPacket(buildPool(lang, concerns), assigned)
      if (!plan) return NextResponse.json({ ok: true, done: true })

      const no = packets.length ? packets[packets.length - 1].no + 1 : 1
      const created = await createPacket({ lang, no, ...plan })
      return NextResponse.json({ ok: true, id: created.id, no: created.no }, { status: 201 })
    }

    if (body.action === 'submit') {
      const packetId = typeof body.packetId === 'string' ? body.packetId : ''
      const packet = packetId ? await getPacket(packetId) : null
      if (!packet || packet.lang !== lang) return NextResponse.json({ error: 'bad_packet' }, { status: 400 })
      if (!Array.isArray(body.payload)) return NextResponse.json({ error: 'missing_payload' }, { status: 400 })

      const inPacket = new Set(packet.en_hs)
      const rows: ReviewResult[] = []
      for (const item of body.payload as unknown[]) {
        if (typeof item !== 'object' || item === null) continue
        const r = item as Record<string, unknown>
        const en_h = typeof r.en_h === 'string' ? r.en_h : ''
        const verdict = r.verdict
        if (!inPacket.has(en_h)) continue
        if (verdict !== 'ok' && verdict !== 'fix' && verdict !== 'note') continue
        rows.push({
          packet_id: packet.id,
          lang,
          en_h,
          verdict,
          h: str(r.h) ?? null,
          l: str(r.l) ?? null,
          d: str(r.d) ?? null,
          note: str(r.note) ?? null,
        })
      }
      await upsertResults(rows)

      const results = await getPacketResults(packet.id)
      const judged = new Set(results.filter((r) => r.verdict !== 'note').map((r) => r.en_h))
      // Entries that left the glossary since the packet was made can't be
      // judged, so they don't hold the packet open.
      const live = packet.en_hs.filter((k) => entryFor(lang, k, '') !== null)
      const total = live.length
      const remaining = live.filter((k) => !judged.has(k)).length
      const complete = remaining === 0
      if (complete && !packet.completed_at) {
        const sec = typeof body.elapsedSec === 'number' && body.elapsedSec > 0 ? Math.round(body.elapsedSec) : null
        await completePacket(packet.id, sec)
      }
      return NextResponse.json({ ok: true, saved: rows.length, judged: total - remaining, total, complete })
    }

    return NextResponse.json({ error: 'bad_action' }, { status: 400 })
  } catch (err) {
    if (err instanceof DbNotConfiguredError) return NextResponse.json({ error: 'not_configured' }, { status: 503 })
    console.error('review packet request failed', err)
    return NextResponse.json({ error: 'db_failed' }, { status: 502 })
  }
}
