const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const Module = require('node:module');
const ts = require('typescript');
const { JSDOM } = require('jsdom');
const React = require('react');
const { renderToStaticMarkup } = require('react-dom/server');
const editor = fs.existsSync(path.resolve(__dirname, '../src/lib/latex.ts'));
const loaded = new Map();
const ready = Promise.all(
  [
    'react-markdown',
    'rehype-raw',
    'rehype-sanitize',
    'rehype-katex',
    'remark-gfm',
  ].map(async (name) => [name, await import(name)]),
).then((values) => new Map(values));
function source(file, imports) {
  if (loaded.has(file)) return loaded.get(file).exports;
  const mod = new Module(file, module);
  mod.filename = file;
  mod.paths = Module._nodeModulePaths(path.dirname(file));
  const native = mod.require.bind(mod);
  mod.require = (name) => {
    if (name.endsWith('.css')) return {};
    if (imports.has(name)) return { __esModule: true, ...imports.get(name) };
    if (name.startsWith('.') || name.startsWith('@/')) {
      const base = name.startsWith('@/')
        ? path.resolve(__dirname, '../src', name.slice(2))
        : path.resolve(path.dirname(file), name);
      const found = ['.ts', '.tsx', '']
        .map((ext) => base + ext)
        .find((item) => fs.existsSync(item));
      return source(found, imports);
    }
    return native(name);
  };
  loaded.set(file, mod);
  mod._compile(
    ts.transpileModule(fs.readFileSync(file, 'utf8'), {
      compilerOptions: {
        target: ts.ScriptTarget.ES2022,
        module: ts.ModuleKind.CommonJS,
        jsx: ts.JsxEmit.ReactJSX,
        esModuleInterop: true,
      },
    }).outputText,
    file,
  );
  return mod.exports;
}
async function render(value, withAsset = false, ioFormat = false) {
  const imports = await ready;
  const file = path.resolve(
    __dirname,
    editor
      ? '../src/components/Markdown.tsx'
      : '../src/shared/ui/MarkdownPreview.tsx',
  );
  const Component = source(file, imports).default;
  const url = 'https://example.test/authorized/diagram.png';
  const assets = editor
    ? { 'diagram.png': url, 'asset://image-id': url }
    : [
        {
          asset_id: 'image-id',
          original_filename: 'diagram.png',
          storage_key: 'contests/test/diagram.png',
          download_url: url,
        },
      ];
  const props = editor
    ? { children: value, assets: withAsset ? assets : {} }
    : { statement: value, assets: withAsset ? assets : [] };
  return new JSDOM(
    renderToStaticMarkup(
      React.createElement(Component, { ...props, ioFormat }),
    ),
  ).window.document;
}

test('interactive table and figure captions stay inside their containers', async () => {
  const doc = await render(
    '<table><caption onclick="alert(1)">상호작용 예제 1</caption><thead><tr><th>읽기</th><th>쓰기</th></tr></thead><tbody><tr><td></td><td>\n<pre>q 43</pre>\n</td></tr></tbody></table>\n\n<figure><figcaption>그림 1</figcaption></figure>',
  );
  const caption = doc.querySelector('table > caption');
  assert.equal(caption?.textContent, '상호작용 예제 1');
  assert.equal(caption.hasAttribute('onclick'), false);
  assert.equal(doc.querySelector('td pre')?.textContent, 'q 43');
  assert.equal(doc.querySelector('figure > figcaption')?.textContent, '그림 1');
  assert.doesNotMatch(
    doc.body.textContent,
    /<\/?(?:caption|figure|figcaption)>/,
  );
});

test('wrapped inline math stays within its HTML element', async () => {
  const doc = await render(
    '<p>첫 줄 <span>$1 \\le W, S\n    \\le 10^{4}$</span>가 주어진다. ' +
      '너비 <span>$X$</span>와 높이 <span>$Y$</span> ' +
      '(<span>$1 \\le X,Y \\le\n    100$</span>).<br/>다음 <span>$W$</span>개 줄</p>',
  );
  assert.deepEqual(
    [...doc.querySelectorAll('annotation')].map((item) =>
      item.textContent.replace(/\s+/g, ' '),
    ),
    ['1 \\le W, S \\le 10^{4}', 'X', 'Y', '1 \\le X,Y \\le 100', 'W'],
  );
  assert.equal(doc.querySelectorAll('br').length, 1);
  assert.equal(doc.querySelectorAll('.katex-error').length, 0);
  assert.doesNotMatch(doc.body.textContent, /<\/?(?:span|br)|\$/);
});

test('inline math decodes escaped comparisons without injecting markup', async () => {
  const doc = await render(
    '<span>$s_i &lt; s_\n    j &gt; 0$</span> ' +
      '<span>$\\text{&lt;img src=x&gt;}$</span><code>$1\n+2$</code>',
  );
  assert.equal(doc.querySelectorAll('img,.katex-error').length, 0);
  assert.equal(
    doc.querySelector('annotation').textContent.replace(/\s+/g, ' '),
    's_i < s_ j > 0',
  );
  assert.equal(doc.querySelector('code').textContent, '$1\n+2$');
});

test('unmatched dollars do not consume later HTML, paragraphs or code', async () => {
  const doc = await render(
    '<p><span>$9</span> 가격 <span>$W$</span><br/>끝</p>\n\n' +
      '가격 $3\n\n다음 $X$ 그리고 \\(1\n+2\\)와 <code>$Z$</code>',
  );
  assert.deepEqual(
    [...doc.querySelectorAll('annotation')].map((node) =>
      node.textContent.trim().replace(/\s+/g, ' '),
    ),
    ['W', 'X', '1 +2'],
  );
  assert.match(doc.body.textContent, /\$9/);
  assert.match(doc.body.textContent, /\$3/);
  assert.equal(doc.querySelector('code').textContent, '$Z$');
});

test('math after array indices and TeX quote marks survives line wrapping', async () => {
  const doc = await render(
    "<p>S[i][j](<span>$0 \\le i, j &lt;\n    B$</span>)와 <span>$m =\n \\text{`}A\\text{'}$</span></p>",
  );
  assert.equal(doc.querySelectorAll('a,.katex-error').length, 0);
  assert.equal(doc.querySelectorAll('.katex').length, 2);
  assert.match(doc.body.textContent, /S\[i\]\[j\]/);
});

test('imported math renders text boxes, repeated columns and wrapped verbatim text', async () => {
  const doc = await render(
    '<p><span>$\\mbox{gcd}(n,m)=1$</span>' +
      '<span>$\\begin{array}{*{2}{c}}a &amp; b \\\\ c &amp; d\\end{array}$</span>' +
      '<span>$\\verb|Zee said "Hi!"\n    to John|$</span></p>',
  );
  assert.equal(doc.querySelectorAll('.katex-error').length, 0);
  assert.equal(doc.querySelectorAll('.katex .merror').length, 0);
  assert.equal(doc.querySelectorAll('mtd').length, 4);
  assert.deepEqual(
    [...doc.querySelectorAll('annotation')].map((item) => item.textContent),
    [
      '\\text{gcd}(n,m)=1',
      '\\begin{array}{cc}a & b \\\\ c & d\\end{array}',
      '\\verb|Zee said "Hi!" to John|',
    ],
  );
});

test('verbatim content and code keep literal TeX commands', async () => {
  const doc = await render(
    '<span>$\\verb|\\mbox{x}|$</span><code>$\\mbox{y}$</code>',
  );
  assert.equal(
    doc.querySelector('annotation').textContent,
    '\\verb|\\mbox{x}|',
  );
  assert.equal(doc.querySelector('code').textContent, '$\\mbox{y}$');
});

test('score tables keep math and distinct conditions without duplicate headings', async () => {
  const doc = await render(
    '<div class="statement scoring-table-wrap"><table class="scoring-table unsafe" onclick="bad()"><thead><tr><th scope="col">그룹</th><th>배점</th><th>추가 조건</th></tr></thead><tbody><tr><th scope="row">1</th><td>30점</td><td><div class="scoring-condition"><strong>제약 조건</strong> <p>$K = 2, q = 300, n = 300$.</p></div></td></tr><tr><th>2</th><td>70점</td><td><div class="scoring-condition"><strong>그래프</strong><p>트리이다.</p></div></td></tr></tbody></table></div>',
  );
  const table = doc.querySelector('table.scoring-table');
  assert.equal(table.parentElement.getAttribute('aria-label'), '채점표');
  assert.equal(table.querySelector('tbody th').scope, 'row');
  assert.equal(table.querySelectorAll('tbody strong').length, 1);
  assert.equal(table.querySelector('tbody strong').textContent, '그래프');
  assert.ok(table.querySelector('td .katex'));
  assert.equal(table.getAttribute('onclick'), null);
  assert.equal(table.classList.contains('unsafe'), false);
});

test('input and output layouts render formula rows but preserve code and maps', async () => {
  const block = String.raw`<pre><code>$T\ m$
$n_0\ k_0$
$\vdots$
$n_{T-1}\ k_{T-1}$
</code></pre>`;
  const doc = await render(block, false, true);
  assert.equal(doc.querySelectorAll('.zoj-io-line .katex').length, 4);
  assert.equal(doc.querySelectorAll('pre, .katex-error').length, 0);
  const matrix = await render(
    '<pre><code>$a_1$ $a_2$ ... $a_n$\n:\n$b$</code></pre>',
    false,
    true,
  );
  assert.equal(matrix.querySelectorAll('.zoj-io-line').length, 3);
  assert.equal(matrix.querySelectorAll('.katex').length, 4);
  assert.match(matrix.body.textContent, /\.\.\./);
  assert.ok((await render(block)).querySelector('pre'));
  for (const literal of [
    '<pre>....$...$...*..*...|...</pre>',
    '<pre><code>$T$\nprint(value)</code></pre>',
    '<pre><code>$T$\n$n_0</code></pre>',
    '<pre><code class="language-bash">$T$</code></pre>',
  ]) {
    const untouched = await render(literal, false, true);
    assert.ok(untouched.querySelector('pre'));
    assert.equal(untouched.querySelector('.katex'), null);
  }
});

test('blank lines keep examples after an HTML paragraph in one literal block', async () => {
  const example = [
    '# Python 3',
    'a = input()',
    '',
    '// C++',
    '#include &lt;iostream&gt;',
    'std::cin &gt;&gt; a;',
    '',
    '// Java',
    'int a = s.nextInt();',
    '',
  ].join('\n');
  const doc = await render(
    '<p>입력 방법</p>\n<pre>\n' + example + '</pre>\n<h2>입력</h2>',
  );
  const pre = doc.querySelector('pre');
  assert.equal(pre.innerHTML, example);
  assert.equal(doc.querySelector('h2').textContent, '입력');
});

test('preserves consecutive whitespace-only lines and indentation in code', async () => {
  const example = 'if ok:\n  \n\n    # keep this comment\n    print("**ok**")';
  for (const block of [
    '<pre><code>' + example + '</code></pre>',
    '~~~python\n' + example + '\n~~~',
  ]) {
    const doc = await render('<p>예제</p>\n' + block);
    const code = doc.querySelector('pre code');
    assert.equal(code.textContent, example);
    assert.equal(code.childElementCount, 0);
  }
});
