import { routeAuthClient, seeOther } from '../route-client'

export const dynamic = 'force-dynamic'

/** Google and Supabase send the person back here with a one-time code. */
export async function GET(req: Request) {
  const url = new URL(req.url)
  const code = url.searchParams.get('code')
  const auth = routeAuthClient()

  if (auth && code) {
    const { error } = await auth.auth.exchangeCodeForSession(code)
    if (!error) return seeOther(new URL('/account', url.origin))
    console.error('google sign-in could not finish', error.message)
  }
  return seeOther(new URL('/account?error=signin', url.origin))
}
