const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const process = require('node:process');
const { spawnSync } = require('node:child_process');
const root = path.resolve(__dirname, '..');
const vite = path.join(root, 'node_modules/vite/bin/vite.js');
const revision = 'a'.repeat(40);
const env = {
  ...process.env,
  VITE_ZOJ_SSO_ORIGIN: 'https://auth.example.invalid',
  VITE_PROBLEMS_API_BASE_URL: '/problems-api',
  PROBLEMS_FRONTEND_REVISION: revision,
  VITE_FRONTEND_VERSION: revision,
  VITE_LSP_ENABLED: 'false',
};
test('an archive build binds the runtime version and manifest to its deployment revision', () => {
  const output = fs.mkdtempSync(
    path.join(os.tmpdir(), 'zoj-problems-version-'),
  );
  try {
    const result = spawnSync(
      process.execPath,
      [vite, 'build', '--outDir', output, '--emptyOutDir'],
      { cwd: root, env, encoding: 'utf8' },
    );
    assert.equal(result.status, 0, result.stderr);
    const manifest = JSON.parse(
      fs.readFileSync(path.join(output, 'version.json'), 'utf8'),
    );
    assert.equal(manifest.schemaVersion, 1);
    assert.equal(manifest.version, revision);
    assert.equal(manifest.revision, revision);
    assert.match(manifest.entry, /^\/assets\/[^/]+\.js$/);
    assert.ok(fs.existsSync(path.join(output, manifest.entry.slice(1))));
    const html = fs.readFileSync(path.join(output, 'index.html'), 'utf8');
    assert.ok(
      html.includes('name="zoj-frontend-version" content="' + revision + '"'),
    );
    const entry = fs.readFileSync(
      path.join(output, manifest.entry.slice(1)),
      'utf8',
    );
    assert.ok(entry.includes(revision));
  } finally {
    fs.rmSync(output, { recursive: true, force: true });
  }
});
test('enabling analysis produces an update variant without changing the source revision', () => {
  const output = fs.mkdtempSync(
    path.join(os.tmpdir(), 'zoj-problems-lsp-version-'),
  );
  try {
    const result = spawnSync(
      process.execPath,
      [vite, 'build', '--outDir', output, '--emptyOutDir'],
      {
        cwd: root,
        env: { ...env, VITE_LSP_ENABLED: 'true' },
        encoding: 'utf8',
      },
    );
    assert.equal(result.status, 0, result.stderr);
    const manifest = JSON.parse(
      fs.readFileSync(path.join(output, 'version.json'), 'utf8'),
    );
    assert.equal(manifest.version, revision + '-lsp');
    assert.equal(manifest.revision, revision);
    assert.ok(
      fs
        .readFileSync(path.join(output, 'index.html'), 'utf8')
        .includes('content="' + revision + '-lsp"'),
    );
  } finally {
    fs.rmSync(output, { recursive: true, force: true });
  }
});
test('unsafe release identifiers fail the build before publishing a manifest', () => {
  const result = spawnSync(process.execPath, [vite, 'build'], {
    cwd: root,
    env: { ...env, ZOJ_FRONTEND_VERSION: '../unsafe' },
    encoding: 'utf8',
  });
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /valid release identifier/);
});
