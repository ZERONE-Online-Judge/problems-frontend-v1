const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { JSDOM } = require('jsdom');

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
        '../public/assets/zoj-shared/v13/zoj-navigation.js',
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
  for (const [route, label] of [
    ['/', '문제집 홈'],
    ['/problems/workbooks', '문제셋'],
    ['/problems/workbooks/new', '문제셋'],
    ['/problems/workbooks/abc/edit/?from=home', '문제셋'],
    ['/problems/groups/abc', '그룹'],
    ['/problems/community/abc', '커뮤니티'],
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
  const read = (file) => fs.readFileSync(path.resolve(__dirname, '..', file), 'utf8');
  const html = read('index.html');
  const source = read('src/pages/problems/ProblemsPage.tsx');
  assert.match(source, /createElement\('zoj-admin-shortcut'/);
  assert.match(source, /'account-email': session.account.email/);
  const asset = 'public/assets/zoj-shared/v7/zoj-admin-shortcut';
  for (const ext of ['css', 'js']) assert.ok(html.includes(asset.slice(6) + '.' + ext));
  const { window } = new JSDOM('<zoj-admin-shortcut hidden account-email="owner@example.test" session-url="/api/header-session"></zoj-admin-shortcut>', {
    runScripts: 'outside-only', pretendToBeVisual: true,
  });
  t.after(() => window.close());
  const shortcut = window.document.querySelector('zoj-admin-shortcut');
  const data = { signed_in: true, can_access_admin: false, account: { email: 'owner@example.test' } };
  window.fetch = async () => ({ ok: true, json: async () => ({ data }) });
  window.eval(read(asset + '.js'));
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
