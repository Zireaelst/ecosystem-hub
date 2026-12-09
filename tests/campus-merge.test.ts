import { randomUUID } from 'node:crypto'
import { PrismaPg } from '@prisma/adapter-pg'
import { PrismaClient } from '@prisma/client'
import { afterAll, expect, test, vi } from 'vitest'
import { mergeOrg } from '@/app/(app)/campus/_lib/actions'

// On a disposable PostgreSQL database: DATABASE_URL=<url> pnpm db:migrate:deploy
// Then run: CAMPUS_MERGE_TEST_DATABASE_URL=<url> pnpm test tests/campus-merge.test.ts
const databaseUrl = process.env.CAMPUS_MERGE_TEST_DATABASE_URL
const db = databaseUrl ? new PrismaClient({ adapter: new PrismaPg({ connectionString: databaseUrl }) }) : null
const { currentUser } = vi.hoisted(() => ({ currentUser: vi.fn() }))
vi.mock('@/lib/db', () => ({ get prisma() { return db } }))
vi.mock('@/lib/session', () => ({ getCurrentUser: currentUser }))
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }))
vi.mock('next/headers', () => ({ headers: async () => new Headers() }))
vi.mock('server-only', () => ({}))

afterAll(async () => { await db?.$disconnect() })

test.skipIf(!db).each(['student without a club', 'student with a club', 'faculty', 'staff'] as const)('university merge preserves the target and audits drops (%s)', async (target) => {
  if (!db) throw new Error('Missing test database')
  const targetKind = target === 'faculty' || target === 'staff' ? target : 'student'
  const carried = target === 'student without a club'
  const prefix = randomUUID().slice(0, 12)
  const [sourceId, targetId, sourceClub, targetClub, userId, adminId] = ['source', 'target', 'source-club', 'target-club', 'student', 'admin'].map((part) => `${prefix}-${part}`)
  const keptClubId = target === 'student with a club' ? targetClub : null
  const memberships = [sourceId, targetId]
  currentUser.mockResolvedValue({ id: adminId, permissions: new Set(['campus.manage']) })
  try {
    await db.user.createMany({ data: [userId, adminId].map((id) => ({ id, name: id, email: `${id}@example.test` })) })
    await db.organization.createMany({ data: memberships.map((id) => ({ id, name: id, normalizedName: id, type: 'university' })) })
    await db.organization.createMany({ data: [[sourceClub, sourceId], [targetClub, targetId]].map(([id, parentId]) => ({ id, name: id, normalizedName: id, type: 'blockchain_club', parentId })) })
    await db.universityMembership.createMany({ data: [
      { userId, universityId: sourceId, kind: 'student', fieldOfStudy: 'Business', clubId: sourceClub, clubPosition: 'President' },
      { userId, universityId: targetId, kind: targetKind, fieldOfStudy: targetKind === 'student' ? 'Engineering' : null, clubId: keptClubId, clubPosition: keptClubId ? 'Treasurer' : null },
    ] })

    expect(await mergeOrg({ sourceId, targetId })).toMatchObject({ ok: true })
    const surviving = await db.universityMembership.findMany({ where: { userId }, select: { universityId: true, kind: true, fieldOfStudy: true, clubId: true, clubPosition: true } })
    expect(surviving).toEqual([{
      universityId: targetId,
      kind: targetKind,
      fieldOfStudy: targetKind === 'student' ? 'Engineering' : null,
      clubId: carried ? sourceClub : keptClubId,
      clubPosition: carried ? 'President' : keptClubId ? 'Treasurer' : null,
    }])
    expect(await db.organization.findUnique({ where: { id: sourceClub }, select: { parentId: true } })).toEqual({ parentId: targetId })
    const audit = await db.auditLog.findFirstOrThrow({ where: { entityId: targetId, action: 'organization.merge' } })
    if (!carried) {
      expect(audit.after).toMatchObject({ droppedClubs: [{ userId, clubId: sourceClub, clubPosition: 'President', keptClubId }] })
    } else {
      expect(audit.after).not.toHaveProperty('droppedClubs')
    }
  } finally {
    await db.auditLog.deleteMany({ where: { entityId: targetId } })
    await db.user.deleteMany({ where: { id: { in: [userId, adminId] } } })
    await db.organization.deleteMany({ where: { id: { in: [sourceClub, targetClub] } } })
    await db.organization.deleteMany({ where: { id: { in: memberships } } })
  }
})
