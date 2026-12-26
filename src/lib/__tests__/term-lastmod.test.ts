import { describe, it, expect } from 'vitest'
import { fingerprint, termLastmod, TERM_PAGE_UPDATED } from '../term-lastmod'
import type { LastmodRecord } from '../term-lastmod'
import sitemap from '@/app/sitemap'

const content = { en: { en_h: 'Fever', f: ['General Medicine'], d: 'A raised body temperature.' }, ko: { ko_h: '발열' } }

describe('termLastmod', () => {
  it('uses the content date once it is newer than the page change', () => {
    expect(termLastmod(content, { Fever: ['2099-01-01', fingerprint(content)] })).toBe('2099-01-01')
    expect(termLastmod(content, { Fever: ['2020-01-01', fingerprint(content)] })).toBe(TERM_PAGE_UPDATED)
  })

  it('gives no date for a new term or one edited since the file was generated', () => {
    const record: LastmodRecord = { Fever: ['2099-01-01', fingerprint(content)] }
    expect(termLastmod({ ...content, ko: { ko_h: '열' } }, record)).toBeUndefined()
    expect(termLastmod(content, {})).toBeUndefined()
  })
})

describe('sitemap', () => {
  it('never dates a page in the future or with the build time', () => {
    const today = new Date().toISOString().slice(0, 10)
    sitemap().forEach(({ lastModified }) => {
      if (lastModified === undefined) return
      expect(lastModified).toMatch(/^\d{4}-\d{2}-\d{2}$/)
      expect(String(lastModified) <= today).toBe(true)
    })
  })
})
