'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'

/** Link to /sign-in that returns here afterwards (`?next=`, checked by `safeNext` on the sign-in page). Home keeps the dashboard default. */
export function SignInLink(props: Omit<React.ComponentProps<typeof Link>, 'href'>) {
  const path = usePathname()
  const href = path === '/' || path.startsWith('/sign-in') ? '/sign-in' : `/sign-in?next=${encodeURIComponent(path)}`
  return <Link {...props} href={href} />
}
