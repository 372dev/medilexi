import type { Metadata } from 'next'
import { getCurrentUser } from '@/lib/current-user'
import { reviewerLangs } from '@/lib/review-access'
import { LANG_META } from '@/lib/review-langs'
import { listPackets } from '@/lib/server-db'
import { isAuthConfigured } from '@/lib/supabase-auth'
import AccountView from './AccountView'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  robots: { index: false, follow: false },
  title: 'Account · Medi Lexi',
}

/**
 * Finished packets for a language, or null if the count can't be read (the
 * button must still show). Packets belong to a language, not to an account, so
 * work done through the key link counts too.
 */
async function donePackets(lang: string): Promise<number | null> {
  try {
    return (await listPackets(lang)).filter((p) => p.completed_at).length
  } catch (err) {
    console.error('packet count failed', err)
    return null
  }
}

export default async function AccountPage({
  searchParams,
}: {
  searchParams: { [key: string]: string | string[] | undefined }
}) {
  const user = await getCurrentUser()
  const langs = user ? (await reviewerLangs(user.id)).filter((l) => LANG_META[l].live) : []
  const reviews = await Promise.all(
    langs.map(async (lang) => ({ lang, label: LANG_META[lang].label, done: await donePackets(lang) })),
  )
  return (
    <AccountView
      available={isAuthConfigured()}
      user={user && { email: user.email, name: user.name }}
      reviews={reviews}
      failed={searchParams.error === 'signin'}
    />
  )
}
