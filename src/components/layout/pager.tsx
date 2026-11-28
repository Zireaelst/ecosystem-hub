import Link from 'next/link'
import { Button } from '@/components/ui/button'

/**
 * Prev/next links preserving other query params. Both buttons always render (disabled at the ends) so they never jump.
 * `total` + `pageSize` add "of N"; `empty` (no rows on this page) turns a page past the end into a way back.
 */
export function Pager({ page, hasMore, params, total, pageSize, empty }: {
  page: number
  hasMore: boolean
  params: Record<string, string | undefined>
  total?: number
  pageSize?: number
  empty?: boolean
}) {
  const outOfRange = page > 1 && !!empty
  if (page === 1 && !hasMore) return null
  const href = (p: number) => '?' + new URLSearchParams({ ...Object.fromEntries(Object.entries(params).filter(([, v]) => v)), page: String(p) } as Record<string, string>)
  const pages = total != null && pageSize ? Math.max(1, Math.ceil(total / pageSize)) : null
  return (
    <nav aria-label="Pagination" className="mt-4 flex flex-wrap items-center justify-end gap-2">
      <span className="mr-2 text-sm text-fg-muted tabular-nums">
        {outOfRange ? `Nothing on page ${page}` : `Page ${page}${pages ? ` of ${pages}` : ''}${total != null ? ` · ${total} total` : ''}`}
      </span>
      {outOfRange ? (
        <Button asChild variant="outline" size="sm"><Link href={href(1)}>Back to first page</Link></Button>
      ) : (
        <>
          {page > 1
            ? <Button asChild variant="outline" size="sm"><Link href={href(page - 1)}>Previous</Link></Button>
            : <Button variant="outline" size="sm" disabled>Previous</Button>}
          {hasMore
            ? <Button asChild variant="outline" size="sm"><Link href={href(page + 1)}>Next</Link></Button>
            : <Button variant="outline" size="sm" disabled>Next</Button>}
        </>
      )}
    </nav>
  )
}
