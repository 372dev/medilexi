import { NextResponse } from 'next/server'
import { pingDb, isDbConfigured, DbNotConfiguredError } from '@/lib/server-db'

// Runs on the server on every request; never prerendered.
export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/**
 * Health probe + Supabase keepalive.
 *
 * Unlike `GET /api/submissions` (which only reads env vars and never touches the
 * database), this reads one id from each keepalive table (see pingDb) so the
 * Supabase free tier sees regular activity. It returns only reachability and
 * how many tables answered, never row content. Called hourly by the
 * `supabase-keepalive` schedule in vercel.json; also safe to call by hand.
 */
export async function GET() {
  if (!isDbConfigured()) {
    return NextResponse.json({ ok: false, db: 'not_configured' }, { status: 503 })
  }
  try {
    const tables = await pingDb()
    return NextResponse.json({ ok: true, db: 'reachable', tables })
  } catch (err) {
    if (err instanceof DbNotConfiguredError) {
      return NextResponse.json({ ok: false, db: 'not_configured' }, { status: 503 })
    }
    // Log the detail server-side; return only up/down to the caller.
    console.error('health ping failed', err)
    return NextResponse.json({ ok: false, db: 'unreachable' }, { status: 502 })
  }
}
