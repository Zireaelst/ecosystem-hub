'use server'

import { revalidatePath } from 'next/cache'
import { action, ActionError } from '@/lib/action'
import { recordAudit } from '@/lib/audit'
import { cleanAliases, normalizeOrgName } from '@/lib/campus'
import { prisma } from '@/lib/db'
import { mergeOrgSchema, orgAliasesSchema, orgFlagSchema, renameOrgSchema } from './schemas'

const select = { id: true, type: true, name: true, aliases: true, country: true, parentId: true, rorId: true, verified: true, hidden: true } as const

async function findOrg(id: string) {
  const org = await prisma.organization.findUnique({ where: { id }, select })
  if (!org) throw new ActionError('Organization not found')
  return org
}

export const setOrgVerified = action({ schema: orgFlagSchema, permission: 'campus.manage' }, async ({ id, value }, user) => {
  const before = await findOrg(id)
  await prisma.organization.update({ where: { id }, data: { verified: value } })
  await recordAudit({ actorId: user.id, action: 'organization.verify', entityType: 'Organization', entityId: id, before: { verified: before.verified }, after: { verified: value } })
  revalidatePath('/admin/campus', 'layout')
  return null
})

export const setOrgHidden = action({ schema: orgFlagSchema, permission: 'campus.manage' }, async ({ id, value }, user) => {
  const before = await findOrg(id)
  await prisma.organization.update({ where: { id }, data: { hidden: value } })
  await recordAudit({ actorId: user.id, action: 'organization.hide', entityType: 'Organization', entityId: id, before: { hidden: before.hidden }, after: { hidden: value } })
  revalidatePath('/admin/campus', 'layout')
  return null
})

export const renameOrg = action({ schema: renameOrgSchema, permission: 'campus.manage' }, async ({ id, name }, user) => {
  const before = await findOrg(id)
  await prisma.organization.update({ where: { id }, data: { name, normalizedName: normalizeOrgName(name) } })
  await recordAudit({ actorId: user.id, action: 'organization.rename', entityType: 'Organization', entityId: id, before: { name: before.name }, after: { name } })
  revalidatePath('/admin/campus', 'layout')
  return null
})

export const setOrgAliases = action({ schema: orgAliasesSchema, permission: 'campus.manage' }, async ({ id, aliases }, user) => {
  const before = await findOrg(id)
  const data = cleanAliases(before.name, aliases)
  await prisma.organization.update({ where: { id }, data })
  await recordAudit({ actorId: user.id, action: 'organization.aliases', entityType: 'Organization', entityId: id, before: { aliases: before.aliases }, after: { aliases: data.aliases } })
  revalidatePath('/admin/campus', 'layout')
  return null
})

/** Moves members, club members and clubs of `source` to `target`, then deletes `source` (its names become `target`'s alternative names). */
export const mergeOrg = action({ schema: mergeOrgSchema, permission: 'campus.manage' }, async ({ sourceId, targetId }, user) => {
  const [source, target] = await Promise.all([findOrg(sourceId), findOrg(targetId)])
  if (source.type !== target.type) throw new ActionError('Only universities with universities, clubs with clubs')
  if (source.type === 'blockchain_club' && source.parentId !== target.parentId) throw new ActionError('Both clubs must belong to the same university')
  if (source.rorId && target.rorId) throw new ActionError('Both are different universities in the university list')
  const { moved, droppedClubs } = await prisma.$transaction(async (tx) => {
    // Delete only overlapping source memberships. Their club can fill a gap in
    // the surviving student membership, but must never overwrite a target club.
    const droppedClubs = await tx.$queryRaw<{ userId: string; clubId: string; clubPosition: string | null; keptClubId: string | null }[]>`
      WITH duplicates AS (
        DELETE FROM university_memberships AS source
        USING university_memberships AS target
        WHERE source."universityId" = ${sourceId}
          AND target."universityId" = ${targetId}
          AND source."userId" = target."userId"
        RETURNING source."userId", source."clubId", source."clubPosition", source.kind,
          target."clubId" AS "keptClubId", target.kind AS "keptKind"
      ), carried AS (
        UPDATE university_memberships AS target
        SET "clubId" = duplicates."clubId", "clubPosition" = duplicates."clubPosition",
          "updatedAt" = CURRENT_TIMESTAMP AT TIME ZONE 'UTC'
        FROM duplicates
        WHERE target."universityId" = ${targetId} AND target."userId" = duplicates."userId"
          AND target.kind = 'student' AND duplicates.kind = 'student'
          AND target."clubId" IS NULL AND duplicates."clubId" IS NOT NULL
      )
      SELECT "userId", "clubId", "clubPosition", "keptClubId"
      FROM duplicates
      WHERE "clubId" IS NOT NULL
        AND "clubId" IS DISTINCT FROM "keptClubId"
        AND NOT (kind = 'student' AND "keptKind" = 'student' AND "keptClubId" IS NULL)
    `
    const members = await tx.universityMembership.updateMany({ where: { universityId: sourceId }, data: { universityId: targetId } })
    const clubMembers = await tx.universityMembership.updateMany({ where: { clubId: sourceId }, data: { clubId: targetId } })
    await tx.organization.updateMany({ where: { parentId: sourceId }, data: { parentId: targetId } })
    await tx.organization.delete({ where: { id: sourceId } })
    // Whoever searches for the old name still finds it.
    await tx.organization.update({ where: { id: targetId }, data: cleanAliases(target.name, [...target.aliases, source.name, ...source.aliases]) })
    // The catalog link moves along, or the picker would offer the source's university as new again.
    if (source.rorId) await tx.organization.update({ where: { id: targetId }, data: { rorId: source.rorId, verified: true } })
    return { moved: members.count + clubMembers.count, droppedClubs }
  })
  await recordAudit({
    actorId: user.id, action: 'organization.merge', entityType: 'Organization', entityId: targetId,
    before: { merged: source },
    after: { into: targetId, movedMembers: moved, ...(droppedClubs.length && { droppedClubs }) },
  })
  revalidatePath('/admin/campus', 'layout')
  return { moved }
})
