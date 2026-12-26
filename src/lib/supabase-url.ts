/**
 * Supabase's API settings page shows the REST endpoint
 * (`https://x.supabase.co/rest/v1/`), which is an easy thing to paste when the
 * Project URL is wanted. Accept either: strip a trailing `/rest/v1` and any
 * trailing slash, so the caller can always append its own path.
 *
 * In its own file so middleware can use it without pulling in server-db.
 */
export function normalizeUrl(raw: string): string {
  return raw.trim().replace(/\/+$/, '').replace(/\/rest\/v1$/i, '')
}
