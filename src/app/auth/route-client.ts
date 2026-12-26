import { cookies } from 'next/headers'
import { NextResponse } from 'next/server'
import { createAuthClient } from '@/lib/supabase-auth'

/** Auth client for Route Handlers, which (unlike pages) may write cookies. */
export function routeAuthClient() {
  const store = cookies()
  return createAuthClient({
    getAll: () => store.getAll(),
    setAll: (list) => list.forEach(({ name, value, options }) => store.set(name, value, options)),
  })
}

/** 303 so a form POST becomes a GET. Never cached: it carries session cookies. */
export function seeOther(url: string | URL) {
  const res = NextResponse.redirect(url, 303)
  res.headers.set('Cache-Control', 'private, no-store')
  return res
}
