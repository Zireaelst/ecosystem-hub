import { notFound, redirect } from 'next/navigation'
import { prisma } from '@/lib/db'
import { requireUser } from '@/lib/guards'

/** Shareable judge link: one URL per submission, opens the signed-in judge's own assignment. Not assigned = 404. */
export default async function EntryLink({ params }: { params: Promise<{ hackathonId: string; entryId: string }> }) {
  const user = await requireUser()
  const { hackathonId, entryId } = await params
  const a = await prisma.judgeAssignment.findFirst({ where: { entryId, judge: { userId: user.id, hackathonId } }, select: { id: true } })
  if (!a) notFound()
  redirect(`/judge/${hackathonId}/${a.id}`)
}
