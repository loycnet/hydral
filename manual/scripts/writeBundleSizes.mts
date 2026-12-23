// Measures the bundles of the examples in src/bundleExamples.ts and writes src/bundleSizes.json, which
// the manual and the homepage show: run `npm run sizes` in the root when a change to a bundle's
// size is intended. A test (src/bundleSizes.test.ts) fails while the file is out of date.
import { writeFileSync } from 'node:fs';

import { measureBundles } from './measureBundles.js';

const sizes = await measureBundles();
writeFileSync(new URL('../src/bundleSizes.json', import.meta.url), JSON.stringify(sizes, undefined, 2) + '\n');
console.log(sizes);
process.exit(); // Vite can leave workers running
