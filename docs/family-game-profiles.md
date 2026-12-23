# Family Games browser profile preview

An invited parent with a cloud BodeeGuard household signs in, chooses one of their existing children, then signs out of the adult session. The selected profile works on that browser for seven days across both Paintball and Tank Battle. A different child can be paired on another device; switching on a shared device requires the parent again.

BodeeGuard owns the daily schedule, limit, bonus time, and usage history. The web gateway never stores minutes. Browser game time is charged from launch to close, including loading and the in-game menu. Browser grants renew every 12 seconds and last up to 45 seconds; a lost connection or device sleep cannot extend the grant. The same child cannot open two metered games at once.

The currently live beta covers browser solo and bot practice, the BodeeGuard parent dashboard, and the same ledger used by existing supervised Windows games. Game saves still stay in the browser. Bikes, billing, and new family enrollments are not part of this change.

## Timed LAN — implemented locally, not released

1. On an updated Windows host, create a LAN lobby and turn on **Browser Play**.
2. In the child’s paired browser on the same home network, open Paintball or Tank Battle and choose **Join LAN with BodeeGuard**. Select the Windows lobby.
3. The host admits the browser only after approval. The same BodeeGuard Family Games balance applies while connected, including ready-up and breaks in the lobby. **End play** closes the connection. If time runs out, a parent blocks the game, or the host cannot renew the lease, Windows disconnects that player.

The host receives a one-use seat invitation and then a seat-only credential over HTTPS. It does not get the child’s name or the parent’s login. The dedicated timed path rejects a stale lobby instead of falling back to an untimed join. Match traffic never passes through BodeeGuard or Cloudflare. A failed explicit close is capped at the last grant (45 seconds maximum).

Timed play needs an internet connection for discovery and allowances, and the same local network for the game. The existing plain LAN and offline QR paths do not deduct time. Standalone Windows LAN clients outside BodeeGuard have no child identity; use the timed browser join on a PC, or launch the installed game through BodeeGuard to use its existing supervised allowance.

Before enabling `BODEE_GAMES_TIMED_LAN_ENABLED`, apply the scoped API migration, release both paired Windows hosts and their embedded browser builds, and update both discovery Workers. Then check a live handoff, an expired session, an offline QR join and iPhone discovery. Keep the site flag disabled until those components are coordinated.

## Staged rollout

Keep `BODEE_GAMES_CHILD_PROFILES_ENABLED` off until all three components are ready:

1. Apply the additive BodeeGuard cloud schema and bring up the matching API. Continue to require an existing, active private-beta household. Review the data-handling rollout before using real profiles.
2. Deploy both private Worker updates behind `play.bodeebooks.com`. Managed cookie scope must stay separate from ordinary preview/LAN scope. Confirm both stored HTML shells have the `play().catch` boot hook; the Worker refuses managed launches on an incompatible shell.
3. Deploy the Bodee Books profile routes and game timer. Verify the exact `www.bodeebooks.com` → `play.bodeebooks.com` credentialed handoff with an invited adult and a test child before enabling the flag.

Check a full pass in Chrome and mobile Safari: pair, switch games, compare time in the dashboard, stop from the game chip, hit the limit, and confirm that an unmanaged LAN match still starts via its existing flow. No production settings are changed by these source edits.
