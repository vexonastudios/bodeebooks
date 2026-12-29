# Parent dashboard startup

The dashboard uses the existing signed-in page and same-origin workspace frame.
The frame checks household access with `GET /v1/account/dashboard/session` and
requires `ready: true`. The authenticated bridge reads the family overview once.
A signed-in parent can open the frame as soon as the page is visible. A rejected
session can still request a fresh token through the existing trusted frame
message. Family responses stay private and uncached.

## Assets and navigation

- `npm run build` builds the parent scripts and styles through `next.config.ts`.
  The production workspace references content-hashed files in
  `public/guard-admin`. Generated files stay out of Git. Development uses
  individual source files for debugging.
- Keep stylesheet order and the mobile media query in
  `app/guard/dashboard/workspace/styles.json`. Standalone controls can request
  their own CSS through `ensureDashboardStyle`.
- `cloud-dashboard-features.js` lists sections that can start on demand.
  Register their entry files in `scripts/build-guard-dashboard.cjs` too.
  The workspace test checks that these lists match. Keep PDF workers next
  to their current paths and shared global scripts outside CommonJS wrappers.
- The navigation shell stays present. The workspace keeps static forms in
  templates until opened. The five media pages mount together because they
  share controls. After first use, forms stay mounted to preserve drafts.
- Back and tab selection take effect immediately. An old download cannot
  reopen the section or take focus. A failed import offers a fresh request
  without reloading other pages or retrying a save.

## Local verification

Compared the website at `93ae5e7` with `3cf9de7` using eight fictional children
and a 390 × 844 viewport. The request counts cover dashboard scripts and styles
requested before the first family overview. The measurements exclude the
surrounding website and external services.

| Measurement | Before | After |
| --- | ---: | ---: |
| Full family overview reads on opening | 2 | 1 |
| Dashboard script and stylesheet requests | 219 | 10 |
| Repeated asset paths | 13 | 0 |
| Elements inside inactive tabs after loading | 4,645 | 2,463 |

Run `npm ci`, `npm run build` and `node --test tests/*.test.mjs` in the website
checkout. The local build passed the Bodee Bikes check and all 425 website
tests passed. The startup fixture compiles the production assets, uses a
temporary browser profile and blocks external traffic. From the BodeeGuard
development checkout, run the following with the path to this website checkout.

```powershell
node scripts/run-electron-fixture.js "<website>/tests/guard-dashboard-startup.electron.cjs"
```

The fixture covers a delayed Family Games download, switching sections,
reopening a form with an unsaved link, school tools, desktop resizing and
retrying a failed download. Separate Chromium and WebKit checks exercised
the initial mobile layout, history navigation, valid and expired sessions,
denied access and an unavailable service. These are local simulations.
