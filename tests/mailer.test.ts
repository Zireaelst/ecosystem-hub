import { afterEach, test, vi } from 'vitest'
import assert from 'node:assert/strict'

vi.mock('server-only', () => ({}))
const smtp = vi.hoisted(() => ({ sendMail: vi.fn(async (): Promise<{ messageId: string }> => ({ messageId: '<1@hub>' })) }))
vi.mock('nodemailer', () => ({ default: { createTransport: () => smtp } }))

import { logger } from '@/lib/logger'
import { sendMail } from '@/lib/mailer'

const mail = { kind: 'code:sign-in', to: 'a@x.io', subject: '123456 is your code', text: 'Your code is 123456' }

afterEach(() => {
  vi.unstubAllEnvs()
  vi.restoreAllMocks()
})

test('without SMTP in development the mail is logged instead of sent', async () => {
  vi.stubEnv('SMTP_HOST', '')
  vi.stubEnv('NODE_ENV', 'development')
  const log = vi.spyOn(console, 'info').mockImplementation(() => {})
  await sendMail(mail)
  assert.ok(log.mock.calls.some((c) => String(c[0]).includes('123456')))
})

test('without SMTP in production sending fails loudly', async () => {
  vi.stubEnv('SMTP_HOST', '')
  vi.stubEnv('NODE_ENV', 'production')
  const error = vi.spyOn(logger, 'error').mockImplementation(() => {})
  await assert.rejects(sendMail(mail), /SMTP/)
  assert.equal((error.mock.calls[0]![0] as unknown as { event: string }).event, 'mail.failed')
})

test('a sent or failed mail leaves one log line: kind and hashed address, never the address, subject or code', async () => {
  vi.stubEnv('SMTP_HOST', 'smtp.test')
  vi.stubEnv('NODE_ENV', 'production')
  vi.stubEnv('LOG_HASH_SECRET', 'k')
  const info = vi.spyOn(logger, 'info').mockImplementation(() => {})
  const error = vi.spyOn(logger, 'error').mockImplementation(() => {})
  await sendMail(mail)
  const sent = info.mock.calls[0]![0] as unknown as Record<string, unknown>
  assert.deepEqual({ event: sent.event, kind: sent.kind, messageId: sent.messageId }, { event: 'mail.sent', kind: 'code:sign-in', messageId: '<1@hub>' })
  assert.match(String(sent.toHash), /^[0-9a-f]{64}$/)
  assert.ok(!JSON.stringify(sent).includes('a@x.io') && !JSON.stringify(sent).includes('123456'))
  assert.equal((smtp.sendMail.mock.calls[0] as unknown as [{ kind?: string }])[0].kind, undefined)

  smtp.sendMail.mockRejectedValueOnce(new Error('550 rejected'))
  await assert.rejects(sendMail(mail), /550/)
  const failed = error.mock.calls[0]![0] as unknown as Record<string, unknown>
  assert.deepEqual({ event: failed.event, kind: failed.kind, toHash: failed.toHash }, { event: 'mail.failed', kind: 'code:sign-in', toHash: sent.toHash })
})
