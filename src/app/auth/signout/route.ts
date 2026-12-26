import { routeAuthClient, seeOther } from '../route-client'

export const dynamic = 'force-dynamic'

/** Signs out this browser only. POST, so a link or prefetch can't trigger it. */
export async function POST(req: Request) {
  await routeAuthClient()?.auth.signOut({ scope: 'local' })
  return seeOther(new URL('/account', req.url))
}
