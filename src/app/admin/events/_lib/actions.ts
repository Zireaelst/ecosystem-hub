'use server'

import { z } from 'zod'
import { canManageEvents } from '@/app/(site)/events/_lib/access'
import { listPortalEvents, type PortalEvent } from '@/app/(site)/events/_lib/portal'
import { action, ForbiddenError } from '@/lib/action'
import { prisma } from '@/lib/db'
import { getPortalProfile } from '@/lib/member-portal'

/** The import dialog's "team1 events" tab, loaded when the dialog opens (not on every page render). team1 members only - importEvent re-checks. */
export const loadImportablePortalEvents = action({ schema: z.object({}), permission: 'user' }, async (_input, user) => {
  if (!canManageEvents(user)) throw new ForbiddenError('Forbidden')
  if (!(await getPortalProfile(user.id))?.tier) return { events: null, error: null, importedIds: [] }
  const [portal, imported] = await Promise.all([
    listPortalEvents({ includePrivate: true })
      .then((r) => ({ events: r.data as PortalEvent[] | null, error: null as string | null }))
      .catch((err: Error) => ({ events: [] as PortalEvent[] | null, error: err.message })),
    // marks every already-imported event, not just one page's
    prisma.event.findMany({ select: { lumaEventId: true } }),
  ])
  return { ...portal, importedIds: imported.map((e) => e.lumaEventId) }
})
