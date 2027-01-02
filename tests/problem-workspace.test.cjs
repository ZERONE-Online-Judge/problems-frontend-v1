const { test, beforeEach, afterEach, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const Module = require('node:module');
const ts = require('typescript');
const { JSDOM } = require('jsdom');
const dom = new JSDOM('<body></body>', {
  url: 'https://problems.zoj.kr/problems/101',
  pretendToBeVisual: true,
  runScripts: 'outside-only',
});
dom.window.eval(
  fs
    .readFileSync(
      path.join(__dirname, '../public/assets/zoj-shared/v11/zoj-avatar.js'),
      'utf8',
    )
    .replace(/^export /gm, ''),
);
global.window = dom.window;
global.document = dom.window.document;
global.FormData = dom.window.FormData;
global.Node = dom.window.Node;
global.IS_REACT_ACT_ENVIRONMENT = true;
window.scrollTo = () => {};
window.HTMLElement.prototype.scrollIntoView = () => {};
window.HTMLDialogElement.prototype.showModal = function () {
  this.open = true;
};
window.HTMLDialogElement.prototype.close = function () {
  this.open = false;
};
const React = require('react');
const { act, createElement: h } = React;
const { createRoot } = require('react-dom/client');
const {
  MemoryRouter,
  Routes,
  Route,
  useLocation,
} = require('react-router-dom');
const { QueryClient, QueryClientProvider } = require('@tanstack/react-query');
let problem, submissions, calls, detailError, files;
let catalogTotal, catalogItems, accountHistory;
const guideKey = 'zoj.problems.workspaceViewGuide.v1:reader-token';
const catalogSettingsPath = '/me/catalog-settings';
const settingsPath = '/me/practice-settings';
const draftPath = '/problems/101/draft';
const baseProblem = {
  id: '101',
  title: '워크스페이스 확인',
  description: '같은 문제 지문',
  input: '',
  output: '',
  examples: [],
  time_limit_ms: 1000,
  memory_limit_mb: 1024,
  created_at: '2026-12-06T00:00:00Z',
  languages: ['cpp17'],
  judging_enabled: true,
  score_mode: 'acm',
  attempted_count: 2,
  solved_count: 1,
  submission_count: 2,
  accepted_count: 1,
  verdict_counts: { accepted: 1 },
  my_status: 'unsubmitted',
};
const apiMocks = {
  requestPublicProblems: async (path) => {
    assert.equal(path, '/problem-algorithms?details=true');
    return [
      {
        id: 'dp',
        label: '다이나믹 프로그래밍',
        aliases: ['Dynamic Programming'],
      },
      { id: 'strings', label: '문자열' },
    ];
  },
  listProblems: async (...args) => {
    calls.push(['catalog', ...args.slice(1)]);
    return { items: catalogItems, total: catalogTotal };
  },
  getPracticeProblem: async (...args) => {
    calls.push(['problem', ...args]);
    return problem;
  },
  getProblemManagementAccess: async () => ({ permissions: [] }),
  listProblemSubmissions: async (...args) => {
    calls.push(['submissions', ...args]);
    return { items: submissions, total: submissions.length };
  },
  listPracticeSubmissions: async (token, signal, offset, limit, problemId) => {
    calls.push(['history', token, offset, limit, problemId]);
    if (accountHistory instanceof Error) throw accountHistory;
    return accountHistory;
  },
  getPracticeSubmission: async (token, id) => {
    calls.push(['source', token, id]);
    if (detailError) throw detailError;
    return {
      ...submissions.find((item) => item.id === id),
      source_code: 'int main() { return 0; }',
    };
  },
  submitPracticeSolution: async (...args) => {
    calls.push(['submit', ...args]);
    return { id: 'new', problem_id: problem.id };
  },
  getCommunityGuide: async () => ({ accepted: true, version: 1 }),
  listCommunityPosts: async (...args) => {
    calls.push(['questions', ...args]);
    return {
      items: [
        {
          post_id: 'question-one',
          problem_id: '101',
          title: '문제 질문 제목',
          body: '질문 본문',
          category: 'question',
          author_handle: 'reader',
          comment_count: 0,
          created_at: '2026-12-06T00:00:00Z',
          can_delete: false,
        },
      ],
      total: 1,
    };
  },
  getCommunityPost: async (id) => ({
    post: {
      post_id: id,
      problem_id: '101',
      title: '문제 질문 제목',
      body: '질문 본문',
      category: 'question',
      author_handle: 'reader',
      comment_count: 0,
      created_at: '2026-12-06T00:00:00Z',
      can_delete: false,
    },
    comments: [],
    comments_total: 0,
  }),
  addCommunityPost: async (token, body) => {
    calls.push(['question-submit', token, body]);
    return { post_id: 'new-question', ...body };
  },
  requestProblems: async (url, options) => {
    if (
      url === settingsPath ||
      url === draftPath ||
      url === catalogSettingsPath
    ) {
      const key = options.token + url;
      const stored =
        files.get(key) ??
        (url === catalogSettingsPath
          ? { revision: 0, page_size: 50 }
          : url === settingsPath
            ? { ...source('domains/practice/usePracticeSettings.ts').defaults }
            : { revision: 0, language: null, code: '' });
      if (options.method === 'PUT') {
        calls.push(['save', key, options.body]);
        if (options.body.revision !== stored.revision) {
          const { ApiClientError } = source('shared/api/errors.ts');
          throw new ApiClientError(409, 'conflict', 'Conflict');
        }
        const revision = stored.revision + 1;
        files.set(key, { ...options.body, revision });
        return { revision };
      }
      return global.structuredClone(stored);
    }
    if (url === '/me/bookmarks') return [];
    if (url === '/problems/101/bookmark') {
      calls.push(['bookmark', options.method, options.token]);
      return options.method === 'PUT' ? ['101'] : [];
    }
    return { items: [], total: 0 };
  },
  problemPath: (id) => '/problems/' + encodeURIComponent(id),
  practiceSubmissionResubmitPath: (item) =>
    '/problems/' + item.problem_id + '?view=submit&submission_id=' + item.id,
  postPath: (id) => '/problems/community/' + id,
};
const cache = new Map();
function source(relative) {
  const filename = path.resolve(__dirname, '../src', relative);
  if (cache.has(filename)) return cache.get(filename).exports;
  const loaded = new Module(filename, module);
  loaded.filename = filename;
  loaded.paths = Module._nodeModulePaths(path.dirname(filename));
  const native = loaded.require.bind(loaded);
  loaded.require = (id) => {
    if (id.endsWith('.css')) return {};
    if (id.endsWith('?raw'))
      return fs.readFileSync(
        path.resolve(
          __dirname,
          '../src',
          id.replace(/^@\//, '').replace(/\?raw$/, ''),
        ),
        'utf8',
      );
    if (id.endsWith('/judgeCatalog.ts'))
      return require('../src/shared/judgeCatalog.ts');
    if (id === '@/domains/practice/api') return apiMocks;
    if (id === '@/domains/identityAccess/queryIdentity')
      return {
        tokenQueryIdentity: (token) =>
          token === 'second-session-token' ? 'reader-token' : token || 'guest',
      };
    if (id === '@/auth/session')
      return {
        problemsLoginUrl: (next) => '/login?next=' + encodeURIComponent(next),
        zojSsoAccountUrl: (next) =>
          'https://sso.zoj.kr/account?client=problems&next=' +
          encodeURIComponent(next),
        accountIdentityLabel: '아이디',
      };
    if (id === '@/shared/ui/useConfirmation' && !filename.endsWith('/ProblemDetail.tsx'))
      return {
        __esModule: true,
        default: () => ({ confirm: async () => true, dialog: null }),
      };
    if (id === '@/shared/ui/MarkdownPreview')
      return {
        __esModule: true,
        default: ({ statement }) => h('p', null, statement),
      };
    if (id === '@/shared/ui/CodeEditor')
      return {
        __esModule: true,
        default: ({ value, onChange, disabled }) =>
          h('textarea', {
            'aria-label': '제출 코드',
            value,
            disabled,
            onChange: (event) => onChange(event.target.value),
          }),
      };
    if (id === '@/components/problem/ProblemSubmitPanel')
      return {
        __esModule: true,
        default: (props) =>
          h(
            'aside',
            { 'data-submit-panel': true },
            h(
              'select',
              {
                'aria-label': '제출 언어',
                value: props.language,
                onChange: (event) => props.onLanguageChange(event.target.value),
              },
              props.allowedLanguages.map((id) =>
                h('option', { key: id, value: id }, id),
              ),
            ),
            h('textarea', {
              'aria-label': '제출 코드',
              value: props.sourceCode,
              onChange: (event) => props.onSourceCodeChange(event.target.value),
            }),
            props.beforeSubmit,
            h(
              'button',
              { type: 'button', onClick: props.onSubmit },
              '제출하기',
            ),
          ),
      };
    if (id === '@zoj/problem-workspace-ui')
      return {
        ...require('@zoj/problem-workspace-ui'),
        ResizableProblemWorkspace: ({ statement, editor, mode }) =>
          h(
            'div',
            { 'data-workspace-mode': mode },
            h('div', { hidden: mode === 'submit' }, statement),
            h('div', { hidden: mode === 'problem' }, editor),
          ),
        WorkspaceViewControls: ({ value, onChange, canUseEditor }) =>
          h(
            'div',
            { role: 'group', 'aria-label': '문제 화면 구성' },
            ...[
              ['combined', '전체'],
              ['problem', '문제만'],
              ['submit', '코드만'],
            ].map(([mode, label]) =>
              h(
                'button',
                {
                  key: mode,
                  type: 'button',
                  disabled: mode !== 'problem' && !canUseEditor,
                  'aria-pressed': value === mode,
                  onClick: () => onChange(mode),
                },
                label,
              ),
            ),
          ),
      };
    if (id.startsWith('@/') || id.startsWith('.')) {
      const base = id.startsWith('@/')
        ? path.resolve(__dirname, '../src', id.slice(2))
        : path.resolve(path.dirname(filename), id);
      const target = [base, base + '.ts', base + '.tsx'].find((file) =>
        fs.existsSync(file),
      );
      assert.ok(target, `Cannot resolve ${id}`);
      if (target === path.resolve(__dirname, '../src/domains/practice/api.ts'))
        return apiMocks;
      return source(path.relative(path.resolve(__dirname, '../src'), target));
    }
    return native(id);
  };
  cache.set(filename, loaded);
  loaded._compile(
    // Match the shipped default without requiring Vite's import.meta transform
    // in this existing CommonJS workspace fixture. Enabled adapters have their
    // own authorization tests and browser protocol checks.
    ts.transpileModule(
      fs
        .readFileSync(filename, 'utf8')
        .replaceAll('import.meta.env.VITE_LSP_ENABLED', "'false'")
        .replaceAll(
          'import.meta.env.VITE_ZOJ_SSO_ORIGIN',
          relative === 'domains/practice/accountProfile.ts'
            ? "'https://sso.zoj.kr'"
            : 'undefined',
        )
        .replaceAll('import.meta.env.VITE_ZOJ_EDITOR_URL', 'undefined'),
      {
        compilerOptions: {
          module: ts.ModuleKind.CommonJS,
          jsx: ts.JsxEmit.ReactJSX,
          target: ts.ScriptTarget.ES2022,
          esModuleInterop: true,
        },
      },
    ).outputText,
    filename,
  );
  return loaded.exports;
}
const Detail = source('pages/problems/ProblemDetail.tsx').default;
const privacy = source('domains/practice/problemWorkspace.ts');
let root, client;
const signedIn = {
  token: 'reader-token',
  pending: false,
  profile: { handle: 'reader', is_service_master: false },
  retry: () => {},
};
const guest = { pending: false, retry: () => {} };
function Location() {
  const loc = useLocation();
  return h('output', { 'data-location': true }, loc.pathname + loc.search);
}
async function mount(access = guest, url = '/problems/101', promotion = null) {
  await act(async () =>
    root.render(
      h(
        QueryClientProvider,
        { client },
        h(
          MemoryRouter,
          { initialEntries: [url] },
          h(
            Routes,
            null,
            h(Route, {
              path: '/problems/:problemId',
              element: h(
                React.Fragment,
                null,
                h(Detail, { access }),
                promotion,
                h(Location),
              ),
            }),
          ),
        ),
      ),
    ),
  );
  await flush();
}
async function flush() {
  await act(async () => new Promise((done) => global.setTimeout(done, 15)));
}
function button(label) {
  return [...document.querySelectorAll('button')].find(
    (el) => el.textContent.trim() === label,
  );
}
async function click(el) {
  assert.ok(el);
  await act(async () => el.click());
  await flush();
}
function nav(label) {
  return [...document.querySelector('[aria-label="문제 메뉴"]').children].find(
    (el) => el.textContent === label,
  );
}
function location() {
  return document.querySelector('[data-location]').textContent;
}
beforeEach(() => {
  accountHistory = {
    items: [{ problem_id: '42', status: 'wrong_answer' }],
    total: 1,
  };
  catalogTotal = 0;
  catalogItems = [];
  problem = { ...baseProblem };
  submissions = [];
  calls = [];
  files = new Map();
  detailError = null;
  window.localStorage.clear();
  document.body.innerHTML = '<main></main>';
  root = createRoot(document.querySelector('main'));
  client = new QueryClient({
    defaultOptions: {
      queries: { retry: false, gcTime: Infinity, refetchOnWindowFocus: false },
      mutations: { gcTime: Infinity },
    },
  });
});
afterEach(async () => {
  await act(async () => root.unmount());
  client.clear();
});
after(() => dom.window.close());

test('profile awards follow the signed-in owner and clear on account changes', async (t) => {
  const { ProfileViewer } = source('domains/practice/accountProfile.ts');
  const { ProfileContests } = source('components/common/ProfileContests.tsx');
  const requests = [];
  const base = { start: '2026-05-28', division: 'Open', scoring: 'icpc' };
  t.mock.method(global, 'fetch', async (url, options) => {
    requests.push([url.pathname + url.search, options.credentials]);
    if (url.pathname.startsWith('/api/public/'))
      return global.Response.json({ data: { contests: [] } });
    return global.Response.json({
      data: {
        account_id: 'owner',
        contests: [
          {
            ...base,
            title: 'Final',
            ended: true,
            medal: 'silver',
            rank: 2,
            teams: 10,
            score: 0,
          },
          { ...base, title: 'Hidden', ended: true },
          { ...base, title: 'Live', ended: false },
        ],
      },
    });
  });
  async function render(viewer) {
    await act(async () =>
      root.render(
        h(
          QueryClientProvider,
          { client },
          h(
            ProfileViewer,
            { value: viewer },
            h(ProfileContests, { handle: 'author' }),
          ),
        ),
      ),
    );
    await flush();
  }
  await render(undefined);
  assert.equal(requests.length, 0);
  await render({ id: 'owner', handle: 'author' });
  assert.deepEqual(requests, [
    ['/api/account/contests?handle=author', 'include'],
  ]);
  assert.equal(
    document.querySelector('.solver-contests header [data-medal=silver]')
      .textContent,
    '은상 1',
  );
  assert.match(document.body.textContent, /2위 \/ 10팀0문제 해결/);
  assert.match(document.body.textContent, /순위 미공개/);
  assert.match(document.body.textContent, /진행 중/);

  await render({ id: 'reader', handle: 'other' });
  assert.deepEqual(requests.at(-1), [
    '/api/public/contest-history/author',
    'omit',
  ]);
  assert.match(document.body.textContent, /공개된 대회 기록이 없습니다/);
  assert.doesNotMatch(document.body.textContent, /Final|Hidden|Live|은상/);
  await render({ id: 'stale', handle: 'author' });
  assert.match(document.body.textContent, /대회 기록을 불러오지 못했습니다/);
  assert.doesNotMatch(document.body.textContent, /Final|Hidden|Live|은상/);
  await render(null);
  assert.deepEqual(requests.at(-1), [
    '/api/public/contest-history/author',
    'omit',
  ]);
  assert.match(document.body.textContent, /공개된 대회 기록이 없습니다/);
});

test('problem search prioritizes the exact number and leaves the parent form alone', async () => {
  const { ProblemSearchDialog } = await import('@zoj/problem-search-ui');
  const { QueryClientProvider: Provider } =
    await import('@tanstack/react-query');
  const selected = [];
  const searches = [];
  function Form() {
    const [open, setOpen] = React.useState(true);
    return h(
      'form',
      { onSubmit: () => assert.fail('search submitted parent form') },
      open &&
        h(ProblemSearchDialog, {
          initial: '#21',
          queryKey: ['test-search'],
          search: async (q, page) => {
            searches.push([q, page]);
            return {
              items: [
                { id: '2', title: '문제 21번 예제' },
                { id: '21', title: '정렬' },
              ],
              total: 2,
            };
          },
          onClose: () => setOpen(false),
          onSelect: (row) => selected.push(row.id),
        }),
    );
  }
  await act(async () => root.render(h(Provider, { client }, h(Form))));
  await flush();
  assert.deepEqual(searches, [['21', 0]]);
  const field = document.querySelector('dialog [role="combobox"]');
  assert.equal(document.activeElement, field);
  assert.match(
    document.querySelector('[role="option"][aria-selected=true]').textContent,
    /정렬/,
  );
  await act(async () =>
    field.dispatchEvent(
      new window.KeyboardEvent('keydown', {
        key: 'Enter',
        bubbles: true,
        cancelable: true,
      }),
    ),
  );
  assert.deepEqual(selected, ['21']);
  assert.equal(document.querySelector('dialog'), null);
  assert.equal(document.body.style.overflow, '');
});

async function mountCatalog(access, url = '/problems', key = 'catalog') {
  const Catalog = source('pages/problems/ProblemCatalog.tsx').default;
  await act(async () =>
    root.render(
      h(
        QueryClientProvider,
        { client },
        h(
          MemoryRouter,
          { key, initialEntries: [url] },
          h(Catalog, { access }),
          h(Location),
        ),
      ),
    ),
  );
  await flush();
}
const catalogRequests = () => calls.filter(([kind]) => kind === 'catalog');
const sizeButton = () =>
  document.querySelector('button[aria-label="페이지당 문제 수"]');
async function selectCatalogSize(size) {
  await click(sizeButton());
  const options = [...document.querySelectorAll('.zoj-select-option')];
  assert.deepEqual(
    options.map((o) => o.textContent),
    ['10개', '20개', '30개', '50개', '100개'],
  );
  await click(options.find((o) => o.textContent === size + '개'));
}

test('catalog keeps event names below titles and judge badges beside them', async () => {
  catalogItems = [
    { ...baseProblem, source_kind: 'contest', source_label: '2026 HEPC' },
    {
      ...baseProblem,
      id: '102',
      source_kind: 'editor',
      author_name: 'admin',
      score_mode: 'ioi',
      interactive: true,
    },
    {
      ...baseProblem,
      id: '103',
      source_kind: 'editor',
      source_label: '2019 BAPC',
      judging_enabled: false,
    },
  ];
  catalogTotal = catalogItems.length;
  await mountCatalog(guest);
  const [contest, combined, preparing] = document.querySelectorAll(
    '.practice-catalog-title',
  );
  assert.equal(
    contest.querySelector('.practice-catalog-source').textContent,
    '2026 HEPC',
  );
  assert.equal(contest.querySelector('.catalog-badge'), null);
  assert.equal(combined.querySelector('.practice-catalog-source'), null);
  assert.deepEqual(
    Array.from(
      combined.querySelectorAll('.practice-catalog-heading a ~ .catalog-badge'),
      (b) => b.textContent,
    ),
    ['부분점수', '인터랙티브'],
  );
  assert.equal(combined.querySelector('a').textContent, baseProblem.title);
  assert.equal(
    preparing.querySelector('.practice-catalog-source').textContent,
    '2019 BAPC',
  );
  assert.equal(
    preparing.querySelector('.catalog-badge').textContent,
    '채점 준비 중',
  );
  assert.doesNotMatch(
    document.querySelector('.practice-catalog-table').textContent,
    /대회 출제|에디터 출제|admin/,
  );
});

test('lists show scored attempts on one badge and preserve other statuses', async () => {
  const scored = { ...baseProblem, score_mode: 'ioi', max_score: 100 };
  catalogItems = [
    { ...scored, id: '101', my_status: 'accepted', my_score: 100 },
    { ...scored, id: '102', my_status: 'wrong_answer', my_score: 75 },
    { ...scored, id: '103', my_status: 'wrong_answer', my_score: 0 },
    { ...scored, id: '104', my_status: 'pending', my_score: null },
    { ...scored, id: '105' },
    { ...baseProblem, id: '106', my_status: 'accepted', my_score: 100 },
    {
      ...scored,
      id: '107',
      my_status: 'accepted',
      my_score: 15,
      my_score_max: 15,
    },
  ];
  catalogTotal = catalogItems.length;
  await mountCatalog(signedIn);
  const badges = [
    ...document.querySelectorAll('.catalog-title-row > .practice-solve-state'),
  ];
  assert.deepEqual(
    badges.map((el) => [el.textContent, el.dataset.scoreTone]),
    [
      ['100점', 'success'],
      ['75점', 'partial'],
      ['0점', 'danger'],
      ['채점 중', undefined],
      ['미제출', undefined],
      ['정답', undefined],
      ['15점', 'success'],
    ],
  );
  assert.equal(badges[1].title, '부분 정답 · 75 / 100점');
  assert.equal(badges[6].title, '정답 · 15 / 15점');
});

test('catalog pairs both limits with labels in the mobile card', async () => {
  catalogItems = [
    { ...baseProblem, time_limit_ms: 1500, memory_limit_mb: 1024 },
  ];
  catalogTotal = catalogItems.length;
  await mountCatalog(guest);
  const row = document.querySelector('.practice-catalog-table tbody tr');
  assert.deepEqual(
    Array.from(row.querySelectorAll('.col-limit'), (cell) => [
      cell.dataset.label,
      cell.textContent,
    ]),
    [
      ['시간 제한', '1.5초'],
      ['메모리 제한', '1,024 MB'],
    ],
  );
});

const catalogPageSummary = () =>
  document.querySelector('.practice-catalog-footer .practice-pager__summary')
    ?.textContent;

test('catalog uses the numbered status pager and keeps filters on direct jumps', async () => {
  catalogTotal = 103;
  const path = '/problems?q=sort&sort=popular';
  await mountCatalog(guest, path);
  const pager = () => document.querySelector('.practice-catalog-footer nav');
  const current = () => pager().querySelector('[aria-current="page"]');
  assert.equal(catalogPageSummary(), '현재 1 / 총 3페이지');
  assert.deepEqual(
    [...pager().querySelectorAll('button')].map((el) => el.textContent),
    ['이전', '1', '2', '3', '다음'],
  );
  assert.equal(button('이전').disabled, true);
  assert.equal(current().disabled, true);
  await click(pager().querySelector('[aria-label="3페이지"]'));
  assert.equal(location(), path + '&page=3');
  assert.deepEqual(catalogRequests().at(-1).slice(1, 3), [100, 50]);
  assert.equal(catalogPageSummary(), '현재 3 / 총 3페이지');
  assert.equal(current().textContent, '3');
  assert.equal(button('다음').disabled, true);
  await click(pager().querySelector('[aria-label="1페이지"]'));
  assert.equal(location(), path);
});

test('catalog page size follows the account and keeps the first visible problem within the new page', async () => {
  catalogTotal = 162;
  const path = '/problems?q=sort&sort=popular&state=solved';
  const key = 'reader-token' + catalogSettingsPath;
  files.set(key, { revision: 3, page_size: 30 });
  await mountCatalog(signedIn, path + '&page=4');
  assert.equal(sizeButton().textContent, '30개');
  assert.equal(catalogPageSummary(), '현재 4 / 총 6페이지');
  assert.deepEqual(
    catalogRequests().map((c) => c.slice(1, 3)),
    [[90, 30]],
  );
  await selectCatalogSize(50);
  assert.equal(location(), path + '&page=2');
  assert.equal(catalogPageSummary(), '현재 2 / 총 4페이지');
  assert.deepEqual(
    catalogRequests().map((c) => c.slice(1, 3)),
    [
      [90, 30],
      [50, 50],
    ],
  );
  assert.deepEqual(catalogRequests().at(-1), [
    'catalog',
    50,
    50,
    'sort',
    'popular',
    'reader-token',
    'solved',
    [],
    false,
    undefined,
    undefined,
  ]);
  await click(button('다음'));
  assert.deepEqual(catalogRequests().at(-1).slice(1, 3), [100, 50]);
  assert.equal(catalogPageSummary(), '현재 3 / 총 4페이지');
  await act(async () => new Promise((r) => global.setTimeout(r, 200)));
  assert.deepEqual(files.get(key), { revision: 4, page_size: 50 });
  await mountCatalog({ ...signedIn, token: 'another-token' });
  assert.equal(sizeButton().textContent, '50개');
  await mountCatalog(signedIn);
  assert.equal(sizeButton().textContent, '50개');
});

test('guest page size survives revisits and short results, with no account writes', async () => {
  await mountCatalog(guest);
  assert.equal(sizeButton().textContent, '50개');
  await selectCatalogSize(100);
  assert.equal(sizeButton().textContent, '100개');
  assert.deepEqual(catalogRequests().at(-1).slice(1, 3), [0, 100]);
  await mountCatalog(guest, '/problems?q=one', 'revisit');
  assert.equal(sizeButton().textContent, '100개');
  await mountCatalog(signedIn);
  assert.equal(sizeButton().textContent, '50개');
  assert(!calls.some((c) => c[0] === 'save'));
});

test('catalog falls back on invalid storage and bounds pages after the result set shrinks', async () => {
  catalogTotal = 51;
  window.localStorage.setItem('zoj.problems.guest.catalogPageSize.v1', '2000');
  await mountCatalog(guest, '/problems?sort=popular&page=45');
  await flush();
  assert.equal(location(), '/problems?sort=popular&page=2');
  assert.equal(catalogPageSummary(), '현재 2 / 총 2페이지');
  assert.equal(sizeButton().textContent, '50개');
  assert.equal(button('다음').disabled, true);
  await selectCatalogSize(100);
  assert.equal(location(), '/problems?sort=popular');
  assert.equal(sizeButton().textContent, '100개');
  assert.equal(button('다음'), undefined);
  assert.equal(catalogPageSummary(), '현재 1 / 총 1페이지');
});

test('an empty catalog has no fictitious page', async () => {
  await mountCatalog(guest, '/problems?q=empty');
  assert.equal(catalogPageSummary(), undefined);
});

const chooseCatalog = async (name, label) => {
  await click(document.querySelector(`button[aria-label="${name}"]`));
  await click(
    [...document.querySelectorAll('.zoj-select-option')].find(
      (x) => x.textContent === label,
    ),
  );
};

test('the catalog opens in number order and keeps both difficulty orders on one tab', async () => {
  catalogTotal = 162;
  await mountCatalog(guest);
  const active = () =>
    document.querySelector('.catalog-orders [aria-pressed="true"]').textContent;
  const sortLabel = () =>
    document.querySelector('button[aria-label="문제 정렬"]').textContent.trim();
  assert.deepEqual(
    [...document.querySelectorAll('.catalog-orders button')].map(
      (node) => node.textContent,
    ),
    ['전체', '북마크', '난이도순', '최근 공개', '인기 문제', '오답 많은 문제'],
  );
  assert.equal(active(), '전체');
  assert.equal(sortLabel(), '번호 오름차순');
  assert.equal(catalogRequests().at(-1)[4], 'number');
  await click(button('다음'));
  await click(button('난이도순'));
  assert.equal(location(), '/problems?sort=difficulty_asc');
  assert.equal(active(), '난이도순');
  assert.equal(sortLabel(), '난이도 오름차순');
  assert.equal(catalogRequests().at(-1)[4], 'difficulty_asc');
  await click(button('다음'));
  assert.equal(location(), '/problems?sort=difficulty_asc&page=2');
  await chooseCatalog('문제 정렬', '난이도 내림차순');
  assert.equal(active(), '난이도순');
  assert.equal(location(), '/problems?sort=difficulty_desc');
  await click(button('전체'));
  assert.equal(location(), '/problems');
  assert.equal(active(), '전체');
  assert.equal(sortLabel(), '번호 오름차순');
  assert.equal(catalogRequests().at(-1)[4], 'number');
});

test('recent, popular and most missed tabs mirror the sort menu without conflating descending numbers', async () => {
  catalogTotal = 162;
  await mountCatalog(guest, '/problems?min_level=6&max_level=15');
  await click(document.querySelector('button[aria-label="문제 정렬"]'));
  const items = [...document.querySelectorAll('.zoj-select-option')];
  assert.deepEqual(
    items.map((o) => o.textContent),
    [
      '번호',
      '난이도',
      '공개일',
      '인기도',
      '오답 수',
      '제출 수',
      '정답 수',
      '맞힌 사람',
      '정답 비율',
      '시도 인원',
      '인원별 해결률',
    ].flatMap((key) => [key + ' 오름차순', key + ' 내림차순']),
  );
  await click(items[0]);
  for (const [tab, metric, sort, reverse] of [
    ['최근 공개', '공개일', 'latest', 'oldest'],
    ['인기 문제', '인기도', 'popular', 'least_popular'],
    ['오답 많은 문제', '오답 수', 'most_missed', 'least_missed'],
  ]) {
    const label = metric + ' 내림차순';
    await click(button(tab));
    assert.equal(
      document
        .querySelector('button[aria-label="문제 정렬"]')
        .textContent.trim(),
      label,
    );
    assert.equal(catalogRequests().at(-1)[4], sort);
    await chooseCatalog('문제 정렬', metric + ' 오름차순');
    assert.equal(catalogRequests().at(-1)[4], reverse);
    assert.equal(
      document.querySelector('.catalog-orders [aria-pressed="true"]')
        .textContent,
      tab,
    );
    await chooseCatalog('문제 정렬', '번호 내림차순');
    assert.equal(
      location(),
      '/problems?min_level=6&max_level=15&sort=number_desc',
    );
    assert.equal(catalogRequests().at(-1)[4], 'number_desc');
    await chooseCatalog('문제 정렬', label);
    assert.equal(
      document.querySelector('.catalog-orders [aria-pressed="true"]')
        .textContent,
      tab,
    );
    assert.equal(location(), '/problems?min_level=6&max_level=15&sort=' + sort);
  }
});

test('bookmarks filter the same catalog and release the account scope on other tabs', async () => {
  await mountCatalog(signedIn, '/problems?q=sort&sort=popular&page=3');
  const selected = () =>
    document.querySelector('.catalog-orders [aria-pressed="true"]').textContent;
  assert.equal(selected(), '인기 문제');
  await click(button('북마크'));
  assert.equal(selected(), '북마크');
  assert.equal(location(), '/problems?q=sort&state=marked');
  assert.deepEqual(calls.filter(([kind]) => kind === 'catalog').at(-1), [
    'catalog',
    0,
    50,
    'sort',
    'number',
    'reader-token',
    'marked',
    [],
    false,
    undefined,
    undefined,
  ]);
  await click(button('최근 공개'));
  assert.equal(selected(), '최근 공개');
  assert.equal(location(), '/problems?q=sort&sort=latest');
});

test('only the ZOJ menu handles labels, keys and taps while preserving form data', async () => {
  const Select = source('shared/ui/Select.tsx').default;
  const changes = [];
  await act(async () =>
    root.render(
      h(
        'form',
        null,
        h('label', { htmlFor: 'font' }, '지문 글자'),
        h(
          Select,
          {
            id: 'font',
            name: 'size',
            defaultValue: '16',
            onChange: (e) => changes.push(e.currentTarget.value),
          },
          h('option', { value: '', hidden: true }, '16px'),
          h('option', { value: '16' }, '16px'),
          h('option', { value: '17', disabled: true }, '17px'),
          h('option', { value: '18' }, '18px'),
        ),
      ),
    ),
  );
  const form = document.querySelector('form');
  const native = form.querySelector('select');
  const trigger = form.querySelector('button[role="combobox"]');
  const list = () => document.querySelector('[role="listbox"]');
  const key = async (key) =>
    act(async () =>
      trigger.dispatchEvent(
        new window.KeyboardEvent('keydown', {
          key,
          bubbles: true,
          cancelable: true,
        }),
      ),
    );
  assert.equal(native.hidden, true);
  assert.equal(native.hasAttribute('inert'), true);
  assert.equal(document.querySelector('label').control, trigger);
  await click(form.querySelector('label'));
  assert.equal(document.activeElement, trigger);
  assert.equal(document.querySelectorAll('[role="listbox"]').length, 1);
  assert.equal(list().querySelectorAll('[role="option"]').length, 3);
  await key('ArrowDown');
  await key('Enter');
  assert.equal(list(), null);
  assert.equal(document.activeElement, trigger);
  assert.equal(trigger.textContent, '18px');
  assert.equal(new window.FormData(form).get('size'), '18');
  await click(trigger);
  await key('Escape');
  assert.equal(list(), null);
  await click(trigger);
  await act(async () =>
    document.body.dispatchEvent(
      new window.MouseEvent('pointerdown', { bubbles: true }),
    ),
  );
  assert.equal(list(), null);
  assert.deepEqual(changes, ['18']);
  await act(async () => form.reset());
  assert.equal(trigger.textContent, '16px');
});

test('statement shows the original title and license, contest, then author', async () => {
  problem.source_label = 'Alberta Collegiate Programming Contest 2023';
  problem.source_path = {
    series_id: 32,
    name: 'Alberta CPC',
    year: 2023,
    end_year: null,
    sections: [],
  };
  problem.source = [
    '[OBD Codes](https://open.kattis.com/problems/obdcodes)',
    'Wenli Looi',
    problem.source_label,
    '[CC-BY-SA-3.0](https://creativecommons.org/licenses/by-sa/3.0/)',
  ].join(' · ');
  await mount();
  const [heading, origin, author] = document.querySelectorAll(
    '.practice-source > div',
  );
  assert.match(heading.textContent, /OBD Codes/);
  assert.match(
    heading.querySelector('.practice-source-license').textContent,
    /CC-BY-SA-3\.0/,
  );
  assert.equal(origin.textContent, 'Alberta CPC›2023');
  assert.equal(author.textContent, 'Wenli Looi');
});

test('the statement toolbar restores language and font preferences independently', async () => {
  problem.default_language = 'ko';
  problem.statement_translations = {
    en: { title: 'Problem', description: 'English statement' },
  };
  const key = 'reader-token' + settingsPath;
  files.set(key, {
    ...source('domains/practice/usePracticeSettings.ts').defaults,
    revision: 2,
    statement_font: 21,
    statement_language: 'en',
    editor_font: 13,
  });
  await mount(signedIn);
  const toolbar = document.querySelector('.zoj-workspace-font-toolbar');
  const language = toolbar.querySelector('select[aria-label="지문 언어"]');
  const size = toolbar.querySelector('select[aria-label="지문 글자 크기"]');
  const article = document.querySelector('.practice-detail-document');
  const scope = article.closest('.zoj-statement-typography');
  assert.equal(language.value, 'en');
  assert.equal(size.value, '21');
  assert.equal(
    scope.style.getPropertyValue('--zoj-statement-font-size'),
    '21px',
  );
  assert.equal(article.querySelector('select'), null);
  assert.equal(article.lang, 'en');
  await act(async () => {
    language.value = 'ko';
    language.dispatchEvent(new window.Event('change', { bubbles: true }));
  });
  assert.equal(article.lang, 'ko');
  assert.equal(size.value, '21');
  assert.equal(language.selectedOptions[0].label, '한국어');
  assert.doesNotMatch(language.textContent, /기본/);
  assert.equal(
    toolbar.querySelector('button[aria-label="지문 글자 크기 기본값으로"]'),
    null,
  );
  await click(toolbar.querySelector('button[aria-label="지문 글자 크기"]'));
  const options = [...document.querySelectorAll('.zoj-select-option')];
  const normal = options.filter((option) => option.textContent === '16px');
  assert.equal(normal.length, 1);
  await click(normal[0]);
  assert.equal(size.value, '16');
  assert.equal(
    scope.style.getPropertyValue('--zoj-statement-font-size'),
    '16px',
  );
  await act(
    async () => new Promise((resolve) => global.setTimeout(resolve, 200)),
  );
  assert.equal(files.get(key).editor_font, 13);
  assert.equal(files.get(key).statement_font, 16);
  assert.equal(files.get(key).statement_language, 'ko');
});

test('anonymous readers keep a full-width statement and only private tabs or code layouts disabled', async () => {
  await mount();
  assert.equal(document.querySelector('select[aria-label="지문 언어"]'), null);
  assert.deepEqual(
    [...document.querySelector('[aria-label="문제 메뉴"]').children].map(
      (el) => el.textContent,
    ),
    ['문제', '내 제출', '채점현황', '질문', '풀이통계'],
  );
  assert.equal(nav('내 제출').disabled, true);
  assert.equal(
    nav('채점현황').getAttribute('href'),
    '/problems/101?view=status',
  );
  assert.equal(button('전체').disabled, true);
  assert.equal(button('코드만').disabled, true);
  assert.equal(
    document.querySelector('[data-workspace-mode]').dataset.workspaceMode,
    'problem',
  );
  assert.equal(document.querySelector('[data-submit-panel]'), null);
  await click(nav('질문'));
  assert.equal(location(), '/problems/101?view=questions');
  assert.match(document.querySelector('h1').textContent, /워크스페이스 확인/);
  assert.equal(button('질문 작성').disabled, true);
  const question = [...document.querySelectorAll('a')].find((el) =>
    el.textContent.includes('문제 질문 제목'),
  );
  await click(question);
  assert.equal(location(), '/problems/101?view=questions&post_id=question-one');
  assert.match(document.body.textContent, /질문 본문/);
  assert.ok(document.querySelector('[aria-label="문제 메뉴"]'));
  assert.equal(
    calls.filter(([kind]) => kind === 'source' || kind === 'submissions')
      .length,
    0,
  );
});

test('the service handle has a single logo and no profile or tier', async () => {
  const { default: Handle, ProfileDialog } = source(
    'components/common/AccountHandle.tsx',
  );
  await act(async () =>
    root.render(
      h(
        React.Fragment,
        {},
        h(
          Handle,
          {
            handle: 'admin',
            user: { user_tier: '골드 IV', service_admin: true },
          },
          '@admin',
        ),
        h(ProfileDialog, { handle: 'admin', close: () => {} }),
      ),
    ),
  );
  assert.equal(document.querySelector('main').textContent, '@admin');
  assert.equal(document.querySelectorAll('img[alt="ZOJ"]').length, 1);
  assert.equal(
    document.querySelector(
      'button, [role="dialog"], .zoj-tier, zoj-service-master-badge',
    ),
    null,
  );
});

test('public submission marks follow the author, not the viewer', async () => {
  submissions = ['staff', 'reader'].map((handle, i) => ({
    id: handle,
    submission_number: i + 1,
    problem_id: '101',
    language: 'cpp17',
    status: 'accepted',
    created_at: '2026-12-06T00:00:00Z',
    author_handle: handle,
    service_admin: i === 0,
    user_tier: i === 0 ? '골드 IV' : '새싹',
  }));
  await mount(signedIn, '/problems/101?view=status');
  const names = document.querySelectorAll(
    '.practice-table-handle .solver-name',
  );
  assert.equal(names[0].firstElementChild.title, 'ZOJ 티어 골드 IV');
  assert.equal(names[0].firstElementChild.dataset.source, 'zoj');
  assert.equal(names[1].firstElementChild.dataset.source, 'zoj');
  assert.equal(names[0].querySelector('.zoj-tier').dataset.rank, '4');
  assert.equal(names[1].firstElementChild.title, 'ZOJ 티어 새싹');
  assert.ok(names[1].querySelector('.solver-tier-icon > svg'));
  const marks = document.querySelectorAll(
    '.practice-table-handle zoj-service-master-badge',
  );
  assert.equal(marks.length, 1);
  assert.equal(
    marks[0].closest('.practice-table-handle').textContent,
    '@staff',
  );
});

test('guests see the problem feed without a session or links to source', async () => {
  submissions = [
    {
      id: 'public-result',
      submission_number: 2,
      problem_id: '101',
      language: 'cpp17',
      status: 'accepted',
      author_handle: 'author',
      created_at: '2026-12-06T00:00:00Z',
      code_public: true,
      can_view_source: false,
      source_access_reason: 'sign_in_required',
    },
  ];
  await mount(guest);
  await click(nav('채점현황'));
  assert.equal(location(), '/problems/101?view=status');
  assert.equal(nav('내 제출').disabled, true);
  const call = calls.find(([kind]) => kind === 'submissions');
  assert.deepEqual(call.slice(1, 4), [undefined, '101', 'all']);
  assert.equal(
    document.querySelector('.practice-submission-number').textContent,
    '2',
  );
  const action = document.querySelector('.practice-source-action');
  assert.equal(action.disabled, true);
  assert.match(action.title, /로그인/);
  assert.ok(!calls.some(([kind]) => ['source', 'history'].includes(kind)));
});

test('guest deep links preserve public status and shortest ordering', async () => {
  await mount(guest, '/problems/101?view=status&sort=shortest');
  const call = calls.find(([kind]) => kind === 'submissions');
  assert.equal(call.at(-1), 'shortest');
  assert.equal(call.at(-2).status, 'accepted');
  assert.equal(nav('채점현황').getAttribute('aria-current'), 'page');
});

test('only the owner can edit sharing and a failed save can be retried', async (t) => {
  const mine = {
    id: 'mine',
    submission_number: 234,
    problem_id: '101',
    language: 'cpp17',
    status: 'wrong_answer',
    is_own: true,
    created_at: '2026-12-06T00:00:00Z',
    code_public: false,
  };
  submissions = [
    mine,
    { ...mine, id: 'other', submission_number: 233, is_own: false },
  ];
  const writes = [];
  apiMocks.updateSubmissionSharing = async (...args) => {
    writes.push(args);
    if (writes.length === 1) throw new Error('offline');
    const flags = { code_public: true, code_public_only_when_accepted: true };
    submissions = [{ ...mine, ...flags }, submissions[1]];
    return flags;
  };
  t.after(() => {
    delete apiMocks.updateSubmissionSharing;
  });
  await mount(signedIn, '/problems/101?view=status');
  await waitForResults();
  const edit = () => document.querySelector('button.practice-code-sharing');
  assert.equal(
    document.querySelectorAll('button.practice-code-sharing').length,
    1,
  );
  await click(edit());
  assert.ok(button('저장').disabled);
  await click(document.querySelector('input[value="public"]'));
  await click(button('취소'));
  assert.equal(writes.length, 0);
  await click(edit());
  assert.ok(document.querySelector('input[value="private"]').checked);
  await click(document.querySelector('input[value="accepted"]'));
  await click(button('저장'));
  assert.ok(document.querySelector('.practice-sharing-error'));
  assert.equal(edit().textContent, '비공개');
  await click(button('저장'));
  assert.deepEqual(writes, Array(2).fill([signedIn.token, 'mine', 'accepted']));
  assert.equal(document.querySelector('.practice-sharing-options'), null);
  assert.equal(edit().textContent, '정답 시 공개');
  assert.equal(edit().dataset.public, 'false');
  assert.equal(
    document.querySelector('span.practice-code-sharing').textContent,
    '비공개',
  );
});

test('personal and public submission tabs use the same global number and preserve the source link', async () => {
  submissions = [
    {
      id: 'mine',
      submission_number: 60123,
      problem_id: '101',
      language: 'cpp17',
      status: 'accepted',
      created_at: '2026-12-06T00:00:00Z',
      is_own: true,
      author_handle: 'reader',
      code_public: false,
    },
  ];
  await mount(signedIn);
  await click(nav('내 제출'));
  assert.equal(location(), '/problems/101?view=mine');
  assert.equal(
    document.querySelector('.practice-submission-number').textContent,
    '60123',
  );
  assert.equal(calls.find(([kind]) => kind === 'submissions')[3], 'mine');
  await click(nav('채점현황'));
  assert.equal(location(), '/problems/101?view=status');
  assert.equal(
    calls.filter(([kind]) => kind === 'submissions').at(-1)[3],
    'all',
  );
  assert.equal(
    document
      .querySelector('.practice-submission-number a')
      .getAttribute('href'),
    '/problems/status?submission_id=60123',
  );
  const ownSource = document.querySelector('.practice-language-link');
  await click(ownSource);
  assert.equal(location(), '/problems/101?view=submit&submission_id=mine');
  assert.equal(
    document.querySelector('[data-workspace-mode]').dataset.workspaceMode,
    'submit',
  );
  assert.ok(calls.some(([kind, , id]) => kind === 'source' && id === 'mine'));
});

test('locked codes never fetch source; unlocked public codes open a read-only modal inside this problem', async () => {
  const other = {
    id: 'other',
    submission_number: 1,
    problem_id: '101',
    language: 'cpp17',
    status: 'accepted',
    created_at: '2026-12-06T00:00:00Z',
    is_own: false,
    author_handle: 'author',
    code_public: true,
    can_view_source: false,
    source_access_reason: 'solve_required',
  };
  submissions = [other];
  await mount(signedIn, '/problems/101?view=status');
  assert.equal(
    document.querySelector('.practice-source-action').disabled,
    true,
  );
  assert.match(
    document.querySelector('.practice-source-action').title,
    /문제를 맞힌 뒤/,
  );
  assert.equal(calls.filter(([kind]) => kind === 'source').length, 0);
  submissions = [{ ...other, source_access_reason: 'private' }];
  await act(async () =>
    client.invalidateQueries({ queryKey: ['practice', 'submissions'] }),
  );
  await flush();
  assert.equal(
    document.querySelector('.practice-source-action').disabled,
    true,
  );
  assert.match(
    document.querySelector('.practice-source-action').title,
    /작성자가 비공개로 제출/,
  );
  assert.equal(calls.filter(([kind]) => kind === 'source').length, 0);
  submissions = [{ ...other, can_view_source: true }];
  await act(async () =>
    client.invalidateQueries({ queryKey: ['practice', 'submissions'] }),
  );
  await flush();
  await click(document.querySelector('.practice-source-action'));
  assert.ok(document.querySelector('dialog').open);
  const viewer = document.querySelector(
    'dialog .zoj-modal-shell[data-size="xl"]',
  );
  assert.match(viewer.querySelector('h2').textContent, /제출 #1 코드/);
  assert.equal(viewer.querySelector('.zoj-modal-body textarea').disabled, true);
  await click(viewer.querySelector('.zoj-modal-close'));
  assert.equal(document.querySelector('dialog'), null);
  assert.equal(location(), '/problems/101?view=status');
  assert.equal(calls.filter(([kind]) => kind === 'source').length, 1);
});

test('a changed source permission or another problem source is rejected without rendering its source', async () => {
  submissions = [
    {
      id: 'other',
      submission_number: 1,
      problem_id: '202',
      language: 'cpp17',
      status: 'accepted',
      created_at: '2026-12-06T00:00:00Z',
      is_own: false,
      author_handle: 'author',
      code_public: true,
      can_view_source: true,
    },
  ];
  await mount(signedIn, '/problems/101?view=status');
  await click(document.querySelector('.practice-source-action'));
  assert.match(
    document.querySelector('dialog').textContent,
    /이 코드를 볼 수 없습니다/,
  );
  assert.equal(document.querySelector('dialog textarea'), null);
});

test('privacy defaults private, restores per account, and submitted code returns to the same problem mine tab', async () => {
  await mount(signedIn);
  const checkbox = document.querySelector('input[type="checkbox"]');
  assert.equal(checkbox.checked, false);
  await click(checkbox);
  assert.equal(checkbox.checked, true);
  await act(async () => window.dispatchEvent(new window.Event('pagehide')));
  assert.equal(files.get('reader-token' + settingsPath).code_public, true);
  assert.equal(window.localStorage.length, 0);
  await click(button('제출하기'));
  assert.equal(calls.find(([kind]) => kind === 'submit')[5], true);
  assert.equal(calls.find(([kind]) => kind === 'submit')[6], false);
  assert.equal(location(), '/problems/101?view=mine');
});

test('deep links cannot expose private tabs for guests and layout state retains safe search parameters', () => {
  assert.deepEqual(
    privacy.problemWorkspaceState(
      new global.URLSearchParams('view=mine&layout=code'),
      false,
    ),
    { tab: 'statement', layout: 'statement' },
  );
  const next = privacy.problemWorkspaceSearch(
    new global.URLSearchParams(
      'view=questions&post_id=old&compose=1&submission_page=3&layout=code&submission_id=secret',
    ),
    'mine',
  );
  assert.equal(next.get('view'), 'mine');
  assert.equal(next.get('layout'), 'code');
  for (const key of ['post_id', 'compose', 'submission_page', 'submission_id'])
    assert.equal(next.has(key), false);
});

test('logging out clears personal status and source controls without reusing a previous account cache', async () => {
  const original = apiMocks.getPracticeProblem;
  apiMocks.getPracticeProblem = async (id, signal, token) => ({
    ...problem,
    my_status: token ? 'accepted' : undefined,
  });
  try {
    await mount(signedIn);
    assert.equal(
      document.querySelector('.practice-solve-state').textContent,
      '정답',
    );
    await mount(guest);
    assert.equal(document.querySelector('.practice-solve-state'), null);
    assert.equal(document.querySelector('[data-submit-panel]'), null);
    assert.equal(nav('내 제출').disabled, true);
    assert.ok(client.getQueryData(['practice', 'problem', '101', 'guest']));
  } finally {
    apiMocks.getPracticeProblem = original;
  }
});

test('submission filters combine language and outcome without leaving this problem', async () => {
  await mount(signedIn, '/problems/101?view=status');
  const form = document.querySelector('form[aria-label="이 문제의 제출 검색"]');
  assert.ok(form);
  assert.equal(form.querySelector('option[value="system_error"]'), null);
  assert.ok(form.querySelector('option[value="output_limit_exceeded"]'));
  form.querySelector('input[name="handle"]').value = 'reader';
  const family = form.querySelector('select[name="language_family"]');
  assert.equal(family.closest('label').firstChild.textContent.trim(), '언어');
  assert.equal(family.options.length, 11);
  assert.equal(form.querySelector('select[name="language"]'), null);
  assert.equal(form.querySelector('option[value="python313"]'), null);
  const outcome = form.querySelector('select[name="status"]');
  await act(async () => {
    family.value = 'python';
    family.dispatchEvent(new window.Event('change', { bubbles: true }));
  });
  await act(async () => {
    outcome.value = 'time_limit_exceeded';
    outcome.dispatchEvent(new window.Event('change', { bubbles: true }));
  });
  await act(async () =>
    form.dispatchEvent(
      new window.Event('submit', { bubbles: true, cancelable: true }),
    ),
  );
  await flush();
  assert.match(location(), /^\/problems\/101\?view=status&/);
  const filters = calls
    .filter(([kind]) => kind === 'submissions')
    .at(-1)
    .at(-2);
  assert.deepEqual(filters, {
    handle: 'reader',
    language_family: 'python',
    status: 'time_limit_exceeded',
  });
  await click(button('초기화'));
  assert.equal(location(), '/problems/101?view=status');
});

test('source lengths and waiting estimates appear without exposing test counts', async () => {
  submissions = [
    {
      id: 'waiting',
      submission_number: 4,
      problem_id: '101',
      language: 'cpp17',
      status: 'waiting',
      created_at: '2026-12-06T00:00:00Z',
      source_length_bytes: 1025,
      estimated_start_seconds: 72,
      estimate_reason: 'estimated',
      is_own: true,
    },
  ];
  await mount(signedIn, '/problems/101?view=mine');
  assert.match(document.querySelector('table').textContent, /코드 길이/);
  assert.match(document.querySelector('table').textContent, /1,025 B/);
  assert.match(
    document.querySelector('table').textContent,
    /시작까지 약 1분 12초/,
  );
  assert.doesNotMatch(document.querySelector('table').textContent, /테스트/);
});

test('accepted-only sharing is account scoped and transmitted only while public sharing is enabled', async () => {
  files.set('reader-token' + settingsPath, {
    ...source('domains/practice/usePracticeSettings.ts').defaults,
    revision: 3,
    code_public: true,
    accepted_only: true,
  });
  await mount(signedIn);
  const choices = document.querySelectorAll(
    '.practice-code-public-choice input',
  );
  assert.equal(choices[0].checked, true);
  assert.equal(choices[1].checked, true);
  await click(button('제출하기'));
  const submitted = calls.find(([kind]) => kind === 'submit');
  assert.equal(submitted[5], true);
  assert.equal(submitted[6], true);
});

test('only writers see the guide and only an admin can choose to pin', async (t) => {
  const original = apiMocks.getCommunityGuide;
  let accepted = false;
  apiMocks.getCommunityGuide = async () => ({ accepted, version: 1 });
  apiMocks.acceptCommunityGuide = async (token, version) => {
    assert.equal(token, signedIn.token);
    assert.equal(version, 1);
    accepted = true;
    return { accepted, version };
  };
  t.after(() => {
    apiMocks.getCommunityGuide = original;
    delete apiMocks.acceptCommunityGuide;
  });
  await mount(
    { ...signedIn, profile: { ...signedIn.profile, is_service_master: true } },
    '/problems/101?view=questions&compose=1',
  );
  assert.equal(document.querySelector('.practice-form'), null);
  assert.ok(button('동의하고 작성하기').disabled);
  await click(document.querySelector('.community-guide input'));
  await click(button('동의하고 작성하기'));
  assert.ok(accepted);
  assert.ok(document.querySelector('.board-pin-check input'));
});

test('a posting restriction keeps the question form closed even after guide acceptance', async (t) => {
  t.mock.method(apiMocks, 'getCommunityGuide', async () => ({
    accepted: true,
    version: 1,
    posting_restricted: true,
  }));
  await mount(signedIn, '/problems/101?view=questions&compose=1');
  assert.equal(document.querySelector('.practice-form'), null);
  assert.match(document.body.textContent, /운영자가 게시글 작성을 제한/);
});

async function entryMenu(name) {
  await click(
    document.querySelector('button[aria-label="' + name + ' 더보기"]'),
  );
  return [...document.querySelectorAll('[role="menuitem"]')];
}
async function chooseEntry(name, action) {
  const items = await entryMenu(name);
  await click(items.find((el) => el.textContent === action));
}

test('members can submit a report from the menu without moderation controls', async (t) => {
  const original = apiMocks.requestProblems;
  let submitted;
  t.mock.method(apiMocks, 'requestProblems', async (url, options) => {
    if (url !== '/community/posts/question-one/reports')
      return original(url, options);
    assert.equal(options.token, signedIn.token);
    assert.equal(options.method, 'POST');
    submitted = options.body;
    return { reported: true };
  });
  await mount(signedIn, '/problems/101?view=questions&post_id=question-one');
  const items = await entryMenu('게시글');
  assert.deepEqual(
    items.map((el) => el.textContent),
    ['신고하기'],
  );
  await click(items[0]);
  assert.ok(button('신고 접수').disabled);
  const reason = document.querySelector('dialog textarea');
  await act(async () => {
    Object.getOwnPropertyDescriptor(
      window.HTMLTextAreaElement.prototype,
      'value',
    ).set.call(reason, ' 신고 사유 ');
    reason.dispatchEvent(new window.Event('input', { bubbles: true }));
  });
  await click(button('신고 접수'));
  assert.equal(submitted.reason, '신고 사유');
  assert.match(document.body.textContent, /신고를 접수했습니다/);
});

test('moderators can review and restore a hidden question', async (t) => {
  const base = await apiMocks.getCommunityPost('question-one');
  let hidden = true;
  const original = apiMocks.requestProblems;
  t.mock.method(apiMocks, 'getCommunityPost', async () => ({
    ...base,
    post: {
      ...base.post,
      hidden,
      can_moderate: true,
      can_delete: true,
      can_edit: false,
      author_handle: 'helper',
    },
  }));
  t.mock.method(apiMocks, 'requestProblems', async (url, options) => {
    if (url !== '/community/posts/question-one/visibility')
      return original(url, options);
    assert.equal(options.token, signedIn.token);
    assert.equal(options.method, 'PUT');
    hidden = options.body.hidden;
    return { hidden };
  });
  await mount(
    { ...signedIn, profile: { ...signedIn.profile, service_admin: true } },
    '/problems/101?view=questions&post_id=question-one',
  );
  const items = await entryMenu('게시글');
  assert.deepEqual(
    items.map((el) => el.textContent),
    ['질문 관리', '다시 공개', '작성자 글쓰기 제한', '삭제'],
  );
  assert.match(document.querySelector('.board-topic').textContent, /비공개/);
  await click(items.find((item) => item.textContent === '다시 공개'));
  await flush();
  assert.equal(hidden, false);
  assert.ok((await entryMenu('게시글')).some((item) => item.textContent === '비공개로 전환'));
});

test('moderators can hide and restore a reply, restrict its author and delete it', async (t) => {
  const base = await apiMocks.getCommunityPost('question-one');
  const first = {
    comment_id: 'first',
    author_handle: 'helper',
    body: '댓글 내용',
    created_at: new Date().toISOString(),
    reply_count: 1,
    like_count: 0,
    can_delete: true,
    can_moderate: true,
  };
  const reply = {
    ...first,
    comment_id: 'second',
    root_id: 'first',
    author_handle: 'another',
    body: '답글 내용',
    reply_count: 0,
    hidden: false,
  };
  t.mock.method(apiMocks, 'getCommunityPost', async () => ({
    ...base,
    comments: [first],
    comments_total: 1,
  }));
  apiMocks.getCommunityReplies = async () => ({
    items: [{ ...reply }],
    total: 1,
  });
  let deleted;
  apiMocks.deleteCommunityEntry = async (...args) => {
    deleted = args;
  };
  t.after(() => {
    delete apiMocks.getCommunityReplies;
    delete apiMocks.deleteCommunityEntry;
  });
  const original = apiMocks.requestProblems;
  let restriction;
  t.mock.method(apiMocks, 'requestProblems', async (url, options) => {
    if (!url.startsWith('/community/')) return original(url, options);
    assert.equal(options.token, signedIn.token);
    if (url === '/community/posting-restrictions') {
      assert.equal(options.method, 'POST');
      restriction = options.body;
      return { restricted: true };
    }
    assert.equal(
      url,
      '/community/posts/question-one/comments/second/visibility',
    );
    assert.equal(options.method, 'PUT');
    assert.equal(options.body.reason, options.body.hidden ? '도배' : undefined);
    reply.hidden = options.body.hidden;
    return { hidden: reply.hidden };
  });
  await mount(signedIn, '/problems/101?view=questions&post_id=question-one');
  await flush();
  assert.deepEqual(
    (await entryMenu('댓글')).map((el) => el.textContent),
    ['비공개로 전환', '작성자 글쓰기 제한', '삭제'],
  );
  await click(document.querySelector('button[aria-label="댓글 더보기"]'));
  async function confirmAction(label) {
    await chooseEntry('답글', label);
    const field = document.querySelector('.board-notice-reason textarea');
    assert.ok(field);
    assert.ok(button(label).disabled);
    await act(async () => {
      Object.getOwnPropertyDescriptor(
        window.HTMLTextAreaElement.prototype,
        'value',
      ).set.call(field, ' 도배 ');
      field.dispatchEvent(new window.Event('input', { bubbles: true }));
    });
    await click(button(label));
    await flush();
  }
  await confirmAction('비공개로 전환');
  assert.equal(reply.hidden, true);
  await chooseEntry('답글', '다시 공개');
  assert.equal(reply.hidden, false);
  await chooseEntry('답글', '작성자 글쓰기 제한');
  assert.deepEqual(restriction, {
    handle: 'another',
    post_id: 'question-one',
    comment_id: 'second',
  });
  await confirmAction('삭제');
  assert.deepEqual(deleted, [signedIn.token, 'question-one', 'second', '도배']);
});

test('a full writing restriction blocks the comment editor', async (t) => {
  t.mock.method(apiMocks, 'getCommunityGuide', async () => ({
    accepted: true,
    version: 1,
    posting_restricted: true,
    comments_restricted: true,
  }));
  await mount(signedIn, '/problems/101?view=questions&post_id=question-one');
  const textarea = document.querySelector('.board-write textarea');
  assert.equal(textarea.rows, 1);
  await act(async () => textarea.focus());
  await flush();
  assert.equal(document.querySelector('.board-write textarea'), null);
  assert.match(
    document.body.textContent,
    /운영자가 게시글과 댓글, 답글 작성 및 수정을 제한/,
  );
});

test('a problem question chooses a type without a redundant problem field', async () => {
  await mount(signedIn, '/problems/101?view=questions&compose=1');
  assert.doesNotMatch(
    document.querySelector('.practice-form').textContent,
    /관련 문제 번호/,
  );
  assert.equal(document.querySelector('.board-pin-check'), null);
  const type = document.querySelector('.practice-form select');
  assert.ok(type);
  await act(async () => {
    type.value = 'judge_error';
    type.dispatchEvent(new window.Event('change', { bubbles: true }));
  });
  const fields = document.querySelectorAll(
    '.practice-form input, .practice-form textarea',
  );
  const inputSetter = Object.getOwnPropertyDescriptor(
    window.HTMLInputElement.prototype,
    'value',
  ).set;
  const textSetter = Object.getOwnPropertyDescriptor(
    window.HTMLTextAreaElement.prototype,
    'value',
  ).set;
  await act(async () => {
    inputSetter.call(fields[0], '채점 문의');
    fields[0].dispatchEvent(new window.Event('input', { bubbles: true }));
    textSetter.call(fields[1], '예제 결과를 확인하고 싶습니다.');
    fields[1].dispatchEvent(new window.Event('input', { bubbles: true }));
  });
  await click(button('등록하기'));
  const submitted = calls.find(([kind]) => kind === 'question-submit');
  assert.ok(submitted);
  assert.equal(submitted[2].problem_id, '101');
  assert.equal(submitted[2].question_type, 'judge_error');
});

test('a restored code draft blocks deployment reload and survives a remount', async () => {
  const { getFrontendUpdateSafety } = require('@zoj/frontend-update-ui');
  const key = 'zoj.practiceDraft.reader-token.101';
  const code = 'int main() { return 42; }';
  window.localStorage.setItem(key, JSON.stringify({ language: 'cpp17', code }));
  await mount(signedIn, '/problems/101?view=submit');
  assert.equal(
    document.querySelector('textarea[aria-label="제출 코드"]').value,
    code,
  );
  assert.ok(
    getFrontendUpdateSafety().drafts > 0,
    'Restored Monaco state is protected without a DOM input event',
  );
  await act(async () => root.unmount());
  assert.equal(getFrontendUpdateSafety().drafts, 0);
  root = createRoot(document.querySelector('main'));
  await mount(signedIn, '/problems/101?view=submit');
  assert.equal(
    document.querySelector('textarea[aria-label="제출 코드"]').value,
    code,
  );
  assert.equal(window.localStorage.getItem(key), null);
  assert.equal(files.get('reader-token' + draftPath).code, code);
  assert.equal(calls.filter(([kind]) => kind === 'save').length, 1);
});

test('loading a previous source blocks reload before it becomes a protected draft', async () => {
  const { getFrontendUpdateSafety } = require('@zoj/frontend-update-ui');
  const original = apiMocks.getPracticeSubmission;
  let finish;
  apiMocks.getPracticeSubmission = () =>
    new Promise((resolve) => {
      finish = resolve;
    });
  try {
    await mount(signedIn, '/problems/101?view=submit&submission_id=previous');
    assert.ok(getFrontendUpdateSafety().operations > 0);
    await act(async () =>
      finish({
        id: 'previous',
        problem_id: '101',
        language: 'cpp17',
        source_code: 'int main() {}',
      }),
    );
    await flush();
    assert.equal(getFrontendUpdateSafety().operations, 0);
    assert.ok(getFrontendUpdateSafety().drafts > 0);
  } finally {
    apiMocks.getPracticeSubmission = original;
  }
});

test('problem bookmark follows signed-in changes and stays off the guest toolbar', async () => {
  await mount(signedIn);
  const mark = () => document.querySelector('button[aria-label$=" 북마크"]');
  assert.equal(mark().getAttribute('aria-pressed'), 'false');
  await click(mark());
  assert.equal(mark().getAttribute('aria-pressed'), 'true');
  await click(mark());
  assert.equal(mark().getAttribute('aria-pressed'), 'false');
  assert.deepEqual(
    calls.filter(([kind]) => kind === 'bookmark'),
    [
      ['bookmark', 'PUT', signedIn.token],
      ['bookmark', 'DELETE', signedIn.token],
    ],
  );
  await mount(guest);
  assert.equal(mark(), null);
});

async function editCode(code) {
  const editor = document.querySelector('textarea[aria-label="제출 코드"]');
  await act(async () => {
    Object.getOwnPropertyDescriptor(
      window.HTMLTextAreaElement.prototype,
      'value',
    ).set.call(editor, code);
    editor.dispatchEvent(new window.Event('input', { bubbles: true }));
  });
}

test('the last choice fills empty drafts regardless of verdict and stays with the first edit', async () => {
  const language = () =>
    document.querySelector(
      '[data-submit-panel] select[aria-label="제출 언어"]',
    );
  problem.languages = ['cpp17', 'python311'];
  await mount(signedIn);
  await act(async () => {
    language().value = 'python311';
    language().dispatchEvent(new window.Event('change', { bubbles: true }));
  });
  await act(async () => root.unmount());
  const key = 'reader-token' + draftPath;
  const reopen = async (code, status) => {
    client.clear();
    files.set(key, { revision: 3, code, language: 'cpp17' });
    problem.my_status = status;
    root = createRoot(document.querySelector('main'));
    await mount(signedIn);
  };
  await reopen('', 'accepted');
  assert.equal(language().value, 'python311');
  await editCode('print(17)');
  assert.equal(language().value, 'python311');
  await act(async () => root.unmount());
  assert.equal(files.get(key).language, 'python311');
  await reopen('int main(){}', 'wrong_answer');
  assert.equal(language().value, 'cpp17');
  assert.equal(document.querySelector('textarea').value, 'int main(){}');
});

test('drafts flush on navigation, restore after a fresh session, and isolate accounts', async () => {
  await mount(signedIn);
  await editCode('int main() {}');
  await editCode('int main() {return 2;}');
  await act(async () => root.unmount());
  assert.equal(
    files.get('reader-token' + draftPath).code,
    'int main() {return 2;}',
  );
  assert.equal(window.localStorage.length, 0);
  assert.equal(calls.filter(([kind]) => kind === 'save').length, 1);
  client.clear();
  root = createRoot(document.querySelector('main'));
  await mount(signedIn);
  assert.equal(
    document.querySelector('textarea').value,
    'int main() {return 2;}',
  );
  await mount({ ...signedIn, token: 'other-token' });
  assert.equal(document.querySelector('textarea').value, '');
});

test('older local and concurrently edited drafts never silently replace server code', async () => {
  const key = 'zoj.practiceDraft.reader-token.101';
  window.localStorage.setItem(
    key,
    JSON.stringify({ language: 'cpp17', code: 'device' }),
  );
  files.set('reader-token' + draftPath, {
    revision: 1,
    language: 'cpp17',
    code: 'cloud',
  });
  await mount(signedIn);
  assert.equal(document.querySelector('textarea').value, 'cloud');
  assert.ok(button('기기 초안으로 교체'));
  files.set('reader-token' + draftPath, {
    revision: 2,
    language: 'cpp17',
    code: 'other device',
  });
  await editCode('unsaved here');
  await act(async () => window.dispatchEvent(new window.Event('pagehide')));
  assert.match(document.body.textContent, /자동 저장을 멈췄습니다/);
  assert.equal(document.querySelector('textarea').value, 'unsaved here');
  assert.equal(files.get('reader-token' + draftPath).code, 'other device');
  assert.ok(window.localStorage.getItem(key));
});

async function conflictDraft() {
  const key = 'reader-token' + draftPath;
  await mount(signedIn);
  files.set(key, { revision: 2, language: 'python311', code: 'other device' });
  await editCode('unsaved here');
  await act(async () => window.dispatchEvent(new window.Event('pagehide')));
  assert.ok(button('현재 코드를 서버에 덮어쓰기'));
  return key;
}

test('explicit draft overwrite uses the current editor, asks first and resumes autosave', async () => {
  const key = await conflictDraft();
  await click(button('현재 코드를 서버에 덮어쓰기'));
  assert.equal(files.get(key).code, 'other device');
  await click(button('취소'));
  assert.equal(files.get(key).revision, 2);
  await editCode('latest local');
  await click(button('현재 코드를 서버에 덮어쓰기'));
  await click(button('덮어쓰기'));
  assert.deepEqual(files.get(key), { revision: 3, language: 'cpp17', code: 'latest local' });
  assert.equal(button('현재 코드를 서버에 덮어쓰기'), undefined);
  await editCode('next save');
  await act(async () => window.dispatchEvent(new window.Event('pagehide')));
  assert.equal(files.get(key).code, 'next save');
  assert.equal(files.get(key).revision, 4);
});

test('an edit after the overwrite prompt requires another confirmation', async () => {
  const key = await conflictDraft();
  await click(button('현재 코드를 서버에 덮어쓰기'));
  files.set(key, { revision: 3, language: 'cpp17', code: 'newer remote' });
  await click(button('덮어쓰기'));
  assert.equal(files.get(key).code, 'newer remote');
  assert.equal(document.querySelector('textarea').value, 'unsaved here');
  assert.ok(button('현재 코드를 서버에 덮어쓰기'));
  await click(button('서버 코드 불러오기'));
  await click(button('불러오기'));
  assert.equal(document.querySelector('textarea').value, 'newer remote');
});

test('a failed overwrite preflight keeps the local draft and never writes', async (t) => {
  const key = await conflictDraft();
  const original = apiMocks.requestProblems;
  t.mock.method(apiMocks, 'requestProblems', async (url, options) => {
    if (url === draftPath && !options.method) throw new Error('offline');
    return original(url, options);
  });
  await click(button('현재 코드를 서버에 덮어쓰기'));
  assert.match(document.body.textContent, /서버 초안을 확인하지 못했습니다/);
  assert.equal(document.querySelector('textarea').value, 'unsaved here');
  assert.equal(files.get(key).code, 'other device');
  assert.equal(button('덮어쓰기'), undefined);
  assert.equal(calls.filter(([kind, path]) => kind === 'save' && path === key).length, 1);
});

test('only account-specific legacy settings are imported after successful writes', async () => {
  const key = 'zoj.practiceCodePublic.reader-token';
  window.localStorage.setItem(key, 'true');
  window.localStorage.setItem('zoj.practiceCodePublic.other-token', 'false');
  window.localStorage.setItem(
    'zoj:submission-template:v1:reader-token:cpp17',
    'fast',
  );
  await mount(signedIn);
  const settings = files.get('reader-token' + settingsPath);
  assert.equal(settings.code_public, true);
  assert.equal(settings.templates.cpp17, 'fast');
  assert.equal(window.localStorage.getItem(key), null);
  assert.equal(window.localStorage.length, 1);
});

test('opening a previous submission leaves the unsent draft intact', async () => {
  files.set('reader-token' + draftPath, {
    revision: 1,
    language: 'cpp17',
    code: 'draft',
  });
  submissions = [{ id: 'previous', language: 'cpp17', problem_id: '101' }];
  await mount(signedIn, '/problems/101?view=submit&submission_id=previous');
  assert.match(document.querySelector('textarea').value, /return 0/);
  await act(async () => window.dispatchEvent(new window.Event('pagehide')));
  assert.equal(files.get('reader-token' + draftPath).code, 'draft');
});

test('login imports only this account’s drafts and keeps originals on errors', async () => {
  const { importPreviousWorkspace } = source(
    'domains/practice/previousWorkspace.ts',
  );
  const key = 'zoj.practiceDraft.reader-token.102';
  const other = 'zoj.practiceDraft.other-token.102';
  const raw = JSON.stringify({ language: 'cpp17', code: 'previous' });
  for (const k of [key, other]) window.localStorage.setItem(k, raw);
  const request = apiMocks.requestProblems;
  const controller = new global.AbortController();
  let succeed = false;
  try {
    apiMocks.requestProblems = async (path, options) => {
      calls.push([path, options.body]);
      if (!succeed) throw new Error('offline');
      return { revision: 1 };
    };
    await importPreviousWorkspace(signedIn.token, controller.signal);
    assert.equal(window.localStorage.getItem(key), raw);
    succeed = true;
    await importPreviousWorkspace(signedIn.token, controller.signal);
    assert.equal(window.localStorage.getItem(key), null);
    assert.equal(window.localStorage.getItem(other), raw);
    assert.equal(calls.length, 2);
    assert.deepEqual(calls[0], [
      '/problems/102/draft',
      { revision: 0, language: 'cpp17', code: 'previous' },
    ]);
  } finally {
    apiMocks.requestProblems = request;
  }
});

test('failed navigation save can be recovered and retried without browser storage', async () => {
  await mount(signedIn);
  await editCode('not lost');
  const request = apiMocks.requestProblems;
  apiMocks.requestProblems = async () => {
    throw new Error('offline');
  };
  try {
    await act(async () => root.unmount());
  } finally {
    apiMocks.requestProblems = request;
  }
  root = createRoot(document.querySelector('main'));
  await mount(signedIn);
  assert.equal(document.querySelector('textarea').value, 'not lost');
  await click(button('다시 시도'));
  assert.equal(files.get('reader-token' + draftPath).code, 'not lost');
  assert.equal(window.localStorage.length, 0);
});

test('subtask statistics show score counts including zero and unscored history', async () => {
  Object.assign(problem, {
    score_mode: 'ioi',
    max_score: 100,
    submission_count: 5,
    score_counts: [
      { score: 100, count: 1 },
      { score: 30, count: 2 },
      { score: 0, count: 1 },
      { score: null, count: 1 },
    ],
  });
  await mount();
  await click(nav('풀이통계'));
  const table = document.querySelector(
    '[aria-labelledby="practice-verdicts-title"]',
  );
  assert.match(table.textContent, /제출 점수 분포/);
  assert.deepEqual(
    [...table.querySelectorAll('tbody tr')].map((row) =>
      [...row.cells].map((cell) => cell.textContent),
    ),
    [
      ['100점', '1', '20%'],
      ['30점', '2', '40%'],
      ['0점', '1', '20%'],
      ['점수 미기록', '1', '20%'],
    ],
  );
});

test('full-credit-only problems retain the verdict distribution', async () => {
  await mount();
  await click(nav('풀이통계'));
  const table = document.querySelector(
    '[aria-labelledby="practice-verdicts-title"]',
  );
  assert.match(table.textContent, /제출 결과 분포/);
  assert.match(table.textContent, /50%/);
});

test('a positive partial score keeps the attempt unsolved and shows the submitted maximum', async () => {
  Object.assign(problem, {
    my_status: 'wrong_answer',
    my_score: 12,
    my_score_max: 30,
    score_mode: 'ioi',
    max_score: 100,
    has_solved: false,
  });
  submissions = [
    {
      id: 'partial',
      problem_id: '101',
      submission_number: 4,
      language: 'cpp17',
      status: 'time_limit_exceeded',
      score: 12,
      max_score: 30,
      created_at: '2026-12-06T00:00:00Z',
      is_own: true,
      author_handle: 'reader',
    },
  ];
  await mount(signedIn);
  assert.match(
    document.querySelector('.practice-solve-state').textContent,
    /부분 정답 · 12 \/ 30점/,
  );
  await click(nav('내 제출'));
  const result = document.querySelector('.practice-submission-result');
  assert.equal(result.textContent, '12점');
  const badge = result.querySelector('[data-score-tone="partial"]');
  assert.equal(badge.title, '부분 정답 · 12 / 30점');
});

async function waitForResults() {
  for (let i = 0; i < 30; i++) {
    if (document.querySelector('.practice-submission-result')) return;
    await flush();
  }
  assert.fail('submission history did not load');
}

test('runtime errors open an explanation on demand without disclosing the judge log', async () => {
  submissions = [
    {
      id: 'runtime',
      problem_id: '101',
      submission_number: 1,
      language: 'python311',
      status: 'runtime_error',
      runtime_reason: 'IndexError',
      created_at: '2026-12-06T00:00:00Z',
      author_handle: 'reader',
    },
  ];
  await mount(guest, '/problems/101?view=status');
  await waitForResults();
  const trigger = button('런타임 에러');
  assert.equal(trigger.getAttribute('aria-haspopup'), 'dialog');
  assert.doesNotMatch(document.body.textContent, /IndexError/);
  await click(trigger);
  const dialog = document.querySelector('dialog[open]');
  assert.match(dialog.textContent, /IndexError/);
  assert.match(dialog.textContent, /인덱스 범위 초과/);
  await click(dialog.querySelector('button[aria-label="닫기"]'));
  assert.doesNotMatch(document.body.textContent, /IndexError/);
});

test('submission results use a single score badge and keep unscored verdicts', async () => {
  submissions = [
    ['accepted', 100],
    ['time_limit_exceeded', 75],
    ['wrong_answer', 0],
    ['time_limit_exceeded', null],
    ['accepted', null],
  ].map(([status, score], index) => ({
    id: 'submission-' + index,
    problem_id: '101',
    submission_number: index + 1,
    language: 'cpp17',
    status,
    score,
    max_score: score == null ? null : 100,
    created_at: '2026-12-06T00:00:00Z',
    author_handle: 'reader',
  }));
  await mount(guest, '/problems/101?view=status');
  await waitForResults();
  const results = [...document.querySelectorAll('.practice-submission-result')];
  assert.deepEqual(
    results.map((el) => [
      el.textContent,
      el.querySelector('[data-score-tone]')?.dataset.scoreTone,
    ]),
    [
      ['100점', 'success'],
      ['75점', 'partial'],
      ['0점', 'danger'],
      ['시간 초과', undefined],
      ['정답', undefined],
    ],
  );
  assert.equal(
    results[1].querySelector('[data-score-tone]').title,
    '부분 정답 · 75 / 100점',
  );
});

test('problem return skips tabs and restores the exact catalog history entry', async () => {
  const { ProblemNavigation } = source('pages/problems/ProblemNavigation.tsx');
  const Catalog = source('pages/problems/ProblemCatalog.tsx').default;
  catalogTotal = 150;
  catalogItems = [baseProblem];
  const url = '/problems?sort=attempted_desc&q=test&page=2';
  const before = window.scrollTo;
  const restore = [];
  window.scrollTo = (opts) => restore.push(opts.top);
  window.history.replaceState(null, '', url);
  try {
    await act(async () =>
      root.render(
        h(
          QueryClientProvider,
          { client },
          h(
            MemoryRouter,
            { initialEntries: [url] },
            h(
              ProblemNavigation,
              null,
              h(Location),
              h(
                Routes,
                null,
                h(Route, {
                  path: '/problems',
                  element: h(Catalog, { access: guest }),
                }),
                h(Route, {
                  path: '/problems/:problemId',
                  element: h(Detail, { access: guest }),
                }),
              ),
            ),
          ),
        ),
      ),
    );
    await flush();
    window.scrollY = 860;
    await click(document.querySelector('.practice-catalog-heading a'));
    await click(nav('풀이통계'));
    await click(document.querySelector('.practice-detail-list-link'));
    assert.equal(location(), url);
    assert.equal(restore.at(-1), 860);
  } finally {
    window.scrollY = 0;
    window.scrollTo = before;
    window.history.replaceState(null, '', '/problems/101');
  }
});

test('a first visit requires zero submissions across the account and a new browser', async () => {
  accountHistory = { items: [], total: 0 };
  await mount(signedIn);
  const dialog = document.querySelector('dialog[open]');
  assert.ok(dialog);
  assert.deepEqual(
    calls.find(([name]) => name === 'history'),
    ['history', 'reader-token', 0, 1, undefined],
  );
  assert.deepEqual(
    [...dialog.querySelectorAll('dt')].map((e) => e.lastChild.textContent),
    ['전체', '문제만', '코드만'],
  );
  assert.equal(window.localStorage.getItem(guideKey), '1');
  await click(button('알겠어요'));
  assert.equal(document.querySelector('dialog'), null);
  assert.equal(location(), '/problems/101');
  await click(nav('질문'));
  await click(nav('문제'));
  assert.equal(document.querySelector('dialog'), null);
  await click(document.querySelector('[aria-label="풀이 화면 안내"]'));
  assert.ok(document.querySelector('dialog[open]'));
  await act(async () =>
    document
      .querySelector('dialog')
      .dispatchEvent(new window.Event('cancel', { cancelable: true })),
  );
  assert.equal(document.querySelector('dialog'), null);
  await click(button('코드만'));
  assert.equal(location(), '/problems/101?layout=code');
});

test('a new account gets its own guide in a previously used browser', async () => {
  accountHistory = { items: [], total: 0 };
  problem.my_status = null;
  const legacy = 'zoj.problems.workspaceViewGuide.v1';
  for (const suffix of ['', ':guest', ':other-id'])
    window.localStorage.setItem(legacy + suffix, '1');
  await mount({ ...signedIn, token: 'second-session-token' });
  assert.ok(document.querySelector('dialog[open]'));
  assert.equal(window.localStorage.getItem(guideKey), '1');
  assert.equal(
    window.localStorage.getItem(legacy + ':second-session-token'),
    null,
  );
});

test('a first visit waits for an existing dialog to close', async () => {
  accountHistory = { items: [], total: 0 };
  const other = document.createElement('dialog');
  document.body.append(other);
  other.showModal();
  await mount(signedIn);
  assert.equal(window.localStorage.getItem(guideKey), null);
  await act(async () => {
    other.close();
    other.dispatchEvent(new window.Event('close'));
  });
  assert.equal(window.localStorage.getItem(guideKey), '1');
});

test('an existing attempt on a different problem leaves the guide manual', async () => {
  await mount(signedIn);
  assert.equal(document.querySelector('dialog'), null);
  assert.equal(window.localStorage.getItem(guideKey), null);
  await click(document.querySelector('[aria-label="풀이 화면 안내"]'));
  assert.ok(document.querySelector('dialog[open]'));
  await click(document.querySelector('[aria-label="안내 닫기"]'));
  assert.equal(document.querySelector('dialog'), null);
});

for (const [label, access, path, setup] of [
  ['guests', guest, '', () => {}],
  [
    'seen browser',
    signedIn,
    '',
    () => window.localStorage.setItem(guideKey, '1'),
  ],
  ['locked problems', signedIn, '', () => (problem.judging_enabled = false)],
  ['solved problems', signedIn, '', () => (problem.has_solved = true)],
  ['explicit layout', signedIn, '?layout=statement', () => {}],
  ['question tab', signedIn, '?view=questions', () => {}],
]) {
  test('no automatic guide or history query for ' + label, async () => {
    accountHistory = { items: [], total: 0 };
    setup();
    await mount(access, '/problems/101' + path);
    assert.equal(document.querySelector('dialog'), null);
    assert.equal(
      calls.some(([name]) => name === 'history'),
      false,
    );
  });
}
test('a history error never counts as an empty account', async () => {
  accountHistory = new Error('offline');
  await mount(signedIn);
  assert.equal(document.querySelector('dialog'), null);
  assert.equal(window.localStorage.getItem(guideKey), null);
});

const submissionHelp = '[aria-label="코드 제출과 이어 쓰기 안내"]';
const resumedKey = 'zoj.problems.resumedViewGuide.v1:reader-token';
function firstSubmission() {
  submissions = [
    {
      id: 'first-code',
      problem_id: '101',
      submission_number: 1,
      status: 'wrong_answer',
      language: 'cpp17',
      created_at: '2026-12-06T00:00:00Z',
      is_own: true,
    },
  ];
  accountHistory = { items: submissions, total: 1 };
}

test('a new solver sees submit help in Mine, then the language link and the workspace guide on first resume', async () => {
  accountHistory = { items: [], total: 0 };
  window.localStorage.setItem(guideKey, '1');
  await mount(signedIn, '/problems/101?view=mine');
  await flush();
  const intro = document.querySelector('dialog[open]');
  assert.ok(intro);
  assert.match(intro.textContent, /코드 제출하기.*전체.*코드만.*제출하기/);
  assert.match(intro.textContent, /언어 이름/);
  assert.equal(
    calls.some(([kind]) => kind === 'source'),
    false,
  );
  await click(button('알겠어요'));
  await click(nav('문제'));
  await click(nav('내 제출'));
  assert.equal(document.querySelector('dialog'), null);
  await click(nav('문제'));
  firstSubmission();
  await click(button('제출하기'));
  await flush();
  const help = document.querySelector('dialog[open]');
  assert.ok(help);
  const link = document.querySelector('a.practice-language-link');
  assert.ok(help.textContent.includes(link.textContent));
  assert.match(help.textContent, /이전 코드로 이어 쓰기/);
  assert.equal(
    calls.some(([kind]) => kind === 'source'),
    false,
  );
  await click(button('알겠어요'));
  await click(link);
  await flush();
  assert.equal(
    location(),
    '/problems/101?view=submit&submission_id=first-code',
  );
  assert.equal(
    document.querySelector('[aria-label="제출 코드"]').value,
    'int main() { return 0; }',
  );
  assert.deepEqual(
    [...document.querySelectorAll('dialog[open] dt')].map(
      (el) => el.lastChild.textContent,
    ),
    ['전체', '문제만', '코드만'],
  );
  assert.equal(window.localStorage.getItem(resumedKey), '1');
  await click(button('알겠어요'));
  await click(nav('내 제출'));
  assert.equal(document.querySelector('dialog'), null);
  await click(document.querySelector('a.practice-language-link'));
  await flush();
  assert.equal(document.querySelector('dialog'), null);
  assert.equal(calls.filter(([kind]) => kind === 'submit').length, 1);
  assert.equal(
    calls.some(([kind]) => kind === 'save'),
    false,
  );
});

test('experienced solvers can replay the instructions, and first resume is independent of account history', async () => {
  firstSubmission();
  accountHistory.total = 12;
  await mount(signedIn, '/problems/101?view=mine');
  await flush();
  assert.equal(document.querySelector('dialog'), null);
  await click(document.querySelector(submissionHelp));
  assert.match(
    document.querySelector('dialog[open]').textContent,
    /이전 코드로 이어 쓰기/,
  );
  await click(document.querySelector('[aria-label="안내 닫기"]'));
  await click(document.querySelector('a.practice-language-link'));
  await flush();
  assert.equal(window.localStorage.getItem(resumedKey), '1');
  await click(button('알겠어요'));
  await click(nav('채점현황'));
  assert.equal(document.querySelector(submissionHelp), null);
  assert.equal(document.querySelector('dialog'), null);
});
test('failed source and filtered empty pages never consume the first resume', async () => {
  accountHistory = { items: [], total: 0 };
  await mount(signedIn, '/problems/101?view=mine&language=cpp17');
  assert.equal(document.querySelector('dialog'), null);
  assert.equal(
    calls.some(([kind]) => kind === 'history'),
    false,
  );
  firstSubmission();
  detailError = new Error('offline');
  await click(button('새로고침'));
  await click(document.querySelector('a.practice-language-link'));
  await flush();
  assert.equal(window.localStorage.getItem(resumedKey), null);
  assert.equal(document.querySelector('dialog'), null);
});
test('opening a submission URL directly does not trigger first resume', async () => {
  firstSubmission();
  await mount(signedIn, '/problems/101?view=submit&submission_id=first-code');
  await flush();
  assert.equal(document.querySelector('dialog'), null);
  assert.equal(window.localStorage.getItem(resumedKey), null);
});

test('problem numbers and tiers share the title column without changing links', async () => {
  const tiers = [
    '미정',
    '브론즈',
    '실버',
    '골드',
    '플래티넘',
    '다이아',
    '루비',
    '마스터',
  ];
  const ids = ['1', '12', '123', '1234', '12345', '123456', '231', '832'];
  catalogItems = tiers.map((tier, i) => ({
    ...baseProblem,
    id: ids[i],
    my_status: 'accepted',
    difficulty: i === 0 ? null : i === 3 ? '골드 IV' : tier,
  }));
  catalogTotal = catalogItems.length;
  await mountCatalog(signedIn);
  assert.equal(document.querySelector('.col-tier'), null);
  const rows = [
    ...document.querySelectorAll('.practice-catalog-table tbody tr'),
  ];
  assert.equal(rows.length, tiers.length);
  assert.equal(document.querySelector('.col-state'), null);
  assert.equal(
    rows[0].querySelector('.catalog-title-row > :first-child').dataset.state,
    'accepted',
  );
  assert.deepEqual(
    rows.map((r) => r.querySelector('.col-number').textContent),
    ['00001', '00012', '00123', '01234', '12345', '123456', '00231', '00832'],
  );
  const icons = rows.map((r) =>
    r.querySelector('.practice-catalog-heading > .zoj-tier'),
  );
  assert.deepEqual(
    icons.map((i) => i.dataset.tier),
    tiers,
  );
  assert.equal(icons[3].getAttribute('aria-label'), '난이도 골드 4');
  assert.equal(icons[3].dataset.rank, '4');
  assert.equal(icons[0].dataset.rank, undefined);
  assert.equal(icons[1].dataset.rank, undefined);
  for (const [i, row] of rows.entries()) {
    assert.equal(
      row.querySelector('a').getAttribute('href'),
      '/problems/' + ids[i],
    );
    assert.equal(
      row.children.length,
      document.querySelector('.practice-catalog-table thead tr').children
        .length,
    );
    assert.ok(icons[i].querySelector('svg'));
  }
});

test('tier shields show Roman numerals for both Roman and numeric ranks', async () => {
  const grades = ['I', 'ii', 'III', 'IV', 'V'];
  const values = [
    ...grades.map((grade) => 'gold ' + grade),
    ...grades.map((_, i) => '골드 ' + (i + 1)),
    '골드',
    '실버 VI',
    '미정 2',
    'unknown 5',
    '실버 0',
    '골드 1 2',
  ];
  catalogItems = values.map((difficulty, i) => ({
    ...baseProblem,
    id: String(i + 1),
    difficulty,
  }));
  catalogTotal = values.length;
  await mountCatalog(signedIn);
  const icons = [
    ...document.querySelectorAll('.practice-catalog-heading > .zoj-tier'),
  ];
  assert.equal(icons.length, values.length);
  const numerals = new Set();
  for (const i of grades.keys()) {
    const roman = icons[i],
      numeric = icons[i + 5];
    assert.equal(roman.title, '골드 ' + (i + 1));
    assert.equal(numeric.title, roman.title);
    assert.equal(numeric.getAttribute('aria-label'), '난이도 ' + roman.title);
    assert.equal(roman.dataset.rank, String(i + 1));
    assert.equal(numeric.dataset.rank, roman.dataset.rank);
    assert.equal(
      roman.querySelector('svg').innerHTML,
      numeric.querySelector('svg').innerHTML,
    );
    const glyph = roman.querySelector('svg > path:last-child');
    assert.equal(glyph.getAttribute('fill'), 'white');
    numerals.add(glyph.getAttribute('d'));
  }
  assert.equal(numerals.size, 5);
  for (const icon of icons.slice(10)) {
    assert.equal(icon.dataset.rank, undefined);
    assert.ok(icon.querySelector('svg g'));
  }
});

test('upper tiers keep Roman numerals clear and use only local shield gradients', async () => {
  const grades = [
    '골드 III',
    '플래티넘 III',
    '다이아 III',
    '루비 III',
    '마스터 III',
    '마스터 3',
    '마스터',
  ];
  catalogItems = grades.map((difficulty, i) => ({
    ...baseProblem,
    id: String(i + 1),
    difficulty,
  }));
  catalogTotal = grades.length;
  await mountCatalog(signedIn);
  const icons = [
    ...document.querySelectorAll('.practice-catalog-heading > .zoj-tier'),
  ];
  assert.equal(icons.length, grades.length);
  assert.equal(icons[0].querySelector('defs'), null);
  const numeral = icons[0]
    .querySelector('svg > path:last-child')
    .getAttribute('d');
  for (const icon of icons.slice(1)) {
    assert.equal(icon.querySelector('radialGradient'), null);
    assert.equal(icon.querySelectorAll('linearGradient').length, 2);
    for (const part of icon.querySelectorAll('[fill^="url("]')) {
      const id = part.getAttribute('fill').slice(5, -1);
      assert.ok(icon.contains(document.getElementById(id)));
    }
    if (icon.dataset.rank) {
      assert.equal(
        icon.querySelector('svg > path:last-child').getAttribute('d'),
        numeral,
      );
    }
  }
  assert.equal(icons[1].title, '플래티넘 3');
  assert.equal(icons[5].title, '마스터 3');
  assert.equal(icons[6].dataset.rank, undefined);
});

test('only provisional tiers have clocks and an explicit temporary label', async () => {
  const grades = [
    { difficulty: null },
    { difficulty: null, difficulty_provisional: true },
    { difficulty: 'platinum iii', difficulty_provisional: true },
    { difficulty: '골드 3', difficulty_provisional: false },
    { difficulty: 'master', difficulty_provisional: true },
    { difficulty: '실버', difficulty_provisional: 'false' },
  ];
  catalogItems = grades.map((grade, i) => ({
    ...baseProblem,
    id: String(i + 1),
    ...grade,
  }));
  catalogTotal = grades.length;
  await mountCatalog(signedIn);
  const icons = [
    ...document.querySelectorAll('.practice-catalog-heading > .zoj-tier'),
  ];
  assert.deepEqual(
    icons.map((icon) => icon.title),
    [
      '미정',
      '임시 난이도',
      '플래티넘 3 (임시)',
      '골드 3',
      '마스터 (임시)',
      '실버',
    ],
  );
  assert.deepEqual(
    icons.map((icon) => Boolean(icon.querySelector('.zoj-tier-clock'))),
    [false, true, true, false, true, false],
  );
  assert.equal(icons[2].getAttribute('aria-label'), '난이도 플래티넘 3 (임시)');
  assert.equal(icons[2].dataset.rank, '3');
  assert.equal(icons[1].dataset.rank, undefined);
  assert.equal(icons[4].dataset.rank, undefined);
});

test('problem details flag provisional ranks in the title and support information', async () => {
  problem.difficulty = 'Diamond 4';
  problem.difficulty_provisional = true;
  await mount();
  const icon = document.querySelector('h1.practice-detail-title .zoj-tier');
  assert.equal(icon.title, '다이아 4 (임시)');
  assert.ok(icon.querySelector('.zoj-tier-clock'));
  assert.ok(
    [...document.querySelectorAll('.practice-detail-facts dd')].some(
      (el) => el.textContent === '다이아 IV (임시)',
    ),
  );
});

test('problem detail displays the tier at the start of the heading', async () => {
  problem.difficulty = 'Diamond 2';
  await mount();
  assert.equal(
    document.querySelector('.practice-detail-number').textContent,
    '문제 00101',
  );
  const title = document.querySelector('h1.practice-detail-title');
  assert.equal(
    title.firstElementChild.getAttribute('aria-label'),
    '난이도 다이아 2',
  );
  assert.equal(title.firstElementChild.dataset.rank, '2');
  assert.ok(
    [...document.querySelectorAll('.practice-detail-facts dd')].some(
      (el) => el.textContent === '다이아 II',
    ),
  );
  assert.equal(title.textContent, problem.title);
  assert.equal(
    document.querySelector('.practice-detail-status-line .zoj-tier'),
    null,
  );
});

test('the account link opens the current user profile and preserves submission filters on close', async (t) => {
  accountHistory = { items: [], total: 0 };
  const { MyPracticeSubmissions } = source('pages/problems/ProblemLibrary.tsx');
  const Public = source('pages/problems/PublicSubmissions.tsx').default;
  const { Route, Routes } = require('react-router-dom');
  const feed = [];
  t.mock.method(apiMocks, 'requestPublicProblems', async (path) => {
    feed.push(new window.URL(path, 'https://problems.zoj.kr').searchParams);
    return { items: [], total: 0 };
  });
  const original = apiMocks.requestProblems;
  const requests = [];
  apiMocks.requestProblems = async (path) => {
    requests.push(path);
    return new Promise(() => {});
  };
  try {
    await act(async () =>
      root.render(
        h(
          QueryClientProvider,
          { client },
          h(
            MemoryRouter,
            {
              initialEntries: [
                '/problems/submissions?profile=me&status=accepted',
              ],
            },
            h(Routes, {},
              h(Route, { path: '/problems/submissions', element: h(MyPracticeSubmissions, { access: signedIn }) }),
              h(Route, { path: '/problems/status', element: h(Public, { access: signedIn }) }),
            ),
            h(Location),
          ),
        ),
      ),
    );
    await flush();
    const dialog = document.querySelector('dialog .solver-profile');
    assert.ok(dialog);
    assert.ok(
      requests.some((path) => path.startsWith('/public/profiles/reader?')),
    );
    await click(dialog.querySelector('button[aria-label="닫기"]'));
    assert.equal(location(), '/problems/status?status=accepted&handle=reader');
    assert.equal(document.querySelector('input[name="handle"]').value, 'reader');
    assert.equal(feed[0].get('handle'), 'reader');
    assert.equal(feed[0].get('status'), 'accepted');
    const tabs = document.querySelectorAll('.practice-feed-tabs a');
    assert.equal(tabs[1].getAttribute('aria-current'), 'page');
    await click(tabs[0]);
    assert.equal(location(), '/problems/status?status=accepted');
    assert.equal(document.querySelector('input[name="handle"]').value, '');
    await click(tabs[1]);
    assert.equal(location(), '/problems/status?status=accepted&handle=reader');
    assert.equal(document.querySelector('dialog .solver-profile'), null);
  } finally {
    apiMocks.requestProblems = original;
  }
});

test('profile and photo previews keep the current tab and submission filters', async (t) => {
  const banner = 'https://sso.zoj.kr/static/profile-sky.svg';
  t.mock.method(source('domains/practice/accountProfile.ts'), 'profileBanner', () => banner);
  submissions = [
    {
      id: 'a1',
      author_handle: 'author',
      user_tier: '실버 III',
      language: 'java21',
      status: 'accepted',
      problem_id: '101',
      created_at: new Date(Date.now() - 95000).toISOString(),
    },
  ];
  const original = apiMocks.requestProblems;
  apiMocks.requestProblems = async (path, opts) =>
    path.startsWith('/public/profiles/author?')
      ? {
          handle: 'author',
          avatar_emoji: '🐧',
          status_message: '<b>오늘도 한 문제</b>',
          rank: 2,
          solved_count: 24,
          unsolved_count: 1,
          unsolved_problems: [{ id: '84', title: '시도한 문제' }],
          submission_count: 28,
          verdict_counts: { accepted: 26, partial: 1, compile_error: 1 },
          languages: [
            {
              family: 'cpp',
              submission_count: 28,
              accepted_count: 26,
              solved_count: 24,
            },
          ],
          streak: { current: 2, longest: 5 },
          today: '2026-01-01',
          activity: [
            { date: '2025-12-31', solved: 23, submissions: 26 },
            { date: '2026-01-01', solved: 1, submissions: 2 },
          ],
          rating: {
            tier: '실버 III',
            score: 450,
            floor: 400,
            next_tier: '실버 II',
            next_score: 500,
            base: 435,
            bonus: 15,
            top_problems: [
              { id: '45', title: '어려운 문제', difficulty: '다이아 II' },
            ],
            history: [
              { date: '2025-12-31', score: 426 },
              { date: '2026-01-01', score: 450 },
            ],
          },
          problems: path.endsWith('offset=20')
            ? [{ id: '27', title: '마지막 페이지' }]
            : path.endsWith('offset=10')
              ? [{ id: '17', title: '중간 페이지' }]
              : [{ id: '7', title: '일곱 번째' }],
        }
      : original(path, opts);
  try {
    const url = '/problems/101?view=status&handle=author';
    await mount(signedIn, url);
    const time = document.querySelector('.practice-submitted-at');
    assert.equal(time.textContent, '1분 전');
    await click(time);
    assert.match(document.querySelector('[role=tooltip]').textContent, /KST/);
    await click(time);
    assert.equal(document.querySelector('[role=tooltip]'), null);
    const trigger = document.querySelector('.practice-table-handle');
    assert.equal(trigger.querySelector('.zoj-tier').dataset.tier, '실버');
    assert.equal(trigger.querySelector('.zoj-tier').dataset.rank, '3');
    await click(trigger);
    await flush();
    const dialog = document.querySelector('dialog');
    assert.match(dialog.textContent, /🐧@author/);
    const message = dialog.querySelector('.solver-status-message');
    assert.equal(message.textContent, '<b>오늘도 한 문제</b>');
    assert.equal(message.childElementCount, 0);
    assert.equal(
      dialog.querySelector('zoj-avatar.solver-avatar').dataset.emoji,
      'true',
    );
    assert.equal(
      dialog.querySelector('.solver-card .solver-tier-icon').title,
      'ZOJ 티어 실버 III',
    );
    assert.match(dialog.textContent, /2위/);
    assert.equal(
      dialog.querySelector('.solver-list a').getAttribute('href'),
      '/problems/7',
    );
    const pager = dialog.querySelector('nav[aria-label="푼 문제 페이지"]');
    assert.equal(pager.previousElementSibling.tagName, 'H3');
    assert.ok(pager.nextElementSibling.classList.contains('solver-list'));
    assert.equal(pager.textContent, '1 / 3');
    assert.equal(pager.querySelectorAll('button').length, 2);
    assert.equal(pager.querySelector('.practice-pager__numbers'), null);
    assert.equal(dialog.querySelector('[data-solved=false] nav'), null);
    const prev = pager.querySelector('[aria-label="이전 페이지"]');
    const next = pager.querySelector('[aria-label="다음 페이지"]');
    const indicator = prev.nextElementSibling;
    assert.equal(indicator.nextElementSibling, next);
    assert.equal(indicator.textContent, '1 / 3');
    assert.equal(prev.disabled, true);
    assert.equal(next.disabled, false);
    await click(next);
    await flush();
    assert.equal(
      dialog.querySelector('.solver-list a').getAttribute('href'),
      '/problems/17',
    );
    assert.equal(prev.disabled, false);
    await click(next);
    await flush();
    assert.equal(
      dialog.querySelector('.solver-list a').getAttribute('href'),
      '/problems/27',
    );
    assert.equal(next.disabled, true);
    assert.equal(indicator.textContent, '3 / 3');
    await click(prev);
    await flush();
    assert.equal(
      dialog.querySelector('.solver-list a').getAttribute('href'),
      '/problems/17',
    );
    assert.match(dialog.textContent, /실버 II까지 50점/);
    assert.match(dialog.textContent, /현재 스트릭 2일/);
    assert.match(dialog.textContent, /최장 5일/);
    assert.match(dialog.textContent, /1월 1일 제출 2건, 새로 푼 문제 1개/);
    await click(dialog.querySelector('[aria-label="이전 연도"]'));
    assert.match(dialog.textContent, /12월 31일 제출 26건/);
    assert.match(dialog.textContent, /부분 정답1/);
    assert.equal(
      dialog.querySelector('[data-solved=false] a').getAttribute('href'),
      '/problems/84',
    );
    const tabs = dialog.querySelectorAll('.solver-tabs button');
    assert.deepEqual(
      [...tabs].map((t) => t.textContent),
      ['개요', '언어', '대회'],
    );
    assert.ok(dialog.querySelector('.solver-overview + .solver-top'));
    assert.match(dialog.querySelector('.solved-origin').textContent, /미연동/);
    assert.ok(dialog.querySelector('.solver-history'));
    assert.equal(dialog.querySelector('.solver-history').closest('details'), null);
    assert.equal(
      dialog.querySelector('.solver-formula').textContent,
      '상위 문제 435점 + 해결 수 보너스 15점',
    );
    assert.equal(
      dialog.querySelector('.solver-badges a').getAttribute('href'),
      '/problems/45',
    );
    await click(dialog.querySelector('.solver-periods button'));
    assert.equal(dialog.querySelector('.solver-plot input').max, '89');
    assert.match(dialog.textContent, /2026.01.01 450점/);
    await click(tabs[1]);
    assert.equal(dialog.querySelector('.solver-rating'), null);
    assert.match(dialog.textContent, /92.9%/);
    assert.equal(
      dialog.querySelector('.solver-languages a').getAttribute('href'),
      '/problems/status?handle=author&language_family=cpp',
    );
    assert.equal(dialog.querySelector('.solver-avatar-trigger').disabled, true);
    await click(dialog.querySelector('.solver-cover'));
    assert.equal(document.querySelector('.solver-photo-preview').src, banner);
    await click(document.querySelector('.solver-photo-close'));
    const avatar = 'https://sso.zoj.kr/api/public/avatars/author/' + '1'.repeat(64) + '.webp';
    await act(async () => {
      client.setQueryData(['practice', 'public-profile', 'author'], (current) => ({
        ...current,
        avatar_url: avatar,
      }));
    });
    await flush();
    await act(async () => {
      dialog.querySelector('.solver-avatar img').dispatchEvent(new window.Event('load'));
    });
    await click(dialog.querySelector('.solver-avatar-trigger'));
    const photo = document.querySelector('.solver-photo-preview');
    assert.equal(photo.src, avatar);
    await click(photo);
    assert.equal(photo.closest('button').getAttribute('aria-pressed'), 'true');
    await act(async () => {
      photo.closest('dialog').dispatchEvent(new window.Event('cancel', { cancelable: true }));
    });
    assert.equal(document.querySelector('.solver-photo-preview'), null);
    assert.equal(document.querySelector('dialog'), dialog);
    assert.equal(tabs[1].getAttribute('aria-pressed'), 'true');
    assert.equal(location(), url);
  } finally {
    apiMocks.requestProblems = original;
  }
});

test('a missing rank in the profile response never invents a rank or history', async () => {
  submissions = [
    {
      id: 'a1',
      author_handle: 'author',
      user_tier: '미배정',
      language: 'cpp17',
      status: 'judging',
      problem_id: '101',
      created_at: new Date().toISOString(),
    },
  ];
  const original = apiMocks.requestProblems;
  apiMocks.requestProblems = async (path, opts) =>
    path.startsWith('/public/profiles/author?')
      ? {
          handle: 'author',
          rank: null,
          solved_count: 0,
          problems: [],
          unsolved_count: 0,
          unsolved_problems: [],
          submission_count: 0,
          verdict_counts: {},
          languages: [],
          activity: [],
          today: '2024-02-29',
          streak: { current: 0, longest: 0 },
          rating: {
            tier: '미배정',
            score: 0,
            floor: 0,
            next_tier: '새싹',
            next_score: 1,
            base: 0,
            bonus: 0,
            top_problems: [],
            history: [],
          },
        }
      : original(path, opts);
  try {
    await mount(signedIn, '/problems/101?view=status');
    assert.equal(
      document.querySelector('.practice-table-handle .solver-tier-icon').title,
      'ZOJ 티어 미배정',
    );
    await click(document.querySelector('.practice-table-handle'));
    const dialog = document.querySelector('dialog');
    assert.match(dialog.textContent, /미배정/);
    assert.match(dialog.textContent, /현재 스트릭 0일/);
    assert.equal(
      dialog.querySelector('[aria-label="이전 연도"]').disabled,
      true,
    );
    assert.equal(dialog.querySelectorAll('.solver-heat button').length, 60);
    assert.equal(dialog.querySelector('.solver-counts dd').textContent, '—');
    const tabs = dialog.querySelectorAll('.solver-tabs button');
    assert.match(
      dialog.querySelector('.solver-top').textContent,
      /난이도가 있는 문제/,
    );
    assert.equal(dialog.querySelector('.solver-plot'), null);
    assert.match(dialog.textContent, /첫 문제를 풀면/);
    await click(tabs[1]);
    assert.match(dialog.textContent, /아직 제출 기록이 없습니다/);
  } finally {
    apiMocks.requestProblems = original;
  }
});

test('short coding requests accepted rows and drops the old offset', async () => {
  await mount(
    signedIn,
    '/problems/101?view=status&status=wrong_answer&language_family=cpp',
  );
  const select = document.querySelector('.practice-history-actions select');
  assert.ok(select);
  await act(async () => {
    select.value = 'shortest';
    select.dispatchEvent(new window.Event('change', { bubbles: true }));
  });
  await flush();
  assert.match(location(), /sort=shortest/);
  const call = calls.filter(([kind]) => kind === 'submissions').at(-1);
  assert.equal(call.at(-1), 'shortest');
  assert.equal(call.at(-2).status, 'accepted');
  assert.equal(call.at(-2).language_family, 'cpp');
  assert.equal(document.querySelector('select[name=status]').disabled, true);
  await click(button('초기화'));
  assert.equal(location(), '/problems/101?view=status');
});

test('개인·그룹 문제셋 검색과 선택 목록에서 지문만 미리 보고 돌아온다', async () => {
  const Form = source('pages/workbooks/WorkbookForm.tsx').default;
  problem = {
    ...baseProblem,
    algorithms: [{ id: 'dp', label: '다이나믹 프로그래밍' }],
  };
  catalogItems = [baseProblem];
  catalogTotal = 1;
  for (const group of [undefined, { id: 'team', visibility: 'private' }]) {
    await act(async () =>
      root.render(
        h(
          QueryClientProvider,
          { client },
          h(
            MemoryRouter,
            {
              key: group?.id || 'personal',
              initialEntries: ['/problems/workbooks/new'],
            },
            h(Form, {
              token: 'reader-token',
              group,
              initialProblem: baseProblem,
            }),
            h(Location),
          ),
        ),
      ),
    );
    await flush();
    const items = document.querySelectorAll('button.workbook-problem-link');
    assert.equal(items.length, 2);
    for (const item of items) {
      await click(item);
      assert.ok(document.querySelector('dialog .practice-detail-document'));
      const toggle = document.querySelector(
        'dialog .problem-algorithms button',
      );
      assert.equal(toggle.getAttribute('aria-expanded'), 'false');
      assert.equal(
        document.querySelector('dialog .problem-algorithms li'),
        null,
      );
      await click(toggle);
      assert.equal(
        document.querySelector('dialog .problem-algorithms li').textContent,
        '다이나믹 프로그래밍',
      );
      assert.equal(
        document.querySelector('dialog .problem-algorithms a'),
        null,
      );
      assert.equal(
        document.querySelector('dialog .practice-detail-submit'),
        null,
      );
      await click(document.querySelector('dialog button[aria-label="닫기"]'));
      assert.equal(document.querySelector('dialog'), null);
      assert.equal(
        document.querySelector('[data-location]').textContent,
        '/problems/workbooks/new',
      );
      assert.equal(
        document.querySelectorAll('.workbook-picker-problem').length,
        2,
      );
    }
  }
});

test('algorithm spoilers are collapsed until toggled and link to filtered lists', async () => {
  problem = {
    ...baseProblem,
    algorithms: [
      { id: 'dp', label: '다이나믹 프로그래밍' },
      { id: 'strings', label: '문자열' },
    ],
  };
  await mount(guest);
  const toggle = document.querySelector('.problem-algorithms button');
  assert.equal(toggle.getAttribute('aria-expanded'), 'false');
  assert.equal(document.querySelector('.problem-algorithms a'), null);
  await click(toggle);
  assert.deepEqual(
    Array.from(document.querySelectorAll('.problem-algorithms a'), (x) =>
      x.getAttribute('href'),
    ),
    ['/problems?algorithm=dp', '/problems?algorithm=strings'],
  );
  await click(toggle);
  assert.equal(document.querySelector('.problem-algorithms a'), null);
});

test('difficulty bounds reset pagination and combine with sorting and existing filters', async () => {
  catalogTotal = 162;
  await mountCatalog(
    signedIn,
    '/problems?q=test&algorithm=dp&state=solved&page=2',
  );
  const trigger = () =>
    click(document.querySelector('button[aria-label="난이도 범위"]'));

  await trigger();
  await click(button('실버'));
  assert.equal(
    document.querySelector('.catalog-tier-dialog p[aria-live]').textContent,
    '실버 전체',
  );
  await click(button('적용'));
  assert.equal(
    location(),
    '/problems?q=test&algorithm=dp&state=solved&min_level=6&max_level=10',
  );
  await chooseCatalog('문제 정렬', '난이도 내림차순');
  await trigger();
  await chooseCatalog('최대 난이도', '골드 II');
  await click(button('적용'));
  assert.deepEqual(catalogRequests().at(-1), [
    'catalog',
    0,
    50,
    'test',
    'difficulty_desc',
    'reader-token',
    'solved',
    ['dp'],
    false,
    { min: 6, max: 14 },
    undefined,
  ]);
  await trigger();
  await click(button('미정'));
  await click(button('적용'));
  assert.deepEqual(catalogRequests().at(-1).at(-2), { min: 0, max: 0 });
  await click(document.querySelector('button[aria-label="난이도 범위 해제"]'));
  assert.equal(
    location(),
    '/problems?q=test&algorithm=dp&state=solved&sort=difficulty_desc',
  );
});

test('multiple algorithms support all or any and reset only the page', async () => {
  catalogTotal = 162;
  await mountCatalog(guest, '/problems?q=test&algorithm=dp&page=2');
  await click(document.querySelector('button[aria-label="알고리즘 분류"]'));
  await click(
    [...document.querySelectorAll('.zoj-select-option')].find(
      (x) => x.textContent === '문자열',
    ),
  );
  assert.equal(location(), '/problems?q=test&algorithm=dp%2Cstrings');
  assert.deepEqual(catalogRequests().at(-1).slice(7, 9), [
    ['dp', 'strings'],
    false,
  ]);
  await click(button('하나 이상'));
  assert.deepEqual(catalogRequests().at(-1).slice(7, 9), [
    ['dp', 'strings'],
    true,
  ]);
  await click(document.querySelector('button[aria-label="문자열 분류 제거"]'));
  assert.equal(location(), '/problems?q=test&algorithm=dp');
});

test('문제셋에 추가할 문제만 정렬하고 풀이 상태와 복수 분류를 함께 적용한다', async () => {
  const Form = source('pages/workbooks/WorkbookForm.tsx').default;
  catalogItems = [baseProblem];
  catalogTotal = 33;

  const path = '/problems/workbooks/new?group_id=team&problem_id=101';
  await act(async () =>
    root.render(
      h(
        QueryClientProvider,
        { client },
        h(
          MemoryRouter,
          { initialEntries: [path] },
          h(Form, {
            token: 'reader-token',
            group: { id: 'team', visibility: 'private' },
            initialProblem: {
              ...baseProblem,
              id: '102',
              title: '먼저 선택한 문제',
            },
          }),
          h(Location),
        ),
      ),
    ),
  );
  await flush();
  await click(button('추가'));
  await click(button('다음'));
  assert.equal(catalogRequests().at(-1)[1], 12);
  await chooseCatalog('문제 정렬', '공개일 내림차순');
  assert.equal(catalogRequests().at(-1)[1], 0);
  await chooseCatalog('풀이 상태', '미시도');
  await chooseCatalog('알고리즘 분류', '문자열');
  await chooseCatalog('알고리즘 분류', '다이나믹 프로그래밍');
  assert.deepEqual(catalogRequests().at(-1), [
    'catalog',
    0,
    12,
    '',
    'latest',
    'reader-token',
    'unsubmitted',
    ['strings', 'dp'],
    false,
    undefined,
  ]);
  await click(button('하나 이상'));
  await click(button('다음'));
  assert.deepEqual(catalogRequests().at(-1), [
    'catalog',
    12,
    12,
    '',
    'latest',
    'reader-token',
    'unsubmitted',
    ['strings', 'dp'],
    true,
    undefined,
  ]);
  await chooseCatalog('풀이 상태', '북마크');
  assert.deepEqual(catalogRequests().at(-1), [
    'catalog',
    0,
    12,
    '',
    'latest',
    'reader-token',
    'marked',
    ['strings', 'dp'],
    true,
    undefined,
  ]);
  await click(button('분류 초기화'));
  assert.deepEqual(catalogRequests().at(-1).slice(-3, -1), [[], false]);
  assert.equal(location(), path);
  assert.equal(button('추가됨').disabled, true);
  assert.deepEqual(
    [
      ...document.querySelectorAll(
        'ol.workbook-picker-list .practice-problem-number',
      ),
    ].map((x) => x.textContent),
    ['00102', '00101'],
  );
});

test('분류 검색은 영문 별칭을 찾고 Enter 키로 표준 ID만 선택한다', async () => {
  await mountCatalog(guest);
  await click(document.querySelector('button[aria-label="알고리즘 분류"]'));
  const input = document.querySelector('.zoj-select-search input');
  await act(async () => {
    Object.getOwnPropertyDescriptor(
      window.HTMLInputElement.prototype,
      'value',
    ).set.call(input, 'DYNAMIC-pro gramming');
    input.dispatchEvent(new window.Event('input', { bubbles: true }));
  });
  assert.deepEqual(
    [...document.querySelectorAll('.zoj-select-option')].map(
      (x) => x.textContent,
    ),
    ['다이나믹 프로그래밍'],
  );
  await act(async () => {
    input.dispatchEvent(
      new window.KeyboardEvent('keydown', { key: 'Enter', bubbles: true }),
    );
  });
  await flush();
  assert.equal(location(), '/problems?algorithm=dp');
  assert.equal(document.querySelector('.zoj-select-search'), null);
});

test('guests can open the mapped solved.ac problem before solving it', async () => {
  problem = { ...problem, solved_ac_problem_id: 330777 };
  await mount(guest, '/problems/101');
  const link = document.querySelector(
    '.practice-detail-status-line .practice-detail-solved-link',
  );
  assert.equal(link.textContent, 'solved.ac에서 문제 보기');
  assert.equal(link.href, 'https://solved.ac/ko/p/330777');
  assert.equal(link.target, '_blank');
  assert.equal(link.rel, 'noopener noreferrer');
  assert.equal(document.querySelector('.solved-contribute'), null);
});

test('an earlier solve links directly to the actual contribution tab on first render', async () => {
  problem = {
    ...problem,
    has_solved: true,
    my_status: 'accepted',
    solved_contribution: { linked: true, problem_id: 330777 },
  };
  await mount(signedIn, '/problems/101');
  const link = document.querySelector('.solve-invite .solved-contribute');
  assert.equal(link.textContent, 'solved.ac에서 기여하기');
  assert.equal(link.href, 'https://solved.ac/ko/p/330777/contributions');
  assert.equal(link.rel, 'noopener noreferrer');
  assert.equal(document.querySelector('.tier-feedback'), null);
});

test('an unlinked solver can go directly to SSO and return to the problem', async () => {
  problem = {
    ...problem,
    has_solved: true,
    my_status: 'accepted',
    solved_contribution: { linked: false, problem_id: null },
  };
  await mount(signedIn, '/problems/101');
  const link = document.querySelector('.solved-contribute');
  assert.equal(link.textContent, 'solved.ac 연동 후 기여하기');
  const url = new window.URL(link.href);
  assert.equal(url.origin + url.pathname, 'https://sso.zoj.kr/account');
  assert.equal(url.hash, '#solved-ac');
  assert.equal(url.searchParams.get('next'), '/problems/101');
});

test('no guessed link until solved.ac supplies the problem number', async () => {
  problem = {
    ...problem,
    has_solved: true,
    my_status: 'accepted',
    solved_contribution: { linked: true, problem_id: null },
  };
  await mount(signedIn, '/problems/101');
  assert.equal(document.querySelector('.solved-contribute'), null);
  assert.equal(document.querySelector('.practice-detail-solved-link'), null);
  assert.match(document.body.textContent, /solved.ac에 문제 등록 중/);
});

test('no local vote dialog or link on an unsolved problem', async () => {
  await mount(signedIn, '/problems/101');
  assert.equal(document.querySelector('.solved-contribute'), null);
  assert.equal(document.querySelector('.tier-feedback'), null);
});

test('tier guide links the seven tiers and all 35 ranks to the matching ranges', async () => {
  const Guide = source('pages/problems/TierGuide.tsx').default;
  await act(async () => root.render(h(MemoryRouter, {}, h(Guide))));
  const ranges = (selector) =>
    [...document.querySelectorAll('.tier-ladder tbody ' + selector + ' a')].map(
      (a) => {
        const { pathname, searchParams } = new window.URL(a.href);
        assert.equal(pathname, '/problems');
        assert.equal(searchParams.get('sort'), 'difficulty_asc');
        return [
          Number(searchParams.get('min_level')),
          Number(searchParams.get('max_level')),
        ];
      },
    );
  assert.deepEqual(
    ranges('td'),
    Array.from({ length: 35 }, (_, i) => [i + 1, i + 1]),
  );
  assert.deepEqual(
    ranges('th'),
    Array.from({ length: 7 }, (_, i) => [i * 5 + 1, i * 5 + 5]),
  );
  assert.equal(
    document.querySelectorAll('.tier-example .zoj-tier-clock').length,
    1,
  );
});

test('learning path isolates personal progress and resumes the first unfinished step in the selected chapter', async (t) => {
  const Steps = source('pages/workbooks/WorkbookSteps.tsx').default;
  t.mock.method(apiMocks, 'requestPublicProblems', async (path, { token }) => {
    assert.equal(path, '/workbook-steps');
    return {
      items: [6, 1, 0].map((solved, index) => ({
        id: 'book' + index,
        step: index + 1,
        chapter: index < 2 ? '첫 프로그램' : '자료 구조',
        problem_count: 6,
        title: '연습',
        description: '설명',
        my_progress: token ? { solved_count: solved } : undefined,
      })),
    };
  });
  const render = async (access) => {
    await act(async () =>
      root.render(
        h(
          QueryClientProvider,
          { client },
          h(
            MemoryRouter,
            { key: access.token || 'guest' },
            h(Steps, { access }),
            h(Location),
          ),
        ),
      ),
    );
    await flush();
  };
  const start = () =>
    document.querySelector('.learning-path header a').getAttribute('href');
  await render(signedIn);
  assert.equal(start(), '/problems/workbooks/book1');
  assert.equal(document.querySelector('.learning-progress progress').value, 7);
  assert.equal(document.querySelectorAll('.learning-step').length, 0);
  assert.equal(
    document.querySelectorAll('.learning-overview tbody tr').length,
    2,
  );
  assert.equal(document.querySelector('.chapter-progress progress').value, 58);
  await click(document.querySelector('.learning-overview tbody a'));
  assert.equal(document.querySelectorAll('.learning-step').length, 2);
  assert.equal(document.querySelector('.learning-overview'), null);
  assert.equal(
    document.querySelectorAll('.step-result[data-complete=true]').length,
    1,
  );
  await click(button('자료 구조'));
  assert.equal(start(), '/problems/workbooks/book2');
  assert.equal(document.querySelectorAll('.learning-step').length, 1);
  assert.equal(document.querySelector('.learning-progress progress').max, 6);
  await render(guest);
  assert.equal(start(), '/problems/workbooks/book0');
  assert.equal(document.querySelectorAll('.learning-path progress').length, 0);
});

test('algorithm topics support aliases, field selection and account-specific counts', async (t) => {
  const Topics = source('pages/problems/AlgorithmTopics.tsx').default;
  t.mock.method(apiMocks, 'requestPublicProblems', async (path, { token }) => {
    assert.equal(path, '/algorithm-topics');
    return {
      items: [
        {
          id: 'dp',
          title: '동적 계획법',
          section: '동적 계획법',
          keywords: ['Dynamic Programming', 'dp'],
        },
        {
          id: 'bfs',
          title: '너비 우선 탐색',
          section: '그래프·트리',
          keywords: ['BFS'],
        },
      ].map((item) => ({
        ...item,
        description: '설명',
        problem_count: 12,
        solved_count: token ? 12 : undefined,
      })),
    };
  });
  const render = async (access) => {
    await act(async () =>
      root.render(
        h(
          QueryClientProvider,
          { client },
          h(
            MemoryRouter,
            { key: access.token || 'guest' },
            h(Topics, { access }),
            h(Location),
          ),
        ),
      ),
    );
    await flush();
  };
  await render(signedIn);
  assert.equal(document.querySelectorAll('.topic-link progress').length, 2);
  assert.equal(document.querySelector('.topic-link progress').value, 12);
  await click(button('그래프·트리'));
  assert.equal(document.querySelectorAll('.topic-link').length, 1);
  assert.equal(
    document.querySelector('.topic-link').getAttribute('href'),
    '/problems?topic=bfs&sort=difficulty_asc',
  );
  const input = document.querySelector('.topic-search input');
  await act(async () => {
    Object.getOwnPropertyDescriptor(
      window.HTMLInputElement.prototype,
      'value',
    ).set.call(input, 'DYNAMIC-pro gramming');
    input.dispatchEvent(new window.Event('input', { bubbles: true }));
  });
  assert.equal(document.querySelectorAll('.topic-link').length, 0);
  await click(button('전체 분야'));
  assert.equal(
    document.querySelector('.topic-link').getAttribute('href'),
    '/problems?topic=dp&sort=difficulty_asc',
  );
  await click(document.querySelector('button[aria-label="검색어 지우기"]'));
  assert.equal(document.querySelectorAll('.topic-link').length, 2);
  await render(guest);
  assert.equal(document.querySelectorAll('.topic-link progress').length, 0);
});

test('topic stays active while sorting and clearing it resets the page but keeps other filters', async (t) => {
  catalogTotal = 162;
  t.mock.method(apiMocks, 'listProblems', async (...args) => {
    calls.push(['catalog', ...args.slice(1)]);
    return {
      items: catalogItems,
      total: catalogTotal,
      topic_title: args.at(-1) ? '최단 경로' : undefined,
    };
  });
  await mountCatalog(
    guest,
    '/problems?topic=shortest_path&sort=difficulty_asc&algorithm=graph',
  );
  assert.equal(catalogRequests().at(-1).at(-1), 'shortest_path');
  await click(button('최근 공개'));
  await click(button('다음'));
  assert.equal(catalogRequests().at(-1).at(-1), 'shortest_path');
  await click(
    document.querySelector('button[aria-label="최단 경로 주제 해제"]'),
  );
  assert.equal(location(), '/problems?sort=latest&algorithm=graph');
  assert.equal(catalogRequests().at(-1).at(-1), undefined);
});

test('workbooks keep their order and show the same stats, limits and personal results as the catalog', async (t) => {
  const { WorkbookDetail } = source('pages/workbooks/Workbooks.tsx');
  const id = 'a'.repeat(32);
  catalogItems = [
    {
      ...baseProblem,
      id: '202',
      time_limit_ms: 1500,
      memory_limit_mb: 512,
      source_label: '2026 HEPC',
      score_mode: 'ioi',
      interactive: true,
      acceptance_rate: 50,
      my_status: 'wrong_answer',
      my_score: 8,
      my_score_max: 15,
    },
    { ...baseProblem, my_status: 'accepted', acceptance_rate: null },
  ];
  catalogTotal = catalogItems.length;
  const cells = () =>
    [...document.querySelectorAll('.practice-catalog-table tbody tr')].map(
      (row) =>
        [...row.querySelectorAll('td:not(.col-order)')].map(
          (cell) => cell.textContent,
        ),
    );
  await mountCatalog(signedIn);
  const expected = cells();
  assert.equal(expected.length, 2);
  t.mock.method(apiMocks, 'requestPublicProblems', async (path, { token }) => {
    assert.equal(path, '/workbooks/' + id);
    return {
      id,
      title: '연습',
      author_handle: 'writer',
      updated_at: baseProblem.created_at,
      visibility: token ? 'private' : 'public',
      group_id: token ? 'team' : null,
      favorite_count: 0,
      problem_count: 2,
      my_progress: token
        ? {
            solved_count: 1,
            problem_ids_attempted: ['101', '202'],
            problem_ids_solved: ['101'],
          }
        : undefined,
      problems: catalogItems.map((row, i) => ({
        ...row,
        my_status: token && i === 0 ? row.my_status : null,
      })),
    };
  });
  async function show(access) {
    await act(async () =>
      root.render(
        h(
          QueryClientProvider,
          { client },
          h(
            MemoryRouter,
            {
              key: access.token || 'public',
              initialEntries: ['/problems/workbooks/' + id],
            },
            h(
              Routes,
              null,
              h(Route, {
                path: '/problems/workbooks/:workbookId',
                element: h(WorkbookDetail, { access }),
              }),
            ),
          ),
        ),
      ),
    );
    await flush();
  }
  await show(signedIn);
  assert.deepEqual(cells(), expected);
  const first = document.querySelector('.workbook-contents tbody tr');
  assert.equal(first.querySelector('.col-order').textContent, '1');
  assert.equal(first.querySelector('.col-number').textContent, '00202');
  assert.equal(
    first.querySelector('.catalog-title-row > .practice-solve-state')
      .textContent,
    '8점',
  );
  assert.ok(first.querySelector('.col-save button'));
  assert.equal(document.querySelector('.workbook-contents progress').value, 1);
  await show(guest);
  assert.equal(
    document.querySelector(
      '.workbook-contents :is(.col-save,.practice-solve-state,progress)',
    ),
    null,
  );
  assert.deepEqual(
    [...document.querySelectorAll('tbody tr:first-child .catalog-badge')].map(
      (el) => el.textContent,
    ),
    ['부분점수', '인터랙티브'],
  );
  assert.deepEqual(cells()[0].slice(-6), [
    '2',
    '1',
    '1',
    '50.00%',
    '1.5초',
    '512 MB',
  ]);
  assert.equal(cells()[1].at(-3), '—');
  assert.equal(calls.filter(([kind]) => kind === 'problem').length, 0);
});
test('only the next catalog page is prefetched, with the current account, filters and page size', async () => {
  client.setQueryDefaults(['practice', 'catalog'], { staleTime: 10000 });
  catalogTotal = 61;
  catalogItems = [baseProblem];
  files.set(signedIn.token + catalogSettingsPath, {
    revision: 1,
    page_size: 30,
  });
  await mountCatalog(
    signedIn,
    '/problems?state=solved&sort=difficulty_desc&q=test',
  );
  const pages = () => catalogRequests().map((call) => call.slice(1, 7));
  assert.deepEqual(pages(), [
    [0, 30, 'test', 'difficulty_desc', signedIn.token, 'solved'],
  ]);
  await act(async () => new Promise((r) => global.setTimeout(r, 1000)));
  assert.deepEqual(
    pages(),
    [0, 30].map((offset) => [
      offset,
      30,
      'test',
      'difficulty_desc',
      signedIn.token,
      'solved',
    ]),
  );
  await click(button('다음'));
  assert.equal(catalogPageSummary(), '현재 2 / 총 3페이지');
  assert.equal(pages().length, 2);
  await mountCatalog(guest, '/problems?q=test', 'signed-out');
  assert.deepEqual(pages().at(-1).slice(0, 5), [
    0,
    50,
    'test',
    'number',
    undefined,
  ]);
});

test('catalog waits for rows and preserves the table while replacing a page', async (t) => {
  let resolve;
  t.mock.method(
    apiMocks,
    'listProblems',
    () =>
      new Promise((r) => {
        resolve = r;
      }),
  );
  await mountCatalog(guest);
  assert.ok(document.querySelector('.catalog-skeleton'));
  assert.equal(document.querySelector('.practice-catalog-table'), null);
  const finish = async (title) => {
    await act(async () =>
      resolve({ items: [{ ...baseProblem, title }], total: 51 }),
    );
    await flush();
  };
  await finish('첫 목록');
  const table = document.querySelector('.practice-catalog-table');
  await click(button('다음'));
  assert.ok(table.isConnected);
  assert.match(table.textContent, /첫 목록/);
  assert.ok(table.closest('[inert]'));
  assert.equal(button('다음').disabled, true);
  await finish('새 목록');
  assert.match(table.textContent, /새 목록/);
  assert.equal(table.closest('[inert]'), null);
});

test('catalog overlaps profile and settings lookup but waits for both before loading rows', async (t) => {
  const request = apiMocks.requestProblems;
  let settings = 0;
  t.mock.method(apiMocks, 'requestProblems', async (path, options) => {
    if (path === catalogSettingsPath) settings++;
    return request(path, options);
  });
  files.set(signedIn.token + catalogSettingsPath, {
    revision: 3,
    page_size: 50,
  });
  await mountCatalog({ ...signedIn, pending: true, profile: undefined });
  assert.equal(settings, 1);
  assert.equal(catalogRequests().length, 0);
  await mountCatalog(signedIn);
  assert.equal(settings, 1);
  assert.deepEqual(
    catalogRequests().map((row) => row.slice(1, 3)),
    [[0, 50]],
  );
});

test('problem questions reuse relative time and show replies by default', async (t) => {
  const get = apiMocks.getCommunityPost;
  const base = await get('question-one');
  const photo =
    'https://sso.zoj.kr/api/public/avatars/reader/' + 'a'.repeat(64) + '.webp';
  const first = {
    comment_id: 'first',
    author_handle: 'helper',
    avatar_emoji: '🐧',
    body: '첫 번째 댓글',
    created_at: new Date(Date.now() - 600000).toISOString(),
    reply_count: 1,
    like_count: 3,
  };
  let loaded = 0;
  apiMocks.getCommunityPost = async () => ({
    ...base,
    post: {
      ...base.post,
      avatar_url: photo,
      avatar_emoji: '🚀',
      comment_count: 2,
      edited_at: first.created_at,
      can_edit: true,
    },
    comments: [first],
    comments_total: 1,
  });
  apiMocks.getCommunityReplies = async (post, id) => {
    loaded++;
    assert.equal(post, 'question-one');
    assert.equal(id, 'first');
    return {
      items: [
        {
          ...first,
          comment_id: 'second',
          avatar_url: photo,
          root_id: 'first',
          author_handle: 'reader',
          body: '두 번째 댓글',
          reply_to_handle: 'helper',
          reply_count: 0,
          can_edit: true,
        },
      ],
      total: 1,
    };
  };
  t.after(() => {
    apiMocks.getCommunityPost = get;
    delete apiMocks.getCommunityReplies;
  });
  await mount(
    { ...signedIn, profile: { ...signedIn.profile, avatar_url: photo } },
    '/problems/101?view=questions&post_id=question-one',
  );
  await flush();
  assert.equal(loaded, 1);
  assert.equal(
    document.querySelector('.board-comment .board-moderation'),
    null,
  );
  const author = document.querySelector('.board-author .board-avatar');
  assert.equal(author.querySelector('img').src, photo);
  assert.equal(
    document.querySelector('.board-write .board-avatar img').src,
    photo,
  );
  assert.equal(
    document.querySelector('.board-comment .board-avatar').textContent,
    '🐧',
  );
  author.querySelector('img').dispatchEvent(new window.Event('error'));
  assert.equal(author.textContent, '🚀');
  assert.match(document.querySelector('.board-article').textContent, /수정됨/);
  assert.ok(
    (await entryMenu('게시글')).some((el) => el.textContent === '수정'),
  );
  await click(document.querySelector('button[aria-label="게시글 더보기"]'));
  assert.equal(
    document.querySelector('.board-comment .practice-submitted-at').textContent,
    '10분 전',
  );
  await click(document.querySelector('.board-comment .practice-submitted-at'));
  assert.match(document.querySelector('[role="tooltip"]').textContent, /KST/);
  assert.ok(button('답글 1개 접기'));
  assert.equal(
    document.querySelector('.board-replies .board-avatar img').src,
    photo,
  );
  assert.match(
    document.querySelector('.board-replies').textContent,
    /@helper 두 번째 댓글/,
  );
  await click(
    document.querySelector(
      '.board-replies .board-comment-actions button:last-child',
    ),
  );
  assert.match(
    document.querySelector('.board-editor .board-target').textContent,
    /@reader/,
  );
  await click(button('답글 1개 접기'));
  assert.equal(document.querySelector('.board-replies'), null);
});

for (const first of [true, false]) {
  test(`a tier promotion ${first ? 'waits for the first-solve dialog' : 'opens immediately without solve feedback'}`, async (t) => {
    const { useQuery } = require('@tanstack/react-query');
    const TierPromotion = source('pages/problems/TierPromotion.tsx').default;
    let claims = 0;
    const api = apiMocks.requestProblems;
    t.mock.method(apiMocks, 'requestProblems', async (path, options) => {
      if (path !== '/me/tier-promotion') return api(path, options);
      assert.equal(options.token, signedIn.token);
      assert.equal(options.method, 'POST');
      claims++;
      return { promotion: { previous_tier: '브론즈 V', tier: '브론즈 IV', score: 61 } };
    });
    function Account() {
      const { data } = useQuery({
        queryKey: ['practice', 'account', 'reader'],
        queryFn: async () => ({
          handle: 'reader',
          user_tier: problem.has_solved ? '브론즈 IV' : first ? '새싹' : undefined,
          tier_promotion_pending: problem.has_solved,
        }),
      });
      return h(TierPromotion, { token: signedIn.token, account: data });
    }
    await mount(signedIn, '/problems/101', h(Account));
    firstSubmission();
    submissions[0] = {
      ...submissions[0], id: 'new', status: 'judging',
      author_handle: 'reader', user_tier: '브론즈 V',
    };
    await click(button('제출하기'));
    problem = {
      ...problem, has_solved: true, my_status: 'accepted',
      first_solved_submission_id: first ? 'new' : 'earlier',
    };
    submissions = [{ ...submissions[0], status: 'accepted', user_tier: '브론즈 IV' }];
    await act(async () => client.invalidateQueries({ queryKey: ['practice', 'submissions'] }));
    for (let i = 0; i < 6; i++) await flush();
    if (first) {
      assert.equal(claims, 0);
      assert.equal(document.querySelectorAll('dialog[open]').length, 1);
      assert.ok(document.querySelector('.solve-success'));
      await click(document.querySelector('.solve-success .zoj-modal-close'));
      for (let i = 0; i < 4; i++) await flush();
    }
    assert.equal(claims, 1);
    assert.equal(document.querySelectorAll('dialog[open]').length, 1);
    assert.equal(document.getElementById('promotion-title').textContent, '브론즈 IV로 승격되었습니다!');
    assert.equal(document.getElementById('promotion-score').textContent, 'ZOJ 레이팅 61');
    // A visible pre-solve tier takes priority over the saved high-water mark.
    const faces = document.querySelectorAll('.tier-promotion[data-flip] .solver-tier-icon');
    assert.deepEqual(Array.from(faces, (icon) => icon.title), [
      first ? 'ZOJ 티어 새싹' : 'ZOJ 티어 브론즈 V',
      'ZOJ 티어 브론즈 IV',
    ]);
    await click(document.querySelector('.tier-promotion .practice-button'));
    await act(async () => client.invalidateQueries({ queryKey: ['practice', 'account'] }));
    await flush();
    assert.equal(document.querySelector('dialog[open]'), null);
    assert.equal(claims, 1);
  });
}

test('a first accepted submission opens the contribution dialog once and retains both inline invitations', async () => {
  await mount(signedIn);
  firstSubmission();
  submissions[0].id = 'new';
  submissions[0].status = 'judging';
  await click(button('제출하기'));
  assert.equal(location(), '/problems/101?view=mine');
  assert.equal(document.querySelector('dialog'), null);
  problem = {
    ...problem,
    has_solved: true,
    my_status: 'accepted',
    first_solved_submission_id: 'new',
    solved_contribution: { linked: true, problem_id: 320101 },
  };
  submissions = [{ ...submissions[0], status: 'accepted' }];
  await act(async () =>
    client.invalidateQueries({ queryKey: ['practice', 'submissions'] }),
  );
  await flush();
  await flush();
  const popup = document.querySelector('dialog[open] .solve-success');
  assert.ok(popup);
  assert.equal(popup.querySelector('h2').textContent, '정답입니다!');
  assert.equal(
    popup.querySelector('a').href,
    'https://solved.ac/ko/p/320101/contributions',
  );
  assert.equal(popup.querySelector('a').textContent, 'solved.ac 바로가기');
  await click(button('나중에'));
  assert.ok(
    document.querySelector('.solve-invite + .practice-submission-history'),
  );
  await click(nav('문제'));
  assert.ok(document.querySelector('.solve-invite + [data-workspace-mode]'));
  await click(nav('내 제출'));
  assert.equal(document.querySelector('dialog'), null);
  assert.ok(document.querySelector('.solve-invite .solved-contribute'));
  problem = {
    ...problem,
    solved_contribution: { ...problem.solved_contribution, contributed: true },
  };
  await act(async () =>
    client.invalidateQueries({ queryKey: ['practice', 'problem'] }),
  );
  await flush();
  assert.equal(document.querySelector('.solve-invite'), null);
  await click(nav('문제'));
  assert.equal(document.querySelector('.solved-contribute'), null);
});
test('a repeat solve cannot trigger a first-solve invitation, even with stale pre-submit data', async () => {
  await mount(signedIn);
  problem = {
    ...problem,
    has_solved: true,
    my_status: 'accepted',
    first_solved_submission_id: 'previous',
    solved_contribution: { linked: true, problem_id: 320101 },
  };
  await click(button('제출하기'));
  await flush();
  assert.equal(document.querySelector('dialog'), null);
  assert.ok(document.querySelector('.solve-invite'));
});
test('a first solve without linking points at account settings and permits escape', async () => {
  await mount(signedIn);
  problem = {
    ...problem,
    has_solved: true,
    my_status: 'accepted',
    first_solved_submission_id: 'new',
    solved_contribution: { linked: false, problem_id: null },
  };
  await click(button('제출하기'));
  await flush();
  const dialog = document.querySelector('dialog[open]');
  assert.ok(dialog);
  assert.equal(
    new window.URL(dialog.querySelector('a').href).hash,
    '#solved-ac',
  );
  await act(async () =>
    dialog.dispatchEvent(new window.Event('cancel', { cancelable: true })),
  );
  assert.equal(document.querySelector('dialog'), null);
  assert.ok(document.querySelector('.solve-invite'));
});

test('a linked profile puts the hardest solves under the streak and omits the verification time', async () => {
  submissions = [
    {
      id: 'a1',
      author_handle: 'author',
      language: 'cpp17',
      status: 'accepted',
      problem_id: '101',
      created_at: new Date().toISOString(),
    },
  ];
  const original = apiMocks.requestProblems;
  apiMocks.requestProblems = async (path, opts) =>
    path.startsWith('/public/profiles/author?')
      ? {
          handle: 'author',
          rank: 1,
          zoj_rank: 5,
          solved_ac_rank: 3,
          solved_count: 105,
          problems: [],
          unsolved_count: 0,
          unsolved_problems: [],
          submission_count: 105,
          verdict_counts: { accepted: 105 },
          languages: [],
          activity: [],
          today: '2026-12-27',
          streak: { current: 1, longest: 1 },
          solved_ac: {
            handle: 'linked_user',
            tier: '실버 III',
            score: 458,
            checked: 1798362000,
          },
          rating: {
            tier: '브론즈 I',
            score: 125,
            base: 120,
            bonus: 5,
            next_tier: '실버 V',
            next_score: 200,
            floor: 100,
            history: [],
            top_problems: Array.from({ length: 100 }, (_, i) => ({
              id: String(110 - i),
              title: '문제 ' + i,
              difficulty: '실버 III',
              difficulty_provisional: i === 0,
            })),
          },
        }
      : original(path, opts);
  try {
    await mount(signedIn, '/problems/101?view=status');
    await click(document.querySelector('.practice-table-handle'));
    await flush();
    const dialog = document.querySelector('dialog .solver-profile');
    assert.equal(
      dialog.querySelector('.solved-origin bdi').textContent,
      '@linked_user',
    );
    assert.doesNotMatch(
      dialog.querySelector('.solver-rating').textContent,
      /확인|2026/,
    );
    assert.ok(dialog.querySelector('.solver-rating-details'));
    assert.equal(
      document.querySelector('.solver-card .solver-tier-icon').title,
      'ZOJ 티어 브론즈 I',
    );
    assert.match(dialog.textContent, /ZOJ 전체 순위5위/);
    assert.match(dialog.textContent, /solved.ac 연동 회원 중 순위3위/);
    assert.equal(dialog.querySelectorAll('.solver-ac-mark').length, 1);
    assert.ok(dialog.querySelector('.solved-summary .solver-ac-mark'));
    assert.equal(
      dialog.querySelectorAll('.solver-overview + .solver-top .solver-badges a')
        .length,
      100,
    );
    assert.ok(
      dialog.querySelector('.solver-badges a:first-child .zoj-tier-clock'),
    );
    assert.equal(
      dialog.querySelector('.solver-badges a[data-selected]').getAttribute('href'),
      '/problems/110',
    );
    await act(async () =>
      dialog.querySelector('.solver-badges a:last-child').focus(),
    );
    assert.equal(
      dialog.querySelector('.solver-badges a[data-selected]').getAttribute('href'),
      '/problems/11',
    );
    assert.equal(dialog.querySelector('.solver-selected'), null);
    assert.ok(dialog.querySelector('.solver-problem-tip[data-open]'));
    const escape = new window.KeyboardEvent('keydown', {
      key: 'Escape',
      bubbles: true,
      cancelable: true,
    });
    await act(async () => {
      dialog.querySelector('.solver-badges a[data-selected]').dispatchEvent(escape);
    });
    assert.equal(escape.defaultPrevented, true);
    assert.equal(dialog.querySelector('.solver-problem-tip[data-open]'), null);
    await click(dialog.querySelector('.solver-badges a[data-selected]'));
    assert.equal(location(), '/problems/11');
  } finally {
    apiMocks.requestProblems = original;
  }
});

test('ranking separates ZOJ and solved.ac ratings and pages across the KST year boundary', async (t) => {
  const Rankings = source('pages/problems/Rankings.tsx').default;
  const requests = [];
  t.mock.method(apiMocks, 'requestPublicProblems', async (url) => {
    const search = new window.URL(url, window.location.href).searchParams;
    requests.push(search);
    const month = search.get('month') ?? '2026-01';
    return {
      total: 1,
      schools: [],
      current_month: '2026-01',
      month,
      has_previous_month: month === '2026-01',
      current_day: '2026-01-01',
      day: search.get('day') ?? '2026-01-01',
      has_previous_day: true,
      current_week: '2025-12-29',
      week: search.get('week') ?? '2025-12-29',
      has_previous_week: true,
      items: [
        {
          handle: 'reader',
          rank: 1,
          status_message: '매일 한 문제',
          schools: ['ZOJ대학교', 'ZOJ고등학교', 'ZOJ'],
          affiliations: [
            { id: '1', kind: 'school', name: 'ZOJ대학교' },
            { id: '2', kind: 'school', name: 'ZOJ고등학교' },
            { id: '3', kind: 'company', name: 'ZOJ' },
          ],
          zoj_tier: '실버 III',
          zoj_score: 452,
          solved_ac_score: 2490,
          solved_ac_tier: '다이아 III',
          solved: 42,
          monthly_solved: month === '2026-01' ? 8 : 4,
          daily_solved: 2,
          weekly_solved: 6,
        },
      ],
    };
  });
  await act(async () =>
    root.render(
      h(
        QueryClientProvider,
        { client },
        h(
          MemoryRouter,
          { initialEntries: ['/problems/rankings?order=zoj'] },
          h(Rankings),
          h(Location),
        ),
      ),
    ),
  );
  await flush();
  const row = () => document.querySelector('.ranking-row').textContent;
  assert.equal(requests.at(-1).get('order'), 'overall');
  assert.equal(button('전체 랭킹').getAttribute('aria-current'), 'page');
  assert.equal(button('ZOJ 티어'), undefined);
  assert.equal(
    document.querySelector('.ranking-user .solver-status-message').textContent,
    '매일 한 문제',
  );
  assert.equal(
    document.querySelectorAll('.solver-affiliation .lucide-graduation-cap')
      .length,
    2,
  );
  assert.equal(
    document.querySelectorAll('.solver-affiliation .lucide-building-2').length,
    1,
  );
  assert.ok(button('학교/회사별'));
  assert.doesNotMatch(document.body.textContent, /높은 100문제/);
  await click(document.querySelector('[aria-label="전체 랭킹 산정 기준"]'));
  assert.match(document.querySelector('dialog').textContent, /높은 100문제/);
  await click(document.querySelector('dialog button'));
  assert.equal(document.querySelector('dialog'), null);
  assert.match(row(), /실버 III.*ZOJ 레이팅452점/);
  assert.doesNotMatch(row(), /순위 합|solved.ac/);
  await click(button('solved.ac 티어'));
  assert.match(row(), /다이아 III.*solved.ac 레이팅2,490점/);
  assert.ok(document.querySelector('.ranking-tier .solver-ac-mark'));
  await click(button('월간 랭킹'));
  assert.match(row(), /누적 해결42문제.*월간 해결8문제/);
  assert.ok(document.querySelector('[aria-label="다음 달"]').disabled);
  await click(document.querySelector('[aria-label="이전 달"]'));
  assert.equal(requests.at(-1).get('month'), '2025-12');
  assert.match(row(), /월간 해결4문제/);
  assert.ok(document.querySelector('[aria-label="이전 달"]').disabled);
  await click(button('이번 달'));
  assert.doesNotMatch(location(), /month=/);
  assert.match(row(), /월간 해결8문제/);
  await click(button('일간 랭킹'));
  const period = () =>
    document.querySelector('.ranking-period strong').textContent;
  assert.match(row(), /누적 해결42문제.*일간 해결2문제/);
  assert.equal(period(), '2026년 1월 1일');
  assert.ok(document.querySelector('[aria-label="다음 날"]').disabled);
  await click(document.querySelector('[aria-label="전날"]'));
  assert.equal(requests.at(-1).get('day'), '2025-12-31');
  assert.equal(period(), '2025년 12월 31일');
  await click(button('오늘'));
  assert.doesNotMatch(location(), /day=/);
  await click(document.querySelector('[aria-label="전날"]'));
  await click(button('주간 랭킹'));
  assert.doesNotMatch(location(), /day=/);
  assert.equal(period(), '2025. 12. 29. ~ 2026. 1. 4.');
  assert.match(row(), /주간 해결6문제/);
  assert.ok(document.querySelector('[aria-label="다음 주"]').disabled);
  await click(document.querySelector('[aria-label="이전 주"]'));
  assert.equal(requests.at(-1).get('week'), '2025-12-22');
  assert.equal(period(), '2025. 12. 22. ~ 12. 28.');
  await click(document.querySelector('[aria-label="다음 주"]'));
  assert.doesNotMatch(location(), /week=/);
  assert.equal(period(), '2025. 12. 29. ~ 2026. 1. 4.');
});

test('rankings feature my result only outside the current page', async (t) => {
  const Rankings = source('pages/problems/Rankings.tsx').default;
  const mine = {
    handle: 'reader',
    rank: 51,
    zoj_tier: 'Unrated',
    zoj_score: 0,
    solved: 0,
    schools: [],
    status_message: '연습 중',
  };
  const other = { ...mine, handle: 'another', rank: 1, status_message: '' };
  const pages = [];
  t.mock.method(apiMocks, 'requestPublicProblems', async (url, options) => {
    assert.equal(options.token, 'reader-token');
    const params = new window.URL(url, window.location.href).searchParams;
    pages.push([
      params.get('order'),
      params.get('offset'),
      params.get('limit'),
    ]);
    const first =
      params.get('order') === 'overall' && params.get('offset') === '0';
    return { schools: [], mine, total: 51, items: [first ? other : mine] };
  });
  await act(async () =>
    root.render(
      h(
        QueryClientProvider,
        { client },
        h(
          MemoryRouter,
          { initialEntries: ['/problems/rankings'] },
          h(Rankings, { handle: 'reader', token: 'reader-token' }),
        ),
      ),
    ),
  );
  await flush();
  const self = document.querySelector('.ranking-self');
  assert.equal(self.querySelector('.ranking-place').textContent, '51위');
  assert.equal(self.querySelector('.solver-avatar').textContent, 'R');
  assert.match(self.textContent, /@reader내 순위연습 중.*0문제.*0점/);
  assert.equal(document.querySelectorAll('.ranking-row').length, 2);
  await click(button('다음'));
  await flush();
  assert.equal(document.querySelector('.ranking-self'), null);
  await click(button('문제 풀이'));
  await flush();
  assert.deepEqual(pages, [
    ['overall', '0', '50'],
    ['overall', '50', '50'],
    ['solved', '0', '50'],
  ]);
  assert.equal(document.querySelector('.ranking-self'), null);
  assert.equal(document.querySelectorAll('.ranking-row[data-me]').length, 1);
});

test('editor settings keep saved templates, append new languages and sort favorites separately', () => {
  const { editorDraft, moveLanguage, prepareEditorSave } = source(
    'domains/practice/editorSettings.ts',
  );
  const basic = { id: 'basic', label: '기본', code: 'int main(){}' };
  const catalog = ['c99', 'cpp17', 'c11', 'java'].map((id) => ({
    id,
    templates: [basic],
  }));
  const state = {
    account_id: 'me',
    revision: 3,
    theme: 'ocean-blue',
    favorites: ['c11', 'cpp17'],
    order: ['cpp17', 'c99', 'c11'],
    templates: {
      cpp17: [{ ...basic, label: '내 코드' }],
      c11: [],
      c99: [{ ...basic }],
    },
  };
  const draft = editorDraft(state, catalog);
  assert.deepEqual(draft.order, ['cpp17', 'c99', 'c11', 'java']);
  draft.order = moveLanguage(draft.order, 'c11', 'cpp17');
  const result = prepareEditorSave(draft, catalog);
  assert.deepEqual(result.data, {
    ...state,
    order: ['c11', 'c99', 'cpp17', 'java'],
    templates: { cpp17: state.templates.cpp17, c11: [] },
  });
  assert.equal(state.order[0], 'cpp17');
  for (const item of [
    { ...basic, label: ' 내 코드 ' },
    { ...basic, code: ' ' },
    { ...basic, code: 'x'.repeat(32769) },
  ]) {
    const invalid = prepareEditorSave(
      { ...draft, templates: { cpp17: [...state.templates.cpp17, item] } },
      catalog,
    ).invalid;
    assert.equal(invalid.id, 'cpp17');
    assert.equal(invalid.index, 1);
  }
});

test('catalog keeps learning views accessible and selects the direct link including filters', async () => {
  const Heading = source('pages/problems/CatalogHeading.tsx').default;
  const routes = [
    ['/problems?sort=recent', '전체 문제'],
    ['/problems/steps?chapter=2', '단계별로 풀기'],
    ['/problems/algorithms/?q=bfs', '알고리즘별로 풀기'],
    ['/problems/sources?series=1', '출처별로 풀기'],
  ];
  for (const [path, title] of routes) {
    await act(async () =>
      root.render(
        h(MemoryRouter, { key: path, initialEntries: [path] }, h(Heading)),
      ),
    );
    const nav = document.querySelector('nav[aria-label="문제 목록 보기"]');
    assert.deepEqual(
      [...nav.querySelectorAll('a')].map((a) => a.getAttribute('href')),
      [
        '/problems',
        '/problems/steps',
        '/problems/algorithms',
        '/problems/sources',
      ],
    );
    assert.equal(nav.querySelector('[aria-current="page"]').textContent, title);
  }
});

test('rejudge all confirms the unfiltered plan, then shows progress on an empty filtered page', async (t) => {
  let latest = null;
  const plan = { revision: 3, eligible: 47, legacy: 2, busy: 1, selection: 'snapshot' };
  const writes = [];
  t.mock.method(apiMocks, 'listProblemSubmissions', async () => ({
    items: [], total: 0, bulk_rejudge: { latest },
  }));
  const available_languages = ['python311', 'pypy3', 'cpp17'];
  apiMocks.previewProblemRejudge = async (_token, _problem, _signal, scope) => {
    if (!scope) return plan;
    return { ...plan, available_languages, eligible: scope === 'family:python' ? 25 : 7 };
  };
  plan.available_languages = available_languages;
  apiMocks.rejudgeProblem = async (...args) => {
    writes.push(args);
    latest = { status: 'queued', total: 47, completed: 0, failed: 0, skipped: 0 };
    return latest;
  };
  t.after(() => {
    delete apiMocks.previewProblemRejudge;
    delete apiMocks.rejudgeProblem;
  });
  await mount(signedIn, '/problems/101?view=status&handle=reader');
  await flush();
  await click(button('전체 재채점'));
  await flush();
  assert.match(document.querySelector('.practice-rejudge-plan').textContent, /재채점 대상47/);
  assert.ok(button('전체 재채점 요청').disabled);
  const picker = document.querySelector('.practice-rejudge-language button');
  await click(picker);
  const choices = () => [...document.querySelectorAll('.zoj-select-option')];
  assert.deepEqual(choices().map((el) => el.textContent), [
    '전체 언어', 'Python · PyPy', 'C++17', 'CPython 3.11', 'PyPy 3',
  ]);
  await click(choices().find((el) => el.textContent === 'Python · PyPy'));
  assert.equal(document.querySelector('.practice-rejudge-plan dd').textContent, '25');
  await click(picker);
  await click(choices().find((el) => el.textContent === 'PyPy 3'));
  assert.equal(document.querySelector('.practice-rejudge-plan dd').textContent, '7');
  assert.ok(button('재채점 요청').disabled);
  await click(button('취소'));
  assert.equal(writes.length, 0);
  await click(button('전체 재채점'));
  await flush();
  const reason = document.querySelector('dialog textarea');
  await act(async () => {
    Object.getOwnPropertyDescriptor(
      window.HTMLTextAreaElement.prototype,
      'value',
    ).set.call(reason, '테스트 수정');
    reason.dispatchEvent(new window.Event('input', { bubbles: true }));
  });
  await click(button('전체 재채점 요청'));
  assert.deepEqual(writes, [[signedIn.token, '101', plan, '테스트 수정']]);
  assert.ok(button('전체 재채점').disabled);
  assert.match(document.querySelector('.practice-rejudge-progress').textContent, /0 \/ 47/);
});

test('source directory narrows the shared catalog and resets dependent divisions', async (t) => {
  const Sources = source('pages/problems/SourceDirectory.tsx').default;
  const editions = [
    { year: 2026, title: '2026 HEPC', sections: [{ division: 'COSS' }] },
    { year: 2025, title: 'HEPC 2025', sections: [{ division: 'Open' }] },
  ];
  t.mock.method(apiMocks, 'requestPublicProblems', async (path) => {
    if (path !== '/problem-sources') return [];
    return {
      total: 2,
      items: [
        { id: 1, name: 'HEPC', hosted: true, editions, count: 2, solved: null },
      ],
    };
  });
  await act(async () =>
    root.render(
      h(
        QueryClientProvider,
        { client },
        h(
          MemoryRouter,
          { initialEntries: ['/problems/sources?find=HEPC'] },
          h(Sources, { access: guest }),
          h(Location),
        ),
      ),
    ),
  );
  await flush();
  await click(document.querySelector('.source-link'));
  await flush();
  assert.deepEqual(catalogRequests().at(-1).at(-1), { series: '1' });
  async function choose(label, value) {
    await click(document.querySelector('button[aria-label="' + label + '"]'));
    await click(
      [...document.querySelectorAll('.zoj-select-option')].find(
        (o) => o.textContent === value,
      ),
    );
    await flush();
  }
  await choose('연도', '2026');
  await choose('부문', 'COSS');
  assert.deepEqual(catalogRequests().at(-1).at(-1), {
    series: '1',
    year: '2026',
    division: 'COSS',
  });
  await choose('연도', '2025');
  assert.deepEqual(catalogRequests().at(-1).at(-1), {
    series: '1',
    year: '2025',
  });
  assert.equal(
    document.querySelector('.source-selection a').getAttribute('href'),
    '/problems/sources?find=HEPC',
  );
});
