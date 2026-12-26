import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import type { ReviewEntry } from '@/lib/review-batches'
import { canReview } from '@/lib/review-access'
import { LANG_META } from '@/lib/review-langs'
import { RV_COPY } from '@/lib/review-copy'
import { buildPool, entryFor, isLiveLang } from '@/lib/review-pool'
import {
  getPacketResults,
  getReviewItems,
  isDbConfigured,
  listPackets,
  reviewedKeys,
  type ReviewPacket,
} from '@/lib/server-db'
import ReviewClient, { type State } from '../[batch]/ReviewClient'
import WeeklyHome from './WeeklyHome'

/**
 * /review/<lang>/weekly?k=<key>: the weekly ~30-minute packet (REVIEW_STAGE.md).
 * With an open packet it shows the packet; otherwise a short home with coverage,
 * past packets (estimated vs measured minutes) and a button for the next one.
 *
 * A static segment, so it wins over /review/<lang>/[batch] for "weekly".
 * Same gate as the batch route (key or reviewer account): no access, or a language with no shipped data
 * file, is a plain 404.
 */
export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  robots: { index: false, follow: false, nocache: true },
  title: 'Review · Medi Lexi',
}

export default async function WeeklyPage({
  params,
  searchParams,
}: {
  params: { lang: string }
  searchParams: { [key: string]: string | string[] | undefined }
}) {
  const { lang } = params
  const supplied = typeof searchParams.k === 'string' ? searchParams.k : undefined
  if (!isLiveLang(lang) || !(await canReview(lang, supplied))) notFound()

  const c = RV_COPY[lang]
  if (!isDbConfigured()) {
    return <p className="mx-auto max-w-3xl px-4 py-10">{c.w.failed}</p>
  }

  let packets: ReviewPacket[]
  let reviewed: Set<string>
  let concerns: Map<string, string>
  try {
    ;[packets, reviewed] = await Promise.all([listPackets(lang), reviewedKeys(lang)])
    concerns = new Map(
      (await getReviewItems(lang)).filter((r) => r.concern).map((r) => [r.en_h, r.concern as string]),
    )
  } catch {
    return <p className="mx-auto max-w-3xl px-4 py-10">{c.w.failed}</p>
  }

  const open = packets.find((p) => !p.completed_at)
  if (open) {
    const entries: ReviewEntry[] = []
    open.en_hs.forEach((k) => {
      const e = entryFor(lang, k, concerns.get(k) ?? '')
      if (e) entries.push(e)
    })
    let initial: State = {}
    try {
      ;(await getPacketResults(open.id)).forEach((r) => {
        initial[r.en_h] = {
          v: r.verdict === 'note' ? null : r.verdict,
          ...(r.h != null ? { h: r.h } : {}),
          ...(r.l != null ? { l: r.l } : {}),
          ...(r.d != null ? { d: r.d } : {}),
          ...(r.note ? { n: r.note } : {}),
        }
      })
    } catch {
      initial = {}
    }
    return (
      <ReviewClient
        lang={lang}
        slug="weekly"
        title={`${c.w.title} · ${LANG_META[lang].label}`}
        entries={entries}
        reviewKey={supplied ?? ''}
        packet={{ id: open.id, no: open.no, est: Number(open.est_minutes), hl: open.hl_count }}
        initial={initial}
      />
    )
  }

  const total = buildPool(lang, new Map()).length
  const assigned = new Set<string>()
  packets.forEach((p) => p.en_hs.forEach((k) => assigned.add(k)))

  return (
    <WeeklyHome
      lang={lang}
      reviewKey={supplied ?? ''}
      reviewed={reviewed.size}
      total={total}
      remaining={total - assigned.size}
      packets={packets.map((p) => ({
        no: p.no,
        entries: p.en_hs.length,
        hl: p.hl_count,
        est: Number(p.est_minutes),
        sec: p.elapsed_sec,
        done: p.completed_at ? p.completed_at.slice(0, 10) : null,
      }))}
    />
  )
}
