import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { BackLink } from '@/components/back-link'
import { ProjectVersionView } from '@/components/project-version-view'
import { formatShortDate } from '@/lib/dates'
import { prisma } from '@/lib/db'
import { requireUser } from '@/lib/guards'
import { getCurrentUser } from '@/lib/session'
import { getProjectForMember } from '../../../_lib/queries'

type Props = { params: Promise<{ slug: string; n: string }> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug, n } = await params
  const user = await getCurrentUser()
  const name = user ? (await getProjectForMember(slug, user.id))?.currentVersion?.name : null
  return { title: name && /^\d{1,6}$/.test(n) ? `${name} · version ${n}` : 'Project version', robots: { index: false } }
}

export default async function VersionPage({ params }: Props) {
  const user = await requireUser()
  const { slug, n } = await params
  if (!/^\d{1,6}$/.test(n)) notFound()
  const project = await getProjectForMember(slug, user.id)
  if (!project) notFound()
  const number = Number(n)
  const version = await prisma.projectVersion.findUnique({ where: { projectId_number: { projectId: project.id, number } } })
  if (!version) notFound()
  return (
    <div className="mx-auto max-w-3xl">
      <BackLink href={`/projects/${slug}`}>Current version</BackLink>
      <p className="mb-6 rounded-lg border border-line bg-surface-1 px-4 py-3 text-sm text-fg-muted">
        {version.sealedAt ? `Version ${version.number}, sealed ${formatShortDate(version.sealedAt, 'UTC')}${version.note ? ` - ${version.note}` : ''}. Sealed versions never change.` : `Version ${version.number} is your draft - it changes as you edit.`}
      </p>
      <section className="rounded-xl border border-line bg-surface-2 p-6 sm:p-8">
        <ProjectVersionView version={version} />
      </section>
    </div>
  )
}
