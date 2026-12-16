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
