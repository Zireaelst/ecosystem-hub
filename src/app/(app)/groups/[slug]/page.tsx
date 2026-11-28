import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { cache } from 'react'
import { GroupStats } from '@/app/(app)/referrals/_components/group-stats'
import { getGroupStats } from '@/app/(app)/referrals/_lib/queries'
import { PageHeader } from '@/components/layout/page-header'
import { SectionCard } from '@/components/section-card'
import { prisma } from '@/lib/db'
import { canViewGroup } from '@/lib/groups'
import { requireUser } from '@/lib/guards'
import { getCurrentUser } from '@/lib/session'
import { getUserGroups } from '@/lib/user-groups'

const findGroup = cache((slug: string) => prisma.group.findUnique({ where: { slug }, select: { id: true, name: true } }))

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  // Same check as the page, so the title never names a group the viewer can't open.
  const [user, group] = await Promise.all([getCurrentUser(), findGroup((await params).slug)])
  const visible = user && group && canViewGroup(user, group.id, (await getUserGroups(user.id)).groups)
  return { title: visible ? group.name : 'Group', robots: { index: false } }
}

/** Lead view: per-object power (lead of this group, manual or portal) or referrals.view. Otherwise 404. */
export default async function GroupPage({ params }: { params: Promise<{ slug: string }> }) {
  const user = await requireUser()
  const { slug } = await params
  const [group, { groups }] = await Promise.all([findGroup(slug), getUserGroups(user.id)])
  if (!group) notFound()
  if (!canViewGroup(user, group.id, groups)) notFound()
  const stats = await getGroupStats(group.id)
  return (
    <>
      <PageHeader title={group.name} description="New hub accounts brought in by this group's members - counted for every group the referrer was in when the person signed up." />
      <SectionCard title="Onboardings"><GroupStats stats={stats} /></SectionCard>
    </>
  )
}
