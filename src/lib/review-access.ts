import { getCurrentUser } from './current-user'
import { reviewKeyMatches } from './review-auth'
import { isReviewLang, type ReviewLang } from './review-langs'
import { listReviewerLangs } from './server-db'

/** Languages this account may review. Empty when the lookup fails (fail closed). */
export async function reviewerLangs(userId: string): Promise<ReviewLang[]> {
  try {
    return (await listReviewerLangs(userId)).filter(isReviewLang)
  } catch (err) {
    console.error('reviewer role lookup failed', err)
    return []
  }
}

/**
 * The one gate for the review tool, shared by its pages and APIs. Two ways in:
 * the language's key (the emailed link), or a signed-in account with the
 * reviewer role for that language. The key is checked first, so the links keep
 * working even if sign-in is down.
 */
export async function canReview(lang: string, key: string | null | undefined): Promise<boolean> {
  if (reviewKeyMatches(lang, key)) return true
  const user = await getCurrentUser()
  if (!user) return false
  return (await reviewerLangs(user.id)).some((l) => l === lang)
}
