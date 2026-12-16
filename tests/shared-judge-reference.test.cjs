const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const Module = require('node:module');
const ts = require('typescript');
const React = require('react');
const { renderToStaticMarkup } = require('react-dom/server');
const root = path.resolve(__dirname, '..');

function loadGuide() {
  const file = path.join(root, 'src/pages/problems/ProblemsJudgeGuide.tsx');
  const loaded = new Module(file, module);
  loaded.filename = file;
  loaded.paths = Module._nodeModulePaths(path.dirname(file));
  const native = loaded.require.bind(loaded);
  loaded.require = (id) => {
    if (id.endsWith('.css')) return {};
    if (id === '@/shared/lib/pageTitle')
      return native('../../shared/lib/pageTitle.ts');
    if (id === 'react-router-dom')
      return {
        Link: ({ children, to, ...props }) =>
          React.createElement('a', { ...props, href: to }, children),
      };
    return native(id);
  };
  loaded._compile(
    ts.transpileModule(fs.readFileSync(file, 'utf8'), {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        jsx: ts.JsxEmit.ReactJSX,
      },
    }).outputText,
    file,
  );
  return loaded.exports.default;
}

test('Problems renders the same packaged language, time, memory and verdict reference', () => {
  const html = renderToStaticMarkup(React.createElement(loadGuide()));
  assert.match(html, /<h1>지원 언어<\/h1>/);
  for (const id of [
    'judge-languages',
    'judge-performance',
    'judge-memory',
    'judge-verdicts',
  ]) {
    assert.equal((html.match(new RegExp(`id="${id}"`, 'g')) || []).length, 1);
  }
  assert.equal((html.match(/class="judge-time-profile"/g) || []).length, 6);
  assert.match(html, /class="judge-time-calculator"/);
  assert.match(html, /현재 채점 장비와 실행 자원/);
  assert.match(html, /Intel Xeon E5-2698 v4 × 2/);
  assert.match(html, /2\.2GHz/);
  assert.doesNotMatch(html, /8GiB|256GiB|호스트 전체|실측 부모/);
  assert.match(html, /40코어 중 채점 전용 32코어/);
  assert.match(html, /14GiB/);
  assert.match(html, /396건/);
  assert.match(html, /문제를 풀 때 확인하세요/);
  assert.match(
    html,
    /테스트 수와 개별 테스트의 입력·정답·실패 위치는 공개하지 않습니다/,
  );
  assert.match(html, /href="\/problems\/status"/);
  assert.match(html, /href="\/support\/contact"/);
});

test('Problems loads the shared package without the former external guide renderer', () => {
  const index = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  assert.doesNotMatch(index, /zoj-judge-reference\.js/);
  const text = fs.readFileSync(
    path.join(root, 'src/pages/problems/ProblemsJudgeGuide.tsx'),
    'utf8',
  );
  assert.match(text, /@zoj\/judge-guide-ui/);
  assert.match(text, /@zoj\/judge-guide-ui\/styles\.css/);
  assert.doesNotMatch(
    text,
    /zoj-judge-reference|2,000건|burst-2000|loaded-probe|memoryContention|throughputPerSecond|단독·동시/,
  );
  assert.doesNotMatch(
    text,
    /JudgeBenchmarkExamples|JudgeTimeBenchmarks|judgeInfrastructure|editorJudgeLanguages/,
  );
});
