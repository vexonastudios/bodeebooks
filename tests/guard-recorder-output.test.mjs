import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const catalog = new URL('../scripts/guard-guides/catalog.cjs', import.meta.url);
const recorder = `
  process.type = 'browser';
  Object.defineProperty(process.versions, 'electron', {value: 'fixture'});
  require(process.argv[1]);
`;

function run(source) {
  const result = spawnSync(process.execPath, ['-e', source, fileURLToPath(catalog)], {
    encoding: 'utf8', timeout: 10000, windowsHide: true,
  });
  assert.ifError(result.error);
  assert.equal(result.status, 0, result.stderr);
}

test('the guide recorder survives asynchronous broken pipes on either console stream', () => {
  run(recorder + `
    const assert = require('node:assert/strict');
    setImmediate(() => {
      for (const stream of [process.stdout, process.stderr]) {
        const fail = code => stream.emit('error', Object.assign(new Error(code), {code}));
        fail('EPIPE');
        fail('EPIPE');
        assert.throws(() => fail('EIO'), {code: 'EIO'});
      }
    });
  `);
});

test('website builds can import the guide catalog without changing console error handling', () => {
  run(`
    const assert = require('node:assert/strict');
    const handlers = () => [process.stdout, process.stderr].map(s => s.listeners('error'));
    const before = handlers();
    require(process.argv[1]);
    assert.deepEqual(handlers(), before);
  `);
});
