'use client'

import { Suspense } from 'react'
import Link from 'next/link'
import { usePathname, useSearchParams } from 'next/navigation'

type Props = Omit<React.ComponentProps<typeof Link>, 'href'>

/**
 * Link to /sign-in that returns here afterwards, query included (`?next=`, checked by `safeNext` on the sign-in page).
 * Home keeps the dashboard default. Suspense because `useSearchParams` would otherwise opt a static page out of prerendering;
 * the fallback is a plain /sign-in link.
 */
export function SignInLink(props: Props) {
  return (
    <Suspense fallback={<Link {...props} href="/sign-in" />}>
      <ReturnLink {...props} />
    </Suspense>
  )
}

function ReturnLink(props: Props) {
  const path = usePathname()
  const query = useSearchParams().toString()
  const here = query ? `${path}?${query}` : path
  const href = path === '/' || path.startsWith('/sign-in') ? '/sign-in' : `/sign-in?next=${encodeURIComponent(here)}`
  return <Link {...props} href={href} />
}
