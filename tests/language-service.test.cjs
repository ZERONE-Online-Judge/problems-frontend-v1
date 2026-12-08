const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const ts = require('typescript');
const root = path.resolve(__dirname, '..');
function load(enabled, modules) {
  const source = fs
    .readFileSync(path.join(root, 'src/shared/lib/languageService.ts'), 'utf8')
    .replaceAll(
      'import.meta.env.VITE_LSP_ENABLED',
      JSON.stringify(enabled ? 'true' : 'false'),
    );
  const output = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
    },
  }).outputText;
  const module = { exports: {} };
  vm.runInNewContext(
    output,
    {
      module,
      exports: module.exports,
      require: (name) => {
        if (!(name in modules)) throw new Error('Unexpected module ' + name);
        return modules[name];
      },
    },
    { filename: 'languageService.js' },
  );
  return module.exports;
}
const profile = { id: 'cpp17', sourceName: 'Main.cc', monacoLanguage: 'cpp' };

function setup(enabled = true) {
  const requests = [];
  const current = {
    session: { account: { id: 'account-one' }, accessToken: 'old-token' },
  };
  const api = load(enabled, {
    '@zoj/code-editor': {},
    '@/auth/session': {
      currentProblemsSession: () => current,
      problemsSessionIdentity: (token) =>
        token === 'old-token' ? 'account-one' : 'previous-session',
    },
    '@/domains/practice/api': {
      requestProblems: async (...args) => {
        requests.push(args);
        return { ticket: 'ephemeral' };
      },
    },
    '@/shared/judgeCatalog': {
      languageProfile: (id) => (id === 'cpp17' ? profile : undefined),
    },
  });
  const input = {
    problemId: 'problem/id',
    profileId: 'cpp17',
    token: 'old-token',
    enabled: true,
  };
  return { requests, current, api, input };
}
test('language service is disabled by default and old credentials or readonly views create no session', () => {
  const off = setup(false);
  assert.equal(off.api.problemsLanguageService(off.input), undefined);
  const { api, requests, input } = setup();
  assert.equal(
    api.problemsLanguageService({ ...input, enabled: false }),
    undefined,
  );
  assert.equal(
    api.problemsLanguageService({ ...input, token: 'previous-token' }),
    undefined,
  );
  assert.equal(requests.length, 0);
});
test('mint and renew use the current verified account token without source bytes', async () => {
  const { api, requests, current, input } = setup();
  const service = api.problemsLanguageService(input);
  current.session.accessToken = 'refreshed-token';
  const controller = new global.AbortController();
  await service.createSession({
    profileId: 'cpp17',
    sessionId: 'c'.repeat(32),
    signal: controller.signal,
  });
  assert.equal(service.identity, 'account-one');
  assert.equal(service.sourceName, 'Main.cc');
  assert.equal(
    requests[0][0],
    '/problems/problem%2Fid/language-service/session',
  );
  assert.equal(requests[0][1].token, 'refreshed-token');
  assert.equal(requests[0][1].signal, controller.signal);
  assert.deepEqual(JSON.parse(JSON.stringify(requests[0][1].body)), {
    profileId: 'cpp17',
    sessionId: 'c'.repeat(32),
  });
});
test('account switch rejects the old binding before any authorization request', async () => {
  const { api, requests, current, input } = setup();
  const service = api.problemsLanguageService(input);
  current.session = {
    account: { id: 'account-two' },
    accessToken: 'second-token',
  };
  await assert.rejects(
    service.createSession({
      profileId: 'cpp17',
      signal: new global.AbortController().signal,
    }),
    /account changed/,
  );
  assert.equal(requests.length, 0);
});
