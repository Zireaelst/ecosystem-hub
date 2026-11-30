import { test } from 'vitest'
import assert from 'node:assert/strict'
import { averageTeamSize, dailyCounts, hackathonStats, submittedBuilders } from '@/app/(site)/events/_lib/hackathons/stats'

test('dailyCounts buckets by day in the zone and fills gaps', () => {
  const dates = [new Date('2026-03-01T23:30:00Z'), new Date('2026-03-02T10:00:00Z'), new Date('2026-03-04T10:00:00Z')]
  // Vienna is UTC+1: 23:30 UTC on Mar 1 is already Mar 2.
  assert.deepEqual(dailyCounts(dates, 'Europe/Vienna'), [
    { day: '2026-03-02', count: 2 },
    { day: '2026-03-03', count: 0 },
    { day: '2026-03-04', count: 1 },
  ])
  assert.deepEqual(dailyCounts(dates, 'UTC').map((d) => d.count), [1, 1, 0, 1])
  assert.deepEqual(dailyCounts([], 'UTC'), [])
})

test('dailyCounts crosses a DST change without skipping or repeating a day', () => {
  const days = dailyCounts([new Date('2026-03-28T12:00:00Z'), new Date('2026-03-31T12:00:00Z')], 'Europe/Vienna').map((d) => d.day)
  assert.deepEqual(days, ['2026-03-28', '2026-03-29', '2026-03-30', '2026-03-31'])
})

test('submitted builders count each person once; 50 teams of 3 = 150', () => {
  const teams = Array.from({ length: 50 }, (_, i) => [[0, 1, 2].map((j) => ({ userId: `u${i}-${j}` }))])
  assert.equal(submittedBuilders(teams).size, 150)
  assert.equal(averageTeamSize(teams), 3)
  // Same person on two teams and in two stage snapshots counts once.
  const overlap = [[[{ userId: 'a' }, { userId: 'b' }], [{ userId: 'a' }]], [[{ userId: 'a' }]]]
  assert.equal(submittedBuilders(overlap).size, 2)
  assert.equal(averageTeamSize(overlap), 1.5)
  assert.equal(averageTeamSize([]), 0)
})

test('hackathonStats: only active submissions and active registrations count', () => {
  const at = new Date('2026-03-02T10:00:00Z')
  const team = (...ids: string[]) => ids.map((userId) => ({ userId, name: userId }))
  const participants = [
    { userId: 'a', status: 'active', createdAt: at },
    { userId: 'b', status: 'active', createdAt: at },
    { userId: 'c', status: 'active', createdAt: at },
    { userId: 'd', status: 'pending', createdAt: at },
    { userId: 'e', status: 'rejected', createdAt: at },
  ]
  const submissions = [
    { status: 'active', createdAt: at, trackIds: ['t1'], entries: [{ stageId: 's1', advancedAt: at, teamSnapshot: team('a', 'd') }, { stageId: 's2', advancedAt: null, teamSnapshot: team('a') }] },
    { status: 'withdrawn', createdAt: at, trackIds: ['t1'], entries: [{ stageId: 's1', advancedAt: null, teamSnapshot: team('b') }] },
    { status: 'disqualified', createdAt: at, trackIds: ['t2'], entries: [{ stageId: 's1', advancedAt: at, teamSnapshot: team('c') }] },
  ]
  const s = hackathonStats(participants, submissions, [{ id: 's1', name: 'R1' }, { id: 's2', name: 'R2' }], [{ id: 't1', name: 'DeFi' }, { id: 't2', name: 'Gaming' }], 'UTC')
  assert.equal(s.registered, 3)
  assert.equal(s.pending, 1)
  assert.equal(s.projects, 1)
  assert.equal(s.inactiveProjects, 2)
  // a and d built the active project; b (withdrawn) and c (disqualified) are registered without one. d is pending, not registered.
  assert.equal(s.builders, 2)
  assert.equal(s.registeredNoSubmission, 2)
  assert.equal(s.avgTeamSize, 2)
  assert.deepEqual(s.byStatus, { active: 3, pending: 1, rejected: 1 })
  assert.deepEqual(s.byStage, [{ name: 'R1', entries: 1, advanced: 1 }, { name: 'R2', entries: 1, advanced: 0 }])
  assert.deepEqual(s.byTrack, [{ name: 'DeFi', projects: 1 }, { name: 'Gaming', projects: 0 }])
  assert.deepEqual(s.projectsPerDay, [{ day: '2026-03-02', count: 1 }])
  assert.deepEqual(s.registrationsPerDay, [{ day: '2026-03-02', count: 5 }])
})
