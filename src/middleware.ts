import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'

// The canonical domain. Traffic on the old Vercel alias is 301'd here, path for
// path, so Search Console's Change of Address can validate the domain move.
const CANONICAL_HOST = 'interlexi.com'
const OLD_HOST = 'medilexi.vercel.app'

export function middleware(request: NextRequest) {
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

  const requestHeaders = new Headers(request.headers)
  requestHeaders.set('x-pathname', request.nextUrl.pathname)
  return NextResponse.next({ request: { headers: requestHeaders } })
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon\\.ico|images/|sitemap\\.xml|robots\\.txt).*)'],
}
