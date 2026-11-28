import { stageState, type Check } from './rules'

// Pure: may this team submit (or update its entry) to this stage right now?

type SubmitCtx = {
  stage: { opensAt: Date; closesAt: Date; judgingClosedAt: Date | null; advancedOnly: boolean }
  isFirstStage: boolean
  /** The team's entry in the previous stage was advanced. */
  advancedFromPrevious: boolean
  /** null = no submission yet. */
  submissionStatus: string | null
  /** Current project member user ids. */
  team: string[]
  activeParticipants: ReadonlySet<string>
  teamSizeMin: number
  teamSizeMax: number | null
  submitterId: string
  now: Date
}

export function canSubmitToStage(c: SubmitCtx): Check {
  const state = stageState(c.stage, c.now)
  if (state === 'upcoming') return { ok: false, reason: 'This stage is not open yet' }
  if (state !== 'open') return { ok: false, reason: 'Submissions for this stage are closed' }
  if (!c.team.includes(c.submitterId)) return { ok: false, reason: "Only the project's writers and owner can submit it" }
  if (c.submissionStatus === 'withdrawn') return { ok: false, reason: 'This submission was withdrawn' }
  if (c.submissionStatus === 'disqualified') return { ok: false, reason: 'This submission was disqualified' }
  if (!c.isFirstStage && c.stage.advancedOnly && !c.advancedFromPrevious) return { ok: false, reason: 'Only teams advanced from the previous stage can submit here' }
  if (c.team.length < c.teamSizeMin) return { ok: false, reason: `Teams need at least ${c.teamSizeMin} members - invite teammates on the project` }
  if (c.teamSizeMax != null && c.team.length > c.teamSizeMax) return { ok: false, reason: `Teams can have at most ${c.teamSizeMax} members` }
  // Only the submitter has to be registered. Teammates who aren't are a warning (teamIssues) and flagged for the
  // organisers (unregisteredMembers) - a team must not miss the deadline because one member didn't register.
  if (!c.activeParticipants.has(c.submitterId)) return { ok: false, reason: 'Register for the hackathon before you submit' }
  return { ok: true }
}

const names = (list: string[]) => new Intl.ListFormat('en', { style: 'long', type: 'conjunction' }).format(list)

type Team = { team: { userId: string; name: string }[]; /** user id -> participant status in this hackathon */ registrations: ReadonlyMap<string, string> }

/**
 * What the submit page tells a team before it fills in the form, with names. `blockers` are the team rules of
 * canSubmitToStage (size); `warnings` don't stop a submission (teammates without an active registration).
 */
export function teamIssues(c: Team & { teamSizeMin: number; teamSizeMax: number | null }): { blockers: string[]; warnings: string[] } {
  const blockers: string[] = []
  if (c.team.length < c.teamSizeMin) blockers.push(`Teams need at least ${c.teamSizeMin} members, this one has ${c.team.length} - invite teammates on the project.`)
  if (c.teamSizeMax != null && c.team.length > c.teamSizeMax) blockers.push(`Teams can have at most ${c.teamSizeMax} members, this one has ${c.team.length}.`)
  const warnings: string[] = []
  const pending = c.team.filter((m) => c.registrations.get(m.userId) === 'pending').map((m) => m.name)
  const missing = c.team.filter((m) => !['active', 'pending'].includes(c.registrations.get(m.userId) ?? '')).map((m) => m.name)
  if (missing.length) warnings.push(`${names(missing)} ${missing.length === 1 ? 'isn’t' : 'aren’t'} registered for this hackathon. You can submit, but the organisers see it - ask them to register on the event page.`)
  if (pending.length) warnings.push(`The registration of ${names(pending)} is still waiting for the organisers’ approval.`)
  return { blockers, warnings }
}

const UNREGISTERED: Record<string, string> = { pending: 'approval pending', rejected: 'rejected', withdrawn: 'withdrew' }

/** For organisers: team members without an active registration, e.g. ["Bo (not registered)", "Cy (approval pending)"]. */
export function unregisteredMembers(c: Team): string[] {
  return c.team.filter((m) => c.registrations.get(m.userId) !== 'active').map((m) => `${m.name} (${UNREGISTERED[c.registrations.get(m.userId) ?? ''] ?? 'not registered'})`)
}
