import type { Prisma } from '@prisma/client'
import type { Metadata } from 'next'
import Link from 'next/link'
import { AlertTriangle } from 'lucide-react'
import { EventStatusBadge } from '@/app/(site)/events/_lib/status'
import { DataTable } from '@/components/data-table'
import { EventCover } from '@/components/event-cover'
import { FilterChip } from '@/components/filter-chip'
import { PageHeader } from '@/components/layout/page-header'
import { Pager } from '@/components/layout/pager'
import { SearchForm } from '@/components/layout/search-form'
import { prisma } from '@/lib/db'
import { canManageEvents } from '@/app/(site)/events/_lib/access'
import { EVENT_VIEWS, eventViewWhere, type EventView } from '@/app/(site)/events/_lib/overview'
import { denyAccess, denyContext, requireUser } from '@/lib/guards'
import { getPortalProfile } from '@/lib/member-portal'
import { pageParam, sortParams, textParam, withFrom } from '@/lib/params'
import { ImportEventDialog } from './_components/import-dialog'

export const metadata: Metadata = { title: 'Events' }

const PAGE_SIZE = 50
const SORTS = ['name', 'startAt', 'city', 'status'] as const

export default async function AdminEventsPage({ searchParams }: { searchParams: Promise<{ q?: string | string[]; view?: string | string[]; page?: string | string[]; sort?: string | string[]; dir?: string | string[] }> }) {
  const user = await requireUser()
  if (!canManageEvents(user)) denyAccess(user, await denyContext())
  const sp = await searchParams
  const q = textParam(sp.q)
  const v = textParam(sp.view)
  const view = v && v in EVENT_VIEWS ? (v as EventView) : undefined
  const page = pageParam(sp.page)
  const sort = sortParams(sp, SORTS, { key: 'startAt', dir: 'desc' })
  const where: Prisma.EventWhereInput = {
    ...(view ? eventViewWhere(view, new Date()) : {}),
    ...(q ? { OR: [{ name: { contains: q, mode: 'insensitive' } }, { city: { contains: q, mode: 'insensitive' } }] } : {}),
  }
  const [rows, total, portal] = await Promise.all([
    prisma.event.findMany({
      where,
      orderBy: [{ [sort.key]: sort.dir }, { id: 'asc' }],
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE + 1,
    }),
    prisma.event.count({ where }),
    // team1 events (the import dialog's portal tab) are for team1 members only - importEvent re-checks
    getPortalProfile(user.id),
  ])
  const events = rows.slice(0, PAGE_SIZE)
  const params = { q, view, sort: sp.sort ? sort.key : undefined, dir: sp.sort ? sort.dir : undefined }
  const listParams = { ...params, page: page > 1 ? String(page) : undefined }
  const href = (next: EventView | undefined) => {
    const qs = new URLSearchParams(Object.entries({ ...params, view: next }).filter((e): e is [string, string] => !!e[1]))
    return `/admin/events${qs.size ? `?${qs}` : ''}`
  }
  return (
    <>
      <PageHeader title="Events" description="Public member-portal events are added and published automatically (hourly). Unpublish one to hide it; add other events from Luma and publish them.">
        <ImportEventDialog member={!!portal?.tier} />
      </PageHeader>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <SearchForm q={q} placeholder="Search name or city" keep={{ ...(view ? { view } : {}), ...(params.sort ? { sort: params.sort, dir: params.dir! } : {}) }} className="mb-0 flex-1 basis-56" />
        <nav aria-label="Filter events" className="flex flex-wrap gap-2">
          <FilterChip href={href(undefined)} active={!view}>All</FilterChip>
          {(Object.keys(EVENT_VIEWS) as EventView[]).map((k) => <FilterChip key={k} href={href(k)} active={view === k}>{EVENT_VIEWS[k]}</FilterChip>)}
        </nav>
      </div>
      <DataTable
        id="admin-events"
        total={total}
        noun={['event', 'events']}
        sort={sort}
        empty={events.length === 0 && page > 1 ? 'Nothing on this page.' : q || view ? 'No events found.' : 'No events yet. Add one from Luma to get started.'}
        columns={[
          { key: 'name', label: 'Event', sortable: true, hideable: false },
          { key: 'startAt', label: 'Date (UTC)', sortable: true, firstDir: 'desc', className: 'whitespace-nowrap' },
          { key: 'city', label: 'Where', sortable: true },
          { key: 'status', label: 'Status', sortable: true },
        ]}
        rows={events.map((e) => ({
          id: e.id,
          cells: {
            name: (
              <Link href={withFrom(`/admin/events/${e.id}`, listParams)} className="flex items-center gap-3 hover:text-fg-heading">
                <EventCover src={e.coverUrl} className="size-10 shrink-0 rounded-lg" />
                <span className="max-w-xs truncate text-fg-heading">{e.name}</span>
                {e.syncError && <AlertTriangle className="size-4 shrink-0 text-warning" aria-label="Last Luma refresh failed" />}
              </Link>
            ),
            startAt: e.startAt.toISOString().slice(0, 16).replace('T', ' '),
            city: e.isOnline ? 'Online' : (e.city ?? ''),
            status: <EventStatusBadge status={e.status} />,
          },
        }))}
      />
      <Pager page={page} hasMore={rows.length > PAGE_SIZE} params={params} total={total} pageSize={PAGE_SIZE} empty={events.length === 0} />
    </>
  )
}
