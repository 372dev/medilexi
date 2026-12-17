import { describe, it, expect } from 'vitest'
import { orderPool, planNextPacket, minutesFor, WEIGHTS, type PoolEntry } from '../review-packets'

const e = (k: string, lv: number, n = 0): PoolEntry => ({
  k,
  lv,
  reasons: (['lay', 'num', 'long', 'sent', 'same', 'cn'] as const).slice(0, n),
})

describe('orderPool', () => {
  it('puts level 3 first, then 2, then 1', () => {
    const out = orderPool([e('a', 1), e('b', 2), e('c', 3)])
    expect(out.map((x) => x.k)).toEqual(['c', 'b', 'a'])
  })

  it('within a level, the most highlight reasons come first, then en_h', () => {
    const out = orderPool([e('b', 3), e('a', 3), e('c', 3, 1), e('d', 3, 2)])
    expect(out.map((x) => x.k)).toEqual(['d', 'c', 'a', 'b'])
  })
})

describe('planNextPacket', () => {
  it('weighs highlighted 2 min and plain 30 s', () => {
    expect(minutesFor(e('x', 3, 1))).toBe(WEIGHTS.highlighted)
    expect(minutesFor(e('x', 3))).toBe(WEIGHTS.plain)
  })

  it('mixes: up to N highlighted, then plain fills the budget', () => {
    const pool = [e('h1', 3, 1), e('h2', 3, 1), e('h3', 3, 1), e('p1', 3), e('p2', 3), e('p3', 2)]
    // budget 6, 2 highlighted: 2 + 2 = 4, then plain 0.5 x 3 = 5.5, nothing else fits
    const plan = planNextPacket(pool, new Set(), 6, 2)!
    expect(plan.en_hs).toEqual(['h1', 'h2', 'p1', 'p2', 'p3'])
    expect(plan.hl_count).toBe(2)
    expect(plan.est_minutes).toBe(5.5)
  })

  it('fills with highlighted entries once the plain ones run out', () => {
    const pool = [e('h1', 3, 1), e('h2', 3, 1), e('h3', 3, 1), e('p1', 3)]
    const plan = planNextPacket(pool, new Set(), 6.5, 1)!
    expect(plan.en_hs).toEqual(['h1', 'h2', 'h3', 'p1'])
  })

  it('default packet is about 8 highlighted + 25 plain', () => {
    const pool: PoolEntry[] = []
    for (let i = 0; i < 50; i++) pool.push(e(`h${String(i).padStart(2, '0')}`, 3, 1))
    for (let i = 0; i < 100; i++) pool.push(e(`p${String(i).padStart(3, '0')}`, 3))
    const plan = planNextPacket(pool, new Set())!
    expect(plan.hl_count).toBe(8)
    expect(plan.en_hs.length - plan.hl_count).toBe(28) // 16 + 28 x 0.5 = 30
  })

  it('skips entries already handed out in an earlier packet', () => {
    const pool = [e('a', 3, 1), e('b', 3), e('c', 2)]
    const plan = planNextPacket(pool, new Set(['a', 'b']))!
    expect(plan.en_hs).toEqual(['c'])
  })

  it('returns null once everything has been handed out', () => {
    expect(planNextPacket([e('a', 3)], new Set(['a']))).toBeNull()
  })

  it('always takes at least one entry, even one over budget', () => {
    expect(planNextPacket([e('a', 3, 1)], new Set(), 1)!.en_hs).toEqual(['a'])
  })
})
