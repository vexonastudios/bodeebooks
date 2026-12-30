import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import Module, { createRequire } from 'node:module';
import test from 'node:test';
import ts from 'typescript';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

const filename = path.resolve('shared/guard-domain.ts');
const compiled = new Module(filename);
compiled._compile(ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText, filename);
const { guardRoute, guardReturnPath, GUARD_ORIGIN, BOOKS_ORIGIN } = compiled.exports;

test('algebra and geography have independent read-only review routes on Guard', () => {
  for (const slug of ['math-review', 'test-3-review']) {
    for (const path of ['/' + slug, '/' + slug + '/']) {
      for (const method of ['GET', 'HEAD']) {
        assert.deepEqual(guardRoute(GUARD_ORIGIN + path + '?quiz-update=1', method),
          { kind: 'rewrite', url: GUARD_ORIGIN + '/guard/' + slug + '/?quiz-update=1' });
      }
      assert.equal(guardRoute(GUARD_ORIGIN + path, 'POST'), null);
      assert.equal(guardRoute(BOOKS_ORIGIN + path), null);
    }
    assert.equal(guardRoute(GUARD_ORIGIN + '/' + slug + '/offline.js'), null);
  }
});

test('parent root and clean routes reuse the existing authenticated application', () => {
  assert.deepEqual(guardRoute(GUARD_ORIGIN + '/'), { kind: 'rewrite', url: GUARD_ORIGIN + '/guard/dashboard/' });
  for (const route of ['/account/', '/dashboard/', '/admin/', '/support/', '/sign-in/', '/sign-in/factor-one/', '/sign-up/verify-email-address/', '/activate/?userCode=ABCD-1234', '/download/windows/']) {
    assert.deepEqual(guardRoute(GUARD_ORIGIN + route), { kind: 'rewrite', url: GUARD_ORIGIN + '/guard' + route });
  }
  assert.equal(guardRoute(BOOKS_ORIGIN+'/admin/'),null,'the bookstore admin stays separate');
  assert.equal(guardReturnPath('/admin/'),'/admin/');
});

test('family entry points use the player cookie on www, without forwarding mutations', () => {
  for (const origin of [GUARD_ORIGIN, 'https://bodeebooks.com']) {
    for (const route of ['/family/?from=books', '/listen/first-stop-honolulu/', '/family?from=fit&switch=1', '/play/family-bikes/', '/play/tank-battle/?profiles=1', '/play/family-paintball/']) {
      for (const method of ['GET','HEAD']) {
        assert.deepEqual(guardRoute(origin + route, method), {kind:'redirect', url:BOOKS_ORIGIN + route});
      }
      assert.equal(guardRoute(origin + route, 'POST'), null);
      assert.equal(guardRoute(BOOKS_ORIGIN + route), null);
      assert.equal(guardRoute('https://preview.vercel.app' + route), null);
    }
    assert.equal(guardRoute(origin + '/api/family-game-profile/', 'POST'), null);
    assert.equal(guardRoute(origin + '/play/family-bikes/assets/'), null);
  }
});

test('marketing, assets, embedded dashboard endpoints and lookalike hosts are not redirected', () => {
  for (const origin of [BOOKS_ORIGIN, 'https://preview.vercel.app', 'https://guard.bodeebooks.com.evil.test', 'http://guard.bodeebooks.com']) {
    for (const route of ['/', '/guard/', '/account/', '/guard/dashboard/bridge/', '/guard/dashboard/workspace/']) assert.equal(guardRoute(origin + route, 'GET', true), null);
  }
  for (const route of ['/_next/static/chunk.js', '/__clerk/test', '/guard/dashboard/bridge/', '/guard/dashboard/workspace/', '/guard/dashboard/status/', '/guard-dashboard/js/admin.js']) assert.equal(guardRoute(GUARD_ORIGIN + route, 'GET', true), null);
  assert.equal(guardRoute(GUARD_ORIGIN + '/guard/').url, BOOKS_ORIGIN + '/guard/');
});

test('old bookmarks move only after cutover and retain pairing/billing query values', () => {
  assert.equal(guardRoute(BOOKS_ORIGIN + '/guard/account/'), null);
  for (const method of ['GET', 'HEAD']) {
    assert.deepEqual(guardRoute(BOOKS_ORIGIN + '/guard/activate/?userCode=ABCD-1234', method, true), { kind: 'redirect', url: GUARD_ORIGIN + '/activate/?userCode=ABCD-1234' });
    assert.equal(guardRoute(GUARD_ORIGIN + '/guard/account/?subscription=canceled', method).url, GUARD_ORIGIN + '/account/?subscription=canceled');
  }
});

test('mutations never redirect across origins or bypass the existing bridge', () => {
  for (const method of ['POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS']) {
    assert.equal(guardRoute(BOOKS_ORIGIN + '/guard/account/', method, true), null);
    assert.equal(guardRoute(GUARD_ORIGIN + '/guard/account/', method, true), null);
    assert.deepEqual(guardRoute(GUARD_ORIGIN + '/dashboard/bridge/', method), { kind: 'rewrite', url: GUARD_ORIGIN + '/guard/dashboard/bridge/' });
  }
});

test('sign-in return links cannot move parents to an external or lookalike destination', () => {
  for (const value of ['https://evil.test/account/', '//evil.test/account/', 'https://guard.bodeebooks.com.evil.test/account/', 'https://user@guard.bodeebooks.com/account/', '\\evil.test', 'javascript:alert(1)', '/sign-in/', '/guard/sign-in/', '/dashboard/bridge/']) {
    assert.equal(guardReturnPath(value), '/dashboard/');
  }
  assert.equal(guardReturnPath(BOOKS_ORIGIN + '/guard/activate/?userCode=ABCD'), '/activate/?userCode=ABCD');
  const routed = guardRoute(BOOKS_ORIGIN + '/guard/sign-in/?redirect_url=' + encodeURIComponent(BOOKS_ORIGIN + '/guard/account/'), 'GET', true);
  assert.equal(new URL(routed.url).searchParams.get('redirect_url'), '/account/');
});

function loadComponent(relative, overrides) {
  const source = path.resolve(relative), component = new Module(source), localRequire = createRequire(source);
  component.require = name => {
    if (Object.hasOwn(overrides, name)) return overrides[name];
    if (name.endsWith('.module.css')) return { __esModule: true, default: new Proxy({}, { get: (_, key) => key }) };
    if (name === 'next/link') return { __esModule: true, default: props => React.createElement('a', props, props.children) };
    return localRequire(name);
  };
  component._compile(ts.transpileModule(fs.readFileSync(source, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true },
  }).outputText, source);
  return component.exports.default;
}

test('Clerk forms use the actual parent host paths, returning sign-in to dashboard and signup to account', async () => {
  const form = props => React.createElement('section', { 'data-form-path': props.path, 'data-return': props.fallbackRedirectUrl });
  for (const host of ['guard.bodeebooks.com', 'www.bodeebooks.com', 'localhost:3000']) {
    const Component = loadComponent('components/GuardAccountEntry.tsx', {
      '@clerk/nextjs': { SignIn: form, SignUp: form },
      'next/headers': { headers: async () => new Headers({ host }) },
      '@/shared/guard-domain': compiled.exports,
    });
    const base = host === 'guard.bodeebooks.com' ? '' : '/guard';
    for (const mode of ['sign-in', 'sign-up']) {
      const html = renderToStaticMarkup(await Component({ mode }));
      assert.ok(html.includes(`data-form-path="${base}/${mode}"`));
      assert.ok(html.includes(`data-return="${base}/${mode === 'sign-in' ? 'dashboard' : 'account'}/"`));
    }
  }
});

test('marketing account links are usable in the initial HTML without the identity SDK', () => {
  const Component = loadComponent('components/GuardAuthActions.tsx', {
    '@/shared/guard-domain': compiled.exports,
    '@clerk/nextjs': new Proxy({}, {get(){throw Error('Marketing links must not wait for identity loading');}}),
  });
  const html = renderToStaticMarkup(React.createElement(Component));
  assert.match(html, /href="https:\/\/guard\.bodeebooks\.com\/account\/"[^>]*>.*Parent sign in/);
  assert.match(html, /href="https:\/\/guard\.bodeebooks\.com\/sign-up\/"/);
  assert.doesNotMatch(html, /Sign out/);
  for (const [entry, label, destination] of [
    ['trial','Activate free trial','/account/#start-trial'],
    ['dashboard','Open dashboard','/dashboard/'],
    ['subscribe','View subscription options','/account/#account-billing'],
    ['account','View parent account','/account/'],
    ['retry','Check trial eligibility','/account/#start-trial'],
  ]) {
    for (const compact of [true,false]) {
      const markup = renderToStaticMarkup(React.createElement(Component,{entry,compact}));
      assert.ok(markup.includes(label) && markup.includes('https://guard.bodeebooks.com'+destination));
      assert.doesNotMatch(markup,/Parent sign in|Create parent account|<form/);
      if (entry !== 'dashboard' && !compact) assert.match(markup, /family\/#children/);
    }
  }
});

// Exercise the real form handlers with an in-memory Clerk attempt. No client,
// account, outbound requests or credentials are needed for these tests.
function parentEmailForm({ base = '', path = '/sign-in/', status = 'complete', error, task = null, gamePath, publicFamily, onBack } = {}) {
  const sent = [], verified = [], navigated = [], tasks = [], state = [];
  let cursor, finalized = 0, resets = 0;
  const signIn = {
    status: 'needs_first_factor',
    emailCode: {
      sendCode: async details => { sent.push(details); return {}; },
      verifyCode: async details => { verified.push(details); signIn.status = status; return { error }; },
    },
    reset: () => { resets++; },
    finalize: async ({navigate}) => {
      finalized++;
      await navigate({session: { currentTask: task }, decorateUrl: url => url + '#decorated'});
      return {};
    },
  };
  const Component = loadComponent('components/GuardParentSignIn.tsx', {
    react: {
      useState(initial) {
        const index = cursor++;
        if (!(index in state)) state[index] = typeof initial === 'function' ? initial() : initial;
        return [state[index], value => { state[index] = value; }];
      },
      useEffect() {},
    },
    '@clerk/nextjs': {
      SignIn: props => React.createElement('section', { 'data-game': props.forceRedirectUrl, 'data-signup': props.withSignUp ? props.signUpForceRedirectUrl : undefined }, 'Clerk form'),
      useSignIn: () => ({ signIn, fetchStatus: 'idle' }),
      useClerk: () => ({ loaded: true, redirectToTasks: options => tasks.push(options) }),
    },
    'next/navigation': { usePathname: () => path },
    '@/shared/guard-domain': compiled.exports,
  });
  function render() {
    cursor = 0;
    return Component(gamePath ? { gamePath, publicFamily, currentPlayer: 'Sample', onBack } : { base });
  }
  function find(type, label) {
    function visit(child) {
      if (!React.isValidElement(child)) return;
      if (child.type === type && (!label || renderToStaticMarkup(child).includes(label))) return child.props;
      for (const item of React.Children.toArray(child.props.children)) {
        const result = visit(item);
        if (result) return result;
      }
    }
    return visit(render());
  }
  const type = value => find('input').onChange({target: {value}});
  const click = label => find('button', label).onClick();
  const submit = async (status=204) => {
    const previous = globalThis.fetch;
    globalThis.fetch = async (url,init) => {
      assert.equal(url,"/api/email-limit/");
      assert.equal(init.method,"POST");
      return {status};
    };
    try { return await find('form').onSubmit({preventDefault() {}}); }
    finally { globalThis.fetch = previous; }
  };
  return {
    click, type, submit, sent, verified, navigated, tasks,
    html: () => renderToStaticMarkup(render()), finalized: () => finalized, resets: () => resets,
    async start() {
      click('Email code');
      type('parent@example.test');
      assert.equal(sent.length, 0, 'choosing email never sends a code automatically');
      await submit();
      assert.deepEqual(sent, [{ emailAddress: 'parent@example.test' }]);
    },
    async verify(target) {
      const previous = globalThis.window;
      globalThis.window = { location: { search: '?redirect_url=' + encodeURIComponent(target), assign: url => navigated.push(url) } };
      try { type('123 456'); await submit(); }
      finally { globalThis.window = previous; }
    },
  };
}

test('email code sign-in verifies before finalizing and preserves safe parent destinations on both hosts', async () => {
  for (const [base, target, destination] of [
    ['', '/guard/activate/?code=TEST', '/activate/?code=TEST'],
    ['/guard', '/dashboard/?tab=messages', '/guard/dashboard/?tab=messages'],
    ['', 'https://other.example/account/', '/dashboard/'],
  ]) {
    const form = parentEmailForm({base});
    await form.start();
    assert.match(form.html(), /autoComplete="one-time-code"/i);
    assert.match(form.html(), /Resend in 30s/);
    form.type('12');
    await form.submit();
    assert.equal(form.verified.length, 0);
    await form.verify(target);
    assert.deepEqual(form.verified, [{code: '123456'}]);
    assert.equal(form.finalized(), 1);
    assert.deepEqual(form.navigated, [destination + '#decorated']);
  }
});

test('browser game verification starts with email and returns only to the game that requested it', async t => {
  const previous = globalThis.window;
  globalThis.window = { location: { hash: '' } };
  t.after(() => { globalThis.window = previous; });
  for (const game of ['family-paintball', 'tank-battle', 'family-bikes']) {
    const gamePath = '/play/' + game + '/?profiles=1';
    const form = parentEmailForm({path: gamePath.split('?')[0], gamePath});
    assert.match(form.html(), /Email me a code/);
    assert.deepEqual(form.sent, []);
    await form.start();
    await form.verify('https://elsewhere.example/account/');
    assert.deepEqual(form.navigated, [gamePath + '#decorated']);
    const fallback = parentEmailForm({path: gamePath, gamePath});
    fallback.click('Password');
    assert.ok(fallback.html().includes('data-game="' + gamePath + '"'));
  }
});

test('public game entry shows the provider form and returns both new and returning parents to the same game', t => {
  const previous = globalThis.window;
  globalThis.window = { location: { hash: '' } };
  t.after(() => { globalThis.window = previous; });
  for (const game of ['family-paintball','tank-battle','family-bikes']) {
    const gamePath = '/play/' + game + '/?profiles=1';
    const form = parentEmailForm({path:gamePath, gamePath, publicFamily:true});
    for (const target of ['data-game','data-signup']) assert.ok(form.html().includes(target + '="' + gamePath + '"'));
    form.click('Email code');
    assert.match(form.html(), /Email me a code/);
  }
});

test('back to the selected player cancels email verification without signing in', async () => {
  const previous = globalThis.window;
  globalThis.window = { location: { hash: '' } };
  try {
    let cancelled = false;
    const gamePath = '/play/family-paintball/?profiles=1';
    const form = parentEmailForm({path:gamePath, gamePath, onBack: () => { cancelled = true; }});
    await form.start();
    form.click('Back to Sample');
    assert.ok(cancelled);
    assert.equal(form.resets(), 1);
    assert.equal(form.finalized(), 0);
    assert.deepEqual(form.navigated, []);
  } finally { globalThis.window = previous; }
});

test('email codes cannot skip a second factor, session task, trust or reset challenge', async () => {
  for (const status of ['needs_second_factor', 'needs_client_trust', 'needs_new_password', 'needs_protect_check']) {
    const form = parentEmailForm({status});
    await form.start();
    await form.verify('/dashboard/');
    assert.equal(form.finalized(), 0);
    assert.deepEqual(form.navigated, []);
    assert.match(form.html(), /Clerk form/);
  }
  const pending = parentEmailForm({task: {key:'setup-mfa'}});
  await pending.start();
  await pending.verify('/account/');
  assert.deepEqual(pending.tasks, [{redirectUrl:'/account/'}]);
  assert.deepEqual(pending.navigated, []);
  assert.doesNotMatch(parentEmailForm({path:'/sign-in/factor-two/'}).html(), /Email code/);
});

test('changing the address or returning to password abandons a pending code', async () => {
  for (const label of ['Change email', 'Password']) {
    const form = parentEmailForm();
    await form.start();
    form.type('111111');
    form.click(label);
    assert.equal(form.resets(), 1);
    assert.doesNotMatch(form.html(), /111111|one-time-code/);
    assert.equal(form.sent.length, 1);
  }
});

test('invalid, expired, limited and locked attempts never create a session or print raw errors', async () => {
  const {ClerkAPIResponseError} = createRequire(import.meta.url)('@clerk/nextjs/errors');
  for (const [code, expected] of [
    ['form_code_incorrect', /didn’t match/], ['verification_expired', /expired/],
    ['too_many_requests', /Too many attempts/], ['user_locked', /59 minutes.*pauses both/],
    ['account_lockout_warning', /Avoid guessing/], ['other_error', /couldn’t verify/],
  ]) {
    const error = new ClerkAPIResponseError('private detail', {
      data: [{ code, message: 'private detail', long_message: code === 'user_locked' ? 'Try again in 59 minutes.' : undefined }],
      status: code === 'too_many_requests' ? 429 : 403,
    });
    const form = parentEmailForm({error});
    await form.start();
    await form.verify('/dashboard/');
    assert.equal(form.finalized(), 0);
    assert.match(form.html(), expected);
    assert.doesNotMatch(form.html(), /private detail/);
    await form.submit();
    assert.equal(form.verified.length, 1, 'a second tap cannot reuse the rejected code');
    assert.equal(form.sent.length, 1);
  }
});

test('bookstore analytics are never mounted on parent sign-in or Family Games profile pages', () => {
  const previous = globalThis.window;
  try {
    for (const [hostname, pathname, enabled, cookie = ''] of [
      ['guard.bodeebooks.com', '/', false], ['guard.bodeebooks.com', '/account/', false],
      ['www.bodeebooks.com', '/admin/', false], ['www.bodeebooks.com','/stats/',false],
      ['www.bodeebooks.com', '/guard/sign-in/', false], ['www.bodeebooks.com', '/guard/account/', false],
      ['www.bodeebooks.com', '/play/family-paintball/', false], ['www.bodeebooks.com', '/play/tank-battle/', false],
      ['www.bodeebooks.com', '/play/family-bikes/', false],
      ['www.bodeebooks.com', '/family/', false],
      ['www.bodeebooks.com', '/books/', false, '__Host-bodee-private=1'],
      ['www.bodeebooks.com', '/listen/book/', false], ['bodeebooks.com', '/', true],
    ]) {
      globalThis.window = { location: { hostname }, document: { cookie } };
      const Component = loadComponent('components/PublicSiteAnalytics.tsx', {
        react: { useSyncExternalStore: (_subscribe, getSnapshot) => getSnapshot() },
        'next/navigation': { usePathname: () => pathname },
        'next/script': { __esModule: true, default: props => React.createElement('span', { 'data-script': props.src || props.id }) },
      });
      const html = renderToStaticMarkup(Component());
      assert.equal(html.includes('googletagmanager'), enabled);
      assert.equal(html.includes('bodee-analytics.js'), false);
    }
  } finally { globalThis.window = previous; }
});

test('a throttled or unavailable email check never sends a code', async () => {
  for (const status of [429,503]) {
    const form=parentEmailForm();
    form.click("Email code");
    form.type("fixture@example.test");
    await form.submit(status);
    assert.equal(form.sent.length,0);
    assert.match(form.html(),/Please wait before|temporarily unavailable/);
  }
});
