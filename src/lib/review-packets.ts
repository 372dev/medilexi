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
 * - Mixed packets (Sage, 2026-12-17): each packet takes about 8 highlighted
 *   entries and fills the rest of the budget with plain ones (about 25), each
 *   taken in the order above. Strict order alone would make the first ten or
 *   so Korean packets all-highlighted, and the weights couldn't both be
 *   calibrated from the first packets.
 */

/** Minutes per entry. Change these after calibration, and update REVIEW_STAGE.md. */
export const WEIGHTS = { highlighted: 2, plain: 0.5 }
/** Target length of one packet, in minutes. */
export const PACKET_MINUTES = 30
/** Highlighted entries per packet before the rest is filled with plain ones. */
export const HL_PER_PACKET = 8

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
 * The next packet. Skips anything already handed out, takes up to
 * HL_PER_PACKET highlighted entries in review order, then fills the remaining
 * budget with plain entries in review order. If either kind runs out, the
 * other one fills the gap. Stops at the first entry that would pass the
 * budget; always takes at least one entry, so an oversized entry can't stall
 * the queue. The packet is shown in review order. Null once everything has
 * been handed out.
 */
export function planNextPacket(
  pool: PoolEntry[],
  alreadyAssigned: Set<string>,
  budget: number = PACKET_MINUTES,
  hlTarget: number = HL_PER_PACKET,
): PacketPlan | null {
  const ordered = orderPool(pool).filter((e) => !alreadyAssigned.has(e.k))
  if (ordered.length === 0) return null
  const hl = ordered.filter((e) => e.reasons.length > 0)
  const plain = ordered.filter((e) => e.reasons.length === 0)

  const picked: PoolEntry[] = []
  let total = 0
  // Take from a queue in order until the next entry would pass `limit`.
  const take = (q: PoolEntry[], limit: number, maxCount: number) => {
    let n = 0
    while (q.length > 0 && n < maxCount) {
      const m = minutesFor(q[0])
      if (picked.length > 0 && total + m > limit) break
      picked.push(q.shift()!)
      total += m
      n++
    }
  }
  take(hl, budget, hlTarget)
  take(plain, budget, Infinity)
  take(hl, budget, Infinity)

  const inPacket = new Set(picked.map((e) => e.k))
  const shown = ordered.filter((e) => inPacket.has(e.k))
  return {
    en_hs: shown.map((e) => e.k),
    hl_count: shown.filter((e) => e.reasons.length > 0).length,
    est_minutes: total,
  }
}
