import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('../current-user', () => ({ getCurrentUser: vi.fn() }))
vi.mock('../server-db', () => ({ listReviewerLangs: vi.fn() }))

import { getCurrentUser } from '../current-user'
import { canReview } from '../review-access'
import { listReviewerLangs } from '../server-db'

const user = vi.mocked(getCurrentUser)
const langs = vi.mocked(listReviewerLangs)

beforeEach(() => {
  vi.stubEnv('REVIEW_KEY_KO', 'secret')
  user.mockReset().mockResolvedValue({ id: 'u1', email: 'a@b.c', name: '' })
  langs.mockReset().mockResolvedValue(['ko'])
})
afterEach(() => vi.unstubAllEnvs())

describe('canReview', () => {
  it('accepts the key without asking who is signed in', async () => {
    expect(await canReview('ko', 'secret')).toBe(true)
    expect(user).not.toHaveBeenCalled()
  })
  it('accepts a reviewer account, for its own language only', async () => {
    expect(await canReview('ko', null)).toBe(true)
    expect(await canReview('fr', null)).toBe(false)
  })
  it('refuses an account without the role, and no account', async () => {
    langs.mockResolvedValue([])
    expect(await canReview('ko', 'wrong')).toBe(false)
    user.mockResolvedValue(null)
    expect(await canReview('ko', null)).toBe(false)
  })
  it('refuses when the role lookup fails', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    langs.mockRejectedValue(new Error('down'))
    expect(await canReview('ko', null)).toBe(false)
  })
})
