import { routeAuthClient, seeOther } from '../route-client'

export const dynamic = 'force-dynamic'

/** Start Google sign-in: form POST here, then off to Google through Supabase. */
export async function POST(req: Request) {
  const origin = new URL(req.url).origin
  const failed = new URL('/account?error=signin', origin)
  const auth = routeAuthClient()
  if (!auth) return seeOther(failed)

  const { data, error } = await auth.auth.signInWithOAuth({
    provider: 'google',
    options: {
      // Must match Supabase's redirect allow list exactly, so no query string.
      redirectTo: `${origin}/auth/callback`,
      // Always offer the account chooser; reviewers may have several.
      queryParams: { prompt: 'select_account' },
    },
  })
  if (error || !data.url) {
    console.error('google sign-in could not start', error?.message)
    return seeOther(failed)
  }
  return seeOther(data.url)
}
