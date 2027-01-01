# Family Games browser profiles

## Guest demos

Bodee Bikes, Family Paintball and Tank Battle share one five-minute trial.
Time starts when the first ride or battle begins. The server keeps that
deadline when a visitor changes games, refreshes, leaves or returns later.
Switching games closes the previous game's access on its next check.
The trial has no daily reset. A parent can create a free family account
or sign in to continue.

### Protect family play during traffic spikes

In **Admin → Statistics → Guest demos**, choose **Pause new demos** or
**Resume new demos**. This setting persists across deployments. Refresh
the status to see current occupancy. A stale admin change is rejected.
Family access, existing trials and their original deadlines are independent
of the pause. The Hub hides paused offers on its next lookup. An old
offer is checked again at launch. A refused launch consumes no time or
network claim.

During temporary congestion, the anonymous Hub lookup can return
`demoBusy:true`. All three cards share one availability check. While the
tab is visible, the Hub waits 15, 30 and 60 seconds between checks, adding
up to 10 seconds of random delay each time. After three unsuccessful retries
visitors can select **Check again**. These checks never launch a game or
reserve a slot. A busy response grants no eligibility. A confirmed family
restriction, expired trial or administrative pause stops these retries.
The three direct game pages share the same retry policy across profile,
demo availability and launch responses. After a refused launch, the next
check only restores the Play button. It never starts the clock.

Apply `migrations/20261229_demo_admission.sql` after the shared trial
migration. Initial limits are 10 new admissions in a rolling second and
1,000 occupied slots across all games. Slots include loading and menu
reservations for up to 25 minutes from the last launch, then five minutes
from first play or until completion. Abandoned games retain their slots
until expiry. Pressure clears automatically. A manual pause requires an
admin to resume. These starting limits have not been load tested.

Public game lookups have a separate request allowance. Each server
instance limits concurrent anonymous setup requests to 16 and backs off
for three seconds after a failure or a response taking over 1.5 seconds.
Family requests and active game checks bypass that gate. Successful browser
preflights can be reused for ten minutes. Actual authorization and time
checks remain private and uncached. The guest clock checks again after
10.5–12 seconds, fails closed after 20 seconds without verification, and
keeps the original five-minute deadline even while switching games.

### Storage and setup

Launch reserves one trial per public network address for 24 hours, even
if another window has no cookies. The two browser cookies last up to
400 days. A first-play marker prevents a fresh trial after the 95-day
stats cleanup. The trial is credited to the first game played.
Use the migration in `migrations/20261229_guest_trial.sql` after the
original demo and rate limit migrations. Guest renewals check the signed
launch receipt, browser and family restriction using one read. They do
not write to the stats totals. Setup and launches keep persistent limits.

A signed-in parent or a browser with a current or remembered connection
uses the family controls. A temporary network code also suppresses demos
on the same public address for up to 24 hours after verified family activity.
This includes private windows and may affect other visitors on shared Wi-Fi.
Browser and network checks cannot identify a new visitor on a different
network using a fresh browser. For device-wide restrictions use managed
device controls as well.

## Choosing a player

Choose **Family account** on BodeeBooks, or **Manage children and game limits** in a game. After choosing a child, select Game Hub, BodeeFit, Long division or Audiobooks. When you start in Paintball, Tank Battle or Bikes, that game is selected by default. **Sign out and open** closes the parent session and opens the selected activity. On a shared device, sign out of Google separately.

Parents can use Google, an email code or a password. In [Family account](https://www.bodeebooks.com/family/), add a nickname and daily game minutes. Choose whether to save family progress across devices. On the next screen, choose an activity and set a four-digit parent PIN or keep parent sign-in. The site signs the parent out before play. When joining from a game link, setup remembers that game. A parent setting up their own player uses the same daily limits and switching controls. Signing in through the system browser can help if Google cannot open inside a social app.

The family connection stays active until the parent disconnects it. The child cookie is refreshed on verified visits and lasts up to 400 days between visits in Chrome. A private window, another browser, clearing site data or browser eviction can require reconnecting. To connect a shared device without leaving a Google session on it, use **Get a device code**.

Disconnecting remotely ends family access and closes game sessions. A previously paired Game Hub prompts for reconnection when it loses the profile. To allow guest play on that browser, sign in there and use **Shared browser settings** → **Disconnect this browser**. Browser limits apply only to connected browsers. For device-wide controls, use BodeeGuard.

Choose **Switch player** on the homepage. If the family has a PIN, enter it to choose the next player within one minute. Otherwise, sign in as a parent again. Switching signs in only the chosen child and ends the previous game. **Cancel** leaves the current player in place.

To create or change a PIN, sign in as a parent and choose a child. Under **Parent check for switching players**, choose **Set a four-digit PIN** or **Change four-digit PIN**, enter it twice and save the profile. The PIN applies to this family’s paired browsers. You can remove it on the same screen. Changing the BodeeGuard parent password disables the old PIN.

After five unsuccessful attempts across the family, sign in as a parent and choose a child again. The current player can keep using their own time. If sign-out fails after choosing a child, **Finish signing out** retries just that step.

If another game is open for the same player, close it in the other tab or on the other device. An abandoned browser game can take up to 45 seconds to clear. Try Play again with the same player.

BodeeGuard owns the daily schedule, limit, bonus time, and usage history. The web gateway never stores minutes. Browser game time is charged from launch to close, including loading and the in-game menu. Paintball and Tank Battle renew their grants every 12 seconds. Bikes renews within 15 seconds. Each grant lasts up to 45 seconds. A lost connection or device sleep cannot extend the grant. The same child cannot open two metered games at once.

The browser profiles use the same game time as supervised Windows games. Player changes apply to this browser. They leave the family’s usual schedule and time limits in place.

## Shared browsers and different families

When a parent is signed in, the server checks the saved browser connection against household membership before allowing child activity. Returning parents in that household keep the selected child. When no parent is signed in, children can continue using their remembered profile.

If another family signs in, games and PE pause the saved player. **Sign out** next to your email ends the parent session and leaves the saved player and game limits in place.

If the email is correct, stay signed in. The family page and game chooser recheck a blocked browser when you return to the tab and every 30 seconds while the warning is visible. Another parent can disconnect it from their device. To do it yourself with a different account, open **Review browser connection** and select **Switch parent account**. Sign in with the parent account that connected the browser. Choose **Keep connected** to leave the player in place or **Disconnect this browser** and confirm to end play here. After disconnecting, sign back in with the new family and choose a player. The sign-in page remembers which game you came from.

If you’re unsure which account connected the browser, open **Can’t remember the account?**. Match the eight-character browser number in the original family’s connected browsers list. A parent can disconnect that entry remotely. If you need help, **Send a help request** sends only the signed-in email and browser number to BodeeBooks support. That number is a reference for locating the browser. It never authorizes a disconnect. Support must verify the original family before acting.

If the original parent disconnected this browser from another device, select **Check again**. The result says whether the browser is still connected or ready to use. A failed check grants no access. Signing in alone never transfers a player or progress.

## Timed LAN

1. For Paintball and Tank Battle, create a Windows LAN lobby and turn on **Browser Play**. For Bikes, run `START-FAMILY-LAN.cmd` from the updated Bikes folder on one Windows computer (Node 20+). Keep it open.
2. In the child’s paired browser on the same home network, open the game's **player profile** at `/play/family-paintball/`, `/play/tank-battle/` or `/play/family-bikes/`. Choose **Join LAN Game** and select the Windows lobby. Allow local network access when asked. Safari may need a second tap. No IP or room code is needed. A child profile with active BodeeGuard access, internet for discovery/time checks and permission to play are required.
3. The host admits the browser only after approval. The same BodeeGuard Family Games balance applies while connected, including ready-up and breaks in the lobby. **End play** closes the connection. If time runs out, a parent blocks the game, or the host cannot renew the lease, Windows disconnects that player.

The host receives a one-use seat invitation and then a seat-only credential over HTTPS. It does not get the child’s name or the parent’s login. The dedicated timed path rejects a stale lobby instead of falling back to an untimed join. Match traffic never passes through BodeeGuard or Cloudflare. A failed explicit close is capped at the last grant (45 seconds maximum).

Timed play needs an internet connection for discovery and allowances, and the same local network for the game. The existing plain LAN and offline QR paths do not deduct time. Standalone Windows LAN clients outside BodeeGuard have no child identity; use the timed browser join on a PC, or launch the installed game through BodeeGuard to use its existing supervised allowance.

The Bikes host announces its private IPv4 address and random room ID to the Tank discovery Worker under a separate game scope. The first rider for each household picks the race; siblings receive separate time leases and join the same room. The optional rider nickname is local. Garage choices on this LAN host are device-local, not the online garage. The original offline Bikes code launcher has no account or time tracking.

Before enabling `BODEE_GAMES_TIMED_LAN_ENABLED`, apply the scoped API migration, release the BodeeGuard API with Bikes LAN support, both paired Windows hosts with their browser builds, and the Bikes host folder. Update both discovery Workers, including Tank's `bikes-lan` scope. Then check a live handoff, an expired session, an offline QR join and iPhone discovery. Keep the site flag disabled until those components are coordinated.

## Original browser rollout

For quick switching, apply the additive browser game switch migration and deploy the BodeeGuard API before publishing the website. Check that PIN setup is available and that a signed-out browser can change players only after parent approval. Older APIs without switching options continue to use full parent sign-in.

Keep `BODEE_GAMES_CHILD_PROFILES_ENABLED` off until all three components are ready:

1. Apply the additive BodeeGuard cloud schema and bring up the matching API. The original pilot used invited households. Free family accounts now include the managed browser activities.
2. Deploy both private Worker updates behind `play.bodeebooks.com`. Managed cookie scope must stay separate from ordinary preview/LAN scope. Confirm both stored HTML shells have the `play().catch` boot hook; the Worker refuses managed launches on an incompatible shell.
3. Deploy the Bodee Books profile routes and game timer. Verify the exact `www.bodeebooks.com` → `play.bodeebooks.com` credentialed handoff with an invited adult and a test child before enabling the flag.

Check a full pass in Chrome and mobile Safari: pair, switch games, compare time in the dashboard, stop from the game chip, hit the limit, and confirm that an unmanaged LAN match still starts via its existing flow. No production settings are changed by these source edits.

## Optional family progress

Open [Family account](https://www.bodeebooks.com/family/) as a parent and select **Enable family sync**. The setting starts off. Daily game limits work on connected profiles either way.

- A child can choose **Get a device code** while signed out. The parent opens **Family account** on their own device, finds the child and selects **Connect a device**. The parent enters the displayed code, then enters the confirmation on the child's device. Both codes expire together after five minutes. Refresh profiles to see the new browser or disconnect it.
- The seven-day summary includes today and the previous six days in the family time zone. Timed sessions count external game sessions that used time. Personal bests persist beyond the week. Guest play remains separate.
- **Enable family sync** applies to all children. Reopen the activity after changing this setting. Completed BodeeFit workouts share dates and durations. Audiobooks share the latest bookmark and time spent listening. Detailed game saves and detailed workout reports stay local. Offline changes have no background upload queue.
- The parent’s **Progress by game** and the player's **My game progress** show the same per-game totals. These start when sync is enabled. The overall game balance also includes earlier timed play. Returning to a hidden tab can start another timed session.
- All 23 titles linked from the Hub track time for connected players. Nineteen also track best results such as scores, fastest times or levels. Bodee Bikes, Family Paintball, Tank Battle and Tiny Turbo Racers track time and sessions only. Guest games, offline LAN sessions and unmanaged launches are separate.
- Managed Bodee Bikes races also save the rider’s garage separately from the Hub scores. Open the game on the original device and wait for “Saved to BodeeGuard” before opening the same player profile on another device.
- Turning off sync requires confirmation. It deletes all children's optional cloud progress and leaves game usage, daily limits, profiles and local browser saves in place.
- **Parent emails** is a separate choice for the verified address. Uncheck it to unsubscribe. Delivery is off by default. Neither opting in nor choosing an adult player starts a subscription or enables checkout.

### Verification

Use `node --test tests/family-game-profile-route.test.mjs tests/listening-progress.test.mjs tests/guard-domain.test.mjs` for the gateway, playback and account routing tests. Run `node --test tests/family-account.browser.cjs tests/family-game-switch.browser.cjs` with `BODEE_HUB_SOURCE` and `BODEE_FIT_SOURCE` pointing to the matching Game Hub and BodeeFit checkouts. These isolated Chromium and WebKit tests use fixture sign-in and service responses. Keep live Google sign-in and two physical devices in the release checklist.

### X game links and parent updates

Apply `migrations/20261229_game_onboarding.sql` after the guest demo migrations.
Copy a game link from **Admin → Statistics → X (Twitter)**. Each link uses
`?utm_source=x`. Count the initial game and each step once per browser tab
per 30 minutes. The early counters are actions. They are not a count of
unique people. Family milestones require account data. Check the return
rate only after a full week. Tracking is optional and never gates play.

Keep delivery paused and the dispatch schedule disconnected until a real
reply inbox at `contact@bodeebooks.com`, sender verification in Resend and
an approved public mailing address are available. The dispatch route returns
404 when disabled. To prepare delivery on the website project:

1. Keep the existing Clerk and family link secrets. Set `RESEND_API_KEY`,
   `BODEE_RESEND_WEBHOOK_SECRET`, a private `CRON_SECRET` of at least 32
   characters and an approved `BODEE_MAIL_FOOTER` using the host’s secret store.
2. Connect Resend bounce, complaint and suppression events to
   `https://www.bodeebooks.com/api/parent-updates/events/`. Check signed
   webhooks and confirm that an unsubscribe prevents further delivery.
3. Only after approval, set `BODEE_PARENT_DELIVERY=enabled` and schedule
   authenticated GET requests to `/api/parent-updates/dispatch/` with the
   bearer secret. Each batch handles up to ten eligible messages on days
   0, 3, 7, 14 and 28 from consent. Missed days are skipped. No historical
   address list is imported. Disconnect the schedule and disable the flag
   to pause delivery.
