# Family Games browser profile preview

## Live private beta — 2026-12-23

- [Paintball family profiles](https://www.bodeebooks.com/play/family-paintball/?profiles=1) and [Tank Battle family profiles](https://www.bodeebooks.com/play/tank-battle/?profiles=1). The default preview and LAN flows remain available. Enrollment requires the already-invited parent who owns the BodeeGuard household.
- Website code `b7e087058144e07e18f67fdf27a2b7686bdf117b`, deployment `dpl_ELq4DPScTA4jSA7CcJd3BGSmdet4` (previous: `dpl_BB1j5FnctmyYCWHQNvLTWPSBDzXb`).
- BodeeGuard API code `458236ef035fc973ca8ec2bf5f096c016ba1c264`, deployment `dpl_8F15UEhsropdyHWjtBys5fGb6r67` (previous: `dpl_GfAaE8hnPrM6uT6W5FfGWoHM8P2T`). The isolated Neon migration check and scoped live additive deployment both passed.
- Paintball Worker source `598a906`, deployed version `35d01444-3c13-4bd8-8917-1a8eac2eb18f`; Tank Battle Worker source `9807a31`, deployed version `2832a6e1-3186-4f28-b624-2a963224ac13`. Assets remain on their existing private builds (Paintball 0.9.100 and Tank Battle 1.5.1). No Windows auto-updater, public release, or Bikes source changed.
- Packaging checks passed with actual pinned dependencies in the checkout. Focused shared-time and Windows grant fixtures, the website production build, both private Worker tests, and live API health, authorization, and CORS smoke checks passed. A broader desktop run on the original feature baseline still reported an unrelated classroom toolbar fixture failure. Real child sign-in, play, and reopen on family devices are pending.

## How it works

An invited parent with a cloud BodeeGuard household signs in, chooses one of their existing children, then signs out of the adult session. The selected profile works on that browser for seven days across both Paintball and Tank Battle. A different child can be paired on another device; switching on a shared device requires the parent again.

BodeeGuard owns the daily schedule, limit, bonus time, and usage history. The web gateway never stores minutes. Browser game time is charged from launch to close, including loading and the in-game menu. Browser grants renew every 12 seconds and last up to 45 seconds; a lost connection or device sleep cannot extend the grant. The same child cannot open two metered games at once.

Scope: browser solo and bot practice in both games, the BodeeGuard parent dashboard, and the same ledger used by existing supervised Windows games. This does not create a supervised native Tank Battle installer. Direct/offline LAN and QR joins keep their existing behavior and do not use this browser meter. Game saves still stay in the browser. Bikes, billing, and new family enrollments are not part of this change.

## Staged rollout

Keep `BODEE_GAMES_CHILD_PROFILES_ENABLED` off until all three components are ready:

1. Apply the additive BodeeGuard cloud schema and bring up the matching API. Continue to require an existing, active private-beta household. Review the data-handling rollout before using real profiles.
2. Deploy both private Worker updates behind `play.bodeebooks.com`. Managed cookie scope must stay separate from ordinary preview/LAN scope. Confirm both stored HTML shells have the `play().catch` boot hook; the Worker refuses managed launches on an incompatible shell.
3. Deploy the Bodee Books profile routes and game timer. Verify the exact `www.bodeebooks.com` → `play.bodeebooks.com` credentialed handoff with an invited adult and a test child before enabling the flag.

Check a full pass in Chrome and mobile Safari: pair, switch games, compare time in the dashboard, stop from the game chip, hit the limit, and confirm that an unmanaged LAN match still starts via its existing flow. No production settings are changed by these source edits.
