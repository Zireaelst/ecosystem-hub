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
