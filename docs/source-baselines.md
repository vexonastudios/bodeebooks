# Website development and releases

Use `origin/main` as the development base. Keep the separate BodeeGuard app
and services in their own repository. Verify the deployed source independently
before promotion. A Git push to main does not publish a new site.

## Parent approval for Windows games · January 1, 2027 UTC

[Website 2515ad7](https://github.com/vexonastudios/bodeebooks/commit/2515ad7c530bfa4c553f2d925bb9d51270351234)
replaced f29e796 as `dpl_EwjzPS2MiPhEK9SRt9mEXYr5f44c` by 22:07 UTC.
The Family Games settings now show the terms before **Save & approve**.
Existing parents can choose **Approve Windows games** to review all
pending approvals together. Blocked games and time limits stay as configured.

A local integration test covered both paths at 390 and 1366 pixels with
synthetic profiles. The release check verified the managed Bodee Bikes
launch and 110 assets. On the live Guard domain, the approval, settings,
Game Room and video guide scripts, two production bundles and both updated
walkthrough videos matched the tested site.

## Join LAN Game from a player profile · January 1, 2027 UTC

[Website f29e796](https://github.com/vexonastudios/bodeebooks/commit/f29e7969188fd0098e361ae8965ca529a96d0508)
was promoted as `dpl_EQZtMXc1aSBz2nn2Ejtcygt25n8T` at 20:21 UTC.
The uploaded files matched the reviewed source. All three production aliases
resolved to this release. Paintball, Tank Battle and Bodee Bikes had timed
LAN enabled; signed-out discovery returned 401 and an unrelated origin
returned 403. The managed race redirects to the family launcher, the Windows
download requires sign-in and the signed recovery feed was unchanged.

## Remember this browser · December 31, 2026 UTC

[Website 0e9819e](https://github.com/vexonastudios/bodeebooks/commit/0e9819e1c406141fb6897f6d353707fb737d5e83)
was promoted as `dpl_936SJAW54otRDbq5ErAekN7EgHcP` after the corresponding API
release. The tag is `parent-pin-browser-20261231`. The parent dashboard offers
to remember the browser after PIN verification. This covers everyday changes for
up to 30 days in the same signed-in session. Parents can lock controls from the
sidebar or the mobile More menu.
The floating countdown is gone. Shared devices retain the five-minute default.

All 459 tests passed with PGlite, together with type checks, scoped lint,
44 guide checks, 110 Bikes assets and Chrome and WebKit dashboard checks.
All 1,420 uploaded files matched the source archive. Only .gitignore was
omitted. Verified all three production aliases, recovery feed, managed race
frame, sign-in redirect and access denial for unauthenticated and wrong-origin
requests.

## The Mystery of Hoyle’s Mouth · December 31, 2026 UTC

[Website dc30f57](https://github.com/vexonastudios/bodeebooks/commit/dc30f578849a0b6c4df72a0da549ac5644b1bad3)
was promoted as `dpl_CJqvWdSSXyLYi1kpZjC2tihLbb29` from the current main
baseline. The homepage and Books page share the five entries in
`data/newest-books.ts`. Include the new slug there as well as the entry in
`data/books.json` when adding an audiobook. Print editions carry their
format and URL. Chapter badges use the published chapter numbers.

All 459 tests passed with PGlite, along with type checks, scoped lint,
110 Bikes assets and 44 video guides. All 1,419 uploaded files matched
the archive. Only .gitignore was omitted. Candidate and live checks covered
both shelves, the listening page, introduction, 24 chapters, print links
and sitemap. Chrome confirmed the live covers, first position on both
shelves and the link from the homepage to the listening page.

## Branded parent emails · December 31, 2026 UTC

[Website db2202f](https://github.com/vexonastudios/bodeebooks/commit/db2202fd168ff06b094fc5c5a41370947c455bdf)
is live on www, the apex and Guard as `dpl_8a96ZFJK1yeLJnDD6rQKSDBnDkBY`.
[Commercial API 01fb6dfc](https://github.com/vexonastudios/bodee-guard/commit/01fb6dfce1b81b0e01c678f9529c9e158d2f0211)
is live as `dpl_5FrTwEPMhpCYopS75xN1jFJVsrKh` from b9395991. Both release
commits have the tag `branded-emails-20261231`. The equivalent change on
BodeeGuard main is 00ddac70. The site deployed first so all four images were
available before API promotion. Keep old image URLs available for past emails.

The website renders the five opt-in updates. The API renders the seven-day
and final-day trial notices, the parent PIN code and confirmation, and the
unread message alert. Both repositories carry the same emailLayout.js.
Render both HTML and plain text, with no child or message content in alerts.
The API scope `parent-emails` verifies the builders without sending messages or
changing billing or the database. Consent, sender settings and schedules are
unchanged. No test email went to a family.

Website checks passed 457 tests including PostgreSQL, TypeScript, scoped
lint, 110 Bikes assets and 44 video guides. Both API branches passed 32
focused tests. BodeeGuard main passed the messages and dashboard checks
(454 tests and 9 Electron scenarios). Chrome verified all ten at 320 px and
the trial reminder at 375 px, desktop and without images using sample data.
All 1,417 website and 3,511 API files uploaded matched the source archives.
Vercel omitted only ignore files and an empty directory marker. All four
live PNGs matched. Production API health returned 200 and the protected
reminder path rejected anonymous requests. Cron is enabled at minute 17.
Release logs are in `.tmp/mail-release-db2202fd` and `.tmp/mail-release-01fb6dfc`
under the respective pin-recovery-live-1229 worktrees.

## Mobile Free-time videos · December 31, 2026 UTC

[Website 0485edc](https://github.com/vexonastudios/bodeebooks/commit/0485edc44447e48d22dc41b9a5b05f986ff6c074)
is live on Guard, www and the apex as `dpl_4Do3HtihMzGKoFruX5244214AUTP`.
It replaced `dpl_dj5i7oMJkyL9SHD9T9Gud6ZA228X`. The release tag in both
repositories is `mobile-videos-20261231`. The matching BodeeGuard source is
`f5becd87`. This release keeps the previously deployed Messages code.
The API, billing, Windows releases and recovery manifest are unchanged.

On phones the View menu replaces the five section buttons. Review and Search
sit side by side above the child picker. The five revised guides cover adding,
sharing, bulk import, family hours and per-child limits. The release passed
453 website tests with three database tests skipped. Isolated dashboard tests
covered 320, 360 and 390 pixel widths, desktop, bulk import and draft retention.
All 44 guides passed playback and freshness checks. All 1,412 uploaded files
matched the source archive. Only `.gitignore` was omitted. Checks after promotion
confirmed the two scripts, guide catalog, all five videos, sign-in redirects,
the protected dashboard bridge and the managed Bodee Bikes race page.

## BodeeGuard computer upgrades · December 30, 2026 UTC

Both repositories carry the release tag `computer-pricing-20261230`.
[Website 890f89e](https://github.com/vexonastudios/bodeebooks/commit/890f89e5080e529c40c12a756411f22f2aa41690)
is live on Guard, www and the apex as `dpl_dj5i7oMJkyL9SHD9T9Gud6ZA228X`.
[API b9395991](https://github.com/vexonastudios/bodee-guard/commit/b9395991fb9fbecff7d33a2973e60ae97926864e)
is live as `dpl_F2iXbXbPHp1QUhVKVcZwrBJxEbss` on the commercial API and its
Stripe endpoint. It applies the change from development commit `14195b25`
to the previously deployed API source `1d8af576`. The website went first.

Active paid families can review extra child computers in **Parent account →
Child computers → Add or change computers**. Each computer after ten adds
$2.99 per month to help cover server costs. The review shows the monthly
total and the separate adjustment due now. The optional AI purchase has
its own availability check.

The live Stripe invoice previews for 10, 11 and 12 computers returned
$19.99, $22.98 and $25.97. The purchase and pairing tests used simulated
payments with isolated PostgreSQL, including payment delay and duplicate
notifications. No real family was billed during verification. All 13 public
account scripts loaded, including the pricing explanation. The API passed
readiness and rejected unsigned webhook requests and unauthenticated changes.
The signed Windows recovery manifest was unchanged on all three domains.

## BodeeGuard trial tracking · December 30, 2026 UTC

[Website 8ed98b7](https://github.com/vexonastudios/bodeebooks/commit/8ed98b7540fc25da84e079d53a2357b00f336fd1)
was released on www, the apex and Guard as `dpl_61vQaC33b5oXonePJthaBoEtkaZG`.
[API 1d8af576](https://github.com/vexonastudios/bodee-guard/commit/1d8af5760e648c94cbc1ac1aca916f1a720c3a94)
was released as `dpl_69vr268bwAR3eLShPpwpqepFs5FQ`. It builds on 128ca1d2,
tagged for this release as `trial-report-20261230` at 1d8af576. The same
change on BodeeGuard main is c35511a6. The uploaded archives matched all
1,412 website and 3,507 API files. The only omissions were ignore files
and an empty directory marker. Billing settings and Windows builds are unchanged.

The API production build scope `trial-tracking` runs only the additive
2026-12-30 migration. Apply it before deploying the stats query. Keep the
schema on rollback. The parent session and email use the household trial
deadline, including launch extensions. The admin Statistics tab shows recent
family signups and trial starts, current access, and lifetime outcomes.
Conversion is first positive BodeeGuard invoice payments divided by expired
unpaid trials plus paid trials. A later payment moves the household from
expired to converted. Active trials are excluded from the denominator.

The hourly API cron at minute 17 UTC uses `CRON_SECRET`, the existing
verified primary Clerk email and the alerts sender via `BODEE_PIN_RESEND_API_KEY`.
Only expiring, nonrenewing trial households qualify. It checks the 6–7 day
and final 24 hour windows, with a separate delivery record per trial and
window. Counts reflect provider acceptance. The first production run at
22:17 UTC returned 200 with no notices due. Unauthenticated requests returned
401. Check the cron response and the reminder counts after the next window.
Chrome confirmed the live complimentary dashboard, account link, and the
countdown and metrics with isolated trial fixtures. All eight production
report queries ran read-only. The separate site admin login was unavailable.

## Free family game limits · December 30, 2026 UTC

[Website 7fef8a3](https://github.com/vexonastudios/bodeebooks/commit/7fef8a39988f15e3c599f7c1719f59da617cd5a5)
is live on www, the apex and Guard as `dpl_89Z1Z1UByceGgyaEyscJjEtN9Uhn`.
[API 128ca1d2](https://github.com/vexonastudios/bodee-guard/commit/128ca1d200079baaab67235245c5054cfea608a4)
is live as `dpl_HtsZqhtPuK8eQHJd4XsuYeXvwMFf` from the production baseline
8265381c, tagged `free-family-access-20261230`. The implementation on BodeeGuard
main is a34dc853. The API build ran the game checks with rolled-back records.
The uploaded archives matched all 1,410 website and 3,504 API files. Vercel
omitted only ignore files and an empty directory marker. No migration, billing
configuration, Windows installer or Worker changed.

Free browser players use their saved game settings and shared time balance
even when a previous school setup left a games assignment. Active BodeeGuard
plans retain Daily Plan controls. In Chrome, a free test parent saved a
PIN-protected change from two minutes to one, reloaded, followed a dashboard
bookmark to Family and verified the trial confirmation screen. The test limit
and PIN state were restored. No trial was started. Chrome also verified
signed-out actions and the complimentary Family Beta dashboard. The final
loading screen links to Family while account access is checked.

Website checks passed for type checking, lint, all 44 video guides, the
110 Bikes assets and 450 tests. Two optional database tests were skipped.

## Parent PIN recovery · December 29, 2026 UTC

[Website `6d72182`](https://github.com/vexonastudios/bodeebooks/commit/6d7218264b7ec6bf4480af81fb1b28bc03941ba7)
includes the video guide dashboard. The website, apex and Guard serve
`dpl_HKwkW83P1kTociGbUxQhoiu4w9G6`, replacing
`dpl_EewWxwg7jcZbfkXAMNJc95e5BqS7`. All 1,399 uploaded files matched the release
archive. Only `.gitignore` was omitted. Type checks, lint, the 110 Bikes
asset checks and 459 website tests passed.

In live Chrome a separate test family received the code and reset notice
in its Gmail inbox. The reset locked controls. The old PIN failed, the new PIN
worked twice, and the five-minute window persisted across reload. Manual lock
required the new PIN again. Removing the temporary PIN restored initial setup.
The regular family's recovery prompt was canceled before sending a code.

## Video guide ideas · December 29, 2026 UTC

[Website `64cc23e`](https://github.com/vexonastudios/bodeebooks/commit/64cc23e06b96f4d20b970ce7c0751f7aa0be09dd)
on `a5b59ac` was promoted to the website, apex and Guard as
`dpl_EewWxwg7jcZbfkXAMNJc95e5BqS7`. The previous release was
`dpl_4zM9a68ktVLwj8G2v5BhQvRBqzsv`. All 1,398 uploaded source files matched
the Git archive. Only `.gitignore` was omitted.

Applied `20261229_video_guide_demand.sql` to the website stats database after
testing on an isolated branch. Three requests from two fictional parents
for the same topic on the same day counted twice. All test data stayed on
the disposable branch. The build, 448 tests and 110 Bikes asset checks passed.

Verified all three production domains, all 37 guide videos and 23 dashboard
assets. The staff report loaded in Chrome with no counts. Signed-out bridge
requests returned 401. See [the guide process](guard-video-guides.md) for
counting rules and rollback steps.

## Ask BodeeGuard video library · December 29, 2026 UTC

[Website `93dc55d`](https://github.com/vexonastudios/bodeebooks/commit/93dc55d5deb02fded9642353450ed4f59018e080)
on `18116a9` was promoted to the website, apex and Guard as
`dpl_4zM9a68ktVLwj8G2v5BhQvRBqzsv`. The previous release was
`dpl_9z9VJAXyQeN7XU6no8yZyH5UzbxE`. All 1,391 uploaded files matched
the Git archive. Only `.gitignore` was omitted.

The production build, Bikes family launch check with 110 assets and 444 website
tests passed. Isolated tests used fictional families for the assistant and
walkthroughs. All 37 recordings played in the local preview. Live checks
verified media types and hashes for all 37 recordings and 23 dashboard assets.
Follow [the video guide process](guard-video-guides.md) when updating these screens.

## Parent PIN and five-minute unlock · December 29, 2026 UTC

[Website `a4c225b`](https://github.com/vexonastudios/bodeebooks/commit/a4c225bc3f95ae40284a41caf4e2bd74ca18061c)
on `11d1517` was promoted to the website, apex and Guard as
`dpl_9z9VJAXyQeN7XU6no8yZyH5UzbxE`. The previous release was
`dpl_GPMSeAhoFWTddLrsFpvosQShuMhd`. All 1,337 uploaded files matched
the Git archive. Only `.gitignore` was omitted. Keep the family account service
and website compatible when rolling back. The server enforces parent approval.

Type checks, lint, 110 Bikes assets and all 450 website tests passed. Isolated
Chrome checks with a test family covered setup, cancellation, wrong PIN, limits,
extra time, adding a child, computer removal confirmation, PIN changes, removal
and handoff. A separate Chrome run connected the family and PIN routes to the
release API with a synthetic identity and a disposable database. Live Chrome
confirmed the existing PIN prompt and cancellation on both Family views, the
Games Hub and Fit switch destinations, Bikes, Paintball, Tank Battle and Guard
Child computers. The Guard dashboard loaded the approval script. Live family
settings and player selections were left unchanged.

## Family game limits and desktop layout · December 29, 2026 UTC

[Website `b396eed`](https://github.com/vexonastudios/bodeebooks/commit/b396eedf906a7c2e197099c3f8faf9aa4ecb101b)
on `da50a81` was promoted as `dpl_GPMSeAhoFWTddLrsFpvosQShuMhd` on the website, apex and Guard.
All 1,332 uploaded files matched the Git archive. Only `.gitignore` was omitted.
Type checking, lint, the Bikes asset check, 449 website tests and two account
service tests passed. Isolated Chrome tests covered free parents editing
individual limits, mixed Daily Plan ownership and phone through desktop layouts.
Live Chrome checks followed Manage game limits from Bikes to both family views
and confirmed the Daily Plan links. No live limits or player selections changed.

## Visible parent sign-out and automatic rechecks · December 29, 2026 UTC

[Website `9a569bc`](https://github.com/vexonastudios/bodeebooks/commit/9a569bc0683db2f2110c80c1e72cbae9989e5af3)
on `7f901dd` was promoted as `dpl_Dov39yPYcyYGMgekdR5N8TmsYfnz` on the website, apex and Guard.
All 1,332 uploaded files matched the Git archive, except that Vercel omitted
`.gitignore`. Type checking, lint, the Bikes asset check and 448 tests passed.
Chrome verified sign-out visibility beside the current parent email on
the family and Bikes player choosers. Isolated tests exercised sign-out
without releasing the device and a remote disconnect followed by tab focus.
The live parent stayed signed in and no live player was selected.

## Browser identification and help · December 29, 2026 UTC

[Website `148358e`](https://github.com/vexonastudios/bodeebooks/commit/148358e8ecb0305b07417cf67e3ba1674c5295ce)
on `006f9c7` was promoted as `dpl_26qkG1Y2CfMF6K5n4AZBfFigPae1` for
the website, apex and Guard. All 1,332 uploaded files matched the Git archive
with only `.gitignore` excluded. Type checks, lint, the Bikes asset check
and all 448 tests passed. Chrome verified the browser number, help panel,
remote disconnect, recheck and the live Bikes player chooser after a reload.
An isolated Chrome test exercised help submission, retry and timed play.
No help request was sent to production and no live game was started.

## Shared browser recovery · December 29, 2026 UTC

[Website `f41446b`](https://github.com/vexonastudios/bodeebooks/commit/f41446b9b9bae6f850bda59264f39cd163bcc301)
on `9673d89` was promoted to the website, apex and Guard as
`dpl_DyqWYioDVDfdgVWLk8oddD8CdeDt`. All 1,332 uploaded files matched the Git
archive. Only `.gitignore` was omitted. Type checking, lint of the changed
application files, the Bikes asset check and 448 tests passed. The release
checks covered all three game pages, both family entry points, Guard and
unauthenticated access to the stats endpoint.

Chrome verified the live link from Bikes to the account page and the visible
result when checking an unchanged connection. Isolated browser tests covered
parent authorization, canceling and confirming a disconnect, a remote
disconnect and a failed check. No live player was disconnected.

## Direct game signup and parent updates · December 29, 2026 UTC

[Website `38dafec`](https://github.com/vexonastudios/bodeebooks/commit/38dafec40475402672a1082e5a370af2abbca73c)
includes `cd33245` on `17a0c61`. The website, apex and Guard use
`dpl_AbVVU3kUSZhD9xWUqVrJ3xf4fMq6`. The 1,332 uploaded files matched the Git
archive before promotion. The only skipped tracked file was `.gitignore`.
[Hub `baa67cc`](https://github.com/vexonastudios/typingflyinggame/commit/baa67ccc1e192e013097b083fc474144ee3f91e0)
on `e0a8cc1` serves games on `dpl_AdJCQEMZR63xWZeaKwQQMqCSFQZy`.
The deployed Hub HTML and tracking script matched the source.
The [onboarding migration](../migrations/20261229_game_onboarding.sql) is applied.
Email opt-in is available. Dispatch remains disabled with no schedule.
No billing changes.

Type checking, lint of changed application files, the Bikes asset check,
447 website tests, 55 Hub tests and 24 account-service checks passed.
Chrome at 390px checked all three production game links, the restricted
guest view, Google and email options, and the handoff to Google. No live
account was used. Tests with fixtures covered available and expired demos,
capacity retries, parent and player setup, opt-in, shared limits, profile
switching, timed play and email handling. No real messages were sent.

## Guest demo availability on the Games Hub · December 29, 2026 UTC

[Website `82a472b`](https://github.com/vexonastudios/bodeebooks/commit/82a472bf567d486d1934c3e6935c606810245009)
on `07b7257` serves www, Guard and the apex on `dpl_EP5JyPFwEqy3nSpZV35DBWAz2BKF`.
[Hub `e0a8cc1`](https://github.com/vexonastudios/typingflyinggame/commit/e0a8cc1170082dabfbcc19bc30c7383f6aa6604f)
on `7f9e25e` serves games on `dpl_Ct8F7esoAUweRzUHXYaCvS9oLL21`.
The website uses explicit promotion. Hub pushes to main publish through Vercel.

The website tests, type check, 110-file Bikes release check and 53 Hub tests passed.
Isolated Chrome tests at 390px and 1280px simulated busy responses, automatic
recovery and manual retry. The production Hub HTML, clock and CSS matched
the tested source. Chrome verified the live game links and family restrictions.

## Family priority and guest controls · December 29, 2026 UTC

[Website `3e3e3f8`](https://github.com/vexonastudios/bodeebooks/commit/3e3e3f84ada50b59b4e3049aefb85e417f87579e)
on `d4ee0be` serves www, Guard and the apex on
`dpl_2yHkzDaLk15GAn86DsJwUmqYQLs5`. The Hub stays at `7f9e25e`
and uses the returned eligibility flag. The [admission migration](../migrations/20261229_demo_admission.sql)
is live. See [the controls and initial limits](family-game-profiles.md#protect-family-play-during-traffic-spikes).

The build passed 437 tests, type checking and the 110-file Bikes check.
An isolated database exercised paused, full, simultaneous and resumed
admissions. A local Chrome fixture covered staff controls and all three
launchers. Live checks verified family restrictions, both timer scripts,
preflight caching and signed-out admin read and write denial. No production
pause or large load test was performed.

## Shared guest trial · December 29, 2026 UTC

The [website release](https://github.com/vexonastudios/bodeebooks/tree/guest-trial-20261229)
is `43f21f4` on `9b7d92a`. Deployment `dpl_Dd13h43zHCfxmoR7ikPzrngzwsEs`
serves www, Guard and the apex. The [Games Hub](https://github.com/vexonastudios/typingflyinggame/commit/7f9e25e33c52e3df8ae78cad471719bc981f1510)
is `7f9e25e` on `f4152f0`. Its Git deployment `dpl_hs2rMu69n1D1ZdwBEfg5naQebkoJ`
matches the promoted candidate `dpl_7deQgvwCgzcRtMLkfg2TUSbAbksx`.

The [trial migration](../migrations/20261229_guest_trial.sql) was applied
before promotion. Keep the [shared trial rules](family-game-profiles.md)
and Hub invitations together. Website checks passed for 427 MJS tests,
six CJS tests and 110 Bikes assets. The Hub passed 49 tests. In an isolated
database one of six concurrent browsers claimed the network trial, and
switching games kept the original deadline. Chrome verified the account
prompt on a shortened local trial. The linked Chrome profile and production
API both withheld guest access on all three live launchers.

## Parent dashboard startup · December 29, 2026 UTC

The [production website](https://github.com/vexonastudios/bodeebooks/tree/guard-parent-startup-20261229)
shipped from `4f90444` on `7e4406e`. Deployment
`dpl_xrvHfpEfUrHhc6PTDQZK4fX3CD5j` replaced `dpl_BkW4kTLvbdZHPQxHXPbG45F2sgT8`.
The Guard, www and apex domains all resolved to the promoted build. The
[startup improvements](guard-dashboard-startup.md) from `e29cbbc` include
the mobile layout and Daily Plan search. Keep the twelve-rider game cards,
the current game export and the guest demo protections together.

The release passed 431 tests, the production build, the 110-file Bikes
comparison with `b24cc4c`, the Windows launcher check and the isolated
dashboard startup and gallery scenarios. Chromium and WebKit tested
simulated sessions and layouts. The release archive matched all 1,316
uploaded files. The CLI excluded only the Git ignore file.

Both candidate and production served all 20 packed dashboard files and ten
other assets byte for byte. Signed-out workspace and bridge requests
returned 401. The Windows recovery manifest stayed identical. A direct race
request redirected to the family launcher. The live managed frame served
the verified race HTML. No Windows or API release accompanied this change.

## Recorded audio and abuse protection · December 29, 2026 UTC

[Website release](https://github.com/vexonastudios/bodeebooks/commit/880a66c3bc989344b2e5df1749b6889b879d70b2)
is tagged `audio-safeguards-20261229` and shipped as `dpl_CUP9kkGLudbTtWNvjUp6c1bdQHmK`.
Development commit `af1c04c` carries the same changes. The subsequent Bikes
release `df887f7` (`dpl_GCDgWvXGrBapT3ctDqR4nVudNzqh`) retained the routes,
limits, parent form and private stats panel. Keep the additive
`migrations/20261229_abuse_limits.sql` tables in place across releases.

Game Hub `7051301` shipped as `dpl_BaBiVdX9bvdCxpCuXLKuMaMQ926K`. The next
release `a850a16` (`dpl_BpyivV6zD42oXRfM4TWow3Tb8Yjj`) still serves the
same three game scripts and recorded audio. Keep the Spelling Bee dictionary
and clip map together. The retired generation routes both returned 404.
BodeeFit `b2c7547` shipped as `dpl_2RxgJeHYg1JEDTrae7uUZzbcnkvA`. Keep the
quota service configured on the website and Fit before generating plans or
coaching audio. The budgets reset at midnight UTC.

The release passed 419 website tests and the 108-asset Bikes check, 48 Game
Hub tests and 125 Fit tests. Chrome loaded the live sites. Isolated Chrome
games requested recorded clips without using a family's play time. Sample
data exercised both dashboard alerts. The live email preflight returned 204
then 429 for an immediate repeat without sending mail. The aggregate report
recorded both decisions. Live Fit returned audio from the coaching provider.

## Remembered players on shared browsers · December 29, 2026 UTC

[Production source](https://github.com/vexonastudios/bodeebooks/commit/4a941772128cfc012e8b901050d21467f12ad443)
is tagged `family-match-20261229`. Deployment `dpl_4wap6BxY1bz9AoBdgKk9Zh4PQFwx`
replaced `dpl_3jy45tiDPk338V9WUSoKTFLpEhaW`. Development commit `29f78f6`
contains the same gateway and family UI. The gateway reads the existing
Family database to check a valid pairing against signed-in household
membership. Preserve the check on child reads, saves, launches and renewals.
See [shared browser behavior](family-game-profiles.md#shared-browsers-and-different-families).

Game Hub `b0798db` shipped as `dpl_9o9AzWUehcu6TNPUUgRrgTxqaVpL`.
BodeeFit `93996d4` shipped as `dpl_9URFjCz6TffhbikhpZJvMbYz1hAZ`.
The release passed 414 website tests and the 108-asset Bikes check.
Game Hub passed 47 tests and BodeeFit passed 121. Chrome fixtures exercised
same-family returns, sibling switching and mismatched accounts. Live Chrome
verified the mismatch notices on both sites, the family dashboard, Bikes,
Paintball and Tank Battle without starting play or changing a pairing.

## Five-minute guest demos · December 29, 2026 UTC

The [website release](https://github.com/vexonastudios/bodeebooks/tree/guest-demos-20261229)
is tagged `guest-demos-20261229` at `7e4406e`. Deployment
`dpl_BkW4kTLvbdZHPQxHXPbG45F2sgT8` replaced the initial demo release
`dpl_ETJQMP5Rgmp1NJW2mP3LBVTmncu4`. The previous website was
`dpl_GCDgWvXGrBapT3ctDqR4nVudNzqh` at `df887f7`. Development commits
`b1ecde3` and `3be8c6d` carry the same demo changes. The production bike
archive has 110 files and the development archive has 106. Preserve the
production bike assets and family protections when publishing from either line.
The Games Hub shipped `f4152f0` in `dpl_BqspiDWfhYQ4r7QomdjVsQ8MMRCs`.

Apply `migrations/20261229_game_demos.sql` after the request limit migration.
The clock for Paintball and Tank Battle uses the signed browser launcher and
the game shell's field-ready callbacks. When updating those builds, check
first entry, retries and expiry. Keep the original Bikes export pinned and
test both solo and managed launches when changing its markup.

Chrome verified guest offers, the Bikes countdown, refresh, exit, resume,
a course change, expiry and signup options. Both other games loaded up to
their adult license screens. Server checks verified expiry and refused
restarts for all three. A separate Chrome session lost the open demo and
required a profile on all three games after verified family activity on
the same network. See [demo eligibility](family-game-profiles.md#guest-demos).

## Algebra I practice · December 28, 2026 UTC

[Production source](https://github.com/vexonastudios/bodeebooks/commit/d79ea9a6a39f5ad6299e2f9b6bed8a9367723095)
is tagged `algebra-review-20261228`. Deployment `dpl_3jy45tiDPk338V9WUSoKTFLpEhaW`
replaced `dpl_CZKWHBfCwLX4McTWKmae34Yz79pz` from `b9a2893`. Development
commit `c22749f` adds the same [Math review](https://guard.bodeebooks.com/math-review/).
The two tests use separate device saves and a math-only offline cache.
The geography page was verified unchanged. Keep question order and answer
indices stable for saved attempts, and bump both page and worker revisions
when changing the exam.

All 414 release tests passed. Chrome and WebKit verified saved progress,
grading, retries, zoom and offline reopening. Chrome exercised all 84 main
and 84 alternate questions and 12 graphs on the public site. The release
check verified 108 Bikes assets. Production dashboard and Bikes script
samples matched the release source.

## Inline update confirmations · December 28, 2026 UTC

[Production source](https://github.com/vexonastudios/bodeebooks/commit/b9a2893ff2593fb75ee1cf30c0c4225d876a2077)
is tagged `guard-inline-updates-20261228`. Deployment `dpl_CZKWHBfCwLX4McTWKmae34Yz79pz`
replaced `dpl_85YK3RWjPGvqa1vEGGak3uag3Jbf` from `f99c510`. Development
commit `41e5e19` carries the same change. In Overview and Reports, the
selected computer shows an inline review for queuing an update, installing
when ready and restarting the app. A changed target invalidates the review.

All 410 release tests and the isolated reports check passed. We tested the
staged and live assets in Chromium at 360 and 1,250 pixels and WebKit at
390 pixels with simulated computers. The production build verified 108
Bodee Bikes assets. The two dashboard scripts, stylesheet and five served
game files matched the release. Family Beta stayed on 1.2.385 and Stable
on 1.2.372. No Windows or service release was made.

## Mobile Family Games controls · December 28, 2026 UTC

[Production source](https://github.com/vexonastudios/bodeebooks/commit/f99c5101604a3f3e759c4e9232c641bafed72c79)
is tagged `family-game-status-20261228`. Deployment `dpl_85YK3RWjPGvqa1vEGGak3uag3Jbf`
replaced `dpl_9ZBdcYfXtpFNgYaRouTiPfmBaepp` from `b410f41`. Development
commit `5d33b0a` carries the same changes. The game pages show why play
is locked and offer **Check again**. The family account also shows the
restriction when choosing a player. Game limits and permissions are unchanged.

All 410 release tests and eight browser tests passed. The release check
verified 108 Bodee Bikes assets. On the public site, Chrome at 375 px with
a simulated profile showed the lock above the fold for Bodee Bikes, Paintball
and Tank Battle. Rechecking restored the game’s Play button when the
profile became eligible. The published launcher matched the staged bundle.

## Parent dashboard update controls · December 28, 2026 UTC

[Production source](https://github.com/vexonastudios/bodeebooks/commit/269f2c94d5bece5a2666254029b6eaeda081df75)
is tagged `guard-updates-385`. Deployment `dpl_9FcDjwnZ47tNu1Xd62viv84rBpzB`
replaced `dpl_CatSDkdLS9kxnjV19UkR4ZYBShzM` from `1066030`. The dashboard
shows what is delaying a Windows update. Parents can select **Install when
online** for a disconnected, eligible PC and cancel a pending request.
The same dashboard change is on development at `026e60c`.

The release retained the mobile controls and saved bike choices in the
production source. All 410 website tests passed. The release check verified
108 Bodee Bikes assets. Both changed dashboard scripts and five Bodee Bikes
files matched production after promotion. Family Beta and its recovery feed
serve 1.2.385. Stable stayed on 1.2.372. Signed-out installer requests
redirected to sign-in.

## Family dashboard and traffic sources · December 28, 2026 UTC

[Production source](https://github.com/vexonastudios/bodeebooks/commit/09c0644a016e52e67e44ff3a1acf0098dd1ba016)
is tagged `family-overview-20261228`. Deployment `dpl_9yF7vRwEgGxZ3F32xDkm5H1RMr8v`
replaced `dpl_CGCaTuJbWXp6oVX4yGqxdr2Nza3g`. The 1,248-file archive had SHA-256
`eb60bb027fd7966e6abac0c383bc4cdfd5e0f291905031b3b2ff87a90788004f`.
The same changes are on development at `7c318bf`. Production retains the
108-asset Bikes release. Verify the actual serving revision before any promotion.

The homepage invitation, family setup guide and weekly totals use existing parent
and child access controls. Progress sync stays optional. No billing setting changed.
The additive migration `20261228_sources.sql` supports the private source report.
Chrome checks covered the existing Google test account, player persistence on sign-out,
each public site and a single cross-site arrival. First setup, the second browser,
and sibling data used fixtures. The dashboard was also tested with aggregate data
read from production. Source attribution starts with this release.

| Site | Source | Production deployment |
| --- | --- | --- |
| games.bodeebooks.com | `c04631fa07c145d3acbd98e23edbcea5b28f60e2` | `dpl_Ca5JWk4K3cNF7GnSd5uZ4X7M8LPP` |
| fit.bodeebooks.com | `201475d9511608a418ec507f8f9fe66a60c2215d` | `dpl_Fp76T33mNpLrcb8NNBbwp1AsJfXt` |
| math.bodeebooks.com | `043bb9a2176900273dd4dedd6e9f46560b465c80` | `dpl_4Qkz4cXy2ViVx45QNrpbgEkyH34u` |
| letters.bodeebooks.com | `5dd817c0076dd9cba4d58dd4eceeb39968915d4d` | `dpl_G3Dn3dUsaTxfk8TJYEbuVDo8bFKb` |
| grammar.bodeebooks.com | `5dd817c0076dd9cba4d58dd4eceeb39968915d4d` | `dpl_DntRHNgKspNkT7oEWA9DykTnHD8g` |
| numerals.bodeebooks.com | `5dd817c0076dd9cba4d58dd4eceeb39968915d4d` | `dpl_GkZxemf2DPC3n7DVFWPA8ogxgPXB` |

## Family onboarding statistics · December 28, 2026 UTC

[Production source](https://github.com/vexonastudios/bodeebooks/commit/e208f01b4543daf87e466f9227ecd20a1f219e35)
is tagged `family-setup-stats-bikes-20261228`. Deployment `dpl_CGCaTuJbWXp6oVX4yGqxdr2Nza3g`
replaced `dpl_Bayw5vjxm9FGYbBxZxYnKkqXAjzJ` and includes that release's
Bikes changes at `517f040`. All 108 Bikes assets were checked. The onboarding
changes are also on development at `be545aa`. Verify the actual serving
deployment when preparing a new release.

The [dashboard](site-statistics.md) includes household activation and
anonymous step totals. The historical archive reads only private storage.
The 157 former public copies were retired after verification and all original
links returned 404.

## Game Room and Messages · December 28, 2026 UTC

[The parent dashboard release](https://github.com/vexonastudios/bodeebooks/commit/c7b415c003fbbcb9a43bb513c7889b0a02920eec)
is tagged `guard-continuity-384`. Deployment `dpl_D764WxfwTxkDQLHeKkeYHznGG4bb`
replaced `dpl_97HoouN2THj9RxSitvm7jYG61FpS`. It restores the Game Room on a quick
return and keeps incoming messages in order while parents load older history.
The release builds on `c3b0b3c4` and retains the family setup, archive and
Bodee Bikes changes. The family broadcast test now covers a shared send and
retry. The production build, website tests and dashboard checks passed.

## Family setup and shared statistics · December 27, 2026 UTC

[The private archive release](https://github.com/vexonastudios/bodeebooks/commit/c3b0b3c484990194ea06593fe441f5ad7da78dcd)
is tagged `family-stats-archive-20261227`, deployment `dpl_97HoouN2THj9RxSitvm7jYG61FpS`.
The archive and feedback readers use the verified private copies. Development
commit `72f87ae` carries the same changes on top of the Game Room and Messages
work at `14f5f82`. See the [migration notes](site-statistics.md) before rollback.

[The preceding sign-in release](https://github.com/vexonastudios/bodeebooks/commit/c206e8f13d2786f592c0bd16853633a8764ee5d7)
is tagged `family-stats-ui-20261227`, deployment `dpl_2K1r3wgGwTy4DwyKJvxBiz9B3G3L`.
The initial statistics release was `d3f2b39`, deployment
`dpl_CMCLxdCjxLBbCT95qjixeVJ72hV7`, based on `674d234a`. Both releases preserve
the existing Guard dashboard and Bikes assets. Development received these
changes separately in `0e7028d` and `9857f9a` to retain its newer work.

The [site statistics dashboard](site-statistics.md) is at /stats/. Family
setup links to existing plan controls. New billing remains off. The companion
releases verified against the live domains were as follows.

| Site | Source | Production deployment |
| --- | --- | --- |
| Games | `a730ce7` | `dpl_HXeW7ufSYKELzxKBzbDcAUCperQi` |
| BodeeFit | `3bcc970` | `dpl_3AsSuaArJfNotciVodYueMNwSL12` |
| Math | `afebfae` | `dpl_ELJmTBYaYbCeqyrK1PwAEdMKKAXx` |
| Handwriting | `4fa6d96` | `dpl_HcdZLYgHsBzozatsRZtBXDzH4ZYQ` |
| Grammar | `4fa6d96` | `dpl_5f5SsqMssuPcACyf1TuWAi23iC6p` |
| Roman Numerals | `4fa6d96` | `dpl_En3SdMcjQWrYDGEyE3FpdoeWFJ9Z` |

## Abeka lesson speed · Windows Family Beta 1.2.383

The dashboard uses [674d234a](https://github.com/vexonastudios/bodeebooks/commit/674d234a39b7306079d1c4a711d40e5befe50aef). Production deployment `dpl_3Tjosb3nPBDGXhKZifZYBDz8xtTc`
replaced `dpl_8WiTJs7CvfxD1zuAkFitdtUCZ1qw`. The release retains paired family
browsers and all 106 Bodee Bikes assets from `dfd7cfa`. Both the current
Bikes export and the Windows launcher passed the website release check.

The parent can edit Abeka under Students or use a child's Daily Plan.
The switch defaults on. The updated Windows app applies restrictions after
policy sync. The API at `dpl_5WAuvQUMxd9cToQj6QijWTDEDR8p` supports both existing
assignments and child-specific speed choices. No schema change was required.

The parent dashboard build, two-child policy checks and five live dashboard
asset comparisons passed. Stable stayed on 1.2.372. Keep the signed recovery
feed and Family Beta download at 1.2.383 or newer when deploying the next site.

## Remembered family browsers · December 27, 2026 UTC

| Service | Released source | Verified live deployment | Previous deployment |
| --- | --- | --- | --- |
| BodeeGuard API | [7bd52fd4](https://github.com/vexonastudios/bodee-guard/commit/7bd52fd497003c40df474ab0a98f80d86abf2539) | `dpl_CL8nd2o2yRcCEAA3J6eSg9VtzpZZ` | `dpl_2UkEc7ZPjhyx6crdaSMLD5DEReqP` |
| BodeeBooks and Guard | [ec6c9d26](https://github.com/vexonastudios/bodeebooks/commit/ec6c9d26c3bdfe51401136357e2c1bf9b3296943) | `dpl_m2UUNmFqvh2w2ioz8YikULuBb5GG` | `dpl_HAobTNNZ88XRawVhoyYYiJVKNUpu` |
| Game Hub | [423905a0](https://github.com/vexonastudios/typingflyinggame/commit/423905a0c16ae072672f516cb01d405dd29b5702) | `dpl_F8sHk4yjLsGsSCPJwKKASQ2z2zAy` | `dpl_2QMku2mfPezRGcLdsFRZ2mfbsuGV` |
| BodeeFit (unchanged) | [d0ae54ce](https://github.com/vexonastudios/homepe/commit/d0ae54ce7ea3a728cc0a599b1ad89b4660ec2936) | `dpl_CYTLTBZYZ1ss2nKebN8Aty6u693B` | Unchanged |

The three changed services use tag `family-remember-20261227`. Each started from its live source. The Hub’s promoted candidate `dpl_C7SVPuqza8hyQ6Yh61ynPJuxiQCW` was followed by a Git deployment of the same commit. Keep the website’s existing Bikes release and the API’s separate Windows development changes when working from these receipts. No billing, email delivery or installer was enabled.

- Production Chrome recognized a previously paired child. The homepage, Game Hub and BodeeGuard all showed the same exhausted daily allowance. The Hub stopped play and still displayed the saved score. PE and audiobooks remained accessible. The test parent signed in with Google, disconnected this browser, verified guest mode in Games and PE, then reconnected the same child. The daily usage and score survived.
- An isolated Chrome run used the website gateway, the API and a temporary PostgreSQL database with fixture identity. It covered first-child setup, PIN selection, opt-in progress, a browser restart and a 45-day server clock advance. A second parent session revoked the link. A direct game then required reconnection. The isolated sibling and time-limit tests also passed.

See [Family Games browser profiles](family-game-profiles.md) for the two-step setup, approval options, browser limits and disconnect behavior. The earlier releases below remain as history.

## Family progress · December 27, 2026 UTC

| Service | Tested source | Verified deployment | Before family progress |
| --- | --- | --- | --- |
| BodeeBooks and Guard | [e7beaa39](https://github.com/vexonastudios/bodeebooks/commit/e7beaa39c5d0388906930365e39383bdf7d4a083) | `dpl_52ce5f4QMu5sdeCGUQe3UG8LBEig` | `dpl_DQafbHsX6ijaHq8gEtXA57yMqM5k` |
| Game Hub | [877838f4](https://github.com/vexonastudios/typingflyinggame/commit/877838f4b9e4db03dd78042170085708617765f6) | `dpl_2QMku2mfPezRGcLdsFRZ2mfbsuGV` | `dpl_8bZW5SJepTa42wtZmHrzdoMD8nHM` |
| BodeeFit | `6c09c127` | `dpl_GUN9mpcDowMauiVX9qDyL7F4nDZk` | `dpl_zj7yGs2FF5j4iRvGACbXMAcACdUZ` |

The website tag `family-progress-20261227-report` includes the parent report clarification. The preceding tag `family-progress-20261227` points to `5e11cb92` (`dpl_6hVxzuG5uEgxJ5xyG7LFT7BYfw4U`). The final 1,212-file website archive had SHA-256 `68980a674f0e74a51137ad831fbd6201b22c410113b6fa3571c2ecd9a1960813`. The dashboard release endpoint matched the website. Preserve its twelve student themes and the 99-file Bikes bundle when integrating other changes.

Game Hub and BodeeFit use tag `family-progress-20261227` for this release. The later BodeeFit coach artwork update `d0ae54ce` (`dpl_CYTLTBZYZ1ss2nKebN8Aty6u693B`) includes the same family code. Use the current live revision for the next update.

The website build, 396 website tests, 44 Game Hub tests, 119 BodeeFit tests, six cross-site browser scenarios and two game resume scenarios passed. Chrome confirmed Google sign-in, per-game playtime, a best score, matching parent and player totals, PE without game deductions and parent sign-out. Isolated Chromium and WebKit tests covered automatic return to the Hub at zero and refusal of a second game. See [family browser profiles](family-game-profiles.md) for sync controls and limitations. Math Tutor checkout and paid game extras stayed off.

## Family time and sign-out · December 27, 2026 UTC

- [Website and Guard](https://github.com/vexonastudios/bodeebooks/commit/1c32899dcc0850fde82aafddc1842259100701a3) shipped as `dpl_Fror55a1RNJh3wwr8FKmwJzWuVGA` from `codex/family-web-release-20261227`. This added Guard panel updates to `dpl_EdnvQ8mj5FfzjERKp8Een5zQBahN` (c1f7c4d). Both include the previous live Downhill Cup release `dpl_6jgwsUV9BUfeJG3cKAk12jR1AxAY` (2f255ce). The final 1,209-file archive had SHA-256 `eb239d3ac08f4b7f91d3f9402196503f3aa60dfdd6042287cee29f77aa5c9106`.
- [Game Hub](https://github.com/vexonastudios/typingflyinggame/commit/465f0603d8e12771f07555748d61981b69ca8014) shipped as `dpl_A4unpyT6vgEjKJ6HcMRiAuJectJn` and the same source on main built `dpl_8bZW5SJepTa42wtZmHrzdoMD8nHM`. The previous deployment was `dpl_9rk5AVcQq7jGme3TLwi4rA6K4XC8` (0011989). The live game pages and clock script matched the tested source.
- The website build, 393 website tests, 33 hub tests, six Chromium and WebKit scenarios, and all 99 Bikes asset checks passed. The Windows 1.2.381 recovery manifest was unchanged.
- In Chrome, changes in either parent interface reached the other open tabs. The game ended at zero, reopening it was blocked, and the PE screen remained available. Parent sign-out cleared an open Guard settings dialog and returned the dashboard to sign-in. The browser change notices carry no identity or balance. The server determines access and remaining time.

## Family activity selection · December 27, 2026 UTC

The [website and parent dashboard](https://github.com/vexonastudios/bodeebooks/commit/ed4b3fb2a87adf279e76069bd0777d69d6e78635) shipped from `codex/family-web-release-20261227`.
Production deployment `dpl_6SQmRgDf1146eFYCam4ACH3cXD2J` replaced
`dpl_GcB6FHF8QiqF16bLaDjvwsH5nBQ3` (01ff776). For a rollback covering both
changes, the preceding Google sign-in release is recorded below.
The 1,207-file Git archive had SHA-256
`0ae2c35fee13aa2b3ea9291ed70875c2b8a43fb1f616afc5eea435b00bc7c327`.

The [family account](https://www.bodeebooks.com/family/?from=books)
opens from the header. Parents can select an activity before signing out.
A game link selects that game by default. Keep family and game profiles on
`www.bodeebooks.com` so the browser sends its player cookie to the family API.
The `BODEE_FAMILY_ACCOUNTS_ENABLED` flag must be enabled at build time and runtime.

The production build, 392 website tests and the 98-asset Bikes check passed.
Six Chromium and WebKit scenarios used simulated sign-in. Live checks covered
the homepage, each return destination, redirects from Guard, signed-out API
restrictions, the standalone Guard page and the dashboard release ID.
The Windows 1.2.381 recovery manifest matched the prior hash.

## Shared family accounts and Google sign-in · December 27, 2026 UTC

The initial Google sign-in deployment used [ef017e6](https://github.com/vexonastudios/bodeebooks/commit/ef017e6b31318373fb249a3f9e45f8fd4b6f7ac1) on `codex/family-web-release-20261227`. Deployment `dpl_HRXvWUkbV2PjvjLopPVEoj5YG26k` replaced `dpl_GLmwKFo8y49qBjDQkAC13eNfG2LE` (30a8ba6). The release incorporates 76796d7, the 1.2.381 game update dashboard. Check the live release before deploying again. The website and Guard both reported the same deployment. The recovery manifest SHA-256 stayed `7737c827df573c25158fbe0075d88356901786b3b7b666d4bac20c7905acad7f`.

Public accounts use the production BodeeGuard Clerk instance and the BodeeBooks Google web client. Its redirect URI is `https://clerk.bodeebooks.com/v1/oauth_callback`. Keep account selection enabled for shared devices. The [privacy policy](https://www.bodeebooks.com/privacy/) is linked on the homepage and sign-in surfaces. Google shows the domain while custom branding remains unverified.

The production build, 391 tests, six simulated browser scenarios and all 98 Bikes assets passed. A real Google account reached the parent controls from Game Hub, BodeeFit, Math Coach, BodeeGuard, Paintball, Bikes and Tank Battle. The three games returned to their own profile routes. Signing out restored the parent sign-in prompt while the prior player remained available. No child was added and no game time or paid tutoring was used.

## Windows game updates · December 27, 2026 UTC

The [dashboard release](https://github.com/vexonastudios/bodeebooks/commit/76796d73593b0c1005a906ab34483b857fcea80e) added per-computer game progress to Child app updates. Deployment `dpl_26o2HfzoLv7xJ8TwyiATWx6SW1jb` replaced `dpl_Baeqb5rcTQV2H7nqJ3aTZXYp6pNB`. All 378 website tests passed on the deployed source. The Bodee Bikes release check verified the managed launch and 98 assets. The live workspace loader, update panel, push client and report styles matched the source bytes. The workspace required sign-in. The parent download and recovery channel served Family Beta 1.2.381. Stable stayed at 1.2.372.

## Remote Close · December 27, 2026 UTC

The [dashboard release](https://github.com/vexonastudios/bodeebooks/commit/fe5b524041c94ffd2235758a9b75337078c6ebf6) uses the Tank Battle 1.10.0 site at `d71d565f`. Deployment `dpl_Baeqb5rcTQV2H7nqJ3aTZXYp6pNB` served the new connection refresh, monitoring and workspace scripts. Each matched the reviewed Git source. The dashboard bridge required sign-in. All 384 website tests passed. Layout checks covered 320, 390 and 1200 pixels. The build retained all 98 Bodee Bikes assets.

## Ask BodeeGuard · December 26, 2026

At 19:59 UTC, the parent dashboard served [00a7997](https://github.com/vexonastudios/bodeebooks/commit/00a799780db7f3620868307472efc4f76aa71941)
from the production deployment `dpl_3pjpH3Stmtj5sjUuJ6V3L3maXPdP`. The release was built on
[385f4b9](https://github.com/vexonastudios/bodeebooks/commit/385f4b98f3250b5c55d19b2feac79b5a26736924)
to retain the latest Bodee Bikes changes. Previous deployment for rollback
was `dpl_5GFyqADjtQPjUyhN8abLpJDaPKBo`.

The update cancels stale guide focus and requests fresh workspace and assistant
JavaScript. The website suite passed all 382 tests on the release source.
The build checked all 96 Bodee Bikes assets. Six live files matched the
verified archive and the dashboard bridge required sign-in. Mobile and
desktop simulations used test profiles and the served assets.

## December 26, 2026 reconciliation

The production website at review time was [6dec132](https://github.com/vexonastudios/bodeebooks/commit/6dec1324b7d38fdeaaaa971f82b64d18ce8569fd).
It includes the parent assistant, the current chore dashboard and the Wild
Cup game. The merge retained the previous main license and five audiobook
entries. The prior main tip is preserved as a merge parent and under
`archive/main-before-20261226`. The older release line is historical.

Check a candidate with `npm ci`, `node --test "tests/*.test.mjs" "tests/*.test.cjs"`
and `npm run build`. The build checks the managed Bodee Bikes bundle.
For cross-project changes also run
`node scripts/check-bodee-bikes.cjs --source <game-checkout> --windows <child-checkout>`.
Confirm the production commit and the Git deployment settings before and after a source push.

## Historical record from October 28, 2026

### Published release follow-up

Parent release 1.2.332 is live from 194e37e7c0c1e9fb414d6513a421fa8be4310875. The release branch and GitHub main are fast-forwarded together with the receipt. See [deployment and verification](guard-release-1.2.332.md). The cleanup snapshot below records the earlier baseline.

The production website code baseline is `868f95284afb05e21b11464809ebfea850b11c5e`
from `codex/release-310`, including the current BodeeGuard header/back link,
wording, parent dashboard, account and download flows. The cleanup intentionally
preserves that application tree.

The previous GitHub default `main` was an unrelated five-commit April 11–12
starter, ending at `26e909bf0991ef705b15078f72a9de4fd88744c3`. It has a separate
`src/app` layout with 28 files; production uses the root `app/` layout and 970
tracked files. Mixing those application/configuration trees is not the cleanup.
Its entire history and file contents remain available under the annotated tag
`archive/main-before-cleanup-20261028` and as the second ancestry of the
reconciliation merge. No history was rewritten or force-pushed.

The history reconciliation keeps the production application tree and joins both
lineages. `main` and `codex/release-310` advance together. Cleanup changes are
limited to source/deployment documentation and the Git trigger policy in
`vercel.json`; application files, assets, dependencies, routing configuration and
the existing redirects remain the production baseline.

### Publishing

Vercel is linked to GitHub `main`, but production is currently published through
the explicit CLI candidate/check/promote workflow. Git-based automatic deployments
are disabled only for `main` and `codex/release-310` so source backup and branch
maintenance cannot publish a website unexpectedly. Other branch settings remain
unchanged. Explicit CLI deployments remain available:

- [Vercel Git deployment configuration](https://vercel.com/docs/project-configuration/git-configuration)
- [Vercel explicit CLI deployment](https://vercel.com/docs/cli/deploy)

Do not infer what is live from a pushed branch. Check the current Vercel production
deployment and the release receipt. The production deployment at cleanup start
was `dpl_EkdwdLH3oAUTwRE6kSRYCWxu5rdr`; branch reconciliation is not permission to
replace it, start a customer trial or publish a Windows installer.

### Local checkouts

The website remains separate from `vexonastudios/bodee-guard`. That repository
owns the Windows child and commercial API. Do not overwrite the newer website
shell with an indiscriminate parent-dashboard export.

Existing dirty or detached worktrees and their ignored files remain intact.
Local Git bundles and working/untracked snapshots were verified before cleanup.
Only unoccupied local branches whose exact heads were already backed up remotely
and were ancestors of the integrated source are eligible for removal. Remote
feature branches, unique work, Mac work, records and old checkouts are preserved.
