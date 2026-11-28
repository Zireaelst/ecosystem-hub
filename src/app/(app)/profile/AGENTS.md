# Profile

Rules for this area. The root `AGENTS.md` applies too.

## Profile (`src/app/(app)/profile/`, rules `src/lib/profile.ts`, 2FA + email change at `/profile/security`)
- builders-hub's profile fields (roles, socials with its regexes, wallets, skills, consents), ISO-2 countries (`src/lib/countries.ts`). These live on `User` (the hub-wide profile); area data goes into the area's own table.
- `hasCompleteBasicProfile` (name + country + role) is required to join a hackathon and to claim a course certificate.
- University / club fields are owned by Campus (`_components/university-fields.tsx`, rules in `src/lib/campus.ts`) - see `src/app/(app)/campus/AGENTS.md`.
