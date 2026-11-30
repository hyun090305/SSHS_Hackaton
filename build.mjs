// Keep `node build.mjs` working; the implementation lives in scripts/.
import { buildSite } from './scripts/build.mjs';
await buildSite();
