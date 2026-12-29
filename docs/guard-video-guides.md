# Parent video guides

Parents open **Ask BodeeGuard → Video guides** or select **Show me how** on a matching question. The answer and the video transcript come from the reviewed steps. Direct change requests still use the normal review and confirmation flow. Playback uses a silent, captioned phone recording. The dashboard only loads a clip after a parent selects it and checks its digest before playback.

The library search checks titles, categories and written steps on the device. Computer setup has three linked demos. Start with the Windows download code, then approve the computer with its separate pairing code, then assign the student. Topics cover school schedules, chores, rewards, messages, videos, music, audiobooks and Family Games. Selecting a media or game topic also shows its extra time and quick unlock examples.

## Refresh the library

The production dashboard build calls `catalog.check()` before bundling. It fails on missing, changed, stale or unlisted MP4s, or a changed transcript. Checking works without Electron, cloud credentials or FFmpeg. Run `npm run guides:check` to see affected IDs.

1. On a development computer with FFmpeg (including libx264) and an installed BodeeGuard development checkout, set `BODEEGUARD_ROOT` to that checkout's absolute path.
2. Run `npm run guides:record` to regenerate missing or outdated clips. To redo a specific recording, use `npm run guides:record -- message-group`. The recorder loads the website dashboard in an isolated local Electron session, uses synthetic profiles and rejects external browser requests. It checks the hit targets, save response, recipients and visible result. Never point it at a parent session or paste a support conversation into a recipe.
3. Review the MP4 and the JPG showing each step in `.tmp/guard-guides/`. Check captions, taps, visible success, audience and absence of private data. Fix the recipe or fixture if needed and record again.
4. Run `npm run guides:approve -- message-group` with the exact IDs you reviewed. This checks the local recording receipts and copies reviewed MP4s into `public/guard-guides/`. Commit those files and the generated `public/guard-admin/cloud-guide-catalog.js` with the dashboard changes. Keep the temporary recording directory local.
5. Run `npm run guides:check` and `node --test tests/guard-video-guides.test.mjs`. Run `npm run guides:preview` to create an offline copy in `.tmp/guard-guides/library.html`. The preview contains all MP4s and needs no account.
6. From the BodeeGuard checkout run `node scripts/run-electron-fixture.js <website>/tests/guard-assistant-review.electron.cjs --cloud=<BodeeGuard>` and `node scripts/run-electron-fixture.js <website>/tests/guard-guides-preview.electron.cjs`. Use absolute checkout paths. The support inbox is simulated in tests.

The fingerprint covers the recipe, demo and recording layout, shared dashboard controls and styles, relevant template sections and the additional files in `watched()`. Keep that list current if a control moves into another module. If a change is confined to a service, an external dependency or a browser, run the affected IDs explicitly. Review stays manual and no check sends anything to a family.

## Media and Family Games

Use `media-recipes.cjs` and `media-demo.cjs` for these examples. `media-frame.cjs` prepares the dashboard's lazy media forms and hosted game cards. Recordings use sample titles, pictures, agreement text and local responses. Never open a real video, start a game or accept actual terms while recording. Check the final playlist or assignment, approval status or saved settings. The recorder fails on an unexpected change to recipients, hours or limits.

Set `BODEEGUARD_ROOT` when running the guide tests to check the sample phone prompts with the local assistant as well. The review checks never send questions to a remote assistant.

## Deciding what to record

Open **BodeeGuard staff → Video guide ideas** (`/admin/?tab=video-guides`). Choose 7, 30 or 90 days, including today in UTC. The default is 30 days. Specific ideas are ranked by counts, then most recent day. Expand broader topics to investigate less specific questions. When the current matcher can answer an example with a clip, check that match instead of recording a duplicate.

One count means that a signed-in parent asked for help on that topic without a video match that day. Two parents can count twice, as can one parent on two different days. The titles are fixed examples, never verbatim questions. Unclassified questions share one bucket. Use Parent reports for voluntary descriptions. Counts start at deployment. No chat history is imported.

The dashboard bridge uses the same `matchingGuide` as the parent drawer after a successful guide or AI reply. It skips matches, actions, confirmations, clarifications, notices, browser opt-outs, Do Not Track and Global Privacy Control. Only the current question and the first product topic are considered for classification. Never accept a client-supplied tracking topic. Maintain the approved labels and tests in `shared/guard-guide-topics.js` when adding help topics.

### Setup and verification

- Apply `migrations/20261229_video_guide_demand.sql` to the website stats database before deploying. Verify the existing server-side `DATABASE_URL` and `BODEE_FAMILY_LINK_SECRET` settings. No child binary or commercial API change is needed.
- The background write uses a temporary keyed marker scoped to one UTC day, parent and topic. Only day and marker are stored in `guide_seen`. The next write clears prior days’ markers and totals outside the 90-day window. `guide_demand` contains only day, topic key and count. Only the staff bridge can retrieve aggregate counts. Failures are best effort and never change assistant replies.
- Run `node --test tests/guard-guide-demand.test.mjs tests/guard-video-guides.test.mjs` with `PGLITE_PATH` pointing to a local PGlite module to include the disposable PostgreSQL test. Run the `guard-guide-demand.electron.cjs` staff fixture and the assistant fixture using the BodeeGuard Electron test runner. Both use simulated accounts.
- Rolling back the website stops new counts. Keep the two private tables for a forward rollout. If retiring tracking instead, clear the remaining short-lived markers and expire aggregate rows separately.

## Requests and new guides

**Request a video guide** submits to the existing authenticated support inbox. Look for **Video guide request** in the parent dashboard category. Only the text the parent chooses to send is included with the request ID and routing metadata. Retry of an unchanged draft uses the same ID. No assistant transcript, student selection, audio or setup snapshot is attached.

For a new topic, add a short scenario in `scripts/guard-guides/recipes.cjs`, a synthetic result and assertions in `demo.cjs`, and the relevant file dependencies in `catalog.cjs`. For computer setup, schedules, chores and rewards, use `parent-recipes.cjs` and `parent-demo.cjs` in the same directory. The recorder renders the account and activation controls through `portal.cjs` using demonstration codes and local responses. It never runs the installer or approves a real device. Use `look` for a setting that is already correct and `set` to simulate a selection in a native date, time or selection field. Verify the submitted values, including the recipients and any side effects. Add question examples and exclusions to `cloud-video-guides.js` and its tests. Run the refresh steps. After the normal reviewed release, support can reply to the original parent with the guide's title and location. The system does not execute arbitrary requests or automatically send replies.
