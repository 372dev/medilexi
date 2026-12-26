import { MetadataRoute } from 'next'
import { slugify } from '@/lib/slug'
import { termLastmod } from '@/lib/term-lastmod'
import type { LastmodRecord, TermContent } from '@/lib/term-lastmod'
import lastmodData from '@/lib/term-lastmod.json'
import vocabData from '@/data/medical_vocab.json'
import koData from '@/data/medical_vocab_ko.json'
import frData from '@/data/medical_vocab_fr.json'

const BASE_URL = 'https://interlexi.com'
const MED = '/medical' // Medi Lexi lives under this subdirectory

type Content = TermContent['en'] & TermContent['ko'] & TermContent['fr']
const byName = (data: unknown) => new Map((data as Content[]).map((e) => [e.en_h, e]))
const KO = byName(koData)
const FR = byName(frData)
const LASTMOD = lastmodData as unknown as LastmodRecord

// Only term pages carry a date, and only a real one (see term-lastmod.ts). The
// build time is not a modification date, and Google ignores dates it can't trust.

// Site entry points. '/' redirects to Medi Lexi, so /medical is the effective
// home; the Inter Lexi landing at /welcome is low-priority (home-icon only).
const ROOT_ROUTES: Array<{ path: string; priority: number }> = [
  { path: MED,        priority: 1.0 },
  { path: '/welcome', priority: 0.3 },
]

// Medi Lexi routes, served under /medical.
const MED_ROUTES: Array<{ path: string; priority: number }> = [
  { path: '/glossary',            priority: 0.9 },
  { path: '/terms',               priority: 0.8 },
  { path: '/glossary/ko',         priority: 0.9 },
  { path: '/glossary/fr',         priority: 0.9 },
  { path: '/wordparts',           priority: 0.8 },
  { path: '/wordparts/flashcard', priority: 0.6 },
  { path: '/wordparts/quiz',      priority: 0.6 },
  { path: '/wordparts/exam',      priority: 0.7 },
  { path: '/flashcards',          priority: 0.6 },
  { path: '/flashcards/ko',       priority: 0.6 },
  { path: '/flashcards/fr',       priority: 0.6 },
  { path: '/flashcards/abbr',     priority: 0.6 },
  { path: '/about',               priority: 0.3 },
  { path: '/privacy',             priority: 0.3 },
]

export default function sitemap(): MetadataRoute.Sitemap {
  const terms = (vocabData as unknown as Content[]).map((e) => ({
    url: `${BASE_URL}${MED}/term/${slugify(e.en_h)}`,
    lastModified: termLastmod({ en: e, ko: KO.get(e.en_h), fr: FR.get(e.en_h) }, LASTMOD),
    changeFrequency: 'monthly' as const,
    priority: 0.7,
  }))

  const roots = ROOT_ROUTES.map((r) => ({
    url: `${BASE_URL}${r.path}`,
    changeFrequency: 'weekly' as const,
    priority: r.priority,
  }))

  const meds = MED_ROUTES.map((r) => ({
    url: `${BASE_URL}${MED}${r.path}`,
    changeFrequency: 'weekly' as const,
    priority: r.priority,
  }))

  return [...roots, ...meds, ...terms]
}
