import 'server-only'
import type { OverviewSource } from '@/app/admin/_lib/overview'
import { prisma } from '@/lib/db'
import { canManageEvents } from './access'
import { eventViewWhere } from './queries'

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
