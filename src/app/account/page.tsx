import type { Metadata } from 'next'
import { getCurrentUser } from '@/lib/current-user'
import { reviewerLangs } from '@/lib/review-access'
import { LANG_META } from '@/lib/review-langs'
import { isAuthConfigured } from '@/lib/supabase-auth'
import AccountView from './AccountView'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  robots: { index: false, follow: false },
  title: 'Account · Medi Lexi',
}

export default async function AccountPage({
  searchParams,
}: {
  searchParams: { [key: string]: string | string[] | undefined }
}) {
  const user = await getCurrentUser()
  const langs = user ? (await reviewerLangs(user.id)).filter((l) => LANG_META[l].live) : []
  return (
    <AccountView
      available={isAuthConfigured()}
      user={user && { email: user.email, name: user.name }}
      reviews={langs.map((lang) => ({ lang, label: LANG_META[lang].label }))}
      failed={searchParams.error === 'signin'}
    />
  )
}
