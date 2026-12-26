import { describe, it, expect } from 'vitest'
import { buildRelatedTerms, RELATED_PER_FIELD } from '../related-terms'
import vocab from '@/data/medical_vocab.json'

const VOCAB = vocab as unknown as Array<{ en_h: string; f: string[] }>

describe('buildRelatedTerms', () => {
  it('wraps around the ring', () => {
    const related = buildRelatedTerms(['a', 'b', 'c', 'd'].map((en_h) => ({ en_h, f: ['X'] })), 2)
    expect(related('c')[0].terms.map((t) => t.en_h)).toEqual(['d', 'a'])
  })

  it('returns nothing for an unknown term or one alone in its field', () => {
    const related = buildRelatedTerms([{ en_h: 'a', f: ['X'] }])
    expect(related('a')).toEqual([])
    expect(related('missing')).toEqual([])
  })

  it('gives every shipped term an incoming link', () => {
    const related = buildRelatedTerms(VOCAB)
    const linked = new Set(VOCAB.flatMap((e) => related(e.en_h).flatMap((g) => g.terms.map((t) => t.en_h))))
    expect(VOCAB.filter((e) => !linked.has(e.en_h)).map((e) => e.en_h)).toEqual([])
  })

  it('only lists terms from the named field, without self-links or repeats', () => {
    const related = buildRelatedTerms(VOCAB)
    VOCAB.forEach((e) => {
      const groups = related(e.en_h)
      const names = groups.flatMap((g) => g.terms.map((t) => t.en_h))
      expect(names).not.toContain(e.en_h)
      expect(new Set(names).size).toBe(names.length)
      groups.forEach((g) => {
        expect(g.terms.length).toBeLessThanOrEqual(RELATED_PER_FIELD)
        expect(g.terms.every((t) => t.f.includes(g.field))).toBe(true)
      })
    })
  })
})
