import 'server-only'
import type { Prisma } from '@prisma/client'
import type { OverviewSource } from '@/app/admin/_lib/overview'
import { prisma } from '@/lib/db'
import { canManageEvents } from './access'

/** Filters of /admin/events (`?view=`); the overview numbers count the same rows they link to. */
export const EVENT_VIEWS = { upcoming: 'Upcoming', hackathons: 'Upcoming hackathons', draft: 'Drafts', syncError: 'Refresh failed' } as const
export type EventView = keyof typeof EVENT_VIEWS

export function eventViewWhere(view: EventView, now: Date): Prisma.EventWhereInput {
  switch (view) {
    case 'upcoming': return { status: 'published', startAt: { gte: now } }
    case 'hackathons': return { hackathon: { isNot: null }, startAt: { gte: now } }
    case 'draft': return { status: 'draft' }
    case 'syncError': return { syncError: { not: null }, status: { not: 'archived' } }
  }
}

export const eventsOverview: OverviewSource[] = [
  {
    group: 'Events',
    show: canManageEvents,
    load: async () => {
      const now = new Date()
      const [upcoming, hackathons, syncErrors] = await Promise.all([
        prisma.event.count({ where: eventViewWhere('upcoming', now) }),
        prisma.event.count({ where: eventViewWhere('hackathons', now) }),
        prisma.event.count({ where: eventViewWhere('syncError', now) }),
      ])
      return {
        stats: [
          { label: 'Upcoming events', value: upcoming, href: '/admin/events?view=upcoming' },
          { label: 'Upcoming hackathons', value: hackathons, href: '/admin/events?view=hackathons' },
        ],
        todos: [{ label: 'Events whose Luma refresh failed', count: syncErrors, href: '/admin/events?view=syncError' }],
      }
    },
  },
]
