/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS build helper for Next and Electron. */
// Production-only static parent assets. Keep output beside the source modules.
// the PDF viewers resolve their worker and font files relative to import.meta.url.
const path = require('node:path');
const { styles, mobile } = require('../app/guard/dashboard/workspace/styles.json');
const root = path.resolve(__dirname, '../public/guard-admin');

const sectionEntries = [
  'cloud-media-admin.js',
  'cloud-spelling.js',
  'cloud-vocabulary.js',
  'cloud-poems.js',
  'cloud-quizzes.js',
  'cloud-worksheets.js',
  'cloud-bible-family.js',
  'cloud-games-ui.js',
  'cloud-math-coach.js',
  'cloud-typing.js',
  'cloud-economy.js',
  'cloud-learning-videos-ui.js',
];

async function buildDashboardAssets(outdir = root) {
  require('./guard-guides/catalog.cjs').check();
  const { build } = require('esbuild');
  const options = {
    absWorkingDir: root, outdir, bundle: true, minify: true, metafile: true,
    entryNames: 'packed-[name]-[hash]', chunkNames: 'packed-part-[hash]',
    target: ['chrome100', 'safari15.4', 'firefox100'], legalComments: 'inline',
  };
  const javascript = {
    ...options, format: 'esm', splitting: true,
    external: ['./vendor/pdfjs/*'],
    plugins: [{
      name: 'shared-dashboard-modules',
      setup(builder) {
        // These shared browser/Node scripts install globals in a browser.
        // A CommonJS wrapper would capture their exports instead.
        builder.onResolve({ filter: /^\.\/(abeka-assessments-contract|cloud-push-client|cloud-media-response-cache|fix-webm-duration)\.js(\?|$)/ },
          args => ({ path: args.path, external: true }));
        // Legacy cache keys refer to the same physical module. The output hash
        // now versions the entire dependency graph, including lazy chunks.
        builder.onResolve({ filter: /^\.\/[^?]+\.js\?v=/ }, args => ({
          path: path.resolve(args.resolveDir, args.path.split('?')[0]),
        }));
      },
    }],
  };
  const [sections, css] = await Promise.all([
    build({ ...javascript, entryPoints: sectionEntries, entryNames: 'packed-part-[hash]' }),
    build({
      ...options, entryNames: 'packed-dashboard-[hash]',
      stdin: {
        loader: 'css', resolveDir: root,
        contents: styles.map(file => {
          const name = file.split('?')[0];
          return `@import "./${name}"${name === 'parent-mobile.css' ? ' ' + mobile : ''};`;
        }).join('\n'),
      },
    }),
  ]);
  const urls = Object.fromEntries(Object.entries(sections.metafile.outputs)
    .filter(([, file]) => sectionEntries.includes(file.entryPoint))
    .map(([filename, file]) => [file.entryPoint, path.basename(filename)]));
  if (Object.keys(urls).length !== sectionEntries.length) throw new Error('Missing dashboard section');
  const js = await build({
    ...javascript, entryPoints: ['cloud-workspace.js'],
    define: { __DASHBOARD_SECTIONS__: JSON.stringify(urls) },
  });
  const entry = Object.entries(js.metafile.outputs).find(([, file]) => file.entryPoint === 'cloud-workspace.js');
  if (!entry) throw new Error('Missing parent dashboard entry point');
  return {
    GUARD_DASHBOARD_JS: path.basename(entry[0]),
    GUARD_DASHBOARD_CSS: path.basename(Object.keys(css.metafile.outputs)[0]),
  };
}

module.exports = { buildDashboardAssets, sectionEntries };
