/**
 * Weekly review packets (REVIEW_STAGE.md, confirmed 2026-12-17). Pure logic, no
 * JSON imports and no network, so it is unit-tested directly.
 *
 * - Every entry gets reviewed eventually, new and shipped.
 * - Packets are sized by TIME, not count: a highlighted entry weighs about
 *   2 minutes, a plain one about 30 seconds (both assumptions, to be calibrated
 *   from Sage's first 2-3 Korean packets; `elapsed_sec` on the packet is the
 *   measurement).
 * - Order: level 3, then 2, then 1. Within a level, the entries with the most
 *   highlight reasons come first.
 */

/** Minutes per entry. Change these after calibration, and update REVIEW_STAGE.md. */
export const WEIGHTS = { highlighted: 2, plain: 0.5 }
/** Target length of one packet, in minutes. */
export const PACKET_MINUTES = 30

/**
 * Why an entry is highlighted. Language-neutral keys, rendered by the UI copy.
 *   lay  - it has a lay term (always highlighted: references can't confirm
 *          that people really say it)
 *   cn   - we wrote a specific concern for it (review_items.concern): reference
 *          disagreement, our own translation, regional variants
 *   num / long / sent / same - the automatic advisory flags (review-batches.ts)
 */
export type Reason = 'lay' | 'cn' | 'num' | 'long' | 'sent' | 'same'

export type PoolEntry = {
  k: string        // en_h
  lv: number       // 1 | 2 | 3
  reasons: Reason[]
}

export function minutesFor(e: PoolEntry): number {
  return e.reasons.length > 0 ? WEIGHTS.highlighted : WEIGHTS.plain
}

/** Review order: level 3 -> 2 -> 1, then most reasons first, then en_h (stable). */
export function orderPool(pool: PoolEntry[]): PoolEntry[] {
  return pool.slice().sort((a, b) => {
    if (a.lv !== b.lv) return b.lv - a.lv
    if (a.reasons.length !== b.reasons.length) return b.reasons.length - a.reasons.length
    return a.k < b.k ? -1 : a.k > b.k ? 1 : 0
  })
}

export type PacketPlan = {
  en_hs: string[]
  hl_count: number
  est_minutes: number
}

/**
 * The next packet: walk the ordered pool, skip anything already handed out, and
 * take entries in order until the next one would pass the time budget. Always
 * takes at least one entry, so an oversized entry can't stall the queue.
 * Returns null when every entry has been handed out.
 */
export function planNextPacket(
  pool: PoolEntry[],
  alreadyAssigned: Set<string>,
  budget: number = PACKET_MINUTES,
): PacketPlan | null {
  const out: PoolEntry[] = []
  let total = 0
  const ordered = orderPool(pool)
  for (let i = 0; i < ordered.length; i++) {
    const e = ordered[i]
    if (alreadyAssigned.has(e.k)) continue
    const m = minutesFor(e)
    if (out.length > 0 && total + m > budget) break
    out.push(e)
    total += m
  }
  if (out.length === 0) return null
  return {
    en_hs: out.map((e) => e.k),
    hl_count: out.filter((e) => e.reasons.length > 0).length,
    est_minutes: total,
  }
}
