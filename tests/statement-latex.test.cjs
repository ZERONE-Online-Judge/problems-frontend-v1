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
async function render(value, withAsset = false) {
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
  return new JSDOM(renderToStaticMarkup(React.createElement(Component, props)))
    .window.document;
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
