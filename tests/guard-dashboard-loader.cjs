'use strict';
/* eslint-disable @typescript-eslint/no-require-imports -- Shared Node and Electron test helper. */
const fs = require('node:fs');
const path = require('node:path');
const Module = require('node:module');
const ts = require('typescript');
const base = path.resolve(__dirname, '../app/guard/dashboard');

class CloudApiError extends Error { constructor(message, status) { super(message); this.status = status; } }

function load(relative, { authenticated = true, api = async path => path === '/session' ? { ready: true } : {}, name = 'Jamie' } = {}) {
  const filename = path.resolve(base, relative);
  const localRequire = Module.createRequire(filename);
  const component = new Module(filename);
  component.filename = filename;
  component.require = nameToLoad => {
    if (nameToLoad === '@/shared/guard-domain') return load('../../../shared/guard-domain.ts');
    if (nameToLoad === '@clerk/nextjs/server') return { auth: async () => ({ isAuthenticated: authenticated }), currentUser: async () => ({ firstName: name }) };
    if (nameToLoad === '../cloud-api') return { cloudApi: api, CloudApiError };
    const relativeTypeScript = path.resolve(path.dirname(filename), `${nameToLoad}.ts`);
    if (nameToLoad.startsWith('.') && fs.existsSync(relativeTypeScript)) {
      return load(path.relative(base, relativeTypeScript), { authenticated, api, name });
    }
    return localRequire(nameToLoad);
  };
  component._compile(ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true },
  }).outputText, filename);
  return component.exports;
}

module.exports = { load, CloudApiError };
