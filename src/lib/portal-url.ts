// No server-only import: the worker (events-refresh, chapter-groups-sync) uses it too.
/** Base URL of the member portal (members.team1.network), no trailing slash. */
export const PORTAL_URL = (process.env.MEMBER_PORTAL_URL || 'https://members.team1.network').replace(/\/$/, '')
