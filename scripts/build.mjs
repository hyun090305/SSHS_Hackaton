import { existsSync } from 'node:fs';
for (const file of ['index.html', 'styles.css', 'readability.css', 'data.js', 'app.js']) {
  if (!existsSync(`dist/${file}`)) throw new Error(`Missing dist/${file}`);
}
console.log('Gyeol static app is ready in dist/');
