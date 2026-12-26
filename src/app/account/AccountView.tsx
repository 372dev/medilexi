'use client'

import Link from 'next/link'
import { useT } from '@/lib/i18n'

type Props = {
  available: boolean
  user: { email: string; name: string } | null
  reviews: { lang: string; label: string; done: number | null }[] // languages this account may review
  failed: boolean
}

/** The account page: a Google button when signed out, account details when in. */
export default function AccountView({ available, user, reviews, failed }: Props) {
  const t = useT()

  return (
    <div className="mx-auto w-full max-w-xl px-4 py-2" style={{ wordBreak: 'keep-all' }}>
      <h1 className="text-3xl" style={{ fontFamily: 'var(--b-display)', fontWeight: 600, color: 'var(--b-text)' }}>
        {t(user ? 'acct.title' : 'acct.signIn')}
      </h1>

      {user ? (
        <section className="b-card mt-6 flex flex-wrap items-center justify-between gap-4 px-5 py-4">
          <div className="min-w-0">
            {user.name && <p className="m-0 font-semibold">{user.name}</p>}
            <p className="m-0 break-all text-[0.9rem] text-[var(--b-dim)]">{user.email}</p>
          </div>
          <form action="/auth/signout" method="post">
            <button
              type="submit"
              className="b-press b-focus rounded-xl border border-[var(--b-border)] bg-[var(--b-panel)] px-4 py-2 text-[0.86rem] font-semibold text-[var(--b-text)]"
            >
              {t('acct.signOut')}
            </button>
          </form>
        </section>
      ) : available ? (
        <>
          <p className="mt-3 text-[var(--b-dim)]">{t('acct.intro')}</p>
          {failed && (
            <p role="alert" className="mt-4 font-semibold text-[var(--b-primary)]">
              {t('acct.failed')}
            </p>
          )}
          <form action="/auth/signin" method="post" className="mt-6">
            {/* Colours, logo and wording follow Google's sign-in branding rules,
                so this button does not use the site theme. */}
            <button
              type="submit"
              className="b-focus inline-flex items-center gap-3 rounded-full border px-5 py-2.5 text-[0.92rem] font-medium"
              style={{ background: '#fff', color: '#1f1f1f', borderColor: '#747775' }}
            >
              <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
                <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
                <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
                <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
                <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
              </svg>
              {t('acct.google')}
            </button>
          </form>
          <p className="mt-6 text-[0.84rem] text-[var(--b-dim)]">
            {t('acct.privacyNote')}{' '}
            <Link href="/medical/privacy" className="b-focus font-semibold text-[var(--b-primary)] underline">
              {t('shell.privacy')}
            </Link>
          </p>
        </>
      ) : (
        <p className="mt-3 text-[var(--b-dim)]">{t('acct.unavailable')}</p>
      )}

      {reviews.length > 0 && (
        <section className="b-card mt-5 px-5 py-4">
          <h2 className="m-0 text-xl" style={{ fontFamily: 'var(--b-display)', fontWeight: 600 }}>
            {t('acct.reviewTitle')}
          </h2>
          <p className="mt-2 text-[0.95rem]">{t('acct.reviewThanks')}</p>
          <p className="mt-1 text-[0.9rem] text-[var(--b-dim)]">{t('acct.reviewIntro')}</p>
          <div className="mt-4 flex flex-col gap-3">
            {reviews.map((r) => (
              <div key={r.lang} className="flex flex-wrap items-center gap-x-4 gap-y-2">
                <Link
                  href={`/review/${r.lang}/weekly`}
                  prefetch={false}
                  className="b-btn b-focus px-5 py-2.5"
                  style={{ textDecoration: 'none' }}
                >
                  {t('acct.reviewOpen')} · {r.label}
                </Link>
                {r.done !== null && (
                  <span className="text-[0.9rem] text-[var(--b-dim)]">
                    {t('acct.reviewDone')} <strong className="text-[var(--b-text)]">{r.done}{t('acct.reviewUnit')}</strong>
                  </span>
                )}
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  )
}
