import { createServerClient, type CookieMethodsServer } from '@supabase/ssr'
import { normalizeUrl } from './supabase-url'

/**
 * Supabase Auth, server side only. The browser never talks to Supabase: sign-in
 * is a form post to /auth/signin, and the session lives in HttpOnly cookies.
 *
 * This client uses the PUBLIC (publishable / anon) key and carries the user's
 * session. It is only for finding out WHO someone is. What they may do is read
 * from our own tables through server-db.ts, with the service-role key. Never
 * mix the two: a service-role client holding a user session is a leak waiting
 * to happen.
 *
 * Also imported by middleware (edge runtime), so no node: imports here.
 */
function config() {
  const rawUrl = process.env.SUPABASE_URL
  return {
    url: rawUrl ? normalizeUrl(rawUrl) : undefined,
    key: process.env.SUPABASE_PUBLISHABLE_KEY?.trim() || undefined,
  }
}

/** True once the deployment can sign people in. The UI hides accounts until then. */
export function isAuthConfigured(): boolean {
  const { url, key } = config()
  return Boolean(url && key)
}

/** One client per request, never shared. Null when auth isn't configured. */
export function createAuthClient(cookies: CookieMethodsServer) {
  const { url, key } = config()
  if (!url || !key) return null
  return createServerClient(url, key, {
    cookies,
    cookieOptions: {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
    },
    // Next 14 caches server-side GETs by default; an auth answer must be live.
    global: { fetch: (input, init) => fetch(input, { ...init, cache: 'no-store' }) },
  })
}

/** Supabase names its session cookies sb-<project>-auth-token(.n). */
export function hasSessionCookie(names: string[]): boolean {
  return names.some((n) => /^sb-.+-auth-token(\.\d+)?$/.test(n))
}
