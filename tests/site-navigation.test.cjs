const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { JSDOM } = require('jsdom');

function installHeader(window) {
  const source = (file) =>
    fs
      .readFileSync(
        path.join(__dirname, '../public/assets/zoj-shared', file),
        'utf8',
      )
      .replace(/^import .*$/gm, '')
      .replace(/^export /gm, '');
  window.eval(
    [
      source('v11/zoj-avatar.js'),
      source('v15/zoj-header-session.js'),
      '{' + source('v15/zoj-admin-shortcut.js') + '}',
      '{' + source('v15/zoj-header-account.js') + '}',
    ].join('\n'),
  );
}

test('Problems navigation keeps the parent tab selected on nested routes', (t) => {
  const { window } = new JSDOM(
    '<zoj-site-nav product="problems"></zoj-site-nav>',
    {
      url: 'https://problems.zoj.kr/problems/workbooks/abc',
      runScripts: 'outside-only',
      pretendToBeVisual: true,
    },
  );
  t.after(() => window.close());
  window.eval(
    fs.readFileSync(
      path.resolve(
        __dirname,
        '../public/assets/zoj-shared/v15/zoj-navigation.js',
      ),
      'utf8',
    ),
  );
  const active = () =>
    Array.from(
      window.document.querySelectorAll('.zs-tabs a[aria-current]'),
      (a) => a.textContent,
    );
  assert.deepEqual(active(), ['문제셋']);
  assert.equal(
    window.document.querySelector('.zs-tabs [href$="/problems/bookmarks"]'),
    null,
  );
  const nav = window.document.querySelector('zoj-site-nav');
  const community = nav.querySelector('.zs-tabs [href$="/problems/community"]');
  assert.equal(community.nextElementSibling.textContent, '코드 입력기');
  nav.setAttribute('data-community-new', 'true');
  assert.equal(community.querySelector('.community-new').textContent, 'NEW');
  nav.removeAttribute('data-community-new');
  assert.equal(community.querySelector('.community-new'), null);
  for (const [route, label] of [
    ['/', null],
    ['/problems', '문제 목록'],
    ['/problems/steps?chapter=2', '문제 목록'],
    ['/problems/algorithms?q=bfs', '문제 목록'],
    ['/problems/tiers/', '티어 안내'],
    ['/problems/workbooks', '문제셋'],
    ['/problems/workbooks/new', '문제셋'],
    ['/problems/workbooks/abc/edit/?from=home', '문제셋'],
    ['/problems/groups/abc', '그룹'],
    ['/problems/rankings?order=zoj', '랭킹'],
    ['/problems/community/abc', '커뮤니티'],
    ['/problems/editor', '코드 입력기'],
    ['/problems/submissions', '제출 현황'],
    ['/problems/status/', '제출 현황'],
    ['/problems?state=marked', '문제 목록'],
    ['/problems/workbooks-old', null],
    ['/problems/123', null],
  ]) {
    window.history.pushState(null, '', route);
    window.dispatchEvent(new window.PopStateEvent('popstate'));
    assert.deepEqual(active(), label ? [label] : [], route);
  }
});

test('Problems shows the shared admin shortcut only for the matching authorized session', async (t) => {
  const read = (file) =>
    fs.readFileSync(path.resolve(__dirname, '..', file), 'utf8');
  const html = read('index.html');
  const source = read('src/pages/problems/ProblemsPage.tsx');
  assert.match(source, /createElement\('zoj-admin-shortcut'/);
  assert.match(source, /'account-email': session.account.email/);
  assert.ok(html.includes('/assets/zoj-shared/v7/zoj-admin-shortcut.css'));
  assert.ok(html.includes('/assets/zoj-shared/v15/zoj-admin-shortcut.js'));
  const { window } = new JSDOM(
    '<zoj-admin-shortcut hidden account-email="owner@example.test" session-url="/api/header-session"></zoj-admin-shortcut>',
    {
      runScripts: 'outside-only',
      pretendToBeVisual: true,
    },
  );
  t.after(() => window.close());
  const shortcut = window.document.querySelector('zoj-admin-shortcut');
  const data = {
    signed_in: true,
    can_access_admin: false,
    account: { email: 'owner@example.test' },
  };
  window.fetch = async () => ({ ok: true, json: async () => ({ data }) });
  installHeader(window);
  const refresh = async () => {
    window.document.dispatchEvent(new window.Event('visibilitychange'));
    await require('node:timers/promises').setImmediate();
  };
  await refresh();
  assert.ok(shortcut.hidden);
  data.can_access_admin = true;
  await refresh();
  assert.equal(shortcut.hidden, false);
  assert.equal(shortcut.querySelector('a').href, 'https://admin.zoj.kr/');
  window.dispatchEvent(new window.Event('zoj-account-logged-out'));
  assert.ok(shortcut.hidden);
  data.account.email = 'other@example.test';
  await refresh();
  assert.ok(shortcut.hidden);
});

test('Problems badges follow account changes, route changes and mobile menus', (t) => {
  const { window } = new JSDOM(
    '<zoj-site-nav product="problems" data-group-count="2"></zoj-site-nav>',
    {
      url: 'https://problems.zoj.kr/problems',
      runScripts: 'outside-only',
      pretendToBeVisual: true,
    },
  );
  t.after(() => window.close());
  window.HTMLDialogElement.prototype.showModal = () => {};
  window.eval(
    fs.readFileSync(
      path.resolve(
        __dirname,
        '../public/assets/zoj-shared/v15/zoj-navigation.js',
      ),
      'utf8',
    ),
  );
  const nav = window.document.querySelector('zoj-site-nav');
  assert.equal(nav.querySelector('.zs-tabs .group-nav-count').textContent, '2');
  nav.dataset.workbookCount = '17';
  const badge = 'a[href$="/problems/workbooks"] .group-nav-count';
  assert.equal(nav.querySelector('.zs-tabs ' + badge).textContent, '17');
  nav.dataset.invitationCount = '3';
  assert.equal(
    nav.querySelector('.zs-tabs .is-invited').title,
    '받은 초대 3건',
  );
  window.history.pushState({}, '', '/problems/groups');
  window.dispatchEvent(new window.PopStateEvent('popstate'));
  assert.equal(
    nav.querySelector('.zs-tabs [aria-current] .is-invited').textContent,
    '초대 3',
  );
  nav.querySelector('.zs-toggle').click();
  assert.equal(
    nav.querySelector('.zs-results .is-invited').textContent,
    '초대 3',
  );
  nav.dataset.invitationCount = '0';
  assert.equal(nav.querySelector('.is-invited'), null);
  assert.equal(nav.querySelector('.zs-results ' + badge).textContent, '17');
  nav.dataset.workbookCount = '0';
  assert.equal(nav.querySelector('.zs-tabs ' + badge).textContent, '0');
  delete nav.dataset.workbookCount;
  delete nav.dataset.groupCount;
  assert.equal(nav.querySelector('.group-nav-count'), null);
});

test('menu groups the current service separately and keeps each link unique', (t) => {
  for (const product of [
    'home',
    'problems',
    'editor',
    'contest',
    'admin',
    'sso',
  ]) {
    const { window } = new JSDOM(
      '<zoj-site-nav product="' + product + '"></zoj-site-nav>',
      {
        url: product === 'editor' ? 'https://editor.zoj.kr/problems' : 'https://problems.zoj.kr/problems/steps',
        runScripts: 'outside-only',
        pretendToBeVisual: true,
      },
    );
    t.after(() => window.close());
    window.HTMLDialogElement.prototype.showModal = function () {
      this.open = true;
    };
    window.eval(
      fs.readFileSync(
        path.join(
          __dirname,
          '../public/assets/zoj-shared/v15/zoj-navigation.js',
        ),
        'utf8',
      ),
    );
    const host = window.document.querySelector('zoj-site-nav');
    const destinations = { problems: '/problems', editor: '/problems', contest: '/contests' };
    if (destinations[product]) {
      const tabs = [...host.querySelectorAll('.zs-tabs a')].map((a) => a.pathname);
      assert.equal(tabs[0], destinations[product]);
      assert.ok(!tabs.includes('/'));
    }
    host.querySelector('.zs-toggle').click();
    const dialog = host.querySelector('dialog');
    assert.equal(
      dialog.querySelector('.zs-services a').href,
      'https://zoj.kr/',
    );
    assert.equal(dialog.querySelectorAll('.zs-services a').length, 4);
    assert.equal(dialog.querySelectorAll('nav:not([aria-label])').length, 0);
    const links = Array.from(dialog.querySelectorAll('a'), (a) => a.href);
    assert.equal(links.length, new Set(links).size);
    if (product === 'problems') {
      for (const menu of [host.querySelector('.zs-tabs'), dialog]) {
        assert.equal(
          menu.querySelector(
            'a[href$="/problems/steps"],a[href$="/problems/algorithms"]',
          ),
          null,
        );
        const workbooks = menu.querySelectorAll(
          'a[href$="/problems/workbooks"]',
        );
        assert.equal(workbooks.length, 1);
        assert.equal(
          workbooks[0].previousElementSibling.textContent,
          '문제 목록',
        );
        const tiers = menu.querySelectorAll('a[href$="/problems/tiers"]');
        assert.equal(tiers.length, 1);
        assert.equal(tiers[0].nextElementSibling.textContent, '지원 언어');
      }
      assert.equal(
        dialog.querySelector('[aria-current=page]').textContent,
        '문제 목록',
      );
      assert.equal(
        dialog.querySelector('[aria-current=location]').textContent,
        '문제집',
      );
    }
    for (const a of host.querySelectorAll('.zs-tabs a, .zs-support a'))
      assert.ok(links.includes(a.href), a.href);
  }
});

test('signed in header loads the photo before a click and shares the pending shortcut lookup', async (t) => {
  const { window } = new JSDOM(
    '<zoj-admin-shortcut hidden></zoj-admin-shortcut><zoj-header-account state="checking"></zoj-header-account>',
    {
      url: 'https://problems.zoj.kr',
      runScripts: 'outside-only',
      pretendToBeVisual: true,
    },
  );
  t.after(() => window.close());
  const tick = () => require('node:timers/promises').setImmediate();
  const requests = [];
  window.fetch = (_, opts) =>
    new Promise((resolve) =>
      requests.push({
        opts,
        finish: (email, extra) =>
          resolve({
            ok: true,
            json: async () => ({
              data: {
                signed_in: true,
                can_access_admin: true,
                account: { email, ...extra },
              },
            }),
          }),
      }),
    );
  installHeader(window);
  const host = window.document.querySelector('zoj-header-account');
  const shortcut = window.document.querySelector('zoj-admin-shortcut');
  const photo = host.querySelector('.zs-photo');
  await tick();
  assert.equal(requests.length, 0);
  const url = 'https://sso.zoj.kr/api/header-session';
  shortcut.setAttribute('account-email', 'first@example.test');
  shortcut.setAttribute('session-url', url);
  host.setAttribute('state', 'signed-in');
  host.setAttribute('profile-url', url);
  host.setAttribute('email', 'first@example.test');
  await tick();
  assert.equal(requests.length, 1);
  assert.equal(requests[0].opts.credentials, 'include');
  const avatar =
    'https://sso.zoj.kr/api/public/avatars/user/' + 'a'.repeat(64) + '.webp';
  requests[0].finish('FIRST@example.test', {
    avatar_url: avatar,
    avatar_emoji: '🐰',
    handle: 'first',
  });
  await tick();
  assert.equal(photo.querySelector('img').src, avatar);
  assert.ok(host.querySelector('section').hidden);
  assert.equal(shortcut.hidden, false);
  photo.querySelector('img').dispatchEvent(new window.Event('error'));
  assert.equal(photo.textContent, '🐰');
  shortcut.remove();
  host.setAttribute('email', 'second@example.test');
  await tick();
  host.setAttribute('email', 'other@example.test');
  await tick();
  assert.ok(requests[1].opts.signal.aborted);
  requests[2].finish('other@example.test', { avatar_emoji: '🍀' });
  requests[1].finish('second@example.test', { avatar_emoji: '🍋' });
  await tick();
  assert.equal(photo.textContent, '🍀');
  host.setAttribute('email', 'guest@example.test');
  await tick();
  requests[3].finish('other@example.test', { avatar_url: avatar });
  await tick();
  assert.equal(photo.textContent, 'G');
  host.setAttribute('email', 'future@example.test');
  await tick();
  host.setAttribute('state', 'signed-out');
  requests[4].finish('future@example.test', { avatar_emoji: '🦊' });
  await tick();
  assert.ok(!photo.querySelector('img') && !photo.textContent.includes('🦊'));
  assert.ok(host.querySelector('.zoj-header__account-trigger').hidden);
});

test('account menu separates profile and settings while keeping the return URL', (t) => {
  const { window } = new JSDOM(
    '<zoj-header-account state="signed-in" href="#profile"></zoj-header-account>',
    { url: 'https://sso.zoj.kr/account?client=home#password', runScripts: 'outside-only' },
  );
  t.after(() => window.close());
  installHeader(window);
  const host = window.document.querySelector('zoj-header-account');
  const summary = host.querySelector('a.zoj-header__account-summary');
  const actions = host.querySelector('.zoj-header__account-actions');
  const overview = actions.querySelector('a.zoj-header__account-overview');
  const edit = actions.querySelector('a.zoj-header__account-edit');
  assert.equal(actions.firstElementChild, overview);
  assert.equal(overview.textContent.trim(), '내 프로필');
  assert.equal(overview.nextElementSibling, edit);
  assert.equal(edit.textContent.trim(), '계정 설정');
  const contests = edit.nextElementSibling;
  const groups = contests.nextElementSibling;
  assert.equal(contests.textContent.trim(), '내 대회');
  assert.equal(contests.href, 'https://contest.zoj.kr/contests?view=mine');
  assert.equal(groups.textContent.trim(), '내 그룹');
  assert.equal(groups.href, 'https://problems.zoj.kr/problems/groups?scope=mine');
  assert.equal(overview.href, summary.href);
  assert.equal(summary.href, 'https://sso.zoj.kr/account?client=home#overview');
  assert.equal(edit.hash, '#profile');
  assert.ok(summary.contains(host.querySelector('.zoj-header__account-avatar')));
  assert.ok(summary.contains(host.querySelector('.zoj-header__account-identity')));
  const account = 'https://sso.zoj.kr/account?client=problems&next=%2Fproblems%23rows';
  host.setAttribute('href', account);
  assert.equal(summary.href, account + '#overview');
  assert.equal(overview.href, summary.href);
  assert.equal(edit.href, account + '#profile');
  host.setAttribute('href', account + '#records');
  assert.equal(overview.href, account + '#overview');
  assert.equal(edit.href, account + '#profile');
  host.setAttribute('state', 'signed-out');
  host.setAttribute('href', '/login');
  assert.equal(host.querySelector('.zoj-header__account').pathname, '/login');
  for (const anchor of [summary, overview, edit]) {
    assert.equal(anchor.hasAttribute('href'), false);
  }
});
