import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { dirname, extname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadSite, projectRoot } from './site-files.mjs';

const mimeTypes = { '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.woff2': 'font/woff2' };

export async function buildSite(root = projectRoot) {
  // Read every required file before touching the previous working build.
  const site = await loadSite(root);
  const bytes = new Map(await Promise.all([...site.files].map(async path => [path, await readFile(resolve(root, path))])));
  const dataUri = path => `data:${mimeTypes[extname(path)] || 'application/octet-stream'};base64,${bytes.get(path).toString('base64')}`;
  const cssText = path => bytes.get(path).toString('utf8').replace(/url\(\s*(['"]?)([^)'"\s]+)\1\s*\)/gi, (match, quote, url) => {
    const asset = site.resolveLocal(url, path);
    return asset ? `url("${dataUri(asset)}")` : match;
  });
  let standalone = site.html;
  const scripts = [];
  for (const reference of site.references) {
    const { tag, type, path } = reference;
    if (type === 'style') standalone = standalone.replace(tag, () => `<style>\n${cssText(path)}\n</style>`);
    else if (type === 'script') {
      if (/\btype\s*=\s*['"]module['"]/i.test(tag)) throw new Error('Standalone export supports classic scripts only.');
      scripts.push(`<script>\n${bytes.get(path).toString('utf8').replace(/<\/script/gi, '<\\/script')}\n</script>`);
      standalone = standalone.replace(tag, '');
    } else standalone = standalone.replace(tag, () => tag.replace(reference.url, dataUri(path)));
  }
  standalone = standalone.replace(/href=(['"])\.\/\1/g, 'href=""');
  standalone = standalone.replace(/<\/body>/i, () => `${scripts.join('\n')}\n</body>`);
  standalone = standalone.replace(/[\t ]+$/gm, '');
  const staging = resolve(root, '.dist-build');
  await rm(staging, { recursive: true, force: true });
  try {
    await mkdir(staging, { recursive: true });
    await writeFile(resolve(staging, 'index.html'), site.html);
    for (const [path, content] of bytes) {
      await mkdir(dirname(resolve(staging, path)), { recursive: true });
      await writeFile(resolve(staging, path), content);
    }
    await rm(resolve(root, 'dist'), { recursive: true, force: true });
    await rename(staging, resolve(root, 'dist'));
    await writeFile(resolve(root, 'START_HERE.html'), standalone);
  } finally {
    await rm(staging, { recursive: true, force: true });
  }
  console.log(`GINOME PROJECT: built dist/ from root sources (${site.files.size} assets); refreshed START_HERE.html.`);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await buildSite();
