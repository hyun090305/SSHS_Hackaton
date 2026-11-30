import { spawnSync } from 'node:child_process';
import { resolve } from 'node:path';
import { loadSite, projectRoot } from './site-files.mjs';

const site = await loadSite();
for (const path of site.files) {
  if (!/\.(?:m?js)$/.test(path)) continue;
  const result = spawnSync(process.execPath, ['--check', resolve(projectRoot, path)], { stdio: 'inherit' });
  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status || 1);
}
console.log(`Source references and JavaScript syntax checked (${site.files.size} assets).`);
