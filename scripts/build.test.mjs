import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { buildSite } from './build.mjs';

async function fixture(t) {
  const root = await mkdtemp(join(tmpdir(), 'gyeol-build-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  await mkdir(join(root, 'dist'));
  await writeFile(join(root, 'dist', 'stale.js'), 'old source');
  await writeFile(join(root, 'index.html'), '<html><head><link rel="stylesheet" href="./theme.css"><script src="./data.js" defer></script><script src="./progress.js" defer></script></head><body><a href="./">Home</a></body></html>');
  await writeFile(join(root, 'theme.css'), 'body{background:white}');
  await writeFile(join(root, 'data.js'), 'window.fixture = "source-data";');
  await writeFile(join(root, 'progress.js'), 'window.progress = "$&";');
  return root;
}

test('root source changes reach both deploy output and standalone export in script order', async t => {
  const root = await fixture(t);
  await buildSite(root);
  assert.equal(await readFile(join(root, 'dist', 'progress.js'), 'utf8'), 'window.progress = "$&";');
  await assert.rejects(readFile(join(root, 'dist', 'stale.js')), { code: 'ENOENT' });
  const standalone = await readFile(join(root, 'START_HERE.html'), 'utf8');
  assert.ok(!standalone.includes('src="./'));
  assert.ok(!standalone.includes('rel="stylesheet"'));
  assert.ok(standalone.includes('window.progress = "$&";'));
  assert.ok(standalone.indexOf('source-data') < standalone.indexOf('window.progress'));
  assert.ok(standalone.indexOf('window.progress') > standalone.indexOf('<body>'));
  assert.ok(standalone.includes('href=""'));
  await writeFile(join(root, 'progress.js'), 'window.progress = "updated";');
  await buildSite(root);
  assert.equal(await readFile(join(root, 'dist', 'progress.js'), 'utf8'), 'window.progress = "updated";');
  assert.ok((await readFile(join(root, 'START_HERE.html'), 'utf8')).includes('window.progress = "updated";'));
});

test('a missing asset fails without destroying the previous deploy output', async t => {
  const root = await fixture(t);
  await rm(join(root, 'progress.js'));
  await assert.rejects(buildSite(root), /Missing source asset: progress.js/);
  assert.equal(await readFile(join(root, 'dist', 'stale.js'), 'utf8'), 'old source');
});

test('new nested assets are copied and embedded in standalone CSS', async t => {
  const root = await fixture(t);
  await mkdir(join(root, 'assets'));
  await writeFile(join(root, 'assets', 'mark.svg'), '<svg xmlns="http://www.w3.org/2000/svg"></svg>');
  await writeFile(join(root, 'theme.css'), 'body{background:url("./assets/mark.svg")}');
  await buildSite(root);
  assert.ok((await readFile(join(root, 'dist', 'assets', 'mark.svg'), 'utf8')).includes('<svg'));
  assert.ok((await readFile(join(root, 'START_HERE.html'), 'utf8')).includes('data:image/svg+xml;base64,'));
});

test('source references cannot escape the checkout', async t => {
  const root = await fixture(t);
  await writeFile(join(root, 'index.html'), '<script src="../outside.js"></script>');
  await assert.rejects(buildSite(root), /Asset must stay inside/);
  assert.equal(await readFile(join(root, 'dist', 'stale.js'), 'utf8'), 'old source');
});
