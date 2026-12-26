/**
 * "More in <field>" links on term pages: the internal-link graph.
 *
 * Each field is treated as a ring of every term tagged with it, and a term links
 * to the next few terms around the ring. Taking the first N instead gave every
 * page in a field the same links, so most terms were never linked to at all.
 * With the ring, every term gets a link from the terms just before it.
 */

export const RELATED_PER_FIELD = 6

export type RelatedGroup<T> = { field: string; terms: T[] }

/** Returns a lookup from `en_h` to one group per field the term is tagged with. */
export function buildRelatedTerms<T extends { en_h: string; f: string[] }>(
  vocab: readonly T[],
  perField: number = RELATED_PER_FIELD,
): (enH: string) => RelatedGroup<T>[] {
  const byName = new Map<string, T>()
  const rings = new Map<string, T[]>()
  const position = new Map<string, number>() // "field|en_h" -> index in that field's ring

  vocab.forEach((entry) => {
    byName.set(entry.en_h, entry)
    entry.f.forEach((field) => {
      const ring = rings.get(field) ?? []
      position.set(`${field}|${entry.en_h}`, ring.length)
      ring.push(entry)
      rings.set(field, ring)
    })
  })

  return (enH) => {
    const entry = byName.get(enH)
    if (!entry) return []

    // A term already shown on this page is skipped and the next one takes its
    // place, so no page repeats a link and no term loses its incoming one.
    const shown = new Set<string>([enH])
    const groups: RelatedGroup<T>[] = []

    entry.f.forEach((field) => {
      const ring = rings.get(field) ?? []
      const start = position.get(`${field}|${enH}`) ?? 0
      const terms: T[] = []
      for (let step = 1; step < ring.length && terms.length < perField; step++) {
        const next = ring[(start + step) % ring.length]
        if (shown.has(next.en_h)) continue
        shown.add(next.en_h)
        terms.push(next)
      }
      if (terms.length > 0) groups.push({ field, terms })
    })

    return groups
  }
}
