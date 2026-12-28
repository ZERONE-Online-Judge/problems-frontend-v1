const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { JSDOM } = require('jsdom');

function page() {
  const { window } = new JSDOM(
    '<zoj-language></zoj-language><div id="labels">문제 목록</div>' +
    '<input value="로그인" placeholder="검색"><pre>홈</pre>' +
    '<div translate="no">문제</div><div class="practice-user-text">홈</div>',
    { url: 'https://problems.zoj.kr/', runScripts: 'outside-only' },
  );
  const source = (file) => fs.readFileSync(
    path.join(__dirname, '../public/assets/zoj-shared', file), 'utf8',
  ).replace(/^import .*$/gm, '').replace(/^export /gm, '')
   .replaceAll('import.meta.url', '"https://problems.zoj.kr/assets/zoj-shared/v19/zoj-language.js"');
  // Preserve the module boundary and the runtime's aliased dictionary import.
  window.eval([
    source('v18/zoj-select.js'),
    'const translateCommon = (() => {',
    source('v19/messages.js'),
    'return translate; })();',
    source('v19/zoj-language.js'),
  ].join('\n'));
  return window;
}

test('language changes preserve existing form values, code and user text', async (t) => {
  const w = page();
  t.after(() => w.close());
  const doc = w.document;
  const label = doc.querySelector('#labels');
  const input = doc.querySelector('input');
  const root = doc.querySelector('zoj-language').shadowRoot;
  const select = root.querySelector('select');
  const choose = (code) => {
    select.value = code;
    select.dispatchEvent(new w.Event('change'));
    assert.equal(doc.documentElement.lang, code);
    assert.equal(doc.cookie, 'zoj_language=' + code);
    assert.equal(w.localStorage.getItem('zoj_language'), code);
    assert.equal(input.value, '로그인');
    assert.equal(doc.querySelector('pre').textContent, '홈');
    assert.equal(doc.querySelector('[translate=no]').textContent, '문제');
    assert.equal(doc.querySelector('.practice-user-text').textContent, '홈');
  };
  assert.equal(doc.documentElement.lang, 'ko');
  assert.equal(root.querySelectorAll('[role=option]').length, 4);
  choose('en');
  assert.equal(label.textContent, 'Problem list');
  assert.equal(input.placeholder, 'Search');
  assert.equal(w.zojTranslate('문제집 / 랭킹'), 'Problems / Rankings');
  assert.equal(w.zojTranslate('15분 전'), '15 minutes ago');
  assert.equal(w.zojTranslate('2문제'), '2 problems');
  assert.equal(w.zojTranslate('동국대학교'), '동국대학교');
  label.firstChild.data = '랭킹';
  await new Promise((resolve) => w.setTimeout(resolve, 0));
  assert.equal(label.textContent, 'Rankings');
  choose('ja');
  assert.equal(label.textContent, 'ランキング');
  choose('zh-CN');
  assert.equal(label.textContent, '排行榜');
  choose('ko');
  assert.equal(label.textContent, '랭킹');
  assert.equal(input.placeholder, '검색');
});

test('a delayed dialog and shadow root get the current language', async (t) => {
  const w = page();
  t.after(() => w.close());
  const doc = w.document;
  doc.cookie = 'zoj_language=en; Domain=zoj.kr; Path=/';
  w.dispatchEvent(new w.Event('focus'));
  const dialog = doc.createElement('dialog');
  dialog.className = 'zoj-agreement';
  dialog.innerHTML = '<div class="zoj-agreement-kicker">문제집 이용 서약</div>';
  const host = doc.createElement('div');
  host.attachShadow({ mode: 'open' }).innerHTML = '<button>홈</button>';
  doc.body.append(dialog, host);
  await new Promise((resolve) => w.setTimeout(resolve, 0));
  assert.equal(host.shadowRoot.textContent, 'Home');
  assert.equal(dialog.innerText || dialog.textContent, 'Practice pledge');
  assert.equal(dialog.querySelector('zoj-language').shadowRoot.querySelector('select').value, 'en');
  doc.cookie = 'zoj_language=invalid; Domain=zoj.kr; Path=/';
  w.dispatchEvent(new w.Event('focus'));
  assert.equal(host.shadowRoot.textContent, '홈');
});

test('only the verdict diagram can translate examples inside code blocks', (t) => {
  const w = page();
  t.after(() => w.close());
  const doc = w.document;
  const section = doc.createElement('section');
  section.dataset.zojJudgeSection = 'verdicts';
  section.innerHTML = '<pre class="judge-verdict-visual"><code><span>테스트 01</span></code></pre>' +
    '<pre><code>테스트 01</code></pre>';
  doc.body.append(section);
  const messages = require('../src/guideMessages.json');
  w.zojRegisterTranslations((label) => messages[label]?.[0]);
  doc.cookie = 'zoj_language=en; Domain=zoj.kr; Path=/';
  w.dispatchEvent(new w.Event('focus'));
  assert.equal(section.querySelector('span').textContent, 'Test 01');
  assert.equal(section.querySelector('pre:last-child').textContent, '테스트 01');
  assert.equal(w.zojTranslate('홈'), 'Home');
  doc.cookie = 'zoj_language=ko; Domain=zoj.kr; Path=/';
  w.dispatchEvent(new w.Event('focus'));
  assert.equal(section.querySelector('span').textContent, '테스트 01');
});

test('judge selector groups switch language while the option value stays intact', (t) => {
  const w = page();
  t.after(() => w.close());
  const doc = w.document;
  const select = doc.createElement('select');
  select.innerHTML = '<optgroup label="현재 실행 환경"><option value="cpp17">C++17</option></optgroup>';
  doc.body.append(select);
  const messages = require('../src/guideMessages.json');
  w.zojRegisterTranslations((label) => messages[label]?.[0]);
  for (const [lang, group] of [['en', 'Current environment'], ['ko', '현재 실행 환경']]) {
    doc.cookie = 'zoj_language=' + lang + '; Domain=zoj.kr; Path=/';
    w.dispatchEvent(new w.Event('focus'));
    assert.equal(select.firstChild.label, group);
    assert.equal(select.value, 'cpp17');
  }
});

test('community moderator and signed-in states have complete translations', (t) => {
  const w = page();
  t.after(() => w.close());
  const messages = require('../src/pageMessages.json');
  w.zojRegisterTranslations((text, lang) => messages[text]?.[['en', 'ja', 'zh-CN'].indexOf(lang)]);
  const labels = ['글쓰기 관리', '비공개 글', '북마크한 글이 없습니다.', '비공개 글이 없습니다.',
    '댓글을 단 글이 없습니다.', '작성한 글이 없습니다.', '글쓰기가 제한된 사용자가 없습니다.',
    '커뮤니티 가이드를 읽고 동의합니다.', '게시글 공개 설정', '댓글 신고', '답글 더보기'];
  const panel = w.document.createElement('section');
  for (const label of labels) {
    const button = w.document.createElement('button');
    button.textContent = label;
    panel.append(button);
  }
  w.document.body.append(panel);
  for (const lang of ['en', 'ja', 'zh-CN', 'ko']) {
    w.document.cookie = 'zoj_language=' + lang + '; Domain=zoj.kr; Path=/';
    w.dispatchEvent(new w.Event('focus'));
    if (lang === 'ko') assert.equal(panel.textContent, labels.join(''));
    else assert.doesNotMatch(panel.textContent, /[가-힣]/);
  }
});
