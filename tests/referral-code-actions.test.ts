import { beforeEach, expect, test, vi } from 'vitest'
import { revalidatePath } from 'next/cache'
import { updateReferralCode } from '@/app/(app)/referrals/_lib/actions'

const db = vi.hoisted(() => ({
  referralCode: { findUnique: vi.fn(), update: vi.fn() },
  auditLog: { create: vi.fn() },
}))

vi.mock('server-only', () => ({}))
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }))
vi.mock('next/headers', () => ({ headers: async () => new Headers() }))
vi.mock('@/lib/db', () => ({ prisma: db }))
vi.mock('@/lib/session', () => ({ getCurrentUser: async () => ({ id: 'owner' }) }))
vi.mock('@/lib/security-events', () => ({ securityEvent: vi.fn() }))

const id = 'referral-code'
const auditEntry = { actorId: 'owner', action: 'referralCode.update', entityType: 'ReferralCode', entityId: id, ip: null }

beforeEach(() => {
  vi.resetAllMocks()
})

test.each<[string, string | null]>([
  ['  Workshop  ', 'Workshop'],
  ['   ', null],
])('editing the label (%j) leaves a code deactivated elsewhere inactive', async (label, normalized) => {
  db.referralCode.findUnique.mockResolvedValue({ userId: 'owner', label: 'Old label', active: false })

  expect(await updateReferralCode({ id, field: 'label', label })).toEqual({ ok: true, data: null })

  expect(db.referralCode.update).toHaveBeenCalledExactlyOnceWith({ where: { id }, data: { label: normalized } })
  expect(db.auditLog.create).toHaveBeenCalledExactlyOnceWith({
    data: { ...auditEntry, before: { label: 'Old label' }, after: { label: normalized } },
  })
  expect(revalidatePath).toHaveBeenCalledExactlyOnceWith('/referrals')
})

test('deactivating a code leaves its newly edited label unchanged', async () => {
  db.referralCode.findUnique.mockResolvedValue({ userId: 'owner', label: 'New label', active: true })

  expect(await updateReferralCode({ id, field: 'active', active: false })).toEqual({ ok: true, data: null })

  expect(db.referralCode.update).toHaveBeenCalledExactlyOnceWith({ where: { id }, data: { active: false } })
  expect(db.auditLog.create).toHaveBeenCalledExactlyOnceWith({
    data: { ...auditEntry, before: { active: true }, after: { active: false } },
  })
  expect(revalidatePath).toHaveBeenCalledExactlyOnceWith('/referrals')
})

test('rejects a command that submits both the active state and a stale label', async () => {
  db.referralCode.findUnique.mockResolvedValue({ userId: 'owner', label: 'New label', active: true })
  const input = { id, field: 'active' as const, active: false, label: 'Old label' }

  expect(await updateReferralCode(input)).toMatchObject({ ok: false })
  expect(db.referralCode.update).not.toHaveBeenCalled()
  expect(db.auditLog.create).not.toHaveBeenCalled()
})

test('does not update a code owned by another user', async () => {
  db.referralCode.findUnique.mockResolvedValue({ userId: 'other-user', label: 'Private label', active: true })

  expect(await updateReferralCode({ id, field: 'active', active: false })).toEqual({ ok: false, error: 'Code not found' })
  expect(db.referralCode.update).not.toHaveBeenCalled()
  expect(db.auditLog.create).not.toHaveBeenCalled()
})
