# Family Games browser profile preview

An invited parent with a cloud BodeeGuard household signs in, chooses one of their existing children, then signs out of the adult session. The selected profile works on that browser for seven days across both Paintball and Tank Battle. A different child can be paired on another device; switching on a shared device requires the parent again.

BodeeGuard owns the daily schedule, limit, bonus time, and usage history. The web gateway never stores minutes. Browser game time is charged from launch to close, including loading and the in-game menu. Browser grants renew every 12 seconds and last up to 45 seconds; a lost connection or device sleep cannot extend the grant. The same child cannot open two metered games at once.

Scope: browser solo and bot practice in both games, the BodeeGuard parent dashboard, and the same ledger used by existing supervised Windows games. This does not create a supervised native Tank Battle installer. Direct/offline LAN and QR joins keep their existing behavior and do not use this browser meter. Game saves still stay in the browser. Bikes, billing, and new family enrollments are not part of this change.

## Staged rollout

Keep `BODEE_GAMES_CHILD_PROFILES_ENABLED` off until all three components are ready:

1. Apply the additive BodeeGuard cloud schema and bring up the matching API. Continue to require an existing, active private-beta household. Review the data-handling rollout before using real profiles.
2. Deploy both private Worker updates behind `play.bodeebooks.com`. Managed cookie scope must stay separate from ordinary preview/LAN scope. Confirm both stored HTML shells have the `play().catch` boot hook; the Worker refuses managed launches on an incompatible shell.
3. Deploy the Bodee Books profile routes and game timer. Verify the exact `www.bodeebooks.com` → `play.bodeebooks.com` credentialed handoff with an invited adult and a test child before enabling the flag.

Check a full pass in Chrome and mobile Safari: pair, switch games, compare time in the dashboard, stop from the game chip, hit the limit, and confirm that an unmanaged LAN match still starts via its existing flow. No production settings are changed by these source edits.
