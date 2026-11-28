import { syncChapterGroups } from '@/lib/chapter-groups'
import type { Job } from './index'

/** Hourly: one hub group per member-portal chapter (created/renamed, never deleted). */
export const chapterGroupsSyncJob: Job = {
  name: 'chapter-groups-sync',
  description: 'Creates or renames the group of every member-portal chapter. Never deletes groups.',
  cron: '45 * * * *',
  run: () => syncChapterGroups(),
}
