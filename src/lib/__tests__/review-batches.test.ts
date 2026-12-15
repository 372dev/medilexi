import { describe, it, expect } from 'vitest'
import { flagsFor, REVIEW_BATCHES } from '../review-batches'

describe('flagsFor', () => {
  it('flags a digit, which may or may not be a real threshold', () => {
    expect(flagsFor('fr', 'Bradycardie', 'moins de 60 battements par minute.', 'Bradycardia')).toContain('num')
  })

  it('does not flag a clean definition', () => {
    expect(flagsFor('fr', 'Bradycardie', 'Fréquence cardiaque anormalement lente.', 'Bradycardia')).toEqual([])
  })

  it('flags a French term identical to the English', () => {
    expect(flagsFor('fr', 'Migraine', 'Céphalée récurrente.', 'Migraine')).toContain('same')
  })

  it('detects a second sentence starting with an ACCENTED capital', () => {
    // The reason this test exists: \p{Lu} needed ES2018 and had to be replaced
    // with a literal range, which would silently miss É, À and Ç if wrong.
    expect(flagsFor('fr', 'X', 'Première phrase. État second.', 'Y')).toContain('sent')
    expect(flagsFor('fr', 'X', 'Première phrase. Ça continue.', 'Y')).toContain('sent')
    expect(flagsFor('fr', 'X', 'Première phrase. Autre chose.', 'Y')).toContain('sent')
  })

  it('does not treat a decimal or an abbreviation as a sentence break', () => {
    expect(flagsFor('fr', 'X', 'Environ 1.5 mg par jour.', 'Y')).not.toContain('sent')
  })

  it('flags an over-long definition', () => {
    expect(flagsFor('fr', 'X', 'a'.repeat(261), 'Y')).toContain('long')
    expect(flagsFor('fr', 'X', 'a'.repeat(260), 'Y')).not.toContain('long')
  })

  it('uses the shorter limit and skips the sentence check for Korean', () => {
    expect(flagsFor('ko', 'X', 'a'.repeat(161), 'Y')).toContain('long')
    expect(flagsFor('ko', 'X', 'a'.repeat(160), 'Y')).not.toContain('long')
    expect(flagsFor('ko', 'X', 'Première phrase. État second.', 'Y')).not.toContain('sent')
  })
})

describe('REVIEW_BATCHES', () => {
  it('uses slugs that are URL-safe', () => {
    for (const slug of Object.keys(REVIEW_BATCHES)) {
      expect(slug).toMatch(/^[a-z0-9-]+$/)
    }
  })
})
