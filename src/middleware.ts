import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'
import { createAuthClient, hasSessionCookie } from '@/lib/supabase-auth'

// The canonical domain. Traffic on the old Vercel alias is 301'd here, path for
// path, so Search Console's Change of Address can validate the domain move.
const CANONICAL_HOST = 'interlexi.com'
const OLD_HOST = 'medilexi.vercel.app'

// Routes that ask who is signed in. Only these refresh the session, so ordinary
// glossary traffic never waits on Supabase.
const SESSION_ROUTES = /^\/(account|review|api\/review|api\/submissions)(\/|$)/

export async function middleware(request: NextRequest) {
  const host = request.headers.get('host')

  // /api/health is exempt: Vercel Cron may call it on the deployment's own
  // *.vercel.app host and does not follow redirects, so a 301 would skip the
  // Supabase keepalive query.
  if (host === OLD_HOST && request.nextUrl.pathname !== '/api/health') {
    const url = new URL(
      request.nextUrl.pathname + request.nextUrl.search,
      `https://${CANONICAL_HOST}`,
    )
    // Explicit 301 (Next's redirects() config emits 308; the Change of Address
    // validator checks specifically for a 301).
    return NextResponse.redirect(url, 301)
  }

  // Legacy French review links moved to /review/[lang]/[batch]. Redirect a
  // single-segment /review/<slug> to /review/fr/<slug>, preserving the ?k= key
  // (the destination still enforces it, 404ing on a miss). Two-segment
  // /review/<lang>/<batch> paths are left untouched.
  const legacy = request.nextUrl.pathname.match(/^\/review\/([^/]+)\/?$/)
  if (legacy) {
    const url = request.nextUrl.clone()
    url.pathname = `/review/fr/${legacy[1]}`
    return NextResponse.redirect(url, 307)
  }

  const pass = () => {
    const requestHeaders = new Headers(request.headers)
    requestHeaders.set('x-pathname', request.nextUrl.pathname)
    return NextResponse.next({ request: { headers: requestHeaders } })
  }

  let response = pass()
  const names = request.cookies.getAll().map((c) => c.name)
  if (SESSION_ROUTES.test(request.nextUrl.pathname) && hasSessionCookie(names)) {
    // Access tokens last about an hour. Refresh here, because pages can't write
    // cookies: the new ones go to the browser AND onto this request, so the
    // page behind it sees the fresh session.
    const auth = createAuthClient({
      getAll: () => request.cookies.getAll(),
      setAll: (list, headers) => {
        list.forEach(({ name, value }) => request.cookies.set(name, value))
        response = pass()
        list.forEach(({ name, value, options }) => response.cookies.set(name, value, options))
        Object.entries(headers).forEach(([k, v]) => response.headers.set(k, v))
      },
    })
    try {
      await auth?.auth.getSession() // refreshes if expired; identity is checked by getCurrentUser
    } catch (err) {
      // Supabase being down must not take the page down; it renders signed out.
      console.error('session refresh failed', err)
    }
  }
  return response
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon\\.ico|images/|sitemap\\.xml|robots\\.txt).*)'],
}
