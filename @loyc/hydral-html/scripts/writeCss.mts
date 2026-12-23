// Compiles src/defaults.ts, the head's style sheet, into src/css.ts: `npm run css -w @loyc/hydral-html`
import { writeFileSync } from 'node:fs';

import { compileDefaults } from '../src/compileDefaults.js';

writeFileSync(new URL('../src/css.ts', import.meta.url), compileDefaults());
