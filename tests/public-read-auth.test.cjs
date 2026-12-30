const { test, beforeEach, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const Module = require('node:module');
const ts = require('typescript');
const originalFetch = global.fetch;
let requests, refreshed, replies;
const cache = new Map();
function load(relative) {
  const filename = path.resolve(__dirname, '../src', relative);
  if (cache.has(filename)) return cache.get(filename).exports;
  const m = new Module(filename, module);
  m.filename = filename;
  m.paths = Module._nodeModulePaths(path.dirname(filename));
  const native = m.require.bind(m);
  m.require = (id) => {
    if (id.startsWith('@/') || id.startsWith('.')) {
      const base = id.startsWith('@/')
        ? path.resolve(__dirname, '../src', id.slice(2))
        : path.resolve(path.dirname(filename), id);
      const target = [base, base + '.ts'].find(fs.existsSync);
      assert.ok(target, id);
      return load(path.relative(path.resolve(__dirname, '../src'), target));
    }
    return native(id);
  };
  cache.set(filename, m);
  const text = fs
    .readFileSync(filename, 'utf8')
    .replaceAll('import.meta.env', '({})');
  m._compile(
    ts.transpileModule(text, {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2022,
      },
    }).outputText,
    filename,
  );
  return m.exports;
}
const api = load('domains/practice/api.ts');
const session = load('auth/session.ts');
const restorePath = '/api/auth/general/problems-sso';
function login(token, account = 'viewer') {
  return {
    status: 200,
    body: {
      data: {
        access_token: token,
        account: {
          account_id: account,
          email: account + '@example.org',
          display_name: account,
        },
      },
    },
  };
}
async function signIn(token) {
  replies.push(login(token));
  assert.equal((await session.restoreProblemsSession()).accessToken, token);
  refreshed = 0;
}
beforeEach(() => {
  requests = [];
  refreshed = 0;
  replies = [];
  global.fetch = async (url, init) => {
    if (url === restorePath) refreshed++;
    else
      requests.push({
        url,
        method: init.method,
        authorization: init.headers.get('Authorization'),
        body: init.body ? JSON.parse(init.body) : undefined,
      });
    const reply = await replies.shift();
    assert.ok(reply, 'Unexpected API call');
    return new global.Response(JSON.stringify(reply.body), {
      status: reply.status,
      headers: { 'Content-Type': 'application/json' },
    });
  };
});
after(() => {
  global.fetch = originalFetch;
});
const expired = {
  status: 401,
  body: { detail: { code: 'access_token_invalid', message: 'expired' } },
};

test('conditional source sharing stays private on the legacy wire flag', async () => {
  for (const [visible, acceptedOnly] of [
    [false, false],
    [true, false],
    [true, true],
    [false, true],
  ]) {
    replies.push({ status: 200, body: { id: 'new', problem_id: '101' } });
    await api.submitPracticeSolution(
      'session',
      '101',
      'cpp17',
      'int main() {}',
      visible,
      acceptedOnly,
    );
  }
  assert.deepEqual(
    requests.map(({ body }) => [
      body.code_public,
      body.code_public_only_when_accepted,
    ]),
    [
      [false, false],
      [true, false],
      [false, true],
      [false, false],
    ],
  );
  assert.ok(
    requests.every(({ authorization }) => authorization === 'Bearer session'),
  );
});

test('editing visibility sends only sharing flags for the selected submission', async () => {
  for (const [choice, code_public, code_public_only_when_accepted] of [
    ['private', false, false],
    ['accepted', false, true],
    ['public', true, false],
  ]) {
    const body = { code_public, code_public_only_when_accepted };
    replies.push({ status: 200, body });
    await api.updateSubmissionSharing('session', 'my id', choice);
    const request = requests.at(-1);
    assert.match(request.url, /\/submissions\/my%20id\/sharing$/);
    assert.equal(request.method, 'PUT');
    assert.equal(request.authorization, 'Bearer session');
    assert.deepEqual(request.body, body);
  }
});

test('public statement retries anonymously when the existing shared refresh cannot restore an expired session', async () => {
  await signIn('expired-session');
  replies = [
    expired,
    expired,
    { status: 200, body: { id: '101', title: '공개 지문' } },
  ];
  const result = await api.getPracticeProblem(
    '101',
    new global.AbortController().signal,
    'expired-session',
  );
  assert.deepEqual(result, { id: '101', title: '공개 지문' });
  assert.equal(refreshed, 1);
  assert.deepEqual(
    requests.map((r) => r.authorization),
    ['Bearer expired-session', null],
  );
});

test('public catalog retries without credentials and receives no previous personal status', async () => {
  await signIn('expired-session');
  replies = [
    expired,
    expired,
    { status: 200, body: { items: [{ id: '101' }], total: 1 } },
  ];
  const result = await api.listProblems(
    new global.AbortController().signal,
    0,
    20,
    '',
    'number',
    'expired-session',
  );
  assert.equal(requests.length, 2);
  assert.equal(requests[1].authorization, null);
  assert.equal(result.items[0].my_status, undefined);
});

test('late catalog and detail 401s use the token already renewed on focus', async () => {
  await signIn('first');
  const late = Promise.withResolvers();
  const { signal } = new global.AbortController();
  replies = [late.promise, late.promise, login('renewed')];
  const catalog = api.listProblems(signal, 0, 50, '', 'number', 'first');
  const detail = api.getPracticeProblem('1', signal, 'first');
  await session.restoreProblemsSession();
  replies.push(
    { status: 200, body: { items: [{ my_status: 'accepted' }] } },
    { status: 200, body: { my_status: 'unsubmitted' } },
  );
  late.resolve(expired);
  const [list, problem] = await Promise.all([catalog, detail]);
  assert.equal(refreshed, 1);
  assert.deepEqual(
    requests.map((r) => r.authorization),
    ['Bearer first', 'Bearer first', 'Bearer renewed', 'Bearer renewed'],
  );
  assert.equal(list.items[0].my_status, 'accepted');
  assert.equal(problem.my_status, 'unsubmitted');
});

test('late reads cannot retry under a different account or cache a guest response', async () => {
  await signIn('first');
  const late = Promise.withResolvers();
  replies = [late.promise, login('other-token', 'other')];
  const pending = api.getPracticeProblem(
    '1',
    new global.AbortController().signal,
    'first',
  );
  await session.restoreProblemsSession();
  late.resolve(expired);
  await assert.rejects(pending, (error) => error.status === 401);
  assert.equal(requests.length, 1);
  assert.equal(refreshed, 1);
});

test('account lookups also reuse a concurrent renewal without another SSO call', async () => {
  await signIn('first');
  const late = Promise.withResolvers();
  replies = [
    late.promise,
    login('renewed'),
    { status: 200, body: { data: { handle: 'viewer' } } },
  ];
  const pending = api.getProblemsAccount('first');
  await session.restoreProblemsSession();
  late.resolve(expired);
  assert.equal((await pending).handle, 'viewer');
  assert.deepEqual(
    requests.map((r) => r.authorization),
    ['Bearer first', 'Bearer renewed'],
  );
  assert.equal(refreshed, 1);
});

test('an aborted read never retries when the delayed 401 arrives', async () => {
  await signIn('first');
  const late = Promise.withResolvers();
  const controller = new global.AbortController();
  replies = [late.promise, login('renewed')];
  const pending = api.getPracticeProblem('1', controller.signal, 'first');
  await session.restoreProblemsSession();
  controller.abort();
  late.resolve(expired);
  await assert.rejects(pending, (error) => error.status === 401);
  assert.equal(requests.length, 1);
});

test('private submission source never retries anonymously', async () => {
  await signIn('expired-session');
  replies = [expired, expired];
  await assert.rejects(
    api.getPracticeSubmission(
      'expired-session',
      'private-id',
      new global.AbortController().signal,
    ),
  );
  assert.equal(requests.length, 1);
  assert.equal(refreshed, 1);
});

test('suspension errors keep the common account response and do not turn into an anonymous request', async () => {
  replies = [
    {
      status: 401,
      body: {
        detail: { code: 'account_suspended', message: '정지된 계정입니다.' },
      },
    },
  ];
  await assert.rejects(
    api.getPracticeProblem(
      '101',
      new global.AbortController().signal,
      'suspended',
    ),
    (error) => error.code === 'account_suspended',
  );
  assert.equal(requests.length, 1);
  assert.equal(refreshed, 0);
});

test('a submission write stays protected through token refresh and its pending retry', async () => {
  const { getFrontendUpdateSafety } = require('@zoj/frontend-update-ui');
  await signIn('old-session');
  const { promise, resolve } = Promise.withResolvers();
  replies = [expired, login('refreshed-session'), promise];
  const pending = api.submitPracticeSolution(
    'old-session',
    '101',
    'cpp17',
    'int main() {}',
    false,
    false,
  );
  await new Promise((done) => global.setImmediate(done));
  assert.equal(requests.length, 2);
  assert.equal(refreshed, 1);
  assert.ok(getFrontendUpdateSafety().operations > 0);
  resolve({ status: 200, body: { id: 'new', problem_id: '101' } });
  await pending;
  assert.equal(getFrontendUpdateSafety().operations, 0);
});

test('catalog search resolves a padded number but preserves text and longer numbers', async () => {
  for (const [keyword, term] of [
    ['00042', '42'],
    ['00101', '101'],
    ['01012번', '01012번'],
    ['123456', '123456'],
  ]) {
    replies.push({ status: 200, body: { items: [], total: 0 } });
    await api.listProblems(new global.AbortController().signal, 0, 20, keyword);
    assert.equal(
      new global.URL(
        requests.at(-1).url,
        'https://problems.zoj.kr',
      ).searchParams.get('q'),
      term,
    );
  }
});

test('multi-tag catalog and random links use the same search parameters', async () => {
  replies.push(
    { status: 200, body: { items: [], total: 0 } },
    { status: 200, body: { id: '123' } },
  );
  await api.listProblems(
    new global.AbortController().signal,
    0,
    20,
    '',
    undefined,
    undefined,
    '',
    ['strings', 'dp'],
    true,
    { min: 6, max: 15 },
    'sequence_dp',
  );
  await api.randomProblem(['strings', 'dp'], true, {
    range: { min: 6, max: 15 },
    topic: 'sequence_dp',
  });
  for (const req of requests.slice(-2)) {
    const params = new global.URL(req.url, 'https://problems.zoj.kr')
      .searchParams;
    assert.equal(params.get('algorithm'), 'strings,dp');
    assert.equal(params.get('algorithm_match'), 'any');
    assert.equal(params.get('topic'), 'sequence_dp');
    assert.equal(params.get('min_level'), '6');
    assert.equal(params.get('max_level'), '15');
  }
});
