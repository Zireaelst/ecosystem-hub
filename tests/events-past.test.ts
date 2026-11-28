import assert from 'node:assert/strict'
import { test, vi } from 'vitest'

vi.mock('server-only', () => ({}))
vi.mock('@/lib/db', () => ({ prisma: {} }))

const { pastEventWhere, upcomingEventWhere } = await import('@/app/(site)/events/_lib/queries')

type Ev = { startAt: Date; endAt: Date | null }
type Cond = { endAt: null | { gte?: Date; lt?: Date }; startAt?: { gte?: Date; lt?: Date } }
const cmp = (v: Date, c: { gte?: Date; lt?: Date }) => (c.gte ? v >= c.gte : true) && (c.lt ? v < c.lt : true)
// Evaluates the where shape like SQL would: a comparison with NULL is never true.
const matches = (e: Ev, where: { OR: Cond[] }) => where.OR.some((c) =>
  (c.endAt === null ? e.endAt === null : e.endAt !== null && cmp(e.endAt, c.endAt))
  && (!c.startAt || cmp(e.startAt, c.startAt)))

test('every event is either upcoming or past, also without an end', () => {
  const now = new Date('2026-06-01T12:00:00Z')
  const d = (iso: string) => new Date(iso)
  const events: Ev[] = [
    { startAt: d('2026-05-01T00:00:00Z'), endAt: null },
    { startAt: d('2026-07-01T00:00:00Z'), endAt: null },
    { startAt: d('2026-05-01T00:00:00Z'), endAt: d('2026-05-02T00:00:00Z') },
    { startAt: d('2026-05-01T00:00:00Z'), endAt: d('2026-07-02T00:00:00Z') },
    { startAt: d('2026-05-01T00:00:00Z'), endAt: now },
  ]
  for (const e of events) {
    assert.notEqual(matches(e, upcomingEventWhere(now)), matches(e, pastEventWhere(now)), JSON.stringify(e))
  }
  assert.equal(matches(events[0]!, pastEventWhere(now)), true)
})
