// @vitest-environment jsdom
import assert from 'node:assert/strict'
import { act, createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { test, vi } from 'vitest'
import { useActionToast } from '@/hooks/use-action-toast'

const toastError = vi.hoisted(() => vi.fn())
vi.mock('sonner', () => ({ toast: { error: toastError, success: vi.fn() } }))
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: vi.fn() }), unstable_isUnrecognizedActionError: () => false }))

// A dropped connection rejects the server action call. Thrown inside the transition it reached the error
// boundary, which replaced the page and wiped the form.
test('a rejected action call becomes a toast and resolves false', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  const host = document.body.appendChild(document.createElement('div'))
  const root = createRoot(host)
  try {
    let run!: ReturnType<typeof useActionToast>['run']
    await act(() => root.render(createElement(() => { run = useActionToast().run; return null })))
    let ok: boolean | undefined
    await act(async () => { ok = await run(() => Promise.reject(new TypeError('Failed to fetch')), 'Saved') })
    assert.equal(ok, false)
    assert.equal(toastError.mock.calls.length, 1)
    assert.match(String(toastError.mock.calls[0]![0]), /reach the server/)
  } finally {
    await act(() => root.unmount())
    host.remove()
    vi.unstubAllGlobals()
  }
})
