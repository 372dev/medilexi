import { cookies } from 'next/headers'
import { createAuthClient, hasSessionCookie } from './supabase-auth'

export type CurrentUser = { id: string; email: string; name: string }

/**
 * The signed-in person, or null. Uses getUser(), which asks Supabase, rather
 * than trusting the cookie, so a deleted or signed-out account stops working at
 * once. Costs a network call, so call it only on pages that need it.
 */
export async function getCurrentUser(): Promise<CurrentUser | null> {
  const store = cookies()
  const all = store.getAll()
  if (!hasSessionCookie(all.map((c) => c.name))) return null

  const auth = createAuthClient({
    getAll: () => all,
    // Server Components can't write cookies. Middleware has already refreshed
    // the session for every route that calls this.
    setAll: () => {},
  })
  if (!auth) return null

  const { data, error } = await auth.auth.getUser()
  if (error || !data.user) return null
  const meta = data.user.user_metadata as { full_name?: unknown; name?: unknown }
  const name = typeof meta.full_name === 'string' ? meta.full_name : typeof meta.name === 'string' ? meta.name : ''
  return { id: data.user.id, email: data.user.email ?? '', name }
}
