'use strict';

// Vercel CLI uploads have no Git history or adjacent game checkout. Bind the
// entire public bundle to the reviewed export even in a source-only archive.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS release CLI called directly by PowerShell and Node. */
const { execFileSync } = require('node:child_process');
const { createHash } = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
/* eslint-enable @typescript-eslint/no-require-imports */

const website = '3b8edbabc70e58935291987864bc04c46f23b50d';
const game = 'a246c2bcc84b4e05aecd9e800b0ece11b7c271d0';
const expected = '9c2042c97a02d700d54cad064b7921599c85d30f08cdb5cd8b223d33d3c04875';
const publicDir = 'public/play/bodee-bikes';

function history(root, revision, label) {
  try {
    execFileSync('git', ['merge-base', '--is-ancestor', revision, 'HEAD'], { cwd: root, stdio: 'pipe' });
  } catch {
    throw Error(label + ' needs full history including ' + revision + ' for automatic family race entry.');
  }
}

function hashFile(file) {
  const data = /\.(?:js|css|html|svg|txt)$/i.test(file)
    ? fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n') : fs.readFileSync(file);
  return createHash('sha256').update(data).digest('hex');
}

function inventory(root) {
  const files = {};
  function walk(relative) {
    for (const item of fs.readdirSync(path.join(root, relative), { withFileTypes: true })) {
      const name = relative + item.name;
      if (item.isDirectory()) walk(name + '/');
      else if (item.isFile()) files[name] = hashFile(path.join(root, name));
      else throw Error('Unexpected Bikes asset: ' + name);
    }
  }
  walk('');
  return files;
}

function check({ site, source, windows }) {
  if (source || fs.existsSync(path.join(site, '.git'))) history(site, website, 'Bodee Books');
  const requireText = (file, ...tokens) => {
    const text = fs.readFileSync(file, 'utf8');
    for (const token of tokens) if (!text.includes(token)) throw Error('Missing ' + token + ' in ' + file);
  };
  requireText(path.join(site, 'app/play/family-bikes/page.tsx'), 'FamilyGameProfile', 'family-bikes');
  requireText(path.join(site, 'app/play/FamilyGameProfile.tsx'), 'launchBikes(', 'bikes-');
  requireText(path.join(site, 'app/api/family-game-profile/route.ts'), 'bodee-bikes', 'bikes-start', 'bikes-renew', 'bikes-finish');
  requireText(path.join(site, 'public/guard-admin/cloud-games-ui.js'), 'bodee-bikes', 'family-browser-games');
  requireText(path.join(site, 'app/guard/dashboard/workspace/route.ts'), 'family-browser-games', 'family-bikes/', 'bodee-bikes.jpg');
  if (!fs.statSync(path.join(site, 'public/guard-admin/family-games/v1/bodee-bikes.jpg')).size) throw Error('Missing Bikes card image');
  const files = inventory(path.join(site, publicDir));
  if (windows) {
    requireText(path.join(windows, 'renderer/js/cloud-games-ui.js'), 'bodee-bikes', 'launchBikes');
    for (const type of ['js', 'css']) {
      const file = 'bikes-launch.' + type;
      if (hashFile(path.join(windows, 'renderer', type, file)) !== files[file])
        throw Error('Windows and website launchers differ: ' + file);
    }
  }
  if (source) {
    history(source, game, 'Bodee Bikes');
    if (execFileSync('git', ['status', '--porcelain'], { cwd: source, encoding: 'utf8' }).trim())
      throw Error('Use a clean Bodee Bikes release checkout.');
    const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'bikes-export-'));
    try {
      execFileSync(process.execPath, ['tools/export-playtest.mjs', temp], { cwd: source });
      const exported = inventory(path.join(temp, publicDir));
      const changes = [...new Set([...Object.keys(files), ...Object.keys(exported)])]
        .filter(name => files[name] !== exported[name]);
      if (changes.length) throw Error('Website differs from fresh Bikes export: ' + changes.join(', '));
    } finally {
      fs.rmSync(temp, { recursive: true, force: true });
    }
  }
  const entries = Object.keys(files).sort().map(name => [name, files[name]]);
  const digest = createHash('sha256').update(JSON.stringify(entries)).digest('hex');
  if (digest !== expected) throw Error('Unreviewed Bodee Bikes bundle ' + digest + '. Compare with the approved game export before changing the release pin.');
  return Object.keys(files).length;
}

module.exports = { check };
if (require.main === module) {
  try {
    const args = process.argv.slice(2);
    if (args.length && (args[0] !== '--source' || !args[1] ||
        !(args.length === 2 || (args.length === 4 && args[2] === '--windows' && args[3]))))
      throw Error('Usage: node scripts/check-bodee-bikes.cjs [--source GAME [--windows CHILD]]');
    const count = check({ site: path.resolve(__dirname, '..'), source: args[1], windows: args[3] });
    console.log('Verified Bodee Bikes family launch and ' + count + ' assets.');
  } catch (err) {
    console.error('Bodee Bikes release blocked:', err.message);
    process.exitCode = 1;
  }
}
