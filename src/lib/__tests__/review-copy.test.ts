import { describe, it, expect } from 'vitest'
import { humanizeConcern, RV_COPY } from '../review-copy'

describe('humanizeConcern', () => {
  it('swaps Korean data keys for the field names the page shows', () => {
    expect(humanizeConcern('ko', 'd_ko is two sentences. ko_l may be too formal.')).toBe(
      '정의 is two sentences. 일상어 may be too formal.',
    )
  })

  it('swaps French keys and leaves other text alone', () => {
    expect(humanizeConcern('fr', 'Vérifier fr_h et d_fr.')).toBe('Vérifier terme clinique et définition.')
  })

  it('does not touch a key inside a longer word', () => {
    expect(humanizeConcern('ko', 'xd_ko d_kox')).toBe('xd_ko d_kox')
  })
})

describe('reviewer copy', () => {
  it('has a check instruction for every automatic highlight reason, in every live language', () => {
    for (const lang of ['ko', 'fr'] as const) {
      for (const r of ['lay', 'num', 'long', 'sent', 'same']) expect(RV_COPY[lang].checks[r]).toBeTruthy()
    }
  })

  it('has no em dash anywhere in the copy', () => {
    expect(JSON.stringify(RV_COPY)).not.toContain('\u2014')
  })
})
