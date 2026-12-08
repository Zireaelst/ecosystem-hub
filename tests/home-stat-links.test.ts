import assert from 'node:assert/strict'
import { renderToStaticMarkup } from 'react-dom/server'
import { test, vi } from 'vitest'
import HomePage from '@/app/(site)/page'

vi.mock('@/lib/session', () => ({ getCurrentUser: async () => null }))
vi.mock('@/lib/db', () => ({ prisma: { event: { count: async () => 13 }, hackathon: { count: async () => 0 } } }))
vi.mock('@/lib/member-portal', () => ({ getPortalStats: async () => ({}) }))
vi.mock('@/app/(site)/events/_lib/queries', () => ({ listPublicEvents: async () => [], upcomingEventWhere: () => ({}) }))

test('homepage statistic links identify their destination as well as the count', async () => {
  const html = renderToStaticMarkup(await HomePage())
  assert.match(html, /<a\b(?=[^>]*\bhref="\/events")(?=[^>]*\baria-label="13 upcoming events")[^>]*>13<\/a>/)
  assert.match(html, /<a\b(?=[^>]*\bhref="\/events\?type=hackathons")(?=[^>]*\baria-label="0 upcoming hackathons")[^>]*>0<\/a>/)
})
