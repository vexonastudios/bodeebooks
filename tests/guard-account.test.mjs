import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import Module, { createRequire } from 'node:module';
import test from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import ts from 'typescript';
import { cloudReleaseModule, cloudReleaseFixture, legacyReleaseFixture } from './guard-release-fixtures.mjs';

// Render the real account component with isolated test identities and API data.
// No authentication bypass or fixture endpoint is added to the running website.
const filename = path.resolve('app/guard/account/page.tsx');
const localRequire = createRequire(filename);
const compiled = ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true },
}).outputText;

async function render(account, options = {}) {
  const previousFetch = globalThis.fetch;
  const previousApi = process.env.BODEEGUARD_COMMERCIAL_API_URL;
  process.env.BODEEGUARD_COMMERCIAL_API_URL = 'https://fixture.invalid/api';
  globalThis.fetch = async () => {
    options.onFetch?.();
    return { ok: Boolean(account), json: async () => account };
  };
  const component = new Module(filename);
  component.filename = filename;
  component.require = name => {
    if (name === './load-account') return localRequire('./load-account.ts');
    if (name === '../../family/ParentPin') return { __esModule: true, default: () => null };
    if (name === '@clerk/nextjs/server') return {
      auth: { protect: async () => ({ getToken: async () => 'fixture-session' }) },
      currentUser: options.currentUser || (async () => ({ fullName: 'Jamie Test', publicMetadata: {}, unsafeMetadata: {}, externalAccounts: [], primaryEmailAddress: { emailAddress: 'parent@example.com' } })),
    };
    if (name === 'next/headers') return { cookies: async () => ({get: () => undefined}) };
    if (name === 'next/navigation') return {useRouter: () => ({refresh(){}})};
    if (name === '../AccountRetry' || name === '@/components/GuardSignOut') return {__esModule:true,default:() => React.createElement('button',null,name.includes('Retry')?'Try again':'Sign out')};
    if (['./ChildSetup','./InstallerShareLink','./PlanControls','../InstallerDownload','../WindowsInstallerNotice'].includes(name)) {
      const childPath=path.resolve(path.dirname(filename),name+'.tsx'), child=new Module(childPath);
      child.require=component.require;
      child._compile(ts.transpileModule(fs.readFileSync(childPath,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX,esModuleInterop:true}}).outputText,childPath);
      return child.exports;
    }
    if (name === './InstallerReleaseRefresh') return { __esModule: true,
      default: ({ children, ...props }) => { options.onReleaseWatch?.(props); return children; },
      AccountInstallerTime: () => React.createElement('time',null,'Published locally') };
    if (name === '../actions') return new Proxy({}, { get: () => async () => {} });
    if (name.endsWith('/guard-cloud-release')) return cloudReleaseModule;
    if (name.endsWith('/guard-customer-candidate')) return {canDownloadCandidate:()=>false};
    if (name === '../SubmitButton') return { __esModule: true, default: props => React.createElement('button', { className: props.className, type: 'submit' }, props.children) };
    if (name.endsWith('.module.css')) return { __esModule: true, default: new Proxy({}, { get: (_, key) => key }) };
    if (name === 'next/link') return { __esModule: true, default: props => React.createElement('a', props, props.children) };
    return localRequire(name);
  };
  try {
    component._compile(compiled, filename);
    return renderToStaticMarkup(await component.exports.default({ searchParams: Promise.resolve(options.params || {}) }));
  } finally {
    globalThis.fetch = previousFetch;
    if (previousApi === undefined) delete process.env.BODEEGUARD_COMMERCIAL_API_URL;
    else process.env.BODEEGUARD_COMMERCIAL_API_URL = previousApi;
  }
}

function fixture(overrides = {}) {
  return { billingMode: 'stripe', entitlementStatus: 'inactive', releaseChannel: 'stable', release: null,
    trialEndsAt: null, graceEndsAt: null, currentPeriodEndsAt: null, cancelAtPeriodEnd: false, hasBillingAccount: false,
    trialEligible: true, devices: [], billing: { available: true, invoices: [], plan: null, paymentMethod: null, subscription: null },
    enrollment: { customerLaunchOpen: false, canStartTrial: false, canSubscribe: false, reason: 'Family enrollment has not opened yet.' },
    ...overrides };
}

const connectReady = { parentPasswordSet: true, hasChildren: true, atComputerStep: true };

test('account outage is explicit, not an empty household or not-subscribed claim', async () => {
  const html = await render(null);
  assert.match(html, /family account is temporarily unavailable/);
  assert.doesNotMatch(html, /No child computers connected yet|Not subscribed/);
});

test('account loading starts while the greeting profile is still pending', async () => {
  const profile = Promise.withResolvers();
  let accountStarted = false;
  const pending = render(fixture(), {
    currentUser: () => profile.promise,
    onFetch: () => { accountStarted = true; },
  });
  try {
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(accountStarted, true, 'account does not wait for the display-name request');
  } finally { profile.resolve(null); }
  assert.match(await pending, /Parent account/);
});

test('a profile lookup failure still renders the authenticated account and setup', async () => {
  const html = await render(fixture({ entitlementStatus: 'trial', release: cloudReleaseFixture() }), {
    currentUser: async () => { throw new Error('profile temporarily unavailable'); },
  });
  assert.match(html, /Welcome, Parent/);
  assert.match(html, /Start family setup/);
  assert.doesNotMatch(html, /family account is temporarily unavailable/);
});

test('closed enrollment does not offer a ticking trial or an unusable download', async () => {
  const html = await render(fixture());
  assert.match(html, /Welcome, Jamie Test/);
  assert.match(html, /Family enrollment has not opened yet/);
  assert.doesNotMatch(html, /Start 30-day trial|Download child app for Windows|Invite a family to Beta/);
});

test('the loading screen never offers dashboard access before the plan is known', () => {
  const loading = fs.readFileSync(path.resolve('app/guard/account/loading.tsx'), 'utf8');
  assert.doesNotMatch(loading, /\/dashboard\//);
  assert.match(loading, /www\.bodeebooks\.com\/family\//);
});

test('public customer setup offers a deliberate trial, then a cloud download without private Beta instructions', async () => {
  const ready = await render(fixture({ release: cloudReleaseFixture(),
    enrollment: { customerLaunchOpen: true, canStartTrial: true, canSubscribe: true } }));
  assert.match(ready, /Start 30-day trial/);
  assert.match(ready, /Your parent account is ready/);
  assert.equal((ready.match(/<button[^>]*>Start 30-day trial/g) || []).length, 1);
  assert.doesNotMatch(ready, /Open family dashboard|Back to dashboard/);
  assert.match(ready, /Manage game limits/);
  assert.match(ready, /Adding players and setting game limits are free in Family/);
  assert.doesNotMatch(ready, /trial to add your children|Then you can add children/);
  assert.match(ready, /href="#start-trial"/);
  assert.doesNotMatch(ready, /Windows installer notice|Payment history|class="billingMetric"|id="account-billing"[^>]* open/);
  assert.doesNotMatch(ready, /Download child app for Windows|PRIVATE.VALIDATION/);
  const active = await render(fixture({ familySetup:connectReady, entitlementStatus: 'trial', trialEndsAt: '2030-10-01T00:00:00Z', release: cloudReleaseFixture(),
    trialEligible: false, enrollment: { customerLaunchOpen: true, canStartTrial: false, canSubscribe: false } }));
  assert.match(active, /href="\/guard\/download\/windows"/);
  assert.match(active, /No automatic charge/);
  assert.match(active, /Windows protected your PC.*More info.*Run anyway/);
  assert.match(active, /does not yet have a verified Windows publisher/);
  assert.match(active, /Other Windows apps and the Ctrl\+Alt\+Delete screen can still be available/);
  assert.doesNotMatch(active, /Start 30-day trial|PRIVATE.VALIDATION|Invite a family to Beta/);
});

test('trial access has no cancellation, resume, or Stripe card-collection buttons', async () => {
  const html = await render(fixture({ entitlementStatus: 'trial', trialEndsAt: '2030-10-01T00:00:00Z',
    hasBillingAccount: true, cancelAtPeriodEnd: true, trialEligible: false }));
  assert.match(html, /No automatic charge/);
  assert.doesNotMatch(html, /Manage billing|Secure billing portal|View all in Stripe|Keep my subscription|Cancel at the end/);
});

test('paid families can review extra computers even without the unrelated AI price', async () => {
  const paid = { entitlementStatus:'active', hasBillingAccount:true, trialEligible:false,
    deviceLimits:{ child:10 }, familyPlan:{ canChange:true, canBoost:false },
    aiAllowance:{ includedCredits:300, remainingPercent:80, boostAllowances:0, resetsAt:'2030-01-01' } };
  const html = await render(fixture(paid));
  assert.match(html, /Add computers for \$2\.99\/month each/);
  assert.match(html, /beyond the first 10 costs \$2\.99 per month/);
  assert.match(html, /helps cover the servers that keep BodeeGuard running/);
  assert.match(html, /Parent phones and browsers don’t count toward the limit/);
  assert.match(html, /Add or change computers/);
  assert.match(html, /Add one computer/);
  assert.match(html, /\$19\.99\/month before tax/);
  assert.match(html, /Review change/);
  assert.match(html, /Family AI allowance/);
  assert.doesNotMatch(html, /Add 300 AI credits|Confirm plan change/);
  for (const change of [{billingMode:'complimentary'}, {entitlementStatus:'trial'}, {cancelAtPeriodEnd:true},
    {familyPlan:{canChange:false,canBoost:false}}]) {
    const restricted = await render(fixture({...paid, ...change, devices:[
      {deviceRole:'child',computerName:'Test PC',id:'test',lastSeenAt:'2026-12-30T10:00:00Z',platform:'win32'}
    ]}));
    assert.doesNotMatch(restricted, /Add one computer|Review change|Add 300 AI credits/);
  }
});

test('paid subscription has renewal cancellation and does not claim trial enrollment', async () => {
  const html = await render(fixture({ entitlementStatus: 'active', hasBillingAccount: true, trialEligible: false,
    currentPeriodEndsAt: '2030-10-01T00:00:00Z' }));
  assert.match(html, /Your family subscription is active/);
  assert.match(html, /Cancel at the end of my billing period/);
  assert.doesNotMatch(html, /This family has already used its free trial|Start 30-day trial/);
});

test('ended subscription does not pretend it can be resumed before a past date', async () => {
  const html = await render(fixture({ hasBillingAccount: true, trialEligible: false, cancelAtPeriodEnd: true,
    currentPeriodEndsAt: '2025-10-01T00:00:00Z' }));
  assert.match(html, /Previous access ended/);
  assert.doesNotMatch(html, /Keep my subscription/);
});

test('external Beta requires deliberate consent; owner invite controls are restricted', async () => {
  const html = await render(fixture({ enrollment: { betaInvited: true, canChooseBeta: true, canStartTrial: false } }));
  assert.match(html, /name="betaConsent"/);
  assert.doesNotMatch(html, /Invite a family to Beta/);
  const owner = await render(fixture({ billingMode: 'complimentary', entitlementStatus: 'active', releaseChannel: 'beta', releaseOperator: true }));
  assert.match(owner, /Invite a family to Beta/);
  assert.match(owner, /Save Beta invitation/);
  assert.doesNotMatch(owner, /Cancel at the end of my billing period/);
});

test('release notes expand inside the account page instead of linking parents to GitHub', async () => {
  const html = await render(fixture({
    release: {
      ...cloudReleaseFixture('stable', '1.2.300'),
      notes: {
        title: 'Math help, safer assessments, and dependable time limits',
        sections: [{
          heading: 'For parents',
          headline: 'A complete Math Coach and stronger family controls',
          summary: 'This update adds parent-approved math tutoring.',
          highlights: ['Completed school quizzes now have a safer way back.']
        }]
      }
    }
  }));
  assert.match(html, /<details[^>]*><summary>What changed in 1\.2\.300<\/summary>/);
  assert.match(html, /Math help, safer assessments, and dependable time limits/);
  assert.match(html, /For parents/);
  assert.match(html, /Completed school quizzes now have a safer way back/);
  assert.doesNotMatch(html, /github\.com/);
});

test('all account states describe cloud setup without parent installation or network discovery', async () => {
  for (const overrides of [{}, { billingMode: 'complimentary', entitlementStatus: 'active' },
    { entitlementStatus: 'trial' }, { entitlementStatus: 'active' }, { entitlementStatus: 'grace' }]) {
    const html = await render(fixture(overrides));
    assert.match(html, /nothing for parents to install/);
    if (!overrides.entitlementStatus) {
      assert.doesNotMatch(html, /href="\/guard\/dashboard/);
      assert.match(html, /family\/#children/);
    } else assert.match(html, /href="\/guard\/dashboard\/(?:\?setup=1)?"/);
    assert.doesNotMatch(html, /Install the parent computer|Pair the parent computer|\bLAN\b|home network|Auto-Scan|3737|parent\/admin computers|First computer/);
  }
});

test('an old installer neither enables cloud downloads nor appears as a cloud update', async () => {
  const html = await render(fixture({ familySetup:connectReady, billingMode: 'complimentary', entitlementStatus: 'active', release: legacyReleaseFixture }));
  assert.match(html, /Cloud installer not released yet/);
  assert.match(html, /href="\/guard\/activate\/?"/);
  assert.doesNotMatch(html, /href="\/guard\/download\/windows"|What changed in 1\.2\.157|Version 1\.2\.157/);
});

test('legacy release eligibility cannot start a trial from the cloud page', async () => {
  const html = await render(fixture({ release: legacyReleaseFixture,
    enrollment: { customerLaunchOpen: true, canStartTrial: true, canSubscribe: true } }));
  assert.doesNotMatch(html, /Start 30-day trial|Subscribe for \$19\.99\/month/);
});

test('the verified account catalog must select a cloud artifact before enabling download', async () => {
  const html = await render(fixture({ familySetup:connectReady, entitlementStatus: 'trial', release: cloudReleaseFixture() }));
  assert.match(html, /href="\/guard\/download\/windows"/);
  assert.match(html, /Download child app for Windows/);
  assert.match(html, /Assign this computer to the child’s existing profile/);
  assert.doesNotMatch(html, /Cloud installer not released yet/);
});

test('browser sessions and old parent installations are not child-device slots', async () => {
  const device = { platform: 'win32', appVersion: '1.2.300', lastSeenAt: '2030-01-01T10:00:00Z', revokedAt: null };
  const html = await render(fixture({ entitlementStatus: 'active', devices: [
    { ...device, id: 'old-parent', deviceRole: 'parent', computerName: 'Old parent' },
    { ...device, id: 'old-default', computerName: 'Old default-role installation' },
    { ...device, id: 'child-1', deviceRole: 'child', computerName: 'Learning laptop' },
    { ...device, id: 'revoked-child', deviceRole: 'child', computerName: 'Removed laptop', revokedAt: '2030-01-01T10:00:00Z' },
  ] }));
  assert.match(html, /1 of 10 computers connected/);
  assert.match(html, /Learning laptop/);
  assert.equal((html.match(/class="computerRow"/g) || []).length, 1);
  assert.doesNotMatch(html, /Old parent|Old default-role installation|Removed laptop|Parent \/ admin/);
});

test('paid scheduled cancellation still offers resumption after cloud-only onboarding', async () => {
  const html = await render(fixture({ entitlementStatus: 'active', hasBillingAccount: true, trialEligible: false,
    cancelAtPeriodEnd: true, currentPeriodEndsAt: '2030-10-01T00:00:00Z' }));
  assert.match(html, /Keep my subscription/);
  assert.match(html, /Payment history/);
  assert.doesNotMatch(html, /Cancel at the end of my billing period/);
});


test('early access displays the API launch offer while active access uses its confirmed end', async () => {
  const offer={minimumDays:30,endsAt:'2027-01-01T06:00:00.000Z',extendedForLaunch:true,paidLaunchAt:'2027-01-01T06:00:00.000Z',timeZone:'America/Chicago'};
  const ready=await render(fixture({trialOffer:offer,release:cloudReleaseFixture(),enrollment:{customerLaunchOpen:true,canStartTrial:true,canSubscribe:true}}));
  assert.match(ready,/<button[^>]*>Start extended free trial </);assert.match(ready,/Free through <time[^>]*>January 1, 2027/);
  assert.doesNotMatch(ready,/Start 30-day trial/);
  const active=await render(fixture({trialOffer:offer,entitlementStatus:'trial',trialEndsAt:'2027-01-19T12:00:00.000Z',trialEligible:false,release:cloudReleaseFixture()}));
  assert.match(active,/January 19, 2027/);assert.match(active,/No automatic charge/);assert.doesNotMatch(active,/Start extended free trial|Trial ends January 1, 2027/);
});

test('postlaunch and invalid offers retain the standard thirty-day enrollment wording', async () => {
  for(const offer of [{extendedForLaunch:false,endsAt:'2027-02-01T12:00:00Z'},{extendedForLaunch:true,endsAt:'invalid'}]) {
    const html=await render(fixture({trialOffer:offer,release:cloudReleaseFixture(),enrollment:{customerLaunchOpen:true,canStartTrial:true,canSubscribe:true}}));
    assert.match(html,/Start 30-day trial/);assert.doesNotMatch(html,/Start extended free trial/);
  }
});


test('billing failure keeps a free retry and directs setup to activation instead of blocked child setup', async () => {
  const html = await render(fixture({ release: cloudReleaseFixture(), hasBillingAccount:true, trialEligible:null,
    billing:{available:false,invoices:[],plan:null,paymentMethod:null,subscription:null},
    enrollment:{customerLaunchOpen:true,canStartTrial:false,canRetryTrial:true,canSubscribe:true} }));
  assert.match(html, /<button[^>]*>Retry free trial </);
  assert.match(html, /href="#start-trial"/);
  assert.match(html, /Family access is not active yet/);
  assert.doesNotMatch(html, /Subscribe for \$19.99|Setup will be available here when family enrollment opens|access and family computers are unaffected/);
});

test('first trial visit prioritizes family setup; billing details return in the final 15 days or for an invoice', async () => {
  const trial = { entitlementStatus:'trial', trialEligible:false, hasBillingAccount:true, release:cloudReleaseFixture() };
  const endIn = days => new Date(Date.now() + days * 86400000).toISOString();
  const zero = { number:'TRIAL', status:'paid', amountPaid:0, amountDue:0, currency:'usd', createdAt:null };
  const html = await render(fixture({ ...trial, trialEndsAt:endIn(35), billing:{available:true,invoices:[zero]} }), {params:{trial:'started'}});
  assert.match(html,/Your free trial has started/);
  assert.ok(html.includes('id="family-setup-heading"') && html.indexOf('id="family-setup-heading"') < html.indexOf('id="account-billing"'));
  assert.doesNotMatch(html,/id="account-billing"[^>]* open|Payment history|class="billingMetric"|Not collected|Start extended free trial/);
  const later = await render(fixture({ ...trial, trialEndsAt:endIn(15) }));
  assert.match(later,/class="billingMetric"/);
  assert.doesNotMatch(later,/Payment history|id="account-billing"[^>]* open/);
  const receipt = await render(fixture({ ...trial, trialEndsAt:endIn(35), billing:{available:true,invoices:[{...zero,number:'PAID-1',amountPaid:1999,hostedInvoiceUrl:'https://invoice.example.test/receipt'}]} }));
  assert.match(receipt,/Payment history/);
  assert.match(receipt,/https:\/\/invoice\.example\.test\/receipt/);
  const grace = await render(fixture({ entitlementStatus:'grace', hasBillingAccount:true }));
  assert.match(grace,/id="account-billing"[^>]* open/);
  assert.doesNotMatch(grace,/id="child-setup"/);
});

test('new households have one setup action, including when an old installer bookmark is opened', async () => {
  for (const [password, child, action] of [[false,false,'Start family setup'],[true,false,'Continue family setup'],[false,true,'Continue family setup']]) {
    const account = fixture({ entitlementStatus:'trial', release:cloudReleaseFixture(), familySetup:{parentPasswordSet:password,hasChildren:child,atComputerStep:true} });
    for (const params of [{}, {setup:'connect'}]) {
      const html = await render(account, {params});
      assert.match(html, new RegExp('href="/guard/dashboard/\\?setup=1">'+action));
      assert.doesNotMatch(html,/Back to dashboard|Open dashboard|Add a computer|id="account-computers"|id="child-setup"|Create download code|href="\/guard\/download\/windows"|Approve pairing code/);
    }
  }
});

test('families can resume the guide, install from its connect step and manage an established computer', async () => {
  const base = { entitlementStatus:'trial', release:cloudReleaseFixture(), familySetup:{...connectReady, atComputerStep:false} };
  const midway = await render(fixture(base));
  assert.match(midway,/Continue family setup/);
  assert.doesNotMatch(midway,/Create download code/);
  for (const html of [await render(fixture(base),{params:{setup:'connect'}}), await render(fixture({...base,familySetup:connectReady}))]) {
    assert.match(html,/Connect your first computer/);
    assert.match(html,/Create download code/);
    assert.match(html,/href="\/guard\/download\/windows"/);
  }
  const devices = [{ id:'child-pc', deviceRole:'child', computerName:'School PC', platform:'win32', appVersion:'1.2.350', lastSeenAt:'2026-11-24T13:00:00Z', revokedAt:null }];
  const established = await render(fixture({...base,devices}));
  assert.match(established,/Open dashboard/);
  assert.match(established,/Add a computer/);
  assert.match(established,/School PC/);
  assert.match(established,/Child app<\/dt><dd>.*?Download latest child app.*?<\/a><time>Published locally<\/time><\/dd>/);
  assert.match(established,/Download child app for Windows.*?Version [0-9.]+<time>Published locally<\/time>/);
});

test('account freshness follows the authorized channel and the rendered release version', async () => {
  for (const channel of ['stable','beta']) {
    let watched;
    await render(fixture({entitlementStatus:'trial',releaseChannel:channel,release:cloudReleaseFixture(channel,'1.2.344')}),{onReleaseWatch:props=>watched=props});
    assert.deepEqual(watched,{channel,version:'1.2.344'});
  }
  let watched;
  await render(fixture({billingMode:'complimentary',entitlementStatus:'active',releaseChannel:'beta'}),{onReleaseWatch:props=>watched=props});
  assert.equal(watched.channel,'family-beta');
});
