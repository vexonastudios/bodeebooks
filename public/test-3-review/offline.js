'use strict';

const quizPath = '/test-3-review';
const quizUrl = new URL(quizPath + '/', self.location.origin).href;
const cacheName = 'bodee-test-3-review-offline-v1';
const revision = '5';

self.addEventListener('install', event => event.waitUntil(self.skipWaiting()));
self.addEventListener('activate', event => event.waitUntil(self.clients.claim()));

function isQuiz(response) {
  return response?.ok && response.headers.get('X-Bodee-Quiz') === 'test-3-review';
}

function savedQuiz() {
  return caches.match(quizUrl, { cacheName });
}

function isCurrentQuiz(response) {
  return isQuiz(response) && response.headers.get('X-Bodee-Quiz-Revision') === revision;
}

function isQuizPage(url) {
  return url.origin === self.location.origin && [quizPath, quizPath + '/'].includes(url.pathname);
}

async function handleMessage(action) {
  if (action === 'quiz-save-offline') {
    const response = await fetch(quizUrl, { cache: 'no-store', credentials: 'omit', redirect: 'error' });
    if (!isCurrentQuiz(response)) throw new Error('Unexpected quiz version');
    const cache = await caches.open(cacheName);
    await cache.put(quizUrl, response);
  }
  return Boolean(isCurrentQuiz(await savedQuiz()));
}

self.addEventListener('message', event => {
  const port = event.ports[0];
  const action = event.data?.action;
  if (!port || !['quiz-save-offline', 'quiz-offline-status'].includes(action)) return;
  if (!event.source?.url || !isQuizPage(new URL(event.source.url))) return;
  event.waitUntil(handleMessage(action).then(
    saved => port.postMessage({ ok: true, saved }),
    () => port.postMessage({ ok: false })
  ));
});

async function openQuiz(request, url) {
  let saved;
  try { saved = await savedQuiz(); } catch { /* Browser storage may be unavailable. */ }
  // Online redirects cannot run when Safari starts a slashless navigation offline.
  const destination = url.pathname === quizPath ? quizUrl : request;
  if (!isQuiz(saved)) return fetch(destination);

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 3500);
  try {
    const response = await fetch(destination, { signal: controller.signal });
    return isQuiz(response) ? response : saved;
  } catch {
    return saved;
  } finally {
    clearTimeout(timeout);
  }
}

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET' || request.mode !== 'navigate') return;
  const url = new URL(request.url);
  if (isQuizPage(url)) event.respondWith(openQuiz(request, url));
});
