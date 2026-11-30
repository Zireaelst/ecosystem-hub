import { notFound } from 'next/navigation'
import { getHackathonStats, getManagedHackathon } from '@/app/(site)/events/_lib/hackathons/queries'
import { averageTeamSize, dailyCounts, submittedBuilders } from '@/app/(site)/events/_lib/hackathons/stats'
import { SectionCard } from '@/components/section-card'
import { requireUser } from '@/lib/guards'

export const metadata = { title: 'Stats' }

const STATUS_LABELS: Record<string, string> = { active: 'Approved', pending: 'Pending', rejected: 'Rejected', withdrawn: 'Withdrawn' }

export default async function StatsPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser()
  const h = await getManagedHackathon((await params).id, user)
  if (!h) notFound()
  const { participants, submissions } = await getHackathonStats(h.id)

  const active = submissions.filter((s) => s.status === 'active')
  const teams = active.map((s) => s.entries.map((e) => e.teamSnapshot as { userId: string }[]))
  const builders = submittedBuilders(teams)
  const registered = participants.filter((p) => p.status === 'active')
  const pending = participants.filter((p) => p.status === 'pending').length
  const notSubmitted = registered.filter((p) => !builders.has(p.userId)).length
  const count = <T,>(list: T[], pick: (x: T) => boolean) => list.filter(pick).length

  return (
    <div className="grid gap-6">
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
        <Kpi label="Registered" value={registered.length} hint={pending ? `${pending} pending` : undefined} />
        <Kpi label="Builders submitted" value={builders.size} hint="each person once" />
        <Kpi label="Projects submitted" value={active.length} hint={`${submissions.length - active.length} withdrawn or disqualified`} />
        <Kpi label="Registered, no submission" value={notSubmitted} />
        <Kpi label="Avg. team size" value={averageTeamSize(teams).toFixed(1)} />
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        <SectionCard title="Registrations per day" description={`Every registration, any status (${h.timezone}).`}>
          <DailyBars data={dailyCounts(participants.map((p) => p.createdAt), h.timezone)} empty="No registrations yet." />
        </SectionCard>
        <SectionCard title="New projects per day" description={`Projects submitted for the first time (${h.timezone}).`}>
          <DailyBars data={dailyCounts(active.map((s) => s.createdAt), h.timezone)} empty="No submissions yet." />
        </SectionCard>
        <SectionCard title="Registrations by status">
          <BarList rows={Object.entries(STATUS_LABELS).map(([key, label]) => ({ label, value: count(participants, (p) => p.status === key) }))} />
        </SectionCard>
        {h.stages.length > 0 && (
          <SectionCard title="Projects by stage" description="Entries of active projects; advanced = moved on to the next stage.">
            <BarList rows={h.stages.flatMap((st) => {
              const entries = active.flatMap((s) => s.entries.filter((e) => e.stageId === st.id))
              return [{ label: `${st.name} - entries`, value: entries.length }, { label: `${st.name} - advanced`, value: count(entries, (e) => !!e.advancedAt) }]
            })} />
          </SectionCard>
        )}
        {h.tracks.length > 0 && (
          <SectionCard title="Projects by track" description="A project in several tracks counts in each.">
            <BarList rows={h.tracks.map((t) => ({ label: t.name, value: count(active, (s) => s.trackIds.includes(t.id)) }))} />
          </SectionCard>
        )}
      </div>
    </div>
  )
}

function Kpi({ label, value, hint }: { label: string; value: number | string; hint?: string }) {
  return (
    <div className="rounded-xl border border-line bg-surface-2 p-4">
      <p className="text-sm text-fg-muted">{label}</p>
      <p className="mt-1 text-3xl text-fg-heading tabular-nums">{value}</p>
      {hint && <p className="mt-1 text-xs text-fg-faint">{hint}</p>}
    </div>
  )
}

const dayLabel = (day: string) => new Date(`${day}T00:00:00Z`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' })

// ponytail: plain CSS bars, no chart library - add one if organisers need zoom/hover tooltips beyond `title`.
function DailyBars({ data, empty }: { data: { day: string; count: number }[]; empty: string }) {
  if (!data.length) return <p className="text-sm text-fg-muted">{empty}</p>
  const max = Math.max(...data.map((d) => d.count))
  const total = data.reduce((s, d) => s + d.count, 0)
  return (
    <figure>
      <div role="img" aria-label={`${total} over ${data.length} days, at most ${max} on one day`} className="flex h-40 items-end gap-px border-b border-line">
        {data.map((d) => (
          <div key={d.day} title={`${dayLabel(d.day)}: ${d.count}`} className="flex-1 rounded-t-sm bg-brand/70 transition-colors hover:bg-brand" style={{ height: `${(d.count / max) * 100}%`, minHeight: d.count ? 2 : 0 }} />
        ))}
      </div>
      <figcaption className="mt-2 flex justify-between text-xs text-fg-faint tabular-nums">
        <span>{dayLabel(data[0]!.day)}</span>
        <span>peak {max}/day</span>
        <span>{dayLabel(data.at(-1)!.day)}</span>
      </figcaption>
    </figure>
  )
}

function BarList({ rows }: { rows: { label: string; value: number }[] }) {
  const max = Math.max(1, ...rows.map((r) => r.value))
  return (
    <ul className="space-y-3">
      {rows.map((r) => (
        <li key={r.label} className="text-sm">
          <div className="mb-1 flex justify-between gap-3"><span className="text-fg-body">{r.label}</span><span className="text-fg-heading tabular-nums">{r.value}</span></div>
          <div className="h-2 rounded-full bg-surface-hover"><div className="h-full rounded-full bg-brand/70" style={{ width: `${(r.value / max) * 100}%` }} /></div>
        </li>
      ))}
    </ul>
  )
}
