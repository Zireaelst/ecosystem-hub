import { createElement, type ComponentProps } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import { ReviewForm } from '@/app/(app)/judge/[hackathonId]/[assignmentId]/review-form'

vi.mock('@/app/(site)/events/_lib/hackathons/judging-actions', () => ({ saveReview: vi.fn() }))
vi.mock('@/hooks/use-action-toast', () => ({ useActionToast: () => ({ pending: false, run: vi.fn() }) }))

function renderReview(props: Pick<ComponentProps<typeof ReviewForm>, 'submitted' | 'locked' | 'nextHref'>) {
  return renderToStaticMarkup(createElement(ReviewForm, {
    assignmentId: 'assignment',
    criteria: [{ id: 'impact', name: 'Impact', description: null, weight: 1 }],
    scaleMin: 0,
    scaleMax: 10,
    initialScores: { impact: 8 },
    initialComment: '',
    queueHref: '/judge/hackathon',
    ...props,
  }))
}

describe('judge review controls', () => {
  it('offers updates, conflict declaration and the next project, but no draft action, after submission', () => {
    const html = renderReview({ submitted: true, locked: null, nextHref: '/judge/hackathon/next' })

    expect(html).not.toContain('Save draft')
    expect(html).toMatch(/<button\b[^>]*type="submit"[^>]*>Update review<\/button>/)
    expect(html).toMatch(/<button\b[^>]*type="button"[^>]*>Declare conflict<\/button>/)
    expect(html).toMatch(/<a\b[^>]*href="\/judge\/hackathon\/next"[^>]*>Next project to review/)
  })

  it('offers draft and submission actions before submission', () => {
    const html = renderReview({ submitted: false, locked: null, nextHref: '/judge/hackathon/next' })

    expect(html).toMatch(/<button\b[^>]*type="button"[^>]*>Save draft<\/button>/)
    expect(html).toMatch(/<button\b[^>]*type="submit"[^>]*>Submit review<\/button>/)
    expect(html).not.toContain('Next project to review')
  })

  it.each([false, true])('keeps a locked review read-only (submitted: %s)', (submitted) => {
    const html = renderReview({ submitted, locked: 'Judging is closed - this review is final.', nextHref: null })

    expect(html).toMatch(/<fieldset\b[^>]*disabled=""/)
    expect(html).toContain('Judging is closed - this review is final.')
    expect(html).not.toMatch(/<button\b/)
    if (submitted) {
      expect(html).toMatch(/<a\b[^>]*href="\/judge\/hackathon"[^>]*>All done - back to the queue<\/a>/)
    } else {
      expect(html).not.toContain('All done - back to the queue')
    }
  })
})
