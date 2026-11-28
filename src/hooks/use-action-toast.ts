'use client'

import { useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { reloadIfStale } from '@/components/layout/stale-deploy-reload'
import { captureClientError } from '@/lib/monitoring-client'

type Result = { ok: true; data?: unknown } | { ok: false; error: string }

/** Run a server action with pending state, toast the outcome, refresh server data on success. */
export function useActionToast() {
  const router = useRouter()
  const [pending, start] = useTransition()
  /** Resolves true on success (FormDialog closes only then). */
  const run = (fn: () => Promise<Result>, success: string, onOk?: () => void) =>
    new Promise<boolean>((resolve) =>
      start(async () => {
        let res: Result
        try {
          res = await fn()
        } catch (err) {
          // A dropped connection must not reach the error boundary: it replaces the page and the form is gone.
          if (!reloadIfStale(err)) {
            toast.error('Couldn’t reach the server - check your connection and try again.')
            captureClientError(err as Error) // the form survives now, but we still want to see how often this happens
          }
          return resolve(false)
        }
        if (!res.ok) {
          toast.error(res.error)
          return resolve(false)
        }
        toast.success(success)
        onOk?.()
        router.refresh()
        resolve(true)
      }),
    )
  return { pending, run }
}
