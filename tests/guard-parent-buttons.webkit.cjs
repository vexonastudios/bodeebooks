/* eslint-disable @typescript-eslint/no-require-imports -- Standalone browser fixture. */
// Run with Playwright Core and its WebKit installed: node --test tests/guard-parent-buttons.webkit.cjs
// PLAYWRIGHT_CORE_PATH may point to a separate browser-test installation.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { webkit, devices } = require(process.env.PLAYWRIGHT_CORE_PATH || 'playwright-core');

test('WebKit taps identify the dashboard frame as the sender of install and alert requests', async t => {
  const browser = await webkit.launch();
  t.after(() => browser.close());
  const page = await browser.newPage(devices['iPhone 13']);
  page.setDefaultTimeout(5000);
  const shell = `<meta name="viewport" content="width=device-width">
    <iframe style="width:100%;height:600px" sandbox="allow-same-origin allow-scripts" src="/frame"></iframe>
    <script>
      window.received = [];
      const frame = document.querySelector('iframe');
      window.addEventListener('message', event => {
        if (event.origin !== location.origin) return;
        const fromDashboard = event.source === frame.contentWindow;
        if (event.data.type === 'bodeeguard-pwa-state-request' && fromDashboard) {
          frame.contentWindow.postMessage({type:'bodeeguard-pwa-display', standalone:false}, location.origin);
        }
        if (['bodeeguard-install','bodeeguard-phone-notifications'].includes(event.data.type)) {
          window.received.push([event.data.type, fromDashboard]);
        }
      });
    </script>`;
  const frame = `<style>button {min-height:44px} .sidebar, .tab-content:not(#tab-mobile-more) {display:none}</style>
    <div id="admin-dashboard">
      <aside class="sidebar"><nav class="sidebar-nav"></nav></aside>
      <div id="tab-messages"><h1>Messages</h1></div>
      <main class="main-content"><div id="tab-overview"><div id="overview-grid"></div></div></main>
    </div>
    <script type="module">
      import { setupCloudMobile } from '/cloud-mobile.js';
      import { setupNotificationNavigation } from '/cloud-notification-navigation.js';
      setupCloudMobile({navigate(){}, refresh(){}});
      setupNotificationNavigation({messaging:{}, getStudents:()=>[], navigate(){}});
    </script>`;
  await page.route('**/*', route => {
    const { pathname } = new URL(route.request().url());
    if (pathname === '/' || pathname === '/frame') {
      return route.fulfill({ contentType: 'text/html', body: pathname === '/' ? shell : frame });
    }
    if (/^\/[a-z-]+\.js$/.test(pathname)) {
      return route.fulfill({ path: path.join(__dirname, '../public/guard-admin', pathname) });
    }
    return route.abort();
  });
  await page.goto('https://dashboard.test/');
  const dashboard = page.frameLocator('iframe');
  // A programmatic .click() supplies its own JS caller and masks the WebKit bug.
  await dashboard.getByRole('button', { name: 'Add to Home Screen' }).tap();
  await dashboard.getByRole('button', { name: 'Message notifications' }).tap();
  await page.waitForFunction(() => window.received.length >= 2);
  assert.deepEqual(await page.evaluate(() => window.received), [
    ['bodeeguard-install', true], ['bodeeguard-phone-notifications', true]
  ]);
});
