/**
 * The review pool for a live language (FR, KO): every shipped entry with a
 * target head, plus why it is highlighted. Server-only, because it imports the
 * full data files (definitions included), which must never ship to the client.
 */
import vocabData from '@/data/medical_vocab.json'
import frData from '@/data/medical_vocab_fr.json'
import koData from '@/data/medical_vocab_ko.json'
import { flagsFor, type ReviewEntry } from './review-batches'
import type { PoolEntry, Reason } from './review-packets'

type Vocab = { en_h: string; en_l?: string; d: string; lvl: number }
type Target = { h: string; l: string; d: string }
export type LiveLang = 'fr' | 'ko'

export function isLiveLang(x: string): x is LiveLang {
  return x === 'fr' || x === 'ko'
}

const VOCAB = new Map((vocabData as unknown as Vocab[]).map((v) => [v.en_h, v]))

const TARGET: Record<LiveLang, Map<string, Target>> = {
  fr: new Map(
    (frData as unknown as { en_h: string; fr_h?: string; fr_l?: string; d_fr?: string }[])
      .filter((e) => e.fr_h)
      .map((e) => [e.en_h, { h: e.fr_h!, l: e.fr_l ?? '', d: e.d_fr ?? '' }]),
  ),
  ko: new Map(
    (koData as unknown as { en_h: string; ko_h?: string; ko_l?: string; d_ko?: string }[])
      .filter((e) => e.ko_h)
      .map((e) => [e.en_h, { h: e.ko_h!, l: e.ko_l ?? '', d: e.d_ko ?? '' }]),
  ),
}

/** Highlight reasons for one entry: lay term first, our concern, then the auto flags. */
export function reasonsFor(lang: LiveLang, en_h: string, t: Target, concern: string): Reason[] {
  const out: Reason[] = []
  if (t.l) out.push('lay')
  if (concern) out.push('cn')
  for (const f of flagsFor(lang, t.h, t.d, en_h)) out.push(f as Reason)
  return out
}

/** Every reviewable entry for the language. `concerns` maps en_h to review_items.concern. */
export function buildPool(lang: LiveLang, concerns: Map<string, string>): PoolEntry[] {
  const out: PoolEntry[] = []
  TARGET[lang].forEach((t, en_h) => {
    const en = VOCAB.get(en_h)
    if (!en) return
    out.push({ k: en_h, lv: en.lvl, reasons: reasonsFor(lang, en_h, t, concerns.get(en_h) ?? '') })
  })
  return out
}

/** The full card the reviewer sees. Null if the entry left the glossary since the packet was made. */
export function entryFor(lang: LiveLang, en_h: string, concern: string): ReviewEntry | null {
  const en = VOCAB.get(en_h)
  const t = TARGET[lang].get(en_h)
  if (!en || !t) return null
  return {
    k: en_h,
    el: en.en_l ?? '',
    ed: en.d,
    lv: en.lvl,
    th: t.h,
    tl: t.l,
    td: t.d,
    fg: reasonsFor(lang, en_h, t, concern),
    cn: concern,
  }
}
