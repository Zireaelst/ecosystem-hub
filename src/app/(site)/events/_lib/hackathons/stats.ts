// Pure aggregation for the organiser's Stats tab (no DB, unit-tested).

type Team = { userId: string }[]

/** Counts per calendar day in `tz`, first to last day, empty days filled with 0. */
export function dailyCounts(dates: Date[], tz: string): { day: string; count: number }[] {
  if (!dates.length) return []
  const key = new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' })
  const counts = new Map<string, number>()
  for (const d of dates) {
    const k = key.format(d)
    counts.set(k, (counts.get(k) ?? 0) + 1)
  }
  const days = [...counts.keys()].sort()
  const last = days.at(-1)!
  const out: { day: string; count: number }[] = []
  // Calendar dates, stepped in UTC - no DST in between.
  for (let t = Date.parse(days[0]!); ; t += 86_400_000) {
    const day = new Date(t).toISOString().slice(0, 10)
    out.push({ day, count: counts.get(day) ?? 0 })
    if (day === last) return out
  }
}

/**
 * Who has submitted: every team member in any stage snapshot of an active submission, each person once
 * (someone on two teams counts once). `teams` = per submission, its snapshots across stages.
 */
export function submittedBuilders(teams: Team[][]): Set<string> {
  return new Set(teams.flat(2).map((m) => m.userId))
}

/** Average team size over submissions (people across a submission's snapshots, each once). */
export function averageTeamSize(teams: Team[][]): number {
  if (!teams.length) return 0
  return teams.reduce((sum, t) => sum + new Set(t.flat().map((m) => m.userId)).size, 0) / teams.length
}

type StatsParticipant = { userId: string; status: string; createdAt: Date }
type StatsSubmission = { status: string; createdAt: Date; trackIds: string[]; entries: { stageId: string; advancedAt: Date | null; teamSnapshot: unknown }[] }

/**
 * Everything the Stats tab shows. Only active submissions count as projects (withdrawn/disqualified are
 * `inactiveProjects`); only active registrations count as registered. Per-day bars are in `tz`.
 */
export function hackathonStats(participants: StatsParticipant[], submissions: StatsSubmission[], stages: { id: string; name: string }[], tracks: { id: string; name: string }[], tz: string) {
  const active = submissions.filter((s) => s.status === 'active')
  const teams = active.map((s) => s.entries.map((e) => e.teamSnapshot as Team))
  const builders = submittedBuilders(teams)
  const registered = participants.filter((p) => p.status === 'active')
  const byStatus: Record<string, number> = {}
  for (const p of participants) byStatus[p.status] = (byStatus[p.status] ?? 0) + 1
  return {
    registered: registered.length,
    pending: byStatus.pending ?? 0,
    builders: builders.size,
    projects: active.length,
    inactiveProjects: submissions.length - active.length,
    registeredNoSubmission: registered.filter((p) => !builders.has(p.userId)).length,
    avgTeamSize: averageTeamSize(teams),
    registrationsPerDay: dailyCounts(participants.map((p) => p.createdAt), tz),
    projectsPerDay: dailyCounts(active.map((s) => s.createdAt), tz),
    byStatus,
    byStage: stages.map((st) => {
      const entries = active.flatMap((s) => s.entries.filter((e) => e.stageId === st.id))
      return { name: st.name, entries: entries.length, advanced: entries.filter((e) => e.advancedAt).length }
    }),
    byTrack: tracks.map((t) => ({ name: t.name, projects: active.filter((s) => s.trackIds.includes(t.id)).length })),
  }
}
