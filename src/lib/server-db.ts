/**
 * Server-only Supabase access.
 *
 * Deliberately a plain `fetch` against PostgREST rather than @supabase/supabase-js:
 * there is no local Node in this project's working environment, so a new runtime
 * dependency could only be validated by a Vercel deploy. An insert is one HTTP
 * call, so the SDK buys nothing here. It earns its place when auth arrives
 * (session handling, OAuth callbacks) - add it then, with the accounts work.
 *
 * NEVER import this from a client component. The service-role key bypasses RLS.
 */

// 'review' is the generic per-language review kind (carries `lang`).
// 'fr_review' is the pre-migration French kind, kept so old rows still validate.
export type SubmissionKind = 'review' | 'fr_review' | 'feedback'

export type SubmissionRow = {
  kind: SubmissionKind
  lang?: string | null
  batch?: string | null
  payload: unknown
  note?: string | null
}

/**
 * Supabase's API settings page shows the REST endpoint
 * (`https://x.supabase.co/rest/v1/`), which is an easy thing to paste when the
 * Project URL is wanted. Accept either: strip a trailing `/rest/v1` and any
 * trailing slash, so the caller can always append its own path.
 */
export function normalizeUrl(raw: string): string {
  return raw.trim().replace(/\/+$/, '').replace(/\/rest\/v1$/i, '')
}

/** Read env lazily: at module scope this would throw during `next build`. */
function config() {
  const rawUrl = process.env.SUPABASE_URL
  const url = rawUrl ? normalizeUrl(rawUrl) : undefined
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()
  return { url, key, ready: Boolean(url && key) }
}

/** True when the deployment has its database credentials. Never exposes them. */
export function isDbConfigured(): boolean {
  return config().ready
}

export class DbNotConfiguredError extends Error {
  constructor() {
    super('Database is not configured on this deployment')
    this.name = 'DbNotConfiguredError'
  }
}

export async function insertSubmission(row: SubmissionRow): Promise<void> {
  const { url, key, ready } = config()
  if (!ready) throw new DbNotConfiguredError()

  const res = await fetch(`${url}/rest/v1/submissions`, {
    method: 'POST',
    headers: {
      apikey: key!,
      Authorization: `Bearer ${key!}`,
      'Content-Type': 'application/json',
      // Don't ask PostgREST to echo the inserted row back; we never use it.
      Prefer: 'return=minimal',
    },
    body: JSON.stringify({
      kind: row.kind,
      lang: row.lang ?? null,
      batch: row.batch ?? null,
      payload: row.payload,
      note: row.note ?? null,
    }),
    cache: 'no-store',
  })

  if (!res.ok) {
    // Surface status only. The body can echo connection details, and this
    // string may reach a log the reviewer's browser can see.
    throw new Error(`Insert failed with status ${res.status}`)
  }
}

export type ReviewItem = {
  lang: string
  en_h: string
  batch: string | null
  concern: string | null
  src_h: string | null
  src_l: string | null
  src_d: string | null
}

/**
 * Read the flagged review queue for a language (optionally one batch). Server
 * only: uses the service-role key, which bypasses the table's deny-all RLS.
 * `batch` of undefined or 'all' returns every flagged row for the language.
 */
export async function getReviewItems(lang: string, batch?: string): Promise<ReviewItem[]> {
  const { url, key, ready } = config()
  if (!ready) throw new DbNotConfiguredError()

  const params = new URLSearchParams()
  params.set('select', 'lang,en_h,batch,concern,src_h,src_l,src_d')
  params.set('lang', `eq.${lang}`)
  if (batch && batch !== 'all') params.set('batch', `eq.${batch}`)
  params.set('order', 'en_h.asc')

  const res = await fetch(`${url}/rest/v1/review_items?${params.toString()}`, {
    headers: { apikey: key!, Authorization: `Bearer ${key!}` },
    cache: 'no-store',
  })
  if (!res.ok) throw new Error(`Review items fetch failed with status ${res.status}`)
  return (await res.json()) as ReviewItem[]
}

/**
 * Tables the keepalive reads. Each read selects at most one row's id and
 * discards it, so NO row content leaves this module.
 */
export const KEEPALIVE_TABLES = ['submissions', 'review_items', 'review_packets', 'review_results'] as const

/**
 * Keepalive so the Supabase free tier is less likely to pause after ~7 days of
 * low activity. Supabase gives no exact threshold, only that "a few requests a
 * day" is usually enough, so this makes one small read per table (several
 * requests per ping) and the schedule in vercel.json runs it many times a day.
 *
 * Resolves with the number of tables that answered. Throws only if none did,
 * so a table that is missing on one deployment doesn't fail the whole ping.
 * The GET on /api/submissions cannot serve this purpose: it only reads env vars.
 */
export async function pingDb(): Promise<number> {
  const { url, key, ready } = config()
  if (!ready) throw new DbNotConfiguredError()

  const results = await Promise.allSettled(
    KEEPALIVE_TABLES.map(async (table) => {
      const res = await fetch(`${url}/rest/v1/${table}?select=id&limit=1`, {
        headers: { apikey: key!, Authorization: `Bearer ${key!}` },
        cache: 'no-store',
      })
      if (!res.ok) throw new Error(`${table}: ${res.status}`)
    }),
  )
  const reached = results.filter((r) => r.status === 'fulfilled').length
  if (reached === 0) {
    // Status codes only, same reasoning as insertSubmission.
    const codes = results.map((r) => (r.status === 'rejected' ? String(r.reason?.message) : 'ok'))
    throw new Error(`Ping failed on every table (${codes.join(', ')})`)
  }
  return reached
}

// ---------------------------------------------------------------------------
// Weekly review packets (migration 0004). Same rules as above: service role,
// server only, status codes only in errors.

export type ReviewPacket = {
  id: string
  lang: string
  no: number
  en_hs: string[]
  hl_count: number
  est_minutes: number
  elapsed_sec: number | null
  created_at: string
  completed_at: string | null
}

export type ReviewResult = {
  packet_id: string
  lang: string
  en_h: string
  verdict: 'ok' | 'fix' | 'note'
  h?: string | null
  l?: string | null
  d?: string | null
  note?: string | null
}

async function rest(path: string, init: RequestInit = {}): Promise<Response> {
  const { url, key, ready } = config()
  if (!ready) throw new DbNotConfiguredError()
  return fetch(`${url}/rest/v1/${path}`, {
    ...init,
    headers: {
      apikey: key!,
      Authorization: `Bearer ${key!}`,
      'Content-Type': 'application/json',
      ...(init.headers as Record<string, string> | undefined),
    },
    cache: 'no-store',
  })
}

/** Every packet for a language, oldest first. */
export async function listPackets(lang: string): Promise<ReviewPacket[]> {
  const res = await rest(`review_packets?lang=eq.${encodeURIComponent(lang)}&order=no.asc`)
  if (!res.ok) throw new Error(`Packets fetch failed with status ${res.status}`)
  return (await res.json()) as ReviewPacket[]
}

export async function getPacket(id: string): Promise<ReviewPacket | null> {
  const res = await rest(`review_packets?id=eq.${encodeURIComponent(id)}&limit=1`)
  if (!res.ok) throw new Error(`Packet fetch failed with status ${res.status}`)
  const rows = (await res.json()) as ReviewPacket[]
  return rows[0] ?? null
}

export async function createPacket(row: {
  lang: string
  no: number
  en_hs: string[]
  hl_count: number
  est_minutes: number
}): Promise<ReviewPacket> {
  const res = await rest('review_packets', {
    method: 'POST',
    headers: { Prefer: 'return=representation' },
    body: JSON.stringify(row),
  })
  if (!res.ok) throw new Error(`Packet insert failed with status ${res.status}`)
  const rows = (await res.json()) as ReviewPacket[]
  return rows[0]
}

export async function completePacket(id: string, elapsedSec: number | null): Promise<void> {
  const res = await rest(`review_packets?id=eq.${encodeURIComponent(id)}`, {
    method: 'PATCH',
    headers: { Prefer: 'return=minimal' },
    body: JSON.stringify({ completed_at: new Date().toISOString(), elapsed_sec: elapsedSec }),
  })
  if (!res.ok) throw new Error(`Packet update failed with status ${res.status}`)
}

/** Insert or overwrite verdicts; one row per (packet, entry), newest wins. */
export async function upsertResults(rows: ReviewResult[]): Promise<void> {
  if (rows.length === 0) return
  const res = await rest('review_results?on_conflict=packet_id,en_h', {
    method: 'POST',
    headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
    body: JSON.stringify(rows.map((r) => ({ ...r, updated_at: new Date().toISOString() }))),
  })
  if (!res.ok) throw new Error(`Results upsert failed with status ${res.status}`)
}

export async function getPacketResults(packetId: string): Promise<ReviewResult[]> {
  const res = await rest(
    `review_results?packet_id=eq.${encodeURIComponent(packetId)}&select=packet_id,lang,en_h,verdict,h,l,d,note`,
  )
  if (!res.ok) throw new Error(`Results fetch failed with status ${res.status}`)
  return (await res.json()) as ReviewResult[]
}

/**
 * Distinct entries with an ok/fix verdict for the language: the coverage count.
 * Paged, because Supabase caps one response at 1,000 rows by default and the
 * glossary has more entries than that.
 */
export async function reviewedKeys(lang: string): Promise<Set<string>> {
  const out = new Set<string>()
  const PAGE = 1000
  for (let from = 0; ; from += PAGE) {
    const res = await rest(
      `review_results?lang=eq.${encodeURIComponent(lang)}&verdict=in.(ok,fix)&select=en_h&order=id.asc`,
      { headers: { Range: `${from}-${from + PAGE - 1}` } },
    )
    if (!res.ok) throw new Error(`Coverage fetch failed with status ${res.status}`)
    const rows = (await res.json()) as { en_h: string }[]
    rows.forEach((r) => out.add(r.en_h))
    if (rows.length < PAGE) return out
  }
}
