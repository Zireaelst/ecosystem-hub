import { test } from 'vitest'
import assert from 'node:assert/strict'
import { averageTeamSize, dailyCounts, submittedBuilders } from '@/app/(site)/events/_lib/hackathons/stats'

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
