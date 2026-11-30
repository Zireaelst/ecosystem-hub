import 'server-only'
import type { Prisma } from '@prisma/client'
import { cache } from 'react'
import { prisma } from '@/lib/db'
import { eventVisibility } from './status'

/** "Upcoming" = not ended yet (multi-day events stay until they end). */
export function upcomingEventWhere(now = new Date()) {
  return { OR: [{ endAt: { gte: now } }, { endAt: null, startAt: { gte: now } }] }
}

/** "Past" = the exact complement of upcoming. Not `NOT: upcoming`: SQL NULL logic would drop events without an end. */
export function pastEventWhere(now = new Date()) {
  return { OR: [{ endAt: { lt: now } }, { endAt: null, startAt: { lt: now } }] }
}

/** Filters of /admin/events (`?view=`); the /admin overview numbers count the same rows they link to. */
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

/** Published events, upcoming or past (unlisted ones never). */
export async function listPublicEvents(when: 'upcoming' | 'past', take: number, skip = 0, hackathonsOnly = false) {
  return prisma.event.findMany({
    where: { status: 'published', ...(hackathonsOnly && { hackathon: { status: 'published' as const } }), ...(when === 'upcoming' ? upcomingEventWhere() : pastEventWhere()) },
    orderBy: { startAt: when === 'upcoming' ? 'asc' : 'desc' },
    skip,
    take,
    include: { hackathon: { select: { status: true } } },
  })
}

/** The event behind /events/[slug] (and its /join, /submit), or null when hidden - see `eventVisibility`. */
export const getPublicEvent = cache(async (slug: string) => {
  const found = await prisma.event.findUnique({ where: { slug }, include: { hackathon: { select: { status: true } } } })
  if (!found) return null
  const { hackathon, ...event } = found
  const visibility = eventVisibility(event.status, hackathon?.status)
  return visibility === 'hidden' ? null : { ...event, visibility }
})
