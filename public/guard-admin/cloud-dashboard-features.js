import { createDeferredTabs, mountForm } from './cloud-deferred-tabs.js';

// The production build provides content-hashed entry points. Keep development
// modules available directly. Chromium remembers a failed import by URL, so a
// manual retry needs a fresh URL, even after the connection comes back.
const bundles = typeof __DASHBOARD_SECTIONS__ === 'undefined' ? {} : __DASHBOARD_SECTIONS__;
const attempts = new Map();
async function loadSection(source) {
  const entry = bundles[source.slice(2).split('?')[0]] || source;
  const attempt = attempts.get(entry) || 0;
  const url = new URL(entry, import.meta.url);
  if (attempt) url.searchParams.set('retry', String(attempt));
  try { return await import(url.href); }
  catch (error) { attempts.set(entry, attempt + 1); throw error; }
}

// Construct each section on first use. Read the current family when the module
// arrives so a refresh during the download cannot restore older data.
export function createDashboardFeatures({
  endpoint, mutate, getSnapshot, navigate, getMobile, songRequests,
  editor, field, node, button, setControls,
}) {
  async function sendRequest(body, fallback) {
    const response = await fetch(endpoint, {
      method: 'POST', credentials: 'same-origin', cache: 'no-store', signal: AbortSignal.timeout(15000),
      headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
    });
    const value = await response.json();
    if (response.ok) return value;
    const error = new Error(value.error || fallback);
    error.status = response.status;
    throw error;
  }

  function createGames(setupCloudGames) {
    const actions = { license: 'game-license', tabletop: 'game-tabletop', settings: 'game-settings', 'add-time': 'game-add-time' };
    return setupCloudGames({
      root: document.getElementById('cloud-family-games'), parent: true,
      assetBase: new URL('/guard-admin/family-games/v1/', location.href),
      async request(kind, input = {}) {
        if (kind === 'unlock') {
          return mutate('computer-command', { kind: 'game-unlock', studentId: input.studentId, unlocked: input.unlocked });
        }
        const body = kind === 'action'
          ? { action: 'game-action', gameAction: input.action, id: input.id, matchId: input.matchId, revision: input.revision }
          : { ...input, action: actions[kind] || 'game-room' };
        return sendRequest(body, 'Family games could not connect.');
      },
    });
  }

  function compactVideos(setupCloudLearningVideos) {
    return setupCloudLearningVideos({
      root: document.getElementById('cloud-learning-videos'), parent: true,
      request: (kind, input = {}) => sendRequest({
        ...input, action: kind === 'save' ? 'save-learning-video' : 'list-learning-videos',
      }, 'Learning videos could not connect.'),
    });
  }

  // The five media libraries share search, recipients and preview controls.
  // Install them as one unit, once, on the first media visit.
  const mediaPanels = [...document.querySelectorAll('.tab-content > template[data-dashboard-panel]')]
    .map(template => template.parentElement)
    .filter(panel => ['tab-music', 'tab-videos', 'tab-audiobooks', 'tab-family-watch', 'tab-learning-videos'].includes(panel.id));
  const mediaFeatures = Object.fromEntries(mediaPanels.map(panel => [panel.id.slice(4), loadMedia]));
  let mediaReady = false;
  async function loadMedia() {
    const { setupMedia } = await loadSection('./cloud-media-admin.js?v=20261229-start');
    return () => {
      if (!mediaReady) {
        mediaPanels.forEach(mountForm);
        setupMedia();
        getMobile().decorateMedia();
        songRequests.attachList();
        mediaReady = true;
      }
      return {};
    };
  }

  return createDeferredTabs({
    mounted(id, panel) {
      if (id === 'spelling') getMobile().decorateSpelling();
      setControls();
      window.lucide?.createIcons();
      const heading = panel.querySelector('h1');
      if (heading && document.activeElement === document.body) {
        heading.tabIndex = -1;
        heading.focus({ preventScroll: true });
      }
    },
    features: {
      spelling: async () => {
        const { setupCloudSpelling } = await loadSection('./cloud-spelling.js?v=20261005-multi1');
        return () => setupCloudSpelling({ endpoint, getStudents: () => getSnapshot()?.students || [], getActivityDate: () => getSnapshot()?.activityDate || '' });
      },
      vocabulary: async () => (await loadSection('./cloud-vocabulary.js?v=20261005-multi1')).setupCloudVocabulary,
      poems: async () => (await loadSection('./cloud-poems.js?v=20261110-written1')).setupCloudPoems,
      quizzes: async () => (await loadSection('./cloud-quizzes.js')).setupCloudQuizzes,
      worksheets: async () => (await loadSection('./cloud-worksheets.js')).setupCloudWorksheets,
      bible: async () => (await loadSection('./cloud-bible-family.js')).setupCloudBible,
      'family-games': async () => {
        const { setupCloudGames } = await loadSection('./cloud-games-ui.js?v=20261227-family-clock');
        return () => createGames(setupCloudGames);
      },
      'math-coach': async () => {
        const { setupCloudMathCoach } = await loadSection('./cloud-math-coach.js?v=20261007-family1');
        return () => setupCloudMathCoach({ endpoint, navigate });
      },
      typing: async () => {
        const { setupCloudTyping } = await loadSection('./cloud-typing.js?v=20260911-controls1');
        return () => {
          const typing = setupCloudTyping({ endpoint, mutate, editor, node, button });
          typing.update(getSnapshot()?.students || []);
          return typing;
        };
      },
      economy: async () => {
        const { setupCloudEconomy } = await loadSection('./cloud-economy.js?v=20261223-inline-gift');
        return () => setupCloudEconomy({ endpoint, mutate, editor, field, node, button });
      },
      'learning-videos': async () => {
        const { setupCloudLearningVideos } = await loadSection('./cloud-learning-videos-ui.js');
        return () => compactVideos(setupCloudLearningVideos);
      },
      ...mediaFeatures,
    }
  });
}
