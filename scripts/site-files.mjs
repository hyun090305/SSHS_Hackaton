import { readFile } from 'node:fs/promises';
import { dirname, isAbsolute, posix, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');

export async function loadSite(root = projectRoot) {
  const html = await readFile(resolve(root, 'index.html'), 'utf8');
  const files = new Set();
  const references = [];
  function resolveLocal(url, from = 'index.html') {
    if (/^(?:[a-z][a-z\d+.-]*:|\/\/|#)/i.test(url)) return null;
    const pathname = decodeURIComponent(url.split(/[?#]/, 1)[0]);
    if (!pathname || pathname === './') return null;
    const path = posix.normalize(posix.join(posix.dirname(from), pathname));
    const resolved = resolve(root, path);
    const rel = relative(root, resolved);
    if (isAbsolute(pathname) || path === '..' || path.startsWith('../') || rel.startsWith('..') || isAbsolute(rel) || path.split('/').some(segment => segment.startsWith('.'))) {
      throw new Error(`Asset must stay inside the source directory: ${url}`);
    }
    if (['dist', 'node_modules'].includes(path.split('/')[0])) throw new Error(`Reference root source assets instead of ${url}`);
    return path;
  }
  const attr = (tag, name) => tag.match(new RegExp(`\\b${name}\\s*=\\s*["']([^"']+)["']`, 'i'))?.[1];
  for (const match of html.matchAll(/<script\b[^>]*>\s*<\/script>|<link\b[^>]*>|<img\b[^>]*>/gi)) {
    const tag = match[0];
    const script = /^<script/i.test(tag);
    const image = /^<img/i.test(tag);
    const rel = attr(tag, 'rel') || '';
    if (!script && !image && !/stylesheet|icon/i.test(rel)) continue;
    const url = attr(tag, script || image ? 'src' : 'href');
    if (!url) continue;
    const path = resolveLocal(url);
    if (!path) continue;
    files.add(path);
    references.push({ tag, url, path, type: script ? 'script' : /stylesheet/i.test(rel) ? 'style' : 'image' });
  }
  for (const path of files) {
    let content;
    try { content = await readFile(resolve(root, path)); }
    catch (error) { throw new Error(`Missing source asset: ${path}`, { cause: error }); }
    if (path.endsWith('.css')) {
      for (const match of content.toString('utf8').matchAll(/url\(\s*(['"]?)([^)'"\s]+)\1\s*\)/gi)) {
        const asset = resolveLocal(match[2], path);
        if (asset) files.add(asset);
      }
      for (const match of content.toString('utf8').matchAll(/@import\s+(?:url\()?\s*['"]([^'"]+)['"]/gi)) {
        if (resolveLocal(match[1], path)) throw new Error(`Put local CSS imports in index.html instead: ${match[1]}`);
      }
    }
  }
  return { html, files, references, resolveLocal };
}
