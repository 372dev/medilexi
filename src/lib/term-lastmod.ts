import { createHash } from 'node:crypto'

/**
 * Real modification dates for term pages, used by the sitemap.
 *
 * Vercel builds from a shallow clone (10 commits), so git history can't be read
 * at build time. `term-lastmod.json` therefore stores, per term, the date its
 * content last changed and a fingerprint of that content. If a term is edited
 * and the file isn't refreshed, the fingerprint stops matching and the sitemap
 * leaves the date out: a missing date is fine, a wrong one costs Google's trust.
 *
 * Keep this file free of `@/` and JSON imports: the generator
 * (medilexi-rules/scripts/term-lastmod.mjs) loads it directly in Node.
 */

export type TermContent = {
  en: { en_h: string; en_l?: string; abbr?: string; f: string[]; d: string }
  ko?: { ko_h?: string; ko_l?: string; d_ko?: string }
  fr?: { fr_h?: string; fr_l?: string; d_fr?: string }
}

/** en_h -> [date, fingerprint] */
export type LastmodRecord = Record<string, [string, string]>

/**
 * When the term page itself last changed for every term. Google counts changed
 * links as a significant update, so bump this for such a change, not for styling.
 */
export const TERM_PAGE_UPDATED = '2026-12-26'

/** Covers only the text a reader sees, so a reformatted file doesn't look like an edit. */
export function fingerprint({ en, ko, fr }: TermContent): string {
  const text = [
    en.en_h, en.en_l, en.abbr, ([] as string[]).concat(en.f).join('|'), en.d,
    ko?.ko_h, ko?.ko_l, ko?.d_ko,
    fr?.fr_h, fr?.fr_l, fr?.d_fr,
  ].map((v) => v ?? '')
  return createHash('sha256').update(JSON.stringify(text)).digest('hex').slice(0, 10)
}

/** The term page's last real change, or undefined when it isn't known. */
export function termLastmod(content: TermContent, record: LastmodRecord): string | undefined {
  const entry = record[content.en.en_h]
  if (!entry || entry[1] !== fingerprint(content)) return undefined
  return entry[0] > TERM_PAGE_UPDATED ? entry[0] : TERM_PAGE_UPDATED
}
